import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/connection.js";
import { DISC_COLOURS, GAME_STATUSES, users, games } from "../db/schema.js";
import { parseUsername, findBot } from "../validation.js";

export const getUserById = async (req, res) => {
    try {
        const userId = req.params.id;

        const [user] = await db
            .select()
            .from(users)
            .where(eq(users.id, userId));

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        res.status(200).json(user);
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const createUser = async (req, res) => {
    try {
        const username = parseUsername(req.body.username);

        if (!username) {
            res.status(400).json({ error: "Invalid username" });
        }

        const [user] = await db
            .insert(users)
            .values({ username })
            .onConflictDoNothing({ target: users.username })
            .returning();

        if (!user) {
            return res.status(409).json({ error: "Duplicate username" });
        }

        res.status(201).json(user);
    } catch (error) {
        console.log(error);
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
            .returning();

        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        res.status(200).json(user);
    } catch (error) {
        console.log(error);

        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(409).json({ error: "Duplicate username" });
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

        res.status(204).end();
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const getUserGames = async (req, res) => {
    try {
        const userId = req.params.id;
        const status = req.query.status;

        if (status !== undefined && !GAME_STATUSES.includes(status)) {
            return res.status(400).json({ error: "Invalid status" });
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
            .orderBy(desc(games.startedAt));

        res.status(200).json(userGames);
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Internal server error" });
    }
};
