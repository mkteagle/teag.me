import { measureApi } from "@/lib/api-performance";
import { NextResponse } from "next/server";

import { getOrCreateStoreAccountToken } from "@/lib/store-account-token";
import { requireApiUser } from "@/lib/auth-session";
import { getUserPlan } from "@/lib/plan-enforcement";
import {
  playStoreBillingEnabled,
  PlayStoreRequestError,
  updatePlayStoreEntitlement,
  validPlayPurchaseToken,
} from "@/lib/play-store";

export const runtime = "nodejs";
const noStore = { headers: { "Cache-Control": "private, no-store" } };

async function handleGET() {
  try {
    const user = await requireApiUser();
    const enabled = playStoreBillingEnabled();
    const [accountToken, plan] = await Promise.all([
      enabled ? getOrCreateStoreAccountToken(user.id) : null,
      getUserPlan(user.id),
    ]);
    return NextResponse.json({ accountToken, plan: plan.plan, billingSource: plan.billingSource }, noStore);
  } catch (error) {
    if (error instanceof Error && error.message === "Authentication required") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Failed to load Google Play entitlement");
    return NextResponse.json({ error: "Could not load your subscription." }, { status: 500 });
  }
}

async function handlePOST(request: Request) {
  try {
    const user = await requireApiUser();
    if (!playStoreBillingEnabled()) {
      return NextResponse.json({ error: "Google Play purchases are unavailable." }, { status: 503 });
    }
    const body = await request.json().catch(() => null) as { purchaseToken?: unknown } | null;
    if (!validPlayPurchaseToken(body?.purchaseToken)) {
      return NextResponse.json({ error: "A Google Play purchase token is required." }, { status: 400 });
    }
    return NextResponse.json(await updatePlayStoreEntitlement(body.purchaseToken, user.id), noStore);
  } catch (error) {
    if (error instanceof Error && error.message === "Authentication required") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof PlayStoreRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to verify Google Play subscription");
    return NextResponse.json({ error: "Could not verify your subscription. Try restoring purchases." }, { status: 503 });
  }
}

export const GET = measureApi("GET", "/api/play-store/entitlement", handleGET);
export const POST = measureApi("POST", "/api/play-store/entitlement", handlePOST);
