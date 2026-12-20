import { after } from "next/server";
import { analyticsPath } from "@/lib/analytics-path";
import { reportPerformance } from "@/lib/server-analytics";

// Avoid measuring this endpoint itself. Accept only small, same-origin numeric samples.
export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") !== "same-origin" ||
      request.headers.get("content-type") !== "application/json") {
    return new Response(null, { status: 403 });
  }
  const length = Number(request.headers.get("content-length"));
  if (!(length > 0 && length <= 512)) return new Response(null, { status: 413 });
  const { route, metric, value } = await request.json().catch(() => null) ?? {};
  if (typeof route !== "string" || analyticsPath(route) !== route ||
      (metric !== "CLS" && metric !== "INP" && metric !== "LCP") ||
      !Number.isFinite(value) || value < 0 || value > (metric === "CLS" ? 100 : 3600000)) {
    return new Response(null, { status: 400 });
  }
  after(() => reportPerformance({ route, metric, value }));
  return new Response(null, { status: 204 });
}
