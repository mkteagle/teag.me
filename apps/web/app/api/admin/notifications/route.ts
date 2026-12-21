import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { requireAdminUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { adminInbox, testerSignups, users } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await requireAdminUser().catch(() => null);
  if (!admin) return new Response(null, { status: 403 });
  const db = getDb();
  const testers = await db
    .select({ email: testerSignups.email, at: testerSignups.committedAt })
    .from(testerSignups)
    .where(and(isNull(testerSignups.listedAt), isNull(testerSignups.approvedUserId)))
    .orderBy(desc(testerSignups.committedAt));

  // Keep the database timestamp's full precision when acknowledging a batch.
  const [accounts] = await db.select({
    total: sql<number>`count(*)::int`,
    through: sql<string | null>`to_char(max(${users.createdAt}) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
  }).from(users).where(sql`${users.createdAt} > (
    select coalesce(i."signupsSeenAt", u."createdAt") from "User" u
    left join "AdminInbox" i on i."userId" = u.id where u.id = ${admin.id}
  )`);
  return Response.json({ testers, accounts }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  const admin = await requireAdminUser().catch(() => null);
  if (!admin) return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  const db = getDb();
  if (typeof data?.email === "string") {
    await db.update(testerSignups).set({ listedAt: new Date() })
      .where(and(eq(testerSignups.email, data.email), isNull(testerSignups.listedAt)));
  } else if (typeof data?.through === "string" && Number.isFinite(Date.parse(data.through))) {
    await db.insert(adminInbox).values({
      userId: admin.id,
      signupsSeenAt: sql`least(now(), ${data.through}::timestamptz)`,
    }).onConflictDoUpdate({
      target: adminInbox.userId,
      set: { signupsSeenAt: sql`greatest(${adminInbox.signupsSeenAt}, excluded."signupsSeenAt")` },
    });
  } else {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 204 });
}
