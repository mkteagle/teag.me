# teag.me website audit · 21 December 2026

## Implementation and verification · 21 December 2026

The findings below describe the production baseline before these local changes. The web checkout now contains the following fixes.

- Published routes in the build include an XML sitemap, canonical metadata, product schema, a restaurant menu guide, revised homepage and scanner copy, and expanded docs. The sitemap contains nine canonical pages. The home and scanner pages include free and monthly Pro offers. The workspace example remains labeled as an example.
- Missing and expired QR URLs return HTTP 404. Both short-link formats preserved destination parameters and continued redirecting at the Free scan cap in local PostgreSQL tests. A published link page returned 200. Anonymous dashboard requests still redirect to login. Login, protected layouts and test pages opt out of indexing.
- The local production build passed automated axe checks on 13 pages at 375px. No document overflow appeared at widths of 320, 375, 768 or 1440px. The login page no longer waits for a fade-in to display content. The monospace font no longer requests a global preload.
- Browser checks followed the homepage creation CTA to login and submitted the tester form against a disposable local database. A simulated sign-in confirmed that the completion event fires once and skips failed attempts. The PostHog query in [website-funnel.sql](../apps/web/scripts/website-funnel.sql) ran against production. Its sign-in step depends on the new event and cannot be interpreted until it ships. It measures the sign-in path only. The site still strips raw campaign and referral data.
- Node and Vercel builds passed. With a local server and disposable database, run `TEST_ORIGIN=http://localhost:3000 node --test scripts/test-public-pages.mjs` from apps/web to check the sitemap, metadata, links, schema, redirects and errors.

**Release checks still open.** Verify the deployment before submitting https://teag.me/sitemap.xml to Search Console. Reinspect the dashboard, login, docs and menu guide after crawling. Compare rankings and real-user performance when sufficient data exists. Live OAuth, provider email delivery and native mobile builds were outside the local browser tests. Add a customer story when an approved example is available.

## Original production findings

**Fix missing URLs first.** A nonexistent short link and the sitemap both end on an indexable page that returns HTTP 200. The biggest copy opportunity is already on the homepage, buried under “Track”. Lead with changing a printed QR code’s destination without reprinting.

## 1. Search visibility and ranking preservation

| Priority | Production evidence | Change and acceptance test |
|---|---|---|
| High | /sitemap.xml returns 307 to /not-found. /robots.txt allows ad files and has no sitemap declaration. No blanket crawl block observed. | Serve XML with 200 and advertise its absolute URL in robots.txt. Include /, /scanner, /docs and intentional public content. Exclude redirects, test campaigns, account routes and private URLs. Check every entry returns 200 and is indexable. |
| High | A fabricated single-segment URL also ends on /not-found with 200 and index, follow. The catch-all in apps/web/app/(public)/[id]/page.tsx redirects missing records there. | Render a true 404 at the requested URL. Check the HTTP status on production after streaming, including /not-found itself. Regression-test a known valid QR and a published link page with query parameters before rollout. |
| High | /auth/login allows indexing. Login, /privacy, /terms and /not-found inherit the homepage title. /test correctly emits noindex, nofollow. | Give legal pages distinct titles and descriptions. Set noindex on login and utility/error views. Keep crawlers able to read those directives. |
| Medium | None of 11 sampled pages had a canonical or JSON-LD. Social preview PNG and manifest returned 200. | Use absolute self-canonicals on indexable pages. Check parameter variants resolve to the clean page. Describe the site with WebSite and the two apps separately with SoftwareApplication and MobileApplication. Match offers to visible platform prices and omit unverified reviews. Validate rendered markup. |
| Preserve | HTTP and www root requests both returned 308 to https://teag.me/. /dashboard and /generate led anonymous visitors to login. | Keep those behaviors. Check proposed paths against issued short IDs before reserving them. Use permanent one-hop redirects for moved content and retain editable redirects for customer QR codes. |

**Search Console ownership verified on 21 December 2026.** Google accepted the Vercel DNS TXT record for the [domain property](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Ateag.me). Retain the record. GSC Wizard list_sites confirmed active, readable owner access. Google is processing reports. GSC Wizard get_site_summary returned zero clicks and impressions for 21 November through 18 December 2026. Treat those figures as pending until processing finishes. Before moving URLs, compare the last 90 days with the preceding 90 by query and page, split branded and nonbranded traffic, and save clicks, impressions, CTR and position. Review Pages exclusions and Google-selected canonicals. Recheck top landing pages and redirects after launch and compare at 7 and 28 days.

### What Google has indexed

**The dashboard is indexed.** Google selected /dashboard as the canonical for /auth/login. The last reported dashboard crawl was November 17. Today an anonymous request redirects to login. Indexing alone does not show that private data was exposed. Keep authentication in place, add noindex to login and to authenticated workspace HTML, and inspect both URLs again after Google recrawls them. Keep the homepage and scanner URLs stable.

GSC Wizard bulk_inspect_urls on 21 December 2026 returned these Google index snapshots. Dates are UTC. A dash indicates no returned date or Google canonical.

| Path | Google coverage | Last crawl | Google canonical |
|---|---|---|---|
| / | Submitted and indexed | 2026-11-30 | / |
| /scanner | Submitted and indexed | 2026-11-21 | /scanner |
| /docs | Crawled - currently not indexed | 2026-11-30 | — |
| /auth/login | Duplicate without user-selected canonical | 2026-11-17 | /dashboard |
| /not-found | URL is unknown to Google | — | — |
| /test | URL is unknown to Google | — | — |
| /privacy | Submitted and indexed | 2026-12-21 | /privacy |
| /terms | Submitted and indexed | 2026-11-07 | /terms |
| /dashboard | Submitted and indexed | 2026-11-17 | /dashboard |
| /generate | URL is unknown to Google | — | — |
| /upgrade | URL is unknown to Google | — | — |
| /scanner/terms | Crawled - currently not indexed | 2026-09-14 | /scanner/terms |
| /scanner/privacy | Crawled - currently not indexed | 2026-07-23 | /scanner/privacy |
| /scanner/delete-account | URL is unknown to Google | — | — |
| /test/closed | URL is unknown to Google | — | — |

- **Crawled and excluded.** Prioritize /docs for a worked example and a descriptive link from the homepage. Scanner legal pages are lower priority.
- **Unknown URLs.** The closed campaign, account actions and error page need no indexing push. Keep account deletion guidance easy to find from scanner support.
- **Discovery.** GSC Wizard list_sitemaps returned no submitted sitemap. The live XML path still redirects. Individual “Submitted and indexed” labels do not establish a working sitemap today. GSC Wizard get_indexing_tracker and list_url_inspections showed no configured tracker or prior inspection history before this check.
- **Traffic baseline.** For September 20 to December 18, 2026, query_top_queries and query_top_pages returned no rows. get_site_summary returned zero clicks and impressions for both that period and June 22 to September 19. Search Console displayed a processing notice. The available data cannot establish actual traffic, rank changes, CTR or brand share. Recheck when Google finishes processing.

## 2. Search intent, architecture and internal links

These are candidate searches based on product capabilities and competing offers. Search volumes and current positions are unverified.

| Query and intent | Destination | Content and next action |
|---|---|---|
| free dynamic QR code generator, track QR scans · create | / | Show the editable destination, free limits and example analytics together. Link to creation and a worked example. |
| change QR destination after printing · troubleshoot | /docs#codes initially | Explain when an existing dynamic redirect can be edited and why a directly encoded static URL differs. Show how to edit and rescan. Link back to creation. |
| scan QR code from screenshot iPhone · install | /scanner | Show Photos steps beside the preview screenshot and the App Store button. Explain local image processing. |
| QR code for restaurant menu · evaluate | Proposed /guides/menu-qr-code | Demonstrate replacing a seasonal menu and testing the same printed code. Link from the homepage menu example and docs. |
| link in bio with QR code · create | /docs#link-pages initially | Show a published example and connect to the editor. Consider a dedicated page once demand is clear. |

Keep the generator and scanner as separate entry points. The homepage already links to scanner, docs and pricing. Docs mainly sends people to the dashboard. Add contextual links between tasks and relevant product pages. Prefer useful guides over city pages because this is a self-service product with no local service areas evidenced. Give event posters a separate guide only if it teaches a distinct workflow.

## 3. Competitors, positioning and conversion

[Bitly](https://bitly.com/pages/products/qr-codes/) emphasizes analytics and routing. [QRCodeChimp](https://www.qrcodechimp.com/pricing) lists 10 dynamic codes and 1,000 monthly scans in its first tier. The [teag.me homepage](https://teag.me/) offers 10 active dynamic codes and 500 tracked scans free. The current checkout checks the monthly quota when recording analytics in `apps/web/lib/plan-enforcement.ts`. The public short-link handler in `apps/web/app/(public)/[id]/page.tsx` schedules recording separately from the redirect. Suggested pricing FAQ based on this code, pending a deployed quota test:

> **What happens after 500 tracked scans?** Active codes still open their destinations. Once your free account reaches its monthly limit, additional scans won’t appear in analytics for the rest of that month unless you upgrade.

Keep expiration and deletion separate from scan limits. [QRbot](https://qrbot.net/) promotes inventory and CSV export. The [scanner](https://teag.me/scanner) has a simpler story for someone reluctant to open an unfamiliar URL. Show the destination before asking them to open it.

**Suggested homepage test**

> **Change the link without reprinting your QR code.**
>
> Print one code for your menu, poster or packaging. Update where it goes and see how often people scan it.
>
> **Create a free QR code** · Sign in to save it. Up to 10 active codes and 500 tracked scans a month.

Keep the iPhone scanner secondary. The existing Create QR and Start free links go to login with a generator callback. Verify return to the intended task after authentication. Compare first successful creations per new homepage visitor against the current copy.

Reprinting costs, uncertainty about free limits and hesitation around unknown links are hypotheses to validate with customers. Show a before-and-after destination and explain the scan cap and downgrade behavior once verified. Keep “Example workspace” visible beside the 12,840 demonstration scans. There was no customer testimonial on the homepage. Add a permissioned case study with an actual date range and outcome when available.

For AI search, publish concise, visible answers to the editability, scan-cap and screenshot questions. Keep pricing, docs and structured data consistent. Include original examples that a reader can reproduce. [Google’s guidance](https://developers.google.com/search/docs/appearance/ai-features) emphasizes the same search fundamentals. AI citation presence was not measured.

## 4. Experience, accessibility and performance

Chrome checks covered /, /scanner, /docs, /test, /auth/login, /privacy, /terms, /not-found and the scanner privacy, terms and delete-account pages. No document overflow at 320, 375, 768 or 1440 CSS pixels. This checks layout width only. Physical devices, screen readers and complete keyboard journeys remain untested.

A second pass added /test/closed to the 11 routes above. All eight fragment targets existed across 20 distinct same-origin link destinations. Both login callback links returned 200. The workspace link returned 307 to login for a signed-out visitor. No broken internal target surfaced in this sample. The separate sitemap and missing-URL failures still apply.

At 375px, Tab reached the main actions on home, scanner, docs and tester signup. No focused element in these sequences had zero width or sat entirely above or below the viewport. This check does not assess focus ring contrast or obscuring overlays. The additional /test/closed page had no H1. Promote its “All 30 spots are taken” heading from H2 to H1.

- **Headings and accessibility.** Home, scanner and docs each had a single H1 and no automated axe violations at 375px. On /test the riddle skips H2. Change H3 to H2 or plain text. Add main landmarks on /privacy and /terms and contain stray content on login and error pages. Scanner privacy, terms and delete-account had 3, 3 and 4 contrast findings respectively, plus 2, 3 and 1 inline link findings. Increase contrast and underline body links. Rerun axe and check focus visibility with a keyboard.
- **Images.** The scanner preview has descriptive alt text, explicit dimensions and a 21,232-byte WebP source at 600px wide for a 288px mobile slot. Decorative icons have empty alt text. Preserve this treatment.
- **Page load.** One unthrottled cold Chrome homepage trace recorded 42ms server response time and 1,471ms render delay. Vinext loads three font families totaling about 123KB transferred in the mobile sample. The largest two script transfers were about 87KB and 76KB. Profile font use and script execution on a throttled phone before changing bundles. No proven savings yet.

| Homepage metric | Chrome lab | Production PostHog p75 over 28 days | Indicative rating |
|---|---:|---:|---|
| LCP | 1.512s | 1.062s (7) | Good |
| INP | No interaction | 38ms (4) | Good |
| CLS | 0 | 0 (4) | Good |

[Web Vitals thresholds](https://web.dev/articles/vitals) applied to small samples. These cannot establish a sitewide pass. Investigate the signed-in analytics detail page separately, with LCP of 3.161s at p75 across four samples.

## 5. Measurement and lead testing

PostHog project 354566, rolling 28 days, app teag.me, web, production. Received 287 pageviews, 15 marketing CTA clicks, 4 sign-in starts, 22 QR creations and 1 QR download. These are event totals across routes and can include audit activity. Returning users may bypass marketing. Do not divide these totals to estimate conversion.

- Build an ordered unique-user funnel from homepage through create CTA, authentication completion, first creation and download or copy. Verify anonymous-to-user continuity and download coverage across entry points. Track scanner store clicks separately from confirmed installs. The provider strips referral and UTM fields, so source attribution needs a privacy-reviewed allowlist if required.
### Android tester signup verification

| Layer | Evidence |
|---|---|
| Browser on /test | Malformed email triggered native validation with zero submissions. Intercepted API responses confirmed email guidance on 400, a retry message on 503, an hour wait on 429, the closed page on 409 and onboarding instructions on success. No live seat was reserved. |
| Current checkout | Executed the GET and POST handlers with the real reservation logic and Drizzle against temporary PostgreSQL using the tester table migrations. Invalid email and absent commitment returned 400. The sixth attempt from a single test address returned 429 in one process. The limiter is per instance. |
| Duplicate and capacity | Mixed-case and lowercase versions of one address returned 200, consumed one seat and triggered one notification attempt. After seeding 28 further rows, three concurrent requests for the final seat returned 200, 409 and 409. Exactly 30 rows remained, with zero seats available. A duplicate after capacity returned 409 because capacity is checked first. |
| Notification | Intercepted the outgoing owner email request, verified the normalized address in its body and forced a provider 503. The signup still committed. No email was sent. The temporary database was removed. |

The owner must add testers to Google Play manually. A saved reservation does not establish enrollment. Live email receipt and enrollment were outside this isolated test. Check the admin inbox against reservations even when email alerts are enabled.

**Release order** — Fix status codes and index directives, publish and validate the sitemap, repair accessibility issues, then test the homepage message. Establish the search baseline before changing existing paths.
