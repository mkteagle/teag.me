import { measureApi } from "@/lib/api-performance";
import {
  PLAY_STORE_PACKAGE,
  PlayStoreRequestError,
  updatePlayStoreEntitlement,
  validPlayPurchaseToken,
  verifyPlayPush,
} from "@/lib/play-store";

export const runtime = "nodejs";

async function handlePOST(request: Request) {
  try {
    if (!await verifyPlayPush(request)) return new Response(null, { status: 401 });

    const envelope = await request.json().catch(() => null) as { message?: { data?: unknown } } | null;
    const data = envelope?.message?.data;
    if (typeof data !== "string" || data.length > 32_768) return new Response(null, { status: 204 });

    let notice: { packageName?: string; subscriptionNotification?: { purchaseToken?: unknown } } | null;
    try {
      notice = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    } catch {
      return new Response(null, { status: 204 });
    }
    const token = notice?.subscriptionNotification?.purchaseToken;
    if (notice?.packageName === PLAY_STORE_PACKAGE && validPlayPurchaseToken(token)) {
      await updatePlayStoreEntitlement(token);
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof PlayStoreRequestError) return new Response(null, { status: 204 });
    console.error("Failed to process Google Play notification");
    return new Response(null, { status: 503 });
  }
}

export const POST = measureApi("POST", "/api/play-store/notifications", handlePOST);
