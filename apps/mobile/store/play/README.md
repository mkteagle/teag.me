# teag.me Scanner for Android

Use `pnpm --filter @teag/mobile android` from the repository root for a local build and emulator install. Set `ANDROID_HOME` to the SDK location and use JDK 17. Expo generates the native project from `app.json`, the plugins, and the local scanner entry module.

From `apps/mobile`, build an internal APK with `eas build --platform android --profile preview` or a Play App Bundle with `eas build --platform android --profile production`.

## Play Console and server setup

1. Configure package `me.teag.scanner` with Play App Signing and upload a build to an internal testing track. Create the subscription `me.teag.scanner.pro.monthly` with an active, auto-renewing monthly base plan named `monthly`. Add your test Google accounts as license testers.
2. Deploy the web app with migration `0005_play_store_entitlements`. Set `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` to the JSON credentials for the service account authorized to access orders and manage subscriptions in Play Console. Enable the Google Play Android Developer API for that service account's project.
3. Enable Real-time Developer Notifications in Play Console for this app. Connect its topic to an authenticated Pub/Sub push subscription targeting `https://teag.me/api/play-store/notifications`. Set `GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT` to the push identity's email and `GOOGLE_PLAY_RTDN_AUDIENCE` to its configured audience. Use the notification URL as the audience unless the push subscription specifies another value.
4. Set `GOOGLE_PLAY_TEST_USER_ID` to the teag.me account ID authorized for Play license-test purchases. Set `ANDROID_APP_LINK_SHA256` to the SHA-256 fingerprint from Play Console's **App signing key certificate**. Multiple fingerprints are comma-separated. The website serves these at `https://teag.me/.well-known/assetlinks.json`.

## Internal-track checks

- Scan URL, Wi-Fi, and text QR codes with the camera and from Photos. Check that destinations are previewed before opening and that only URLs appear in history.
- Deny camera access, then scan a photo and create, save, and share a static QR code. Check that Android Back returns to Scan.
- Sign in using email and a social provider, then create a tracked QR code and check cross-device history. On a fresh install with more than 50 cloud links, scroll to verify older entries appear automatically.
- Long-press the launcher icon and select **Scan QR code**. Add the **Scan QR code** tile in Quick Settings and test it with the device unlocked and locked. While locked, scan a code and unlock to preview it.
- Open an existing `https://teag.me/r/<id>` link from another app and verify the Android scanner opens. Confirm the displayed destination and that opening it does not return to the scanner.
- As the configured test account, purchase and restore Pro, confirm Pro in the web workspace, and check subscription management in Play. Exercise cancellation, expiration, and refund notifications using a Play license tester.

## Android QR challenge

Build 2 starts the 14-day challenge on first launch after installation or upgrade. Android 13+ shows the system notification request once. Declining leaves the scanner and the challenge usable. Open History → Daily QR challenge to scan today's code or switch daily reminders off. Turning reminders back on uses the original challenge dates.

Test a notification tap with the app closed and open. Scan the displayed code, reveal the answer, disable reminders and relaunch. Check that the switch stays off and the notification clears. Day one is immediate, then Android schedules the remaining codes for local noon. Battery restrictions can delay delivery. Build 2 runs locally without push.

Build 3 also subscribes Android devices with active reminders to the scanner-android-challenge Firebase topic. Use the Android notifications section of the existing admin dashboard to preview the QR, review the copy and send immediately. Only put public content in the message. Firebase acceptance does not prove device delivery. The latest custom question replaces the current code until the next challenge day. If a custom message arrives before the local reminder, it suppresses that reminder. A later manual send can generate an additional alert.

The web server reads SCANNER_FCM_CREDENTIALS from production secrets. Its dedicated service account only needs cloudmessaging.messages.create on teag-scanner-android. The Android resource file contains the public app configuration. Never bundle service account credentials. For integration testing use a separate topic on both ends, or call sendChallenge with validateOnly set to true. Avoid test broadcasts to the live topic.

## Storeship uploads

Run from `apps/mobile`. The Android-only configuration skips Apple review credentials. Keep the service account JSON outside the repository at `~/.config/storeship/play-teagme-scanner.json`.

- Check the configuration with `storeship ship --config storeship.play.yml --platform android --dry-run`.
- Upload only the app icon with `~/.local/pipx/venvs/storeship/bin/python store/play/upload-icon.py` on this Mac. The script verifies the remote SHA-256 and skips a matching file.
- Upload a signed bundle to internal testing with `storeship upload --config storeship.play.yml --platform android --artifact /path/to/signed.aab`.
- Use `storeship metadata --config storeship.play.yml --platform android --dir store/play/listings/en-US` only when the listing text is ready to publish. It also uploads `icon.png` and any other recognized listing graphics.

The Play listing uses a 512 × 512 PNG at `store/play/listings/en-US/icon.png`. Export it from `assets/icon.png` whenever the artwork changes. The launcher icon in the bundle is managed separately.

The Storeship publisher has app-specific permissions for Scanner. While Scanner is a draft, keep **Edit and delete draft apps** enabled alongside **Manage store presence** and **Release apps to testing tracks**. Without draft editing, image upload can succeed while validation and commit return 403. Production release access is unnecessary for this workflow.

An asset library upload or a Console draft save alone does not verify a committed listing change. The icon script opens a fresh Play edit and compares the remote SHA-256 to the local file. A matching icon skips the upload.
