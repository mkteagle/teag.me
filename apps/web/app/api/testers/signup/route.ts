import { notifyOwner } from "@/lib/owner-email";
import { NextResponse } from "next/server";
import { remainingSeats, reserveSeat } from "@/lib/testers";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    return NextResponse.json({ seats: await remainingSeats() }, { headers });
  } catch {
    return new NextResponse(null, { status: 503, headers });
  }
}

// Simple per-IP rate limit (5 requests / hour) using an in-memory Map.
// LIMITATION: this lives in module scope on a single Vercel function
// instance, so it doesn't survive cold starts and doesn't share state
// across regions. Good enough for v1 — if abuse escalates beyond
// per-instance bursts we'll graduate to a KV/Redis-backed limiter.
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 5;
const rateLimit = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  // Vercel sets x-forwarded-for; fall back to the connecting IP header
  // they expose, then to a constant so the limiter still works in dev.
  const xff = request.headers.get("x-forwarded-for") ?? "";
  const first = xff.split(",")[0]?.trim();
  if (first) return first;
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  return "anon";
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (rateLimit.size >= 5000) {
    for (const [key, item] of rateLimit)
      if (item.resetAt <= now) rateLimit.delete(key);
    if (rateLimit.size >= 5000) return false;
  }
  const entry = rateLimit.get(ip);
  if (!entry || entry.resetAt < now) {
    rateLimit.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX) return false;
  entry.count += 1;
  return true;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new NextResponse(null, { status: 415 });
  const ip = getClientIp(request);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { ok: false, reason: "too many requests" },
      { status: 429 },
    );
  }

  let body: {
    email?: unknown;
    committed?: unknown;
    source?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, reason: "invalid json" },
      { status: 400 },
    );
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (email.length > 254 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) {
    return NextResponse.json(
      { ok: false, reason: "valid email required" },
      { status: 400 },
    );
  }

  if (body.committed !== true) {
    return NextResponse.json(
      { ok: false, reason: "Confirm the testing commitment." },
      { status: 400 },
    );
  }
  try {
    const source =
      body.source === "linkedin" || body.source === "facebook"
        ? body.source
        : "direct";
    const result = await reserveSeat(email.toLowerCase(), source);
    if (!result) {
      return NextResponse.json({ ok: false }, { status: 409 });
    }
    if (result === "created") await notifyOwner("tester", email.toLowerCase());
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
