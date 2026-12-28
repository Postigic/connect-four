import { eq, and, desc } from "drizzle-orm";
import { db } from "../db/connection.js";
import { users, games, moves } from "../db/schema.js";
import { COLS } from "../game/board.js";
import { calculateEloChange } from "../game/elo.js";
import { findBot } from "../validation.js";

export const createGame = async (req, res) => {
    const { userId } = req.body;
    const botId = req.query.botId;

    const [user] = await db.select().from(users).where(eq(user.id, userId));

    if (!user) {
        return res.status(400).json({ error: "User not found" });
    }

    const bot = await findBot(botId);

    if (!bot) {
        return res.status(400).json({ error: "Bot not found" });
    }
};
