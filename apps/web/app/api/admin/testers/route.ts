import { requireAdminUser } from "@/lib/auth-session";
import { getDb } from "@/lib/db";
import { testerSignups, users } from "@/lib/db/schema";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getUserPlan } from "@/lib/plan-enforcement";

export async function GET() {
  try {
    await requireAdminUser();
  } catch {
    return new Response(null, { status: 403 });
  }
  const rows = await getDb()
    .select()
    .from(testerSignups)
    .orderBy(testerSignups.committedAt);
  return new Response(rows.map((row) => row.email).join("\n"), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/plain",
      "Content-Disposition": "attachment; filename=testers.txt",
    },
  });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  try {
    await requireAdminUser();
  } catch {
    return new Response(null, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const email = String(form?.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!email || form?.get("confirmed") !== "on") {
    return new Response("Confirm participation first.", { status: 400 });
  }
  const db = getDb();
  const [tester] = await db
    .select({ id: users.id })
    .from(testerSignups)
    .innerJoin(users, eq(users.email, testerSignups.email))
    .where(
      and(
        eq(testerSignups.email, email),
        eq(users.emailVerified, true),
        isNull(testerSignups.approvedUserId),
      ),
    );
  if (!tester)
    return new Response(
      "A pending signup and matching verified account are required.",
      { status: 409 },
    );
  if ((await getUserPlan(tester.id)).plan === "PRO") {
    return new Response("Already on Pro. No changes made to billing.", {
      status: 409,
    });
  }
  const [grant] = await db
    .update(testerSignups)
    .set({
      approvedUserId: tester.id,
      proUntil: sql`now() + interval '6 months'`,
    })
    .where(
      and(eq(testerSignups.email, email), isNull(testerSignups.approvedUserId)),
    )
    .returning({ until: testerSignups.proUntil });
  if (!grant) return new Response("Already granted.", { status: 409 });
  return new Response(
    "Tester Pro granted through " +
      grant.until?.toISOString().slice(0, 10) +
      ". Return to the admin dashboard to continue.",
    { headers: { "Cache-Control": "no-store" } },
  );
}
