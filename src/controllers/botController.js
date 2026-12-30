import { db } from "../db/connection.js";
import { bots } from "../db/schema.js";

export const getAllBots = async (req, res) => {
    try {
        const allBots = await db.select().from(bots).orderBy(bots.elo);

        res.status(200).json(allBots);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
