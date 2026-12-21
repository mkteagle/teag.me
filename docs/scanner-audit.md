# Scanner audit · Android and iOS · 20 December 2026

Scope covers the current working tree. The submitted binaries were not matched to source or exercised on devices. Node checks used the actual parser, resolver and history entry factory with simulated network responses. All UI and native behavior below comes from source inspection.

## What happens today

| Scenario | Observed behavior | Evidence under apps/mobile |
|---|---|---|
| Camera permission denied | Can request access or open Settings, scan a photo, create a code or see history. Request or Settings exceptions only emit analytics. | App.tsx 341–353, 525–576 |
| Camera cannot start or never reads a QR | No mount error handler or timed guidance. The prompt stays generic. Barcode callbacks also wait for local history readiness. | App.tsx 585–603 |
| Ordinary URL | First result locks capture. Preview offers open, copy and rescan. History write runs separately. No automatic opening. | App.tsx 174–218, components/ResultSheet.tsx |
| Text or Wi-Fi | Text can be copied. Wi-Fi offers password copy when present. Neither goes into link history. | components/ResultSheet.tsx, lib/history.ts |
| Photo | Cancel unlocks. First detected result wins. Empty result and thrown picker or decoder errors show the same missing-code message. A promise that never settles has no timeout. | App.tsx 295–339 |
| Short link | Successful resolution previews and saves the destination. Live camera ignores further detections while waiting, with no progress indication. External entries use a browser fallback URL on unresolved codes. | App.tsx 174–202, lib/resolveScan.ts |
| Interrupted scan | Reset or a newer external scan invalidates late previews. Android removes the camera in background. Test resume and interrupted picker on hardware. | App.tsx 204–290, 585–595 |
| Lock screen | Android shows unavailable for permission or camera startup failure, ignores failed frames and restores the unlock button on cancellation. iOS offers retry on app handoff failure. | LockedScannerActivity.kt 82–143, targets/locked-scanner/LockedScanner.swift 50–81 |
| Cloud sync | History distinguishes offline, limit and retryable error. Network work runs inside the serialized history update, so a stalled request can delay subsequent local saves. | App.tsx 111–148, lib/history.ts, lib/history-sync.ts, components/HistoryScreen.tsx |

## Reproduced with isolated inputs

- Valid HTTPS produced a history entry. Text and open Wi-Fi did not.
- HTTP 404, 500, offline rejection, invalid JSON and an abort after 4,001 ms all returned the original short URL, eligible for saving. App.tsx emits qr_code_scanned for these results. The resolution flag alone cannot distinguish failure from an ordinary URL.
- An empty redirect string produced blank text. Whitespace input also produced blank text. The incomplete URL `https://` produced a URL result with no history entry and still qualifies for Open link.

## Fix order and acceptance checks

1. Protect history. lib/history.ts treats read and JSON failures as an empty collection and caches it. A subsequent successful write can replace existing records. Inject a failed read with existing guest data, scan, restore storage and verify both old and new records survive. Show an unsaved warning on write failure. Verify local saves complete during stalled sync.
2. Make capture recoverable. Simulate camera startup failure, prolonged no detection and rejected photo access separately. Offer retry and photo import on camera failure, lighting or distance guidance while searching, and a distinct image-read error. Verify another scan works without restarting.
3. Separate decode from destination lookup. Show progress, preserve the original, distinguish unavailable codes from network trouble and allow retry. Reject empty results and disable opening invalid links. Test slow lookup followed by a second app link and verify only the newest preview survives.
4. Handle action failures. App.tsx 450–464 logs open failures silently and does not catch clipboard rejection. Force both failures and verify visible feedback, retained result and successful retry. Track outcomes separately without recording QR contents or passwords.
5. Run the matrix on both platforms, including denied permission then Settings return, multiple codes, repeated frames, airplane mode, process interruption and signed-in versus guest history. Test Android Back, App Links, tile and unlock cancellation, plus iOS Universal Links and locked capture. Verify one history entry per intended successful URL capture.

## Google Play Console

Production build 3 (1.0.0) showed in review. Android vitals showed no active results for all crashes, all ANRs or all nonfatal issues for Nov 22–Dec 20. No tester submissions or pre-launch report were visible. These views provide no scan success rate. No publishing changes were made.
