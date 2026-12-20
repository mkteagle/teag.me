import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { automatedCode, regularCode } from "./automated-traffic";
import { getDb } from "./index";
import { pathDigest, unexpired } from "../qr-expiration";
import { retiredQrPaths, capturedCodes, qrCodes, scans, users } from "./schema";

type ScanPreview = {
  id: string;
  timestamp: Date;
  country: string | null;
};

type ScanDetail = {
  id: string;
  timestamp: Date;
  country: string | null;
  city: string | null;
  region: string | null;
  userAgent?: string;
  ip?: string;
};

function groupScans<T extends { qrCodeId: string }>(
  rows: T[]
): Record<string, Omit<T, "qrCodeId">[]> {
  return rows.reduce<Record<string, Omit<T, "qrCodeId">[]>>((acc, row) => {
    const { qrCodeId, ...scan } = row;
    acc[qrCodeId] ??= [];
    acc[qrCodeId].push(scan);
    return acc;
  }, {});
}

export async function qrPathTaken(id: string) {
  // Include expired rows awaiting storage cleanup, even though they cannot resolve.
  const db = getDb();
  const [existing] = await db.select({ id: qrCodes.id }).from(qrCodes).where(eq(qrCodes.id, id));
  if (existing) return true;
  const [retired] = await db.select().from(retiredQrPaths).where(eq(retiredQrPaths.digest, pathDigest(id)));
  return Boolean(retired);
}

export async function findQrCodeById(id: string) {
  const [qrCode] = await getDb()
    .select()
    .from(qrCodes)
    .where(and(unexpired, eq(qrCodes.id, id)))
    .limit(1);

  return qrCode ?? null;
}

export async function findUserById(id: string) {
  const [user] = await getDb()
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  return user ?? null;
}

export async function findUserRole(id: string) {
  const [user] = await getDb()
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  return user?.role ?? null;
}

export async function upsertUser(userData: {
  id: string;
  email: string;
  name?: string | null;
}) {
  const [user] = await getDb()
    .insert(users)
    .values({
      id: userData.id,
      email: userData.email,
      name: userData.name ?? null,
    })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        email: userData.email,
        name: userData.name ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();

  return user;
}

export async function createQrCode(values: typeof qrCodes.$inferInsert) {
  const [qrCode] = await getDb().insert(qrCodes).values(values).returning();
  return qrCode;
}

export async function updateQrCode(
  id: string,
  values: Partial<typeof qrCodes.$inferInsert>
) {
  const [qrCode] = await getDb()
    .update(qrCodes)
    .set({
      ...values,
      updatedAt: new Date(),
    })
    .where(and(unexpired, eq(qrCodes.id, id)))
    .returning();

  return qrCode ?? null;
}

export async function getAnalyticsForQrCode(id: string, userId: string, since: Date | null) {
  const qrCode = await findQrCodeById(id);
  if (!qrCode || qrCode.userId !== userId) return null;

  const qrScans = await getDb()
    .select({
      id: scans.id,
      timestamp: scans.timestamp,
      country: scans.country,
      city: scans.city,
      region: scans.region,
      type: scans.type,
      source: scans.source,
      medium: scans.medium,
      automated: automatedCode,
      device: scans.device,
      browser: scans.browser,
      userAgent: scans.userAgent,
      ip: scans.ip,
    })
    .from(scans)
    .where(and(eq(scans.qrCodeId, id), since ? gte(scans.timestamp, since) : undefined))
    .orderBy(asc(scans.timestamp));

  return {
    ...qrCode,
    scans: qrScans,
  };
}

export async function getOwnedQrCodeAnalytics(id: string, userId: string, since: Date | null) {
  const [qrCode] = await getDb()
    .select()
    .from(qrCodes)
    .where(and(unexpired, eq(qrCodes.id, id), eq(qrCodes.userId, userId)))
    .limit(1);

  if (!qrCode) return null;

  const qrScans = await getDb()
    .select()
    .from(scans)
    .where(and(regularCode, eq(scans.qrCodeId, id), since ? gte(scans.timestamp, since) : undefined))
    .orderBy(desc(scans.timestamp));

  return {
    ...qrCode,
    scans: qrScans,
  };
}

export async function listUserQrCodes(options: {
  userId: string;
  archived: boolean;
  page: number;
  limit: number;
  scansSince: Date | null;
}) {
  const { userId, archived, page, limit, scansSince } = options;
  const skip = (page - 1) * limit;
  const whereClause = and(
    unexpired,
    eq(qrCodes.userId, userId),
    eq(qrCodes.archived, archived)
  );

  const database = getDb();
  const [{ totalCount }] = await database
    .select({ totalCount: count() })
    .from(qrCodes)
    .where(whereClause);

  const rows = await database
    .select({
      id: qrCodes.id,
      redirectUrl: qrCodes.redirectUrl,
      base64: qrCodes.base64,
      expiresAt: qrCodes.expiresAt,
      routingUrl: qrCodes.routingUrl,
      logoUrl: qrCodes.logoUrl,
      logoSize: qrCodes.logoSize,
      ogTitle: qrCodes.ogTitle,
      createdAt: qrCodes.createdAt,
      archived: qrCodes.archived,
    })
    .from(qrCodes)
    .where(whereClause)
    .orderBy(desc(qrCodes.createdAt), asc(qrCodes.id))
    .limit(limit)
    .offset(skip);

  const qrCodeIds = rows.map((row) => row.id);
  const scanRows: (ScanPreview & { qrCodeId: string })[] =
    qrCodeIds.length === 0
      ? []
      : await database
          .select({
            id: scans.id,
            qrCodeId: scans.qrCodeId,
            timestamp: scans.timestamp,
            country: scans.country,
          })
          .from(scans)
          .where(and(regularCode, inArray(scans.qrCodeId, qrCodeIds), scansSince ? gte(scans.timestamp, scansSince) : undefined))
          .orderBy(desc(scans.timestamp));

  const scansByQrCode = groupScans(scanRows);

  return {
    qrCodes: rows.map((row) => ({
      ...row,
      scans: scansByQrCode[row.id] ?? [],
    })),
    totalCount: Number(totalCount),
  };
}

export async function listAdminQrCodes(options: {
  archived: boolean;
  page: number;
  limit: number;
}) {
  const { archived, page, limit } = options;
  const skip = (page - 1) * limit;
  const whereClause = and(unexpired, eq(qrCodes.archived, archived));

  const database = getDb();
  const [{ totalCount }] = await database
    .select({ totalCount: count() })
    .from(qrCodes)
    .where(whereClause);

  const rows = await database
    .select({
      id: qrCodes.id,
      redirectUrl: qrCodes.redirectUrl,
      base64: qrCodes.base64,
      expiresAt: qrCodes.expiresAt,
      routingUrl: qrCodes.routingUrl,
      logoUrl: qrCodes.logoUrl,
      logoSize: qrCodes.logoSize,
      createdAt: qrCodes.createdAt,
      userId: qrCodes.userId,
      archived: qrCodes.archived,
      userName: users.name,
      userEmail: users.email,
    })
    .from(qrCodes)
    .leftJoin(users, eq(qrCodes.userId, users.id))
    .where(whereClause)
    .orderBy(desc(qrCodes.createdAt), asc(qrCodes.id))
    .limit(limit)
    .offset(skip);

  const qrCodeIds = rows.map((row) => row.id);
  const scanRows: (ScanDetail & { qrCodeId: string })[] =
    qrCodeIds.length === 0
      ? []
      : await database
          .select({
            id: scans.id,
            qrCodeId: scans.qrCodeId,
            timestamp: scans.timestamp,
            country: scans.country,
            city: scans.city,
            region: scans.region,
          })
          .from(scans)
          .where(and(regularCode, inArray(scans.qrCodeId, qrCodeIds)))
          .orderBy(desc(scans.timestamp));

  const scansByQrCode = groupScans(scanRows);

  return {
    qrCodes: rows.map((row) => ({
      id: row.id,
      redirectUrl: row.redirectUrl,
      base64: row.base64,
      expiresAt: row.expiresAt,
      routingUrl: row.routingUrl,
      logoUrl: row.logoUrl,
      logoSize: row.logoSize,
      createdAt: row.createdAt,
      userId: row.userId,
      archived: row.archived,
      user: {
        name: row.userName,
        email: row.userEmail,
      },
      scans: scansByQrCode[row.id] ?? [],
    })),
    totalCount: Number(totalCount),
  };
}

export async function countUserCapturedCodes(userId: string) {
  const [{ totalCount }] = await getDb()
    .select({ totalCount: count() })
    .from(capturedCodes)
    .where(eq(capturedCodes.userId, userId));
  return Number(totalCount);
}

export async function findExistingCapturedIds(
  userId: string,
  clientIds: string[]
) {
  if (clientIds.length === 0) return [];
  return getDb()
    .select({ clientId: capturedCodes.clientId, id: capturedCodes.id })
    .from(capturedCodes)
    .where(
      and(
        eq(capturedCodes.userId, userId),
        inArray(capturedCodes.clientId, clientIds)
      )
    );
}

export async function createCapturedCodes(
  values: (typeof capturedCodes.$inferInsert)[]
) {
  if (values.length === 0) return [];
  return getDb()
    .insert(capturedCodes)
    .values(values)
    .onConflictDoNothing({
      target: [capturedCodes.userId, capturedCodes.clientId],
    })
    .returning();
}

export async function listUserCapturedCodes(options: {
  userId: string;
  page: number;
  limit: number;
  cursor?: { capturedAt: string; id: string } | null;
}) {
  const { userId, page, limit, cursor } = options;
  const database = getDb();
  const [{ totalCount }] = await database
    .select({ totalCount: count() })
    .from(capturedCodes)
    .where(eq(capturedCodes.userId, userId));

  const timestamp = cursor ? sql`${cursor.capturedAt}::timestamptz` : null;
  const rows = await database
    .select({
      ...getTableColumns(capturedCodes),
      // Keep PostgreSQL's timestamp precision across pages.
      cursorTimestamp: sql<string>`to_char(${capturedCodes.capturedAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(capturedCodes)
    .where(and(eq(capturedCodes.userId, userId), cursor && timestamp ? or(
      lt(capturedCodes.capturedAt, timestamp),
      and(eq(capturedCodes.capturedAt, timestamp), lt(capturedCodes.id, cursor.id)),
    ) : undefined))
    .orderBy(desc(capturedCodes.capturedAt), desc(capturedCodes.id))
    .limit(cursor === undefined ? limit : limit + 1)
    .offset(cursor === undefined ? (page - 1) * limit : 0);

  const last = rows.length > limit ? rows[limit - 1] : null;
  return {
    capturedCodes: rows.slice(0, limit).map(({ cursorTimestamp: _, ...row }) => row),
    totalCount: Number(totalCount),
    nextCursor: last ? `${last.cursorTimestamp}~${last.id}` : null,
  };
}

export async function deleteUserCapturedCode(id: string, userId: string) {
  const [deleted] = await getDb()
    .delete(capturedCodes)
    .where(and(eq(capturedCodes.id, id), eq(capturedCodes.userId, userId)))
    .returning({ id: capturedCodes.id });
  return deleted ?? null;
}

export async function clearUserCapturedCodes(userId: string) {
  return getDb()
    .delete(capturedCodes)
    .where(eq(capturedCodes.userId, userId))
    .returning({ id: capturedCodes.id });
}
