import { eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";

// This opaque account identifier is shared by StoreKit and Google Play.
export async function getOrCreateStoreAccountToken(userId: string) {
  const database = getDb();
  const [existing] = await database
    .select({ token: subscriptions.appStoreAccountToken })
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  if (existing?.token) return existing.token;

  const token = crypto.randomUUID();
  const [saved] = await database
    .insert(subscriptions)
    .values({ id: crypto.randomUUID(), userId, appStoreAccountToken: token, plan: "FREE", status: "active" })
    .onConflictDoUpdate({
      target: subscriptions.userId,
      set: { appStoreAccountToken: sql`coalesce(${subscriptions.appStoreAccountToken}, ${token})`, updatedAt: new Date() },
    })
    .returning({ token: subscriptions.appStoreAccountToken });
  if (!saved?.token) throw new Error("Unable to create store account token");
  return saved.token;
}

