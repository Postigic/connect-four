import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/connection.js";
import { DISC_COLOURS, TRIAL_STATUSES, users, trials } from "../db/schema.js";
import { parseUsername, findJudge } from "../validation.js";

const DEFAULT_TRIAL_LIMIT = 20;
const MAX_TRIAL_LIMIT = 100;

const userColumns = {
    id: users.id,
    username: users.username,
    elo: users.elo,
    discColour: users.discColour,
    preferredJudgeId: users.preferredJudgeId,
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
            return res.status(400).json({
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
        const { username, discColour, preferredJudgeId } = req.body;
        const parsedUsername = parseUsername(username);

        if (
            username === undefined &&
            discColour === undefined &&
            preferredJudgeId === undefined
        ) {
            return res
                .status(400)
                .json({ error: "At least one field required" });
        }

        if (username !== undefined && !parsedUsername) {
            return res.status(400).json({ error: "Invalid username" });
        }

        if (discColour !== undefined && !DISC_COLOURS.includes(discColour)) {
            return res.status(400).json({
                error: `Invalid discColour, must be one of: ${DISC_COLOURS.join(", ")}`,
            });
        }

        if (preferredJudgeId !== undefined && preferredJudgeId !== null) {
            const judge = await findJudge(preferredJudgeId);

            if (!judge) {
                return res
                    .status(400)
                    .json({
                        error: "Invalid preferredJudgeId, see GET /api/judges for the available judges",
                    });
            }
        }

        const [user] = await db
            .update(users)
            .set({ username: parsedUsername, discColour, preferredJudgeId })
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

export const getUserTrials = async (req, res) => {
    try {
        const userId = req.params.id;
        const status = req.query.status;
        const limit = Number(req.query.limit ?? DEFAULT_TRIAL_LIMIT);
        const offset = Number(req.query.offset ?? 0);

        if (status !== undefined && !TRIAL_STATUSES.includes(status)) {
            return res.status(400).json({
                error: `Invalid status, must be one of: ${TRIAL_STATUSES.join(", ")}`,
            });
        }

        if (!Number.isInteger(limit) || limit < 1 || limit > MAX_TRIAL_LIMIT) {
            return res.status(400).json({
                error: `Invalid limit, must be an integer from 1 to ${MAX_TRIAL_LIMIT}`,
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

        const userTrials = await db
            .select()
            .from(trials)
            .where(
                and(
                    eq(trials.userId, userId),
                    status ? eq(trials.status, status) : undefined,
                ),
            )
            .orderBy(desc(trials.startedAt))
            .limit(limit)
            .offset(offset);

        res.status(200).json(userTrials);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
