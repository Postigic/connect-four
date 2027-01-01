import { eq } from "drizzle-orm";
import { db } from "./db/connection.js";
import { judges } from "./db/schema.js";

export function parseUsername(username) {
    if (
        typeof username !== "string" ||
        !/^[a-zA-Z0-9_]{3,20}$/.test(username)
    ) {
        return undefined;
    }

    return username.toLowerCase();
}

export async function findJudge(id) {
    if (!Number.isInteger(id)) {
        return undefined;
    }

    const [judge] = await db.select().from(judges).where(eq(judges.id, id));

    return judge;
}
