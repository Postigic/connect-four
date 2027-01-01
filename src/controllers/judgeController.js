import { db } from "../db/connection.js";
import { judges } from "../db/schema.js";

// leaves out the dialogue, which is only revealed during a trial
const judgeColumns = {
    id: judges.id,
    name: judges.name,
    epithet: judges.epithet,
    motto: judges.motto,
    searchDepth: judges.searchDepth,
    elo: judges.elo,
};

export const getAllJudges = async (req, res) => {
    try {
        const allJudges = await db
            .select(judgeColumns)
            .from(judges)
            .orderBy(judges.elo);

        res.status(200).json(allJudges);
    } catch (error) {
        console.error(`${req.method} ${req.originalUrl}`, error);
        res.status(500).json({ error: "Internal server error" });
    }
};
