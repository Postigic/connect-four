import { sql, eq, and } from "drizzle-orm";
import { db } from "../db/connection.js";
import { bots, users, games, moves } from "../db/schema.js";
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
import { findBot } from "../validation.js";

function buildGameState(game, gameMoves) {
    return {
        ...game,
        moves: gameMoves,
        board: replayBoard(gameMoves, game.userMovesFirst),
    };
}

function logGameEnd(game) {
    console.log(
        `Game ${game.id} ended: ${game.status} (user: ${game.userId}, elo change: ${game.eloChange})`,
    );
}

function logGameDeleted(gameId) {
    console.log(`Game ${gameId} deleted (never played)`);
}

// mutates gameMoves and board
async function processMove(tx, game, gameMoves, board, column, isUser) {
    const [newMove] = await tx
        .insert(moves)
        .values({
            gameId: game.id,
            moveNumber: gameMoves.length,
            column,
        })
        .returning();

    gameMoves.push(newMove);
    const idx = dropPiece(board, column, isUser ? 1 : 2);

    if (checkWin(board, idx)) {
        return isUser ? "won" : "lost";
    }

    if (gameMoves.length === ROWS * COLS) {
        return "draw";
    }

    return "ongoing";
}

async function endGame(tx, game, status) {
    const [gameUser] = await tx
        .select()
        .from(users)
        .where(eq(users.id, game.userId));

    const [gameBot] = await tx
        .select()
        .from(bots)
        .where(eq(bots.id, game.botId));

    const eloChange = calculateEloChange(gameUser.elo, gameBot.elo, status);

    const [updatedGame] = await tx
        .update(games)
        .set({
            status,
            eloChange,
            endedAt: new Date().toISOString(),
        })
        .where(eq(games.id, game.id))
        .returning();

    await tx
        .update(users)
        .set({ elo: sql`${users.elo} + ${eloChange}` })
        .where(eq(users.id, gameUser.id));

    return updatedGame;
}

async function quitGame(tx, game, status) {
    const currMoves = await tx
        .select()
        .from(moves)
        .where(eq(moves.gameId, game.id));

    if (currMoves.length < 2) {
        await tx.delete(games).where(eq(games.id, game.id));
        return undefined;
    }

    return endGame(tx, game, status);
}

export const getGameById = async (req, res) => {
    try {
        const gameId = req.params.id;

        const [game] = await db
            .select()
            .from(games)
            .where(eq(games.id, gameId));

        if (!game) {
            return res.status(404).json({ error: "Game not found" });
        }

        const gameMoves = await db
            .select()
            .from(moves)
            .where(eq(moves.gameId, game.id))
            .orderBy(moves.moveNumber);

        res.status(200).json(buildGameState(game, gameMoves));
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const createGame = async (req, res) => {
    try {
        const { userId, botId } = req.body;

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

        let bot;

        if (botId !== undefined) {
            bot = await findBot(botId);

            if (!bot) {
                return res.status(400).json({ error: "Bot not found" });
            }
        } else if (user.preferredBotId !== null) {
            bot = await findBot(user.preferredBotId);
        } else {
            return res
                .status(400)
                .json({
                    error: "No bot specified, send a botId or set a preferred bot",
                });
        }

        const { gameState, ongoingGame, closedGame } = await db.transaction(
            async (tx) => {
                const [ongoingGame] = await tx
                    .select()
                    .from(games)
                    .where(
                        and(
                            eq(games.userId, userId),
                            eq(games.status, "ongoing"),
                        ),
                    );

                let closedGame;

                if (ongoingGame) {
                    closedGame = await quitGame(tx, ongoingGame, "abandoned");
                }

                const userMovesFirst = Math.random() < 0.5;
                const [newGame] = await tx
                    .insert(games)
                    .values({ userId, botId: bot.id, userMovesFirst })
                    .returning();

                let botMove = [];

                if (!userMovesFirst) {
                    botMove = await tx
                        .insert(moves)
                        .values({
                            gameId: newGame.id,
                            moveNumber: 0,
                            column: chooseColumn(
                                Array(ROWS * COLS).fill(0),
                                bot.searchDepth,
                            ),
                        })
                        .returning();
                }

                return {
                    gameState: buildGameState(newGame, botMove),
                    ongoingGame,
                    closedGame,
                };
            },
        );

        if (closedGame) logGameEnd(closedGame);
        else if (ongoingGame) logGameDeleted(ongoingGame.id);

        res.status(201).json(gameState);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const playMove = async (req, res) => {
    try {
        const gameId = req.params.id;
        const { column } = req.body;

        if (!Number.isInteger(column) || column < 0 || column > COLS - 1) {
            return res.status(400).json({
                error: `Invalid move, column must be an integer from 0 to ${COLS - 1}`,
            });
        }

        const result = await db.transaction(async (tx) => {
            const [game] = await tx
                .select()
                .from(games)
                .where(eq(games.id, gameId));

            if (!game) {
                return { code: 404, body: { error: "Game not found" } };
            }

            if (game.status !== "ongoing") {
                return { code: 409, body: { error: "Game is already over" } };
            }

            const gameMoves = await tx
                .select()
                .from(moves)
                .where(eq(moves.gameId, game.id))
                .orderBy(moves.moveNumber);

            const board = replayBoard(gameMoves, game.userMovesFirst);

            if (isColumnFull(board, column)) {
                return {
                    code: 409,
                    body: {
                        error: `Column ${column} is full, enter a different column`,
                    },
                };
            }

            const statusAfterUser = await processMove(
                tx,
                game,
                gameMoves,
                board,
                column,
                true,
            );

            if (statusAfterUser !== "ongoing") {
                const updatedGame = await endGame(tx, game, statusAfterUser);
                return {
                    code: 200,
                    body: buildGameState(updatedGame, gameMoves),
                };
            }

            const [bot] = await tx
                .select()
                .from(bots)
                .where(eq(bots.id, game.botId));

            const statusAfterBot = await processMove(
                tx,
                game,
                gameMoves,
                board,
                chooseColumn(board, bot.searchDepth),
                false,
            );

            if (statusAfterBot !== "ongoing") {
                const updatedGame = await endGame(tx, game, statusAfterBot);
                return {
                    code: 200,
                    body: buildGameState(updatedGame, gameMoves),
                };
            }

            return {
                code: 200,
                body: buildGameState(game, gameMoves),
            };
        });

        if (result.code === 200 && result.body.status !== "ongoing") {
            logGameEnd(result.body);
        }

        res.status(result.code).json(result.body);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const resignGame = async (req, res) => {
    try {
        const gameId = req.params.id;

        const result = await db.transaction(async (tx) => {
            const [game] = await tx
                .select()
                .from(games)
                .where(eq(games.id, gameId));

            if (!game) {
                return { code: 404, body: { error: "Game not found" } };
            }

            if (game.status !== "ongoing") {
                return { code: 409, body: { error: "Game is already over" } };
            }

            const updatedGame = await quitGame(tx, game, "lost");

            if (!updatedGame) {
                return { code: 204 };
            }

            const gameMoves = await tx
                .select()
                .from(moves)
                .where(eq(moves.gameId, updatedGame.id))
                .orderBy(moves.moveNumber);

            return {
                code: 200,
                body: buildGameState(updatedGame, gameMoves),
            };
        });

        if (result.code === 200) logGameEnd(result.body);
        else if (result.code === 204) logGameDeleted(gameId);

        res.status(result.code).json(result.body);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
