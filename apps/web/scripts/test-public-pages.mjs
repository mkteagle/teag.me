// Run against a local production build with a disposable database.
import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "cheerio";

const base = new URL(process.env.TEST_ORIGIN || "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
const origin = "https://teag.me";
const paths = [
  "/", "/scanner", "/docs", "/guides/menu-qr-code", "/privacy", "/terms",
  "/scanner/privacy", "/scanner/terms", "/scanner/delete-account",
];

async function read(path, expected = 200) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, expected, path);
  return response.text();
}

test("robots advertises the sitemap and its canonical pages are linked and indexable", async () => {
  assert.match(await read("/robots.txt"), /^Sitemap: https:\/\/teag\.me\/sitemap\.xml$/m);
  const xml = load(await read("/sitemap.xml"), { xml: true });
  const urls = xml("urlset > url > loc").toArray().map(el => xml(el).text());
  assert.deepEqual(urls.sort(), paths.map(path => origin + path).sort());

  const pages = new Map();
  const titles = new Set();
  for (const path of paths) {
    const $ = load(await read(path));
    pages.set(path, $);
    assert.equal($("main h1").length, 1, path);
    assert.equal($('link[rel="canonical"]').length, 1, path);
    assert.equal($('link[rel="canonical"]').attr("href"), origin + path);
    assert.doesNotMatch($('meta[name=robots]').map((_, el) => $(el).attr("content")).get().join(), /noindex/);
    assert.ok($("title").text() && $('meta[name=description]').attr("content"), path);
    titles.add($("title").text());
    if (path === "/" || path === "/scanner") {
      const graph = JSON.parse($('script[type="application/ld+json"]').text())["@graph"];
      assert.ok(graph.some(item => item["@type"] === (path === "/" ? "SoftwareApplication" : "MobileApplication") && item.url === origin + path));
      if (path === "/") assert.ok(graph.some(item => item["@type"] === "WebSite"));
    }
  }
  assert.equal(titles.size, paths.length);
  const reached = new Set(["/"]);
  for (const path of reached) {
    const $ = pages.get(path);
    $("a[href]").each((_, el) => {
      const url = new URL($(el).attr("href"), origin + path);
      if (url.origin !== origin || !pages.has(url.pathname)) return;
      reached.add(url.pathname);
      if (url.hash) assert.equal(pages.get(url.pathname)(url.hash).length, 1, url.href);
    });
  }
  assert.deepEqual(reached, new Set(paths));
});

test("missing pages return 404 and utility pages opt out of search", async () => {
  for (const path of ["/not-found", "/nonexistent-qr", "/r/nonexistent-qr", "/nonexistent/path"]) {
    const $ = load(await read(path, 404));
    assert.match($('meta[name=robots]').attr("content"), /noindex/);
  }
  for (const path of ["/auth/login", "/test", "/test/closed"]) {
    const $ = load(await read(path));
    assert.match($('meta[name=robots]').attr("content"), /noindex/);
    assert.equal($("main h1").length, 1, path);
  }
  const dashboard = await fetch(new URL("/dashboard", base), { redirect: "manual" });
  assert.equal(dashboard.status, 307);
  assert.equal(new URL(dashboard.headers.get("location"), base).pathname, "/auth/login");
});
