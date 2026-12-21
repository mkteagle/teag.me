import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { getDb } from "../lib/db";
import { expireQrCodes, deleteTrackedQrCode } from "../lib/db/qr-cleanup";
import { findQrCodeById, qrPathTaken, listUserQrCodes, updateQrCode } from "../lib/db/queries";
import { expirationISO, localDeadline } from "../components/qr-codes/expiration-field";
import { parseExpiration } from "../lib/qr-expiration";

test("the switch distinguishes disabled, incomplete and scheduled expiration", () => {
  assert.equal(localDeadline(null), null);
  assert.equal(expirationISO(null), null);
  assert.throws(() => expirationISO(""), /future/);
  const future = new Date(2099, 3, 12, 16, 30);
  assert.equal(expirationISO(localDeadline(future)), future.toISOString());
});

test("expiration must be a future UTC instant or explicitly cleared", () => {
  assert.equal(parseExpiration(null), null);
  assert.equal(parseExpiration(undefined), undefined);
  for (const invalid of ["", 0, true, "yesterday", "2020-01-01T00:00:00Z", "2099-02-30T00:00:00Z"]) {
    assert.equal(parseExpiration(invalid), false);
  }
  const future = new Date(Date.now() + 3600000);
  assert.deepEqual(parseExpiration(future.toISOString()), future);
});

// Only run against a disposable local database prepared by test-qr-expiration.sh.
test("expiration blocks reads, retries storage failures and cascades scans", { skip: !process.env.QR_TEST_PORT }, async () => {
  process.env.DATABASE_URL = `postgres://127.0.0.1:${Number(process.env.QR_TEST_PORT)}/qr_expiration_test`;
  getDb();
  const sql = globalThis.__teagmeSql__!;
  try {
    await sql.unsafe(`
      CREATE TABLE "User" (id text PRIMARY KEY);
      INSERT INTO "User" VALUES ('owner');
      CREATE TABLE "QRCode" (id text PRIMARY KEY, "userId" text DEFAULT 'owner', "redirectUrl" text,
        base64 text, "routingUrl" text, "logoUrl" text, "logoSize" integer, archived boolean DEFAULT false,
        "ogTitle" text, "ogDescription" text, "ogImage" text, "createdAt" timestamptz, "updatedAt" timestamptz);
      CREATE TABLE "Scan" (id text, "qrCodeId" text REFERENCES "QRCode" ON DELETE CASCADE,
        timestamp timestamptz DEFAULT now(), country text, device text, "userAgent" text);
      INSERT INTO "QRCode" (id) VALUES ('permanent');
    `);
    for (const file of ["0003_monthly_scan_usage", "0006_qr_expiration"]) {
      await sql.unsafe(await readFile(new URL(`../drizzle/${file}.sql`, import.meta.url), "utf8"));
    }
    await sql`INSERT INTO "QRCode" (id,"expiresAt") VALUES ('expired', now()), ('future', now() + interval '1 day')`;
    await sql`INSERT INTO "Scan" (id,"qrCodeId") VALUES ('scan', 'expired')`;
    assert.equal(await findQrCodeById("expired"), null);
    assert.equal(await updateQrCode("expired", { expiresAt: null }), null);
    assert.equal(await qrPathTaken("expired"), true);
    const list = await listUserQrCodes({ userId: "owner", archived: false, page: 1, limit: 10, scansSince: null });
    assert.equal(list.totalCount, 2);
    assert.equal(await deleteTrackedQrCode(getDb(), async () => assert.fail(), "future", "owner", true), false);
    await assert.rejects(deleteTrackedQrCode(getDb(), async () => { throw new Error("offline"); }, "expired", "owner", true), /offline/);
    assert.equal((await sql`SELECT * FROM "Scan"`).length, 1);
    const removed: string[] = [];
    await expireQrCodes(getDb(), async (keys) => { removed.push(...keys); });
    await expireQrCodes(getDb(), async () => assert.fail());
    assert.deepEqual(removed, ["qr-codes/expired.jpg", "logos/expired-logo.png"]);
    assert.equal((await sql`SELECT * FROM "Scan"`).length, 0);
    assert.equal((await sql`SELECT * FROM "QRCode"`).length, 2);
    assert.equal((await sql`SELECT * FROM "MonthlyScanUsage"`)[0].scanCount, 1);
    assert.equal(await qrPathTaken("expired"), true);
    assert.ok(await findQrCodeById("permanent"));
    assert.ok(await findQrCodeById("future"));
  } finally {
    await sql.end();
  }
});
