import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/connection.js";
import { DISC_COLOURS, GAME_STATUSES, users, games } from "../db/schema.js";
import { parseUsername, findBot } from "../validation.js";

const DEFAULT_GAME_LIMIT = 20;
const MAX_GAME_LIMIT = 100;

const userColumns = {
    id: users.id,
    username: users.username,
    elo: users.elo,
    discColour: users.discColour,
    preferredBotId: users.preferredBotId,
    createdAt: users.createdAt,
};

export const getUserById = async (req, res) => {
    try {
        const userId = req.params.id;

        const [user] = await db
            .select(userColumns)
            .from(users)
            .where(eq(users.id, userId));

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        res.status(200).json(user);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const createUser = async (req, res) => {
    try {
        const username = parseUsername(req.body.username);

        if (!username) {
            res.status(400).json({
                error: "Invalid username (3-20 characters, only using letters, digits, and underscores)",
            });
        }

        const [user] = await db
            .insert(users)
            .values({ username })
            .onConflictDoNothing({ target: users.username })
            .returning(userColumns);

        if (!user) {
            return res.status(409).json({
                error: "Username taken, please choose a different username",
            });
        }

        console.log(`User created (ID: ${user.id})`);
        res.status(201).json(user);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const patchUser = async (req, res) => {
    try {
        const userId = req.params.id;
        const { username, discColour, preferredBotId } = req.body;
        const parsedUsername = parseUsername(username);

        if (
            username === undefined &&
            discColour === undefined &&
            preferredBotId === undefined
        ) {
            return res
                .status(400)
                .json({ error: "At least one field required" });
        }

        if (username !== undefined && !parsedUsername) {
            return res.status(400).json({ error: "Invalid username" });
        }

        if (discColour !== undefined && !DISC_COLOURS.includes(discColour)) {
            return res.status(400).json({ error: "Invalid discColour" });
        }

        if (preferredBotId !== undefined && preferredBotId !== null) {
            const bot = await findBot(preferredBotId);

            if (!bot) {
                return res
                    .status(400)
                    .json({ error: "Invalid preferredBotId" });
            }
        }

        const [user] = await db
            .update(users)
            .set({ username: parsedUsername, discColour, preferredBotId })
            .where(eq(users.id, userId))
            .returning(userColumns);

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        res.status(200).json(user);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);

        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(409).json({
                error: "Username taken, please choose a different username",
            });
        }

        res.status(500).json({ error: "Internal server error" });
    }
};

export const deleteUser = async (req, res) => {
    try {
        const userId = req.params.id;

        const [user] = await db
            .delete(users)
            .where(eq(users.id, userId))
            .returning();

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        console.log(`User deleted (ID: ${user.id})`);
        res.status(204).end();
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const getUserGames = async (req, res) => {
    try {
        const userId = req.params.id;
        const status = req.query.status;
        const limit = Number(req.query.limit ?? DEFAULT_GAME_LIMIT);
        const offset = Number(req.query.offset ?? 0);

        if (status !== undefined && !GAME_STATUSES.includes(status)) {
            return res.status(400).json({
                error: `Invalid status, must be one of: ${GAME_STATUSES.join(", ")}`,
            });
        }

        if (!Number.isInteger(limit) || limit < 1 || limit > MAX_GAME_LIMIT) {
            return res.status(400).json({
                error: `Invalid limit, must be an integer from 1 to ${MAX_GAME_LIMIT}`,
            });
        }

        if (!Number.isInteger(offset) || offset < 0) {
            return res.status(400).json({
                error: "Invalid offset, must be an integer of 0 or more",
            });
        }

        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.id, userId));

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        const userGames = await db
            .select()
            .from(games)
            .where(
                and(
                    eq(games.userId, userId),
                    status ? eq(games.status, status) : undefined,
                ),
            )
            .orderBy(desc(games.startedAt))
            .limit(limit)
            .offset(offset);

        res.status(200).json(userGames);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
