import { getWorkspaceAnalytics } from "../lib/activity-analytics";
import { getAnalyticsForQrCode, listUserQrCodes } from "../lib/db/queries";
import { clickDetails } from "../lib/link-pages/click-details";
import { getWorkspaceActivity } from "../lib/link-pages/activity";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { getDb } from "../lib/db";
import { createTrackedScan } from "../lib/plan-enforcement";
import { recordLinkPageEvent } from "../lib/link-pages/store";
import { reportPerformance } from "../lib/server-analytics";

const agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 private-agent";
const headers = { "user-agent": agent, "x-vercel-ip-city": "New%20York" };

test("privacy signals suppress link click metadata", () => {
  for (const signal of ["dnt", "sec-gpc"]) {
    assert.deepEqual(clickDetails(new Headers({ ...headers, [signal]: "1" })), {});
  }
});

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
    await recordLinkPageEvent(page, "view");
    await recordLinkPageEvent(page, "click", { blockTitle: "private-title", ...clickDetails(new Headers(headers)) });
    await recordLinkPageEvent(page, "scan");
    const [click] = await sql`SELECT "userAgent", device, browser FROM "LinkPageEvent" WHERE type = 'click'`;
    assert.equal(click.userAgent, agent);
    assert.equal(click.device, "desktop");
    assert.equal(click.browser, "Chrome");
    const history = await getWorkspaceActivity(page.userId, null, "link-pages", page.id);
    const opened = history.find(item => item.action === "Link opened");
    assert.equal(opened?.device, "desktop");
    assert.equal(opened?.browser, "Chrome");
    assert.equal(opened?.location, "New York");
    assert.ok(!JSON.stringify(history).includes(agent));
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
    // Simulate records saved before device parsing and before link pages stored agents.
    await sql`INSERT INTO "Scan" (id,"qrCodeId",ip,"userAgent",type) VALUES
      ('preview','private-code','','facebookexternalhit/1.1','click'),
      ('social','private-code','','Mozilla/5.0 [FBAN/FBIOS]','click')`;
    await sql`INSERT INTO "LinkPageEvent" (id,"pageId",type,"userAgent") VALUES
      ('crawler','private-page','click','Mozilla/5.0 (compatible; Googlebot/2.1)'),
      ('legacy','private-page','click',null)`;
    const dates = { days: 2, now: new Date(Date.now() + 1000), since: new Date(Date.now() - 86400000) };
    const report = await getWorkspaceAnalytics(page.userId, dates, "all");
    assert.equal(report.automated, 2);
    assert.equal(report.totals.codeOpens, 2);
    assert.equal(report.totals.pageClicks, 2);
    assert.deepEqual(report.ranked.map(item => item.total), [4, 3]);
    assert.equal((await getWorkspaceAnalytics(page.userId, dates, "link-pages", page.id)).automated, 1);
    const activity = await getWorkspaceActivity(page.userId, null, "all");
    assert.equal(activity.length, 7);
    assert.ok(!activity.some(item => ["preview", "crawler"].includes(item.id)));
    const analytics = await getAnalyticsForQrCode("private-code", page.userId, null);
    assert.deepEqual(analytics?.scans.filter(row => row.automated).map(row => row.id), ["preview"]);
    const list = await listUserQrCodes({ userId: page.userId, archived: false, page: 1, limit: 10, scansSince: null });
    assert.equal(list.qrCodes[0].scans.length, 3);
  } finally {
    await sql.end();
  }
});
