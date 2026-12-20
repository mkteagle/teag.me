import { measureApi } from "@/lib/api-performance";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth-session";
import { parseChallenge } from "@/lib/android-challenge";
import { sendChallenge } from "@/lib/scanner-push";

async function handlePOST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }
  const challenge = parseChallenge(await request.json().catch(() => null));
  if (!challenge) return NextResponse.json({ error: "Check all four fields." }, { status: 400 });
  try {
    const messageId = await sendChallenge(challenge);
    return NextResponse.json({ messageId });
  } catch {
    return NextResponse.json({ error: "Could not confirm delivery to Firebase. Check before retrying." }, { status: 502 });
  }
}

export const POST = measureApi("POST", "/api/admin/android", handlePOST);
