import {
    sqliteTable,
    text,
    integer,
    index,
    uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const STARTING_ELO = 1200;
export const DISC_COLOURS = ["red", "yellow"];
export const GAME_STATUSES = ["ongoing", "won", "lost", "draw", "abandoned"];

export const bots = sqliteTable("bots", {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull().unique(),
    searchDepth: integer("search_depth").notNull(),
    elo: integer("elo").notNull(),
});

export const users = sqliteTable("users", {
    id: text("user_id")
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    username: text("username").notNull().unique(),
    password: text("password"), // add .notNull() when adding auth
    elo: integer("elo").notNull().default(STARTING_ELO),
    discColour: text("disc_colour").notNull().default("red"),
    preferredBotId: integer("preferred_bot_id").references(() => bots.id, {
        onDelete: "set null",
    }),
    createdAt: text("created_at")
        .notNull()
        .$defaultFn(() => new Date().toISOString()),
});

export const games = sqliteTable(
    "games",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        botId: integer("bot_id")
            .notNull()
            .references(() => bots.id),
        userMovesFirst: integer("user_moves_first", {
            mode: "boolean",
        }).notNull(),
        status: text("status").notNull().default("ongoing"),
        eloChange: integer("elo_change"),
        startedAt: text("started_at")
            .notNull()
            .$defaultFn(() => new Date().toISOString()),
        endedAt: text("ended_at"),
    },
    (table) => [index("games_user_id_idx").on(table.userId)],
);

export const moves = sqliteTable(
    "moves",
    {
        id: integer("id").primaryKey({ autoIncrement: true }),
        gameId: integer("game_id")
            .notNull()
            .references(() => games.id, { onDelete: "cascade" }),
        moveNumber: integer("move_number").notNull(),
        column: integer("column").notNull(),
    },
    (table) => [
        uniqueIndex("moves_game_id_move_number_unq").on(
            table.gameId,
            table.moveNumber,
        ),
    ],
);
