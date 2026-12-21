import { count, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { testerSignups } from "./db/schema";

export const capacity = 30;

export async function remainingSeats() {
  const [row] = await getDb().select({ total: count() }).from(testerSignups);
  return Math.max(0, capacity - row.total);
}

export function reserveSeat(email: string, source: string) {
  return getDb().transaction(async (tx) => {
    // Serialize reservations across workers, including the final seat.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('teag.android.testers'))`,
    );
    const [row] = await tx.select({ total: count() }).from(testerSignups);
    if (row.total >= capacity) return false;
    const [existing] = await tx
      .select()
      .from(testerSignups)
      .where(eq(testerSignups.email, email));
    if (existing) return "existing" as const;
    await tx.insert(testerSignups).values({ email, source });
    return "created" as const;
  });
}
