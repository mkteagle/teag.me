import { reportActivity } from "./server-analytics";
import { getMonthlyScanUsage, getScanMonthStart, lockScanUsage } from "./db/qr-cleanup";
import { unexpired } from "./qr-expiration";
import { and, count, desc, eq, gt, gte, inArray } from "drizzle-orm";
import { getDb } from "./db";
import { monthlyScanUsage, playStoreEntitlements, qrCodes, scans, subscriptions, testerSignups, users } from "./db/schema";
import { type PlanId, getPlanLimits } from "./plans";
import { canUseAppStoreEnvironment } from "./app-store-environment";
import { canUsePlayTestPurchase, PLAY_STORE_ACTIVE_STATES } from "./play-store";

export interface UserPlan {
  plan: PlanId;
  limits: ReturnType<typeof getPlanLimits>;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  billingSource: "stripe" | "app_store" | "play_store" | null;
}

export interface UsageCheck {
  allowed: boolean;
  current: number;
  limit: number;
  plan: PlanId;
}

export async function getUserPlan(userId: string, database: Pick<ReturnType<typeof getDb>, "select"> = getDb()): Promise<UserPlan> {
  const [[user], [sub], [playStore], [tester]] = await Promise.all([
    database.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1),
    database.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1),
    database.select({ expiresAt: playStoreEntitlements.expiresAt }).from(playStoreEntitlements)
      .where(and(
        eq(playStoreEntitlements.userId, userId),
        inArray(playStoreEntitlements.status, PLAY_STORE_ACTIVE_STATES),
        gt(playStoreEntitlements.expiresAt, new Date()),
        canUsePlayTestPurchase(userId) ? undefined : eq(playStoreEntitlements.testPurchase, false),
      ))
      .orderBy(desc(playStoreEntitlements.expiresAt)).limit(1),
    database.select({ proUntil: testerSignups.proUntil }).from(testerSignups)
      .where(and(eq(testerSignups.approvedUserId, userId), gt(testerSignups.proUntil, new Date())))
      .limit(1),
  ]);

  // Admins always get Pro — not tied to billing
  const isAdmin = user?.role === "ADMIN";
  const stripeActive = Boolean(
    sub?.stripeSubscriptionId && sub.plan === "PRO" && sub.status === "active"
  );
  const appStoreActive = Boolean(
    sub?.appStoreProductId && canUseAppStoreEnvironment(userId, sub.appStoreEnvironment) &&
      (sub.appStoreStatus === "active" || sub.appStoreStatus === "grace_period") &&
      sub.appStoreExpiresAt &&
      sub.appStoreExpiresAt.getTime() > Date.now()
  );
  const plan: PlanId = isAdmin || stripeActive || appStoreActive || playStore || tester ? "PRO" : "FREE";

  return {
    plan,
    limits: getPlanLimits(plan),
    stripeCustomerId: sub?.stripeCustomerId ?? null,
    stripeSubscriptionId: sub?.stripeSubscriptionId ?? null,
    currentPeriodEnd: appStoreActive ? sub?.appStoreExpiresAt ?? null : playStore?.expiresAt ?? (stripeActive ? sub?.currentPeriodEnd : tester?.proUntil) ?? null,
    billingSource: appStoreActive ? "app_store" : playStore ? "play_store" : stripeActive ? "stripe" : null,
  };
}

export async function checkQrCodeLimit(
  userId: string
): Promise<UsageCheck> {
  const userPlan = await getUserPlan(userId);

  const [{ activeCount }] = await getDb()
    .select({ activeCount: count() })
    .from(qrCodes)
    .where(
      and(unexpired, eq(qrCodes.userId, userId), eq(qrCodes.archived, false))
    );

  return {
    allowed:
      userPlan.limits.maxActiveQrCodes === -1 ||
      Number(activeCount) < userPlan.limits.maxActiveQrCodes,
    current: Number(activeCount),
    limit: userPlan.limits.maxActiveQrCodes,
    plan: userPlan.plan,
  };
}

export async function checkScanLimit(
  userId: string
): Promise<UsageCheck> {
  const userPlan = await getUserPlan(userId);
  const current = await getMonthlyScanUsage(getDb(), userId, getScanMonthStart(new Date()));
  const limit = userPlan.limits.maxScansPerMonth;

  return {
    allowed: current < limit,
    current,
    limit,
    plan: userPlan.plan,
  };
}

type ScanTransaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export async function trackScanWithinQuota(
  userId: string,
  insert: (transaction: ScanTransaction, timestamp: Date) => Promise<boolean>,
) {
  const { limits } = await getUserPlan(userId);

  return getDb().transaction(async (transaction) => {
    await lockScanUsage(transaction, userId);
    const timestamp = new Date();
    const monthStart = getScanMonthStart(timestamp);
    const current = await getMonthlyScanUsage(transaction, userId, monthStart);
    if (current >= limits.maxScansPerMonth || !await insert(transaction, timestamp)) return false;

    await transaction.insert(monthlyScanUsage).values({ userId, monthStart, scanCount: current + 1 })
      .onConflictDoUpdate({
        target: [monthlyScanUsage.userId, monthlyScanUsage.monthStart],
        set: { scanCount: current + 1 },
      });
    return true;
  });
}

export async function createTrackedScan(
  userId: string,
  values: Omit<typeof scans.$inferInsert, "timestamp">
) {
  const recorded = await trackScanWithinQuota(userId, async (transaction, timestamp) => {
    const [code] = await transaction.select({ id: qrCodes.id }).from(qrCodes)
      .where(and(unexpired, eq(qrCodes.id, values.qrCodeId), eq(qrCodes.userId, userId)));
    if (!code) return false;
    const [inserted] = await transaction.insert(scans).values({ ...values, timestamp })
      .onConflictDoNothing({ target: scans.id })
      .returning({ id: scans.id });
    return Boolean(inserted);
  });
  if (recorded) await reportActivity(values.type === "click" ? "public_qr_redirect" : "public_qr_scan");
}

export async function checkFeatureAccess(
  userId: string,
  feature: "logoUpload" | "customDomains" | "csvExport" | "bulkActions"
): Promise<{ allowed: boolean; plan: PlanId }> {
  const userPlan = await getUserPlan(userId);
  return {
    allowed: userPlan.limits[feature],
    plan: userPlan.plan,
  };
}

export function getAnalyticsRetentionDate(plan: PlanId): Date | null {
  const limits = getPlanLimits(plan);
  if (limits.analyticsRetentionDays === -1) return null; // unlimited
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - limits.analyticsRetentionDays);
  return date;
}
