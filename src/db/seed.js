import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { judges, users, trials, moves } from "./schema.js";

const sampleJudges = [
    {
        name: "The Fool",
        epithet: "He Who Knows Not",
        motto: "Ignorance Is Bliss.",
        greeting: "Oh, a visitor! Do you want to play?",
        victoryLine: "Four! Is that good?",
        defeatLine: "Oh! Were you playing, too?",
        drawLine: "We filled it all up! How pretty.",
        concedeLine: "Oh, you stopped! Isn't it nice?",
        searchDepth: 1,
        elo: 900,
    },
    {
        name: "The Witness",
        epithet: "He Who Sees",
        motto: "To See Is To Know.",
        greeting: "I see you.",
        victoryLine: "I see four. They are mine.",
        defeatLine: "I saw it. I saw all of it.",
        drawLine: "I see no space left.",
        concedeLine: "I see you stop.",
        searchDepth: 2,
        elo: 1150,
    },
    {
        name: "The Logician",
        epithet: "He Who Reasons",
        motto: "To Reason Is To Understand.",
        greeting: "State your premise.",
        victoryLine: "Therefore.",
        defeatLine: "The reasoning was sound.",
        drawLine: "Undecidable.",
        concedeLine: "You assume the conclusion.",
        searchDepth: 4,
        elo: 1200,
    },
    {
        name: "The Oracle",
        epithet: "He Who Remembers What Is Yet To Be",
        motto: "The Future Remembers.",
        greeting: "You have already made your last move.",
        victoryLine: "It was already over.",
        defeatLine: "As I remembered.",
        drawLine: "This, too, was remembered.",
        concedeLine: "You had already stopped.",
        searchDepth: 6,
        elo: 1250,
    },
    {
        name: "The Omniscient",
        epithet: "He Who Knows All",
        motto: "Nothing Left To Wonder.",
        greeting: "There is nothing left to wonder.",
        victoryLine: "This was known.",
        defeatLine: "This changes nothing.",
        drawLine: "Nothing remains.",
        concedeLine: "There was nothing to find.",
        searchDepth: 8,
        elo: 1300,
    },
];

const sampleUsers = [
    {
        id: "8970c05a-9c8f-41d9-9a9d-9e6e6c5fc8ee",
        username: "postigic",
        elo: 1221,
        discColour: "red",
        preferredJudgeId: 4,
        createdAt: "2026-12-30T02:19:52.124Z",
    },
    {
        id: "f6a7abef-81e5-4dc4-acd8-4521f606f984",
        username: "lostigic",
        elo: 1144,
        discColour: "yellow",
        preferredJudgeId: 1,
        createdAt: "2026-12-30T02:30:32.431Z",
    },
];

const sampleTrials = [
    {
        id: 1,
        userId: "8970c05a-9c8f-41d9-9a9d-9e6e6c5fc8ee",
        judgeId: 5,
        userMovesFirst: false,
        status: "won",
        eloChange: 20,
        startedAt: "2026-12-30T02:22:41.605Z",
        endedAt: "2026-12-30T02:29:32.178Z",
    },
    {
        id: 2,
        userId: "f6a7abef-81e5-4dc4-acd8-4521f606f984",
        judgeId: 1,
        userMovesFirst: false,
        status: "lost",
        eloChange: -27,
        startedAt: "2026-12-30T02:30:58.244Z",
        endedAt: "2026-12-30T02:35:05.981Z",
    },
    {
        id: 3,
        userId: "f6a7abef-81e5-4dc4-acd8-4521f606f984",
        judgeId: 3,
        userMovesFirst: true,
        status: "lost",
        eloChange: -15,
        startedAt: "2026-12-30T02:36:21.537Z",
        endedAt: "2026-12-30T02:37:22.630Z",
    },
    {
        id: 4,
        userId: "f6a7abef-81e5-4dc4-acd8-4521f606f984",
        judgeId: 3,
        userMovesFirst: false,
        status: "abandoned",
        eloChange: -14,
        startedAt: "2026-12-30T02:38:10.572Z",
        endedAt: "2026-12-30T02:38:32.948Z",
    },
    {
        id: 5,
        userId: "f6a7abef-81e5-4dc4-acd8-4521f606f984",
        judgeId: 4,
        userMovesFirst: false,
        status: "ongoing",
        eloChange: null,
        startedAt: "2026-12-30T02:38:32.949Z",
        endedAt: null,
    },
    {
        id: 6,
        userId: "8970c05a-9c8f-41d9-9a9d-9e6e6c5fc8ee",
        judgeId: 3,
        userMovesFirst: true,
        status: "lost",
        eloChange: -17,
        startedAt: "2026-12-30T02:41:07.318Z",
        endedAt: "2026-12-30T02:46:52.904Z",
    },
    {
        id: 7,
        userId: "8970c05a-9c8f-41d9-9a9d-9e6e6c5fc8ee",
        judgeId: 3,
        userMovesFirst: false,
        status: "draw",
        eloChange: 0,
        startedAt: "2026-12-30T02:48:15.662Z",
        endedAt: "2026-12-30T02:59:40.127Z",
    },
    {
        id: 8,
        userId: "8970c05a-9c8f-41d9-9a9d-9e6e6c5fc8ee",
        judgeId: 4,
        userMovesFirst: true,
        status: "won",
        eloChange: 18,
        startedAt: "2026-12-30T03:01:33.485Z",
        endedAt: "2026-12-30T03:08:21.050Z",
    },
];

// columns played in each trial, in move order, key is trial id
const columnsByTrial = {
    1: [5, 0, 3, 0, 3, 0, 5, 0],
    2: [
        1, 0, 6, 1, 4, 0, 2, 5, 4, 1, 6, 5, 1, 1, 2, 1, 5, 5, 6, 5, 0, 5, 4, 0,
        0, 0, 4,
    ],
    3: [0, 0, 0, 4],
    4: [0, 0, 2, 0, 3],
    5: [6, 4, 5, 2, 1, 1, 3, 3, 4, 4, 2, 2, 5, 3, 1],
    6: [4, 5, 3, 2, 0, 4, 3, 4, 2, 4, 4, 2, 4, 3, 2, 2, 2, 3, 5, 5],
    7: [
        1, 4, 2, 2, 3, 0, 3, 3, 3, 2, 2, 4, 2, 4, 4, 4, 5, 6, 2, 3, 4, 3, 0, 5,
        5, 5, 5, 6, 6, 1, 1, 1, 1, 0, 6, 1, 5, 6, 6, 0, 0, 0,
    ],
    8: [3, 4, 4, 6, 4, 5, 0, 3, 6, 4, 5, 1, 3, 2, 3, 3, 0, 2, 2, 1, 1],
};

const sampleMoves = Object.entries(columnsByTrial).flatMap(
    ([trialId, columns]) =>
        columns.map((column, moveNumber) => ({
            trialId: Number(trialId),
            moveNumber,
            column,
        })),
);

export const seed = async (db) => {
    await db.insert(judges).values(sampleJudges);
    console.log(`Inserted ${sampleJudges.length} judges`);

    await db.insert(users).values(sampleUsers);
    console.log(`Inserted ${sampleUsers.length} users`);

    await db.insert(trials).values(sampleTrials);
    console.log(`Inserted ${sampleTrials.length} trials`);

    await db.insert(moves).values(sampleMoves);
    console.log(`Inserted ${sampleMoves.length} moves`);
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
