import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { bots } from "./schema.js";

const sampleBots = [
    { name: "Four Dummies", searchDepth: 1, elo: 800 },
    { name: "Four Thought", searchDepth: 2, elo: 1000 },
    { name: "Four Cast", searchDepth: 4, elo: 1200 },
    { name: "Four Sight", searchDepth: 6, elo: 1400 },
    { name: "Column Four", searchDepth: 8, elo: 1600 },
];

export const seed = async (db) => {
    await db.insert(bots).values(sampleBots);
    console.log(`Inserted ${sampleBots.length} bots`);
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..", "..");

const dbUrl = "file:local.db";
const dbPath = dbUrl.replace("file:", "");
const absoluteDbPath = path.resolve(projectRoot, dbPath);

const resetDatabase = async () => {
    try {
        if (fs.existsSync(absoluteDbPath)) {
            fs.unlinkSync(absoluteDbPath);
            console.log(`Deleted old database: ${dbPath}`);
        }

        console.log("Creating tables from schema...");
        execSync("npx drizzle-kit push", {
            cwd: projectRoot,
            stdio: "inherit",
        });

        console.log("Seeding database...");
        const { db } = await import("./connection.js");
        await seed(db);

        console.log("Done! Database is ready.");
    } catch (error) {
        console.error("Failed to reset database:", error.message);
        process.exit(1);
    }
};

resetDatabase();
