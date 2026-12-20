# Cross-platform costume portal and teag.me pairing

Status: architecture recommendation, 2026-09-18. No application implementation or physical-device validation yet. This document lives in teag.me because it defines that service's pairing integration; the portal application's repository has not been identified. Existing unrelated working-tree files are outside this change.

## Requirements

Support iPad–iPad, iPhone–iPhone, iPhone–iPad, Android phone–phone, tablet–tablet, phone–tablet, and every Apple–Android phone/tablet combination. Suitable devices need not match in model, screen size, pixel dimensions, aspect ratio, orientation, or camera characteristics. Minimum OS and hardware requirements must be determined by device testing, not assumed to cover every historical device.

Each device simultaneously captures its outward-facing camera and displays the other device's feed. Audio is absent: no audio tracks/transceivers, microphone permission, capture, or playback. No accounts. Normal operation uses direct local media transport with no cloud media relay. Transport and receiving-side effects remain separate.

The reference costume photograph shows screens facing away from the torso. In that mounting the selfie camera will often be the outward-facing camera. FRONT/BACK identify costume position, not lens facing. Provide explicit lens selection and a setup preview; do not default blindly to the rear camera. Keep the chosen lens physically exposed. Disable automatic selfie mirroring for transmitted video; receiver mirroring is an explicit calibration setting.

## Architecture tradeoffs and recommendation

| Option | Advantages | Costs for this project |
| --- | --- | --- |
| Flutter with native media plugins | Shared UI and application logic; native video is possible | Custom texture/compositor integration and plugin lifecycle debugging remain platform-specific. Do not send full video frames over Dart platform channels. Flutter is not inherently too slow, but offers little simplification of the critical pipeline here. |
| Swift + Kotlin, shared protocol specifications | Direct media/GPU access; smallest platform abstraction surface | Duplicates pairing/session/calibration logic unless shared later; requires common fixtures to prevent drift. |
| Kotlin Multiplatform logic + native Swift/Kotlin media and UI | Shares protocol, validation, state machines, calibration math and persistence formats while retaining native rendering | Adds Gradle/Xcode integration and Swift interop work; native media adapters still required. |
| Browser/PWA | Quick cross-platform demonstration | Less predictable capture, codec, lifecycle and offline local-signaling control; useful diagnostic client, not recommended performance runtime. |

Recommendation: native Swift/SwiftUI on Apple, Kotlin/Compose on Android, and a deliberately small KMP shared logic module. Start with protocol types and calibration math; avoid building a large shared framework before two devices exchange video. Pin compatible native libwebrtc revisions/build configurations on both platforms and record codec/license/build provenance. Do not use MultipeerConnectivity as transport or as a required discovery dependency.

KMP explicitly supports shared logic with native UI: [Kotlin documentation](https://kotlinlang.org/docs/multiplatform-get-started.html). Flutter supports native integration through [platform channels](https://docs.flutter.dev/platform-integration/platform-channels); the recommendation above is an engineering judgment about this workload, not a measured Flutter latency claim.

## Media and control boundaries

One WebRTC peer connection per pair; one send/receive video transceiver per endpoint plus a reliable ordered data channel for control. WebRTC supports native clients and supplies the real-time transport machinery; signaling is application-owned: [WebRTC](https://webrtc.org/), [peer connections and signaling](https://webrtc.org/getting-started/peer-connections).

Both directions run concurrently:

```
A camera -> native capture -> WebRTC encode -> local ICE/DTLS-SRTP
         -> B WebRTC decode -> B GPU compositor -> B display
B camera -> native capture -> WebRTC encode -> local ICE/DTLS-SRTP
         -> A WebRTC decode -> A GPU compositor -> A display
```

Apple: AVFoundation-backed WebRTC capture, hardware codec path through VideoToolbox where available, decoded CVPixelBuffer-backed textures into Metal. Android: WebRTC Camera2 capture where supported, MediaCodec hardware codecs where available, EGL texture-backed frames into an OpenGL ES compositor. Prefer minimal-copy texture paths and retain/release frames correctly; instrument actual fallback copies rather than promising universal zero-copy. Native WebRTC contains [Metal rendering](https://webrtc.googlesource.com/src/+/7bca8ca4e2d7833da719c22bc0e1368a1d81ddc9/sdk/objc/components/renderer/metal/RTCMTLVideoView.m) and [Android hardware encoder integration](https://chromium.googlesource.com/external/webrtc/+/master/sdk/android/api/org/webrtc/HardwareVideoEncoderFactory.java).

Prefer negotiated H.264 when both devices have a working hardware path; retain VP8 fallback and report the actual codec/implementation. Hardware availability and simultaneous encode/decode performance need measurement. Begin at 720p/30 with adaptive bitrate/resolution; investigate 60 fps only after latency and thermal measurements. Display dimensions never dictate stream dimensions. Each direction may negotiate different capture sizes and rates.

The compositor accepts a decoded frame handle, orientation/color metadata and local calibration. It knows nothing about SDP, ICE or pairing. Media transport knows nothing about wounds, masks or animation. Bound application render buffering, discard obsolete pending frames, and measure WebRTC decode/jitter buffering. Do not accumulate a render queue to preserve every frame.

## teag.me QR pairing

Proposed URL shape, not a deployed endpoint: `https://teag.me/portal/join#p=<versioned-base64url-payload>`.

1. A selects Create Portal and starts a foreground local signaling listener.
2. A creates an ephemeral session ID, short expiration, high-entropy one-use pairing secret and an ephemeral TLS identity. QR payload includes protocol version, local endpoint candidates, identity fingerprint and secret. Keep it compact; do not encode SDP or all ICE candidates in the QR.
3. A renders the QR locally. B selects Join Portal and scans it in-app. The app parses the payload directly, without fetching teag.me or resolving a short-link record.
4. B connects to A's local TLS signaling endpoint, pins the QR-provided certificate/public-key identity, authenticates with the secret and exchanges SDP plus trickled ICE candidates. A accepts one peer and consumes the invitation on successful pairing. A pending handshake must not consume it prematurely.
5. Exchange capabilities and portal metadata; assign one FRONT and one BACK with acknowledged role updates. A/B creator roles remain independent of FRONT/BACK.
6. Both select ready; start full-screen Performance Mode with screen sleep disabled and setup chrome hidden.

teag.me supplies the branded link namespace and an installation/help landing page. Configure Apple Universal Links and Android verified App Links for the dedicated portal app and route only `/portal/*` to it. Avoid routing those links to the existing QR scanner app. OS-camera deep-link behavior and association caching require device tests. In-app scanning is the offline guarantee; a first-time website visit or app installation requires internet.

Existing source inspected: `apps/web/app/api/qr-code/generate/route.ts` provides a stateless, account-free QR generator, whereas tracked QR creation requires a user. The generator currently returns public, long-lived cache headers for image responses. Generate secret-bearing pairing QR codes locally; do not reuse tracked redirects or send invitations through existing analytics/cache paths. The new landing page must exclude third-party analytics and never log the fragment. A URL fragment avoids ordinary HTTP request transmission but is still readable by page JavaScript and anyone photographing the QR.

Keep the local signaling channel available for renegotiation/reconnect. Rotate expired invitations and re-pair after an app restart unless an explicit secure reconnect mechanism is later added. A QR invitation is authorization, not merely a device address. Validate payload length, version, expiration and endpoint scheme; restrict local discovery candidates and show the peer identity during setup.

Discovery alternatives: Bonjour/DNS-SD on Apple and Android NSD can advertise the same service type without embedding secrets. QR works when multicast discovery fails but direct unicast still works. Manual local address plus a displayed authentication code is a development fallback; an address alone is insufficient. A short code cannot locate a device by itself—it needs local discovery or an optional online rendezvous service.

For offline LAN mode use local ICE host candidates with no configured TURN server or required public STUN server. Verify the selected candidate pair; do not silently add a media relay. Wi-Fi client isolation can prevent peer communication even on the same SSID. Explain that failure and recommend a non-isolated LAN or tested travel router. WebRTC does not create the Wi-Fi network; cross-platform hotspot operation is a separate test case. Handle Apple local-network permissions and Android permissions for the chosen target OS: [Apple local network privacy](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy).

## Portal Calibration v1

Persist one receiving-side calibration per local device, peer camera configuration and costume role. Exchange metadata, but never overwrite the receiver's calibration with the sender's values.

```
PortalCalibration {
  schemaVersion: 1
  scaleMode: FILL | FIT                 // default FILL
  zoom: positive number                // default 1
  offsetX, offsetY: number              // fractions of local portal width/height
  rotationDegrees: number              // clockwise, default 0
  sourceCrop: { x, y, width, height }   // normalized upright source, default full
  mirrorX, mirrorY: boolean             // default false
  perspective: { matrix3x3 }           // identity by default
  portalBounds: { x, y, width, height }// normalized local drawable surface
  portalMaskRef: optional string        // future outline/mask asset
  displayPhysicalMm: optional { width, height, source, confidence }
  portalPhysicalMm: optional { width, height }
}
```

Coordinates: top-left origin, X right, Y down. Normalize incoming capture orientation first, then crop, mirror, rotate, apply Fill/Fit scaling, zoom, offsets, perspective, and finally clip to portal bounds/mask. Define transforms in this exact order in shared math and fixtures. Inverse texture sampling implements the mapping on each GPU. Reject singular/non-finite perspective matrices and invalid crops; reserve perspective support in v1 even if its editor ships later.

For an upright unrotated cropped source W×H and rectangular portal P×Q, Fill uses `max(P/W, Q/H)`; Fit uses `min(P/W, Q/H)`. Preserve aspect ratio. Rotation uses the rotated source bounds. Extra zoom, translation and perspective can expose empty regions; constrain them or show that explicitly during calibration. Fit letterboxing is intentional. Front and back portal physical sizes remain independent; large entry and small exit effects are supported.

Exchange versioned DevicePortalMetadata: session-scoped peer ID, platform/app/protocol versions, role, drawable pixel dimensions, orientation, usable display bounds, approximate physical display dimensions with provenance/confidence, portal bounds/physical dimensions, active camera facing/location/FOV when available, frame dimensions/rotation, and media capabilities. Update on orientation/camera/layout changes. Send reliable control updates over the data channel after initial signaling bootstrap; use revision numbers and acknowledgments for role/ready state.

Estimate physical dimensions from a curated model table or reported physical DPI where credible, then allow ruler-based manual correction. Never treat logical points, dp or nominal density as physical millimeters. Android exposes [xdpi/ydpi](https://developer.android.com/reference/android/util/DisplayMetrics), but device values still need sanity checks. Unknown size stays null; pairing must still work. Model data is approximate and versioned, user measurements take precedence.

Display size matters, but camera FOV, camera offset and viewer position also affect apparent scale and parallax. A 2D homography cannot make the illusion geometrically exact for all viewpoints or reconstruct missing scene depth. Calibrate for typical viewing distance and conceal seams with the costume/effects later.

## First milestone and acceptance

Implement only bidirectional video, local authenticated signaling, QR/manual pairing, role selection, basic Fill/Fit/zoom/offset/rotation/mirror calibration, metadata exchange and simple GPU display. No animated anatomy. Keep advanced crop/perspective editor work queued while preserving the schema.

First physical tests: iPad–iPad, then iPad–Android tablet before polishing Apple-only behavior. Next cover all listed phone/tablet pair classes, unequal portrait/landscape sizes, and reversed creator/joiner roles. Record exact model, OS, codec path and test conditions; architecture compatibility is not a claim that an untested device works.

Acceptance: simultaneous correct remote feeds; no self-view or unintended mirror; no audio permission/tracks; independent portal transforms; fresh pairing and operation on Wi-Fi with WAN disconnected using the in-app scanner; selected local non-relay candidate verified; QR expiration/reuse and permissions tested; reconnect and lens switch handled; no unbounded frame queue; 20-minute sustained run without crash or progressive latency growth. Test blocked local traffic and graceful failure without cloud relay.

Measure each direction's glass-to-glass latency with an external high-speed camera observing a source stimulus and receiving display; do not infer it from RTT or unsynchronized device timestamps. Proposed initial targets: median <=100 ms and p95 <=150 ms on the tested LAN; these are engineering targets, not measured results or promises. Log resolution/fps, frame drops, codec hardware/software path, encode/decode time, RTT/jitter and thermal state. Use results to establish supported device tiers and minimum OS versions.

Queued implementation work: native/KMP foundation and pinned WebRTC builds; authenticated local signaling and pairing schema; teag.me landing and association files; simultaneous camera transport and GPU sinks; calibration/metadata; physical acceptance matrix. No release/version shipped by this planning change.
