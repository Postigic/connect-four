import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/connection.js";
import { bots, users, games, moves } from "../db/schema.js";
import { ROWS, COLS, replayBoard } from "../game/board.js";
import { chooseColumn } from "../game/bot.js";
import { calculateEloChange } from "../game/elo.js";
import { findBot } from "../validation.js";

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

        const gameState = {
            ...game,
            moves: gameMoves,
            board: replayBoard(gameMoves, game.userMovesFirst),
        };

        res.status(200).json(gameState);
    } catch (error) {
        console.log(error);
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
            return res.status(400).json({ error: "No bot specified" });
        }

        const gameState = await db.transaction(async (tx) => {
            const [ongoingGame] = await tx
                .select()
                .from(games)
                .where(
                    and(eq(games.userId, userId), eq(games.status, "ongoing")),
                );

            if (ongoingGame) await quitGame(tx, ongoingGame, "abandoned");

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
                ...newGame,
                moves: botMove,
                board: replayBoard(botMove, userMovesFirst),
            };
        });

        res.status(201).json(gameState);
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Internal server error" });
    }
};
