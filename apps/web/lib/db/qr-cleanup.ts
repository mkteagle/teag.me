import { and, asc, count, eq, gte, lte, sql } from "drizzle-orm";
import type { getDb } from "./index";
import { monthlyScanUsage, qrCodes, retiredQrPaths, scans, users } from "./schema";
import { pathDigest } from "../qr-expiration";

type Database = ReturnType<typeof getDb>;
type DeleteAssets = (keys: string[]) => Promise<void>;

export function getScanMonthStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export async function getMonthlyScanUsage(
  database: Pick<Database, "select">,
  userId: string,
  monthStart: Date
) {
  const storedUsage = database
    .select({ count: monthlyScanUsage.scanCount })
    .from(monthlyScanUsage)
    .where(and(eq(monthlyScanUsage.userId, userId), eq(monthlyScanUsage.monthStart, monthStart)));
  // Existing months have scan rows before their first usage counter is written.
  const existingScans = database
    .select({ count: count() })
    .from(scans)
    .innerJoin(qrCodes, eq(scans.qrCodeId, qrCodes.id))
    .where(and(eq(qrCodes.userId, userId), gte(scans.timestamp, monthStart)));
  const [usage] = await database
    .select({ count: sql<number>`coalesce((${storedUsage}), (${existingScans}))`.mapWith(Number) })
    .from(users)
    .where(eq(users.id, userId));

  return usage?.count ?? 0;
}

export async function lockScanUsage(database: Pick<Database, "execute">, userId: string) {
  // Scan creation and code deletion share the per-owner lock.
  await database.execute(sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`);
}

export async function deleteTrackedQrCode(
  database: Database,
  deleteAssets: DeleteAssets,
  id: string,
  userId: string,
  expiredOnly = false,
) {
  return database.transaction(async (transaction) => {
    await lockScanUsage(transaction, userId);
    const [code] = await transaction.select({ expiresAt: qrCodes.expiresAt }).from(qrCodes)
      .where(and(eq(qrCodes.id, id), eq(qrCodes.userId, userId),
        expiredOnly ? lte(qrCodes.expiresAt, sql`now()`) : undefined))
      .for("update");
    if (!code) return false;

    // Keep the row reserved until both objects are gone. Retrying a missing key is safe.
    await deleteAssets([`qr-codes/${id}.jpg`, `logos/${id}-logo.png`]);
    if (code.expiresAt) {
      await transaction.insert(retiredQrPaths).values({ digest: pathDigest(id) }).onConflictDoNothing();
    }
    const monthStart = getScanMonthStart(new Date());
    const scanCount = await getMonthlyScanUsage(transaction, userId, monthStart);
    const [deleted] = await transaction.delete(qrCodes)
      .where(and(eq(qrCodes.id, id), eq(qrCodes.userId, userId)))
      .returning({ id: qrCodes.id });

    // Preserve the current month's quota after the scan rows cascade away.
    if (deleted && scanCount > 0) {
      await transaction.insert(monthlyScanUsage).values({ userId, monthStart, scanCount })
        .onConflictDoNothing();
    }
    return Boolean(deleted);
  });
}

export async function expireQrCodes(database: Database, deleteAssets: DeleteAssets) {
  const due = await database.select({ id: qrCodes.id, userId: qrCodes.userId })
    .from(qrCodes).where(lte(qrCodes.expiresAt, sql`now()`))
    .orderBy(asc(qrCodes.expiresAt), asc(qrCodes.id)).limit(40);
  let failed = 0;
  for (const code of due) {
    try {
      await deleteTrackedQrCode(database, deleteAssets, code.id, code.userId, true);
    } catch (error) {
      failed++;
      console.error("QR cleanup failed", error);
    }
  }
  if (failed) throw new Error(`Failed to clean up ${failed} expired QR codes`);
}
