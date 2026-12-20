import { posthogKey } from "./posthog-config";
import { getDb } from "./db";
import { performanceSamples } from "./db/schema";

const environment = process.env.NEXT_PUBLIC_ENV ?? process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development";

type Activity = "public_qr_scan" | "public_qr_redirect" | "public_link_page_view"
  | "public_link_page_click" | "public_link_page_scan";

// Aggregate events only. Never forward the database record, visitor or owner identity.
async function send(event: Activity | "api_request" | "web_vital", properties: Record<string, string | number>) {
  if (!posthogKey) return;
  try {
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";
    const response = await fetch(new URL("/i/v0/e/", host), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(1500),
      body: JSON.stringify({
        api_key: posthogKey, event, distinct_id: "teag.me:server", uuid: crypto.randomUUID(),
        properties: {
          ...properties, app: "teag.me", platform: "web", environment,
          $process_person_profile: false, $geoip_disable: true,
        },
      }),
    });
    if (!response.ok) console.warn("Analytics delivery failed", event, response.status);
  } catch {
    console.warn("Analytics delivery failed", event);
  }
}

export function reportActivity(event: Activity) {
  return send(event, {});
}

type Sample = { route: string; value: number } & (
  | { metric: "LCP" | "INP" | "CLS" }
  | { metric: "api_ms"; method: string; status: number }
);

export async function reportPerformance(sample: Sample) {
  const storage = async () => {
    try {
      await getDb().insert(performanceSamples).values({ ...sample, environment, id: crypto.randomUUID() });
    } catch {
      console.warn("Performance sample storage failed");
    }
  };
  const delivery = sample.metric === "api_ms"
    ? send("api_request", { ...sample, status_group: Math.floor(sample.status / 100) + "xx" })
    : send("web_vital", { ...sample });
  await Promise.all([storage(), delivery]);
}
