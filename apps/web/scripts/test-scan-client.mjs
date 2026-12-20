import assert from "node:assert/strict";
import { requestClient, scanClient } from "../lib/utils/scan-client.ts";

const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const desktop = { device: "desktop", browser: "Chrome" };
assert.deepEqual(requestClient(chrome, new Headers()), desktop);
assert.deepEqual(scanClient({ userAgent: chrome, device: "unknown", browser: "unknown" }), desktop);
assert.deepEqual(requestClient(safari, new Headers()), { device: "mobile", browser: "Mobile Safari" });
assert.deepEqual(requestClient("unknown", new Headers({
  "sec-ch-ua": '"Chromium";v="131", "Microsoft Edge";v="131"',
  "sec-ch-ua-mobile": "?1",
})), { device: "mobile", browser: "Microsoft Edge" });
assert.deepEqual(requestClient("unknown", new Headers()), { device: null, browser: null });
assert.equal(scanClient({ userAgent: "Twitterbot/1.0" }).device, "Bot");
