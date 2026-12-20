import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { getDb } from "../lib/db";
import { createTrackedScan } from "../lib/plan-enforcement";
import { recordLinkPageEvent } from "../lib/link-pages/store";
import { reportPerformance } from "../lib/server-analytics";

test("only committed activity is mirrored and delivery failure preserves measurements", {
  skip: !process.env.ANALYTICS_TEST_PORT,
}, async t => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.host, "127.0.0.1:" + Number(process.env.ANALYTICS_TEST_PORT));
  assert.equal(url.pathname, "/analytics_test");
  const events: string[] = [];
  const payloads: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: URL, options: RequestInit) => {
    const payload = String(options.body);
    payloads.push(payload);
    events.push(JSON.parse(payload).event);
    if (events.length >= 7) throw new Error("offline");
    return new Response("ok");
  });
  getDb();
  const sql = globalThis.__teagmeSql__!;
  try {
    await sql`DROP TABLE "PerformanceSample"`;
    await sql.unsafe(await readFile("drizzle/0008_performance_samples.sql", "utf8"));
    await sql`INSERT INTO "User" (id,email) VALUES ('private-owner','test@example.org')`;
    await sql`INSERT INTO "QRCode" (id,"userId","redirectUrl",base64,"routingUrl")
      VALUES ('private-code','private-owner','private-url','','')`;
    await sql`INSERT INTO "LinkPage" (id,"userId",slug,draft) VALUES ('private-page','private-owner','private-slug','{}')`;
    const scan = { id: "a", qrCodeId: "private-code", ip: "private-ip", userAgent: "private-agent", type: "scan" };
    await createTrackedScan("private-owner", scan);
    await createTrackedScan("private-owner", scan);
    await createTrackedScan("private-owner", { ...scan, id: "b", type: "click" });
    const page = { id: "private-page", userId: "private-owner" };
    for (const type of ["view", "click", "scan"] as const) await recordLinkPageEvent(page, type, { blockTitle: "private-title" });
    await sql`UPDATE "MonthlyScanUsage" SET "scanCount" = 9999999`;
    await recordLinkPageEvent(page, "scan");
    await createTrackedScan("private-owner", { ...scan, id: "c" });
    await reportPerformance({ route: "/", metric: "LCP", value: 992.1 });
    await reportPerformance({ route: "/api/plan", metric: "api_ms", method: "GET", status: 503, value: 80 });
    assert.deepEqual(events, ["public_qr_scan", "public_qr_redirect", "public_link_page_view",
      "public_link_page_click", "public_link_page_scan", "web_vital", "api_request"]);
    assert.doesNotMatch(payloads.join(""), /private-/);
    assert.equal(JSON.parse(payloads[6]).properties.status_group, "5xx");
    assert.equal((await sql`SELECT * FROM "Scan"`).length, 2);
    assert.equal((await sql`SELECT * FROM "LinkPageEvent"`).length, 3);
    assert.equal((await sql`SELECT * FROM "PerformanceSample"`).length, 2);
  } finally {
    await sql.end();
  }
});
