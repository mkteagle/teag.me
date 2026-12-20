import { measureApi } from "@/lib/api-performance";
import { NextRequest, NextResponse } from "next/server";

import { requireApiUser } from "@/lib/auth-session";
import {
  clearUserCapturedCodes,
  countUserCapturedCodes,
  createCapturedCodes,
  findExistingCapturedIds,
  listUserCapturedCodes,
} from "@/lib/db/queries";
import { getUserPlan } from "@/lib/plan-enforcement";

const MAX_BATCH_SIZE = 50;
const MAX_URL_LENGTH = 8_192;

type IncomingCapture = {
  clientId?: unknown;
  rawValue?: unknown;
  normalizedUrl?: unknown;
  host?: unknown;
  source?: unknown;
  capturedAt?: unknown;
};

function parseCapture(value: IncomingCapture, userId: string) {
  if (
    typeof value.clientId !== "string" ||
    value.clientId.length < 3 ||
    value.clientId.length > 100 ||
    typeof value.rawValue !== "string" ||
    value.rawValue.length > MAX_URL_LENGTH ||
    typeof value.capturedAt !== "string"
  ) {
    return null;
  }

  let url: URL;
  let capturedAt: Date;
  try {
    url = new URL(value.rawValue);
    capturedAt = new Date(value.capturedAt);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol) || Number.isNaN(capturedAt.getTime())) {
    return null;
  }

  const source = value.source === "photo" || value.source === "web" || value.source === "created" ? value.source : "camera";
  return {
    id: crypto.randomUUID(),
    clientId: value.clientId,
    userId,
    kind: "url",
    rawValue: value.rawValue,
    normalizedUrl: url.toString(),
    host: url.hostname.replace(/^www\./, ""),
    source,
    capturedAt,
  };
}

async function handleGET(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const page = Math.max(1, Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "50", 10) || 50));
    const cursorParam = request.nextUrl.searchParams.get("cursor");
    let cursor: { capturedAt: string; id: string } | null | undefined = cursorParam === null ? undefined : null;
    if (cursorParam) {
      const [timestamp, id, extra] = cursorParam.split("~");
      const capturedAt = new Date(timestamp);
      if (extra !== undefined || !id || !/^[A-Za-z0-9_-]{1,128}$/.test(id) ||
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(timestamp) ||
          !Number.isFinite(capturedAt.getTime()) || capturedAt.toISOString().slice(0, 19) !== timestamp.slice(0, 19)) {
        return NextResponse.json({ error: "Invalid history cursor" }, { status: 400 });
      }
      cursor = { capturedAt: timestamp, id };
    }
    const [result, plan] = await Promise.all([
      listUserCapturedCodes({ userId: user.id, page, limit, cursor }),
      getUserPlan(user.id),
    ]);
    return NextResponse.json({
      ...result,
      plan: plan.plan,
      cloudLimit: plan.limits.maxSyncedCaptures,
      pagination: {
        page,
        limit,
        totalCount: result.totalCount,
        totalPages: Math.ceil(result.totalCount / limit),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Authentication required") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Failed to list captured codes", error);
    return NextResponse.json({ error: "Failed to load history" }, { status: 500 });
  }
}

async function handlePOST(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const body: unknown = await request.json();
    const incoming = Array.isArray(body) ? body : (body as { captures?: unknown })?.captures;
    if (!Array.isArray(incoming) || incoming.length === 0 || incoming.length > MAX_BATCH_SIZE) {
      return NextResponse.json({ error: `Send between 1 and ${MAX_BATCH_SIZE} captures` }, { status: 400 });
    }

    const parsed = incoming
      .map((value) => parseCapture(value as IncomingCapture, user.id))
      .filter((value): value is NonNullable<typeof value> => value !== null);
    if (parsed.length !== incoming.length) {
      return NextResponse.json({ error: "One or more captures are invalid" }, { status: 400 });
    }

    const [plan, currentCount, existing] = await Promise.all([
      getUserPlan(user.id),
      countUserCapturedCodes(user.id),
      findExistingCapturedIds(user.id, parsed.map((capture) => capture.clientId)),
    ]);
    const existingClientIds = new Set(existing.map(({ clientId }) => clientId));
    const newCaptures = parsed.filter((capture) => !existingClientIds.has(capture.clientId));
    const limit = plan.limits.maxSyncedCaptures;
    const remaining = limit === -1 ? newCaptures.length : Math.max(0, limit - currentCount);
    if (remaining === 0 && newCaptures.length > 0) {
      return NextResponse.json({ error: "Cloud history limit reached", code: "LIMIT_REACHED", limit, saved: existing }, { status: 403 });
    }

    const created = await createCapturedCodes(newCaptures.slice(0, remaining));
    return NextResponse.json({
      created,
      saved: [...existing, ...created.map(({ id, clientId }) => ({ id, clientId }))],
      accepted: existingClientIds.size + created.length,
      existing: existingClientIds.size,
      limit,
    }, { status: created.length > 0 ? 201 : 200 });
  } catch (error) {
    if (error instanceof Error && error.message === "Authentication required") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Failed to save captured codes", error);
    return NextResponse.json({ error: "Failed to save history" }, { status: 500 });
  }
}

async function handleDELETE() {
  try {
    const user = await requireApiUser();
    const deleted = await clearUserCapturedCodes(user.id);
    return NextResponse.json({ deleted: deleted.length });
  } catch (error) {
    if (error instanceof Error && error.message === "Authentication required") {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Failed to clear captured codes", error);
    return NextResponse.json({ error: "Failed to clear history" }, { status: 500 });
  }
}

export const GET = measureApi("GET", "/api/captured-codes", handleGET);
export const POST = measureApi("POST", "/api/captured-codes", handlePOST);
export const DELETE = measureApi("DELETE", "/api/captured-codes", handleDELETE);
