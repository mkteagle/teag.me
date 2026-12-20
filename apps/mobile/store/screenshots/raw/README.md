# Raw screenshots (input to the storeship framer)

Drop raw, unframed 6.9" iPhone captures here, named to match the caption keys in
`../../../storeship.yml` (`brand.captions`):

- `01_scan.png` — scanner viewfinder, reticle on a QR code
- `02_link.png` — result sheet showing the decoded URL + domain
- `03_create.png` — current tracked QR creation screen
- `04_history.png` — optional signed-in URL history
- `05_photo.png` — scanning a saved photo or screenshot on-device

Capture them from an iPhone 17 Pro Max simulator (1320×2868) running the app. The screenshot harness uses the app's Scan, Create, History and result components with sample links. The Photos screenshot uses the system picker with a sample QR code in the simulator's library.

    npx expo run:ios   # or: eas build --profile preview (simulator build), then drag the .app in
    xcrun simctl io booted screenshot store/screenshots/raw/01_scan.png

Then frame + caption onto the brand canvas:

    storeship style --config storeship.yml \
      --raw store/screenshots/raw --out store/screenshots/styled/en-US

The listing uses the styled iPhone set in `../styled/en-US` and the full-screen 13-inch iPad captures in `ipad/` (2064×2752).
