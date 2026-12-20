# Saffron & Charcoal design verification

The selected source is [palette C](design/teag-me-redesign/palettes/c-saffron-charcoal.png), a 1536 × 1024 board. The workspace comparison uses a crop of the source desktop frame and Chrome at 1042 × 815 CSS pixels with DPR 1. A separate Chrome check at 390 × 844 confirmed the code list fits the viewport without horizontal overflow. The signed-in preview uses an isolated Postgres database with three synthetic codes and 12,840 generated scan rows.

## Workspace

- [Desktop capture](design/teag-me-redesign/verification/workspace-desktop.jpg) · [Narrow viewport](design/teag-me-redesign/verification/workspace-mobile.jpg) · [Side-by-side comparison](design/teag-me-redesign/verification/workspace-comparison.jpg)
- The initial layout included a passkey prompt above the title. It pushed the code list down, so passkeys were moved out of this flow and remain accessible in Settings. The second comparison also prompted a taller header, larger desktop create action, and larger QR thumbnails.
- The side-by-side comparison covers the folded mark, heading, primary action, table spacing, scan summaries, chart colors, and row actions. The implemented text and QR previews are sized for the live table. The status selector, footer, and full destination URLs retain controls and information the concept abbreviated. Charts use actual daily counts and the thumbnails are encoded QR images.
- Chrome checks passed for opening analytics, switching to Activity, using the account menu with Escape, archiving and restoring a synthetic QR code, and seeing duplicate short-path feedback from the create API. The public homepage and scanner product page loaded the new brand and scanner preview. The browser logs contained no unexpected errors during the checked flows.

## iPhone scanner

- [Simulator result](design/teag-me-redesign/verification/scanner-result.png) · [Side-by-side comparison](design/teag-me-redesign/verification/scanner-comparison.jpg)
- The simulator capture is 1206 × 2622 physical pixels at 3×. The comparison removes OS chrome and fits both screenshots without stretching. The result sheet uses the actual React Native component and a synthetic QR fixture in the camera region. A normal-mode simulator build also reached the camera permission screen.
- The comparison covers the mark, Scan and Photos controls, camera brackets, warm background, saffron button, dark text, and destination layout. The implementation shows the full URL and an explicit Scan another action. The camera region shows the selected photo or camera output in the normal app.

## Release checks pending

- The web production build and both TypeScript checks passed. The native simulator build needed a temporary Expo JSI compiler workaround in the installed dependency and ad hoc signing. The dependency workaround was reverted after verification.
- The local browser test used synthetic data. Successful QR storage against Cloudflare R2, physical-camera scanning, App Store distribution, and live delivery of the new PostHog events remain release checks.

## Full-width web follow-up

- At 1920 px, the workspace header, main, footer, and public page shells span the viewport. The codes table and Activity rows use 1800 px, with 60 px gutters on each side. The scan charts resize with the table.
- At 390 px, the codes table and Activity rows use 350 px with no horizontal overflow. Activity was verified with three synthetic saved links.
- [Widescreen workspace](design/teag-me-redesign/verification/workspace-full-width.jpg) · [Widescreen Activity](design/teag-me-redesign/verification/activity-full-width.jpg)

## Landing page follow-up

- The homepage shares the workspace wordmark, header spacing, saffron Create QR action, and table treatment. The preview shows three example codes with encoded QR images and sample scan counts.
- The landing page fit at 1440 px and 390 px without horizontal overflow. The pricing anchor and iPhone scanner link reached their destinations, and the Create QR link opened sign-in with the generator callback. The web TypeScript check and production build passed.
- [Desktop landing page](design/teag-me-redesign/verification/landing-desktop.jpg) · [Mobile landing page](design/teag-me-redesign/verification/landing-mobile.jpg)

final result: passed
