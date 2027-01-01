import { sql, eq, and } from "drizzle-orm";
import { db } from "../db/connection.js";
import { judges, users, trials, moves } from "../db/schema.js";
import {
    ROWS,
    COLS,
    isColumnFull,
    dropPiece,
    checkWin,
    replayBoard,
} from "../game/board.js";
import { chooseColumn } from "../game/bot.js";
import { calculateEloChange } from "../game/elo.js";
import { findJudge } from "../validation.js";

function buildTrialState(trial, trialMoves) {
    return {
        ...trial,
        moves: trialMoves,
        board: replayBoard(trialMoves, trial.userMovesFirst),
    };
}

// status is from the user's side, so the judge speaks as the loser when it is "won"
function getJudgeLine(judge, status) {
    const lines = {
        won: judge.defeatLine,
        lost: judge.victoryLine,
        draw: judge.drawLine,
    };

    return lines[status] ?? null;
}

function logTrialEnd(trial) {
    console.log(
        `Trial ${trial.id} ended: ${trial.status} (user: ${trial.userId}, elo change: ${trial.eloChange})`,
    );
}

function logTrialDeleted(trialId) {
    console.log(`Trial ${trialId} deleted (never played)`);
}

// mutates trialMoves and board
async function processMove(tx, trial, trialMoves, board, column, isUser) {
    const [newMove] = await tx
        .insert(moves)
        .values({
            trialId: trial.id,
            moveNumber: trialMoves.length,
            column,
        })
        .returning();

    trialMoves.push(newMove);
    const idx = dropPiece(board, column, isUser ? 1 : 2);

    if (checkWin(board, idx)) {
        return isUser ? "won" : "lost";
    }

    if (trialMoves.length === ROWS * COLS) {
        return "draw";
    }

    return "ongoing";
}

async function endTrial(tx, trial, status) {
    const [trialUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, trial.userId));

    const [trialJudge] = await tx
        .select()
        .from(judges)
        .where(eq(judges.id, trial.judgeId));

    const eloChange = calculateEloChange(trialUser.elo, trialJudge.elo, status);

    const [updatedTrial] = await tx
        .update(trials)
        .set({
            status,
            eloChange,
            endedAt: new Date().toISOString(),
        })
        .where(eq(trials.id, trial.id))
        .returning();

    await tx
        .update(users)
        .set({ elo: sql`${users.elo} + ${eloChange}` })
        .where(eq(users.id, trialUser.id));

    return updatedTrial;
}

async function quitTrial(tx, trial, status) {
    const currMoves = await tx
        .select()
        .from(moves)
        .where(eq(moves.trialId, trial.id));

    if (currMoves.length < 2) {
        await tx.delete(trials).where(eq(trials.id, trial.id));
        return undefined;
    }

    return endTrial(tx, trial, status);
}

export const getTrialById = async (req, res) => {
    try {
        const trialId = req.params.id;

        const [trial] = await db
            .select()
            .from(trials)
            .where(eq(trials.id, trialId));

        if (!trial) {
            return res.status(404).json({ error: "Trial not found" });
        }

        const trialMoves = await db
            .select()
            .from(moves)
            .where(eq(moves.trialId, trial.id))
            .orderBy(moves.moveNumber);

        res.status(200).json(buildTrialState(trial, trialMoves));
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const createTrial = async (req, res) => {
    try {
        const { userId, judgeId } = req.body;

        if (typeof userId !== "string") {
            return res.status(400).json({ error: "Invalid user ID" });
        }

        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.id, userId));

        if (!user) {
            return res.status(400).json({ error: "User not found" });
        }

        let judge;

        if (judgeId !== undefined) {
            judge = await findJudge(judgeId);

            if (!judge) {
                return res
                    .status(400)
                    .json({
                        error: "Judge not found, see GET /api/judges for the available judges",
                    });
            }
        } else if (user.preferredJudgeId !== null) {
            judge = await findJudge(user.preferredJudgeId);
        } else {
            return res.status(400).json({
                error: "No judge specified, send a judgeId or set a preferred judge",
            });
        }

        const { trialState, ongoingTrial, closedTrial } = await db.transaction(
            async (tx) => {
                const [ongoingTrial] = await tx
                    .select()
                    .from(trials)
                    .where(
                        and(
                            eq(trials.userId, userId),
                            eq(trials.status, "ongoing"),
                        ),
                    );

                let closedTrial;

                if (ongoingTrial) {
                    closedTrial = await quitTrial(
                        tx,
                        ongoingTrial,
                        "abandoned",
                    );
                }

                const userMovesFirst = Math.random() < 0.5;
                const [newTrial] = await tx
                    .insert(trials)
                    .values({ userId, judgeId: judge.id, userMovesFirst })
                    .returning();

                let judgeMove = [];

                if (!userMovesFirst) {
                    judgeMove = await tx
                        .insert(moves)
                        .values({
                            trialId: newTrial.id,
                            moveNumber: 0,
                            column: chooseColumn(
                                judge,
                                Array(ROWS * COLS).fill(0),
                            ),
                        })
                        .returning();
                }

                return {
                    trialState: {
                        ...buildTrialState(newTrial, judgeMove),
                        judgeLine: judge.greeting,
                    },
                    ongoingTrial,
                    closedTrial,
                };
            },
        );

        if (closedTrial) logTrialEnd(closedTrial);
        else if (ongoingTrial) logTrialDeleted(ongoingTrial.id);

        res.status(201).json(trialState);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const playMove = async (req, res) => {
    try {
        const trialId = req.params.id;
        const { column } = req.body;

        if (!Number.isInteger(column) || column < 0 || column > COLS - 1) {
            return res.status(400).json({
                error: `Invalid move, column must be an integer from 0 to ${COLS - 1}`,
            });
        }

        const result = await db.transaction(async (tx) => {
            const [trial] = await tx
                .select()
                .from(trials)
                .where(eq(trials.id, trialId));

            if (!trial) {
                return { code: 404, body: { error: "Trial not found" } };
            }

            if (trial.status !== "ongoing") {
                return { code: 409, body: { error: "Trial is already over" } };
            }

            const trialMoves = await tx
                .select()
                .from(moves)
                .where(eq(moves.trialId, trial.id))
                .orderBy(moves.moveNumber);

            const board = replayBoard(trialMoves, trial.userMovesFirst);

            if (isColumnFull(board, column)) {
                return {
                    code: 409,
                    body: {
                        error: `Column ${column} is full, enter a different column`,
                    },
                };
            }

            const [judge] = await tx
                .select()
                .from(judges)
                .where(eq(judges.id, trial.judgeId));

            const statusAfterUser = await processMove(
                tx,
                trial,
                trialMoves,
                board,
                column,
                true,
            );

            if (statusAfterUser !== "ongoing") {
                const updatedTrial = await endTrial(tx, trial, statusAfterUser);
                return {
                    code: 200,
                    body: {
                        ...buildTrialState(updatedTrial, trialMoves),
                        judgeLine: getJudgeLine(judge, statusAfterUser),
                    },
                };
            }

            const statusAfterJudge = await processMove(
                tx,
                trial,
                trialMoves,
                board,
                chooseColumn(judge, board),
                false,
            );

            if (statusAfterJudge !== "ongoing") {
                const updatedTrial = await endTrial(
                    tx,
                    trial,
                    statusAfterJudge,
                );
                return {
                    code: 200,
                    body: {
                        ...buildTrialState(updatedTrial, trialMoves),
                        judgeLine: getJudgeLine(judge, statusAfterJudge),
                    },
                };
            }

            return {
                code: 200,
                body: {
                    ...buildTrialState(trial, trialMoves),
                    judgeLine: null,
                },
            };
        });

        if (result.code === 200 && result.body.status !== "ongoing") {
            logTrialEnd(result.body);
        }

        res.status(result.code).json(result.body);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const concedeTrial = async (req, res) => {
    try {
        const trialId = req.params.id;

        const result = await db.transaction(async (tx) => {
            const [trial] = await tx
                .select()
                .from(trials)
                .where(eq(trials.id, trialId));

            if (!trial) {
                return { code: 404, body: { error: "Trial not found" } };
            }

            if (trial.status !== "ongoing") {
                return { code: 409, body: { error: "Trial is already over" } };
            }

            const updatedTrial = await quitTrial(tx, trial, "lost");

            if (!updatedTrial) {
                return { code: 204 };
            }

            const trialMoves = await tx
                .select()
                .from(moves)
                .where(eq(moves.trialId, updatedTrial.id))
                .orderBy(moves.moveNumber);

            const [judge] = await tx
                .select()
                .from(judges)
                .where(eq(judges.id, updatedTrial.judgeId));

            return {
                code: 200,
                body: {
                    ...buildTrialState(updatedTrial, trialMoves),
                    judgeLine: judge.concedeLine,
                },
            };
        });

        if (result.code === 200) logTrialEnd(result.body);
        else if (result.code === 204) logTrialDeleted(trialId);

        res.status(result.code).json(result.body);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
