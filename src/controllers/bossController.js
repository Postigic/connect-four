import { db } from "../db/connection.js";
import { bosses } from "../db/schema.js";

export const getAllBosses = async (req, res) => {
    try {
        const allBosses = await db.select().from(bosses).orderBy(bosses.elo);

        res.status(200).json(allBosses);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
