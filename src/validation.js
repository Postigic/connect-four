import { eq } from "drizzle-orm";
import { db } from "./db/connection.js";
import { bots } from "./db/schema.js";

export function parseUsername(username) {
    if (
        typeof username !== "string" ||
        !/^[a-zA-Z0-9_]{3,20}$/.test(username)
    ) {
        return undefined;
    }

    return username.toLowerCase();
}

export async function findBot(id) {
    if (!Number.isInteger(id)) {
        return undefined;
    }

    const [bot] = await db.select().from(bots).where(eq(bots.id, id));

    return bot;
}
