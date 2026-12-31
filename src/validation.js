import { eq } from "drizzle-orm";
import { db } from "./db/connection.js";
import { bosses } from "./db/schema.js";

export function parseUsername(username) {
    if (
        typeof username !== "string" ||
        !/^[a-zA-Z0-9_]{3,20}$/.test(username)
    ) {
        return undefined;
    }

    return username.toLowerCase();
}

export async function findBoss(id) {
    if (!Number.isInteger(id)) {
        return undefined;
    }

    const [boss] = await db.select().from(bosses).where(eq(bosses.id, id));

    return boss;
}
