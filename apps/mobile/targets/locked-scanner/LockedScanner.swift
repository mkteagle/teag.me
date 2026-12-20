@preconcurrency import AVFoundation
import AVKit
import ExtensionKit
import LockedCameraCapture
import SwiftUI

@main
struct TeagLockedScanner: LockedCameraCaptureExtension {
    var body: some LockedCameraCaptureExtensionScene {
        LockedCameraCaptureUIScene { session in
            LockedScannerView(session: session)
        }
    }
}

private struct LockedScannerView: View {
    let session: LockedCameraCaptureSession
    @State private var payload: String?
    @State private var cameraAvailable = true
    @State private var opening = false
    @State private var error = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            ScannerCamera(onScan: { value in
                if payload == nil { payload = value }
            }, onUnavailable: {
                cameraAvailable = false
            }).ignoresSafeArea()
            VStack {
                Text("teag.me")
                    .font(.headline)
                    .padding(10)
                    .background(.black.opacity(0.7), in: Capsule())
                Spacer()
                if cameraAvailable && payload == nil {
                    RoundedRectangle(cornerRadius: 20)
                        .stroke(.white.opacity(0.9), lineWidth: 2)
                        .frame(width: 224, height: 224)
                        .accessibilityHidden(true)
                }
                Spacer()
                VStack(spacing: 12) {
                    if cameraAvailable {
                        Text(payload == nil ? "Point at a QR code" : "QR code found")
                            .font(.headline)
                            .accessibilityAddTraits(.updatesFrequently)
                    }
                    if error {
                        Text("Couldn’t open teag.me. Try again.")
                            .font(.footnote)
                    }
                    Button(payload == nil ? "Open scanner" : "Unlock to preview") {
                        openApp()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(Color(red: 0.96, green: 0.77, blue: 0.19))
                    .foregroundStyle(.black)
                    .disabled(opening)
                }
                .padding(16)
                .background(.black.opacity(0.75), in: RoundedRectangle(cornerRadius: 18))
            }
            .padding()
            .foregroundStyle(.white)
        }
    }

    private func openApp() {
        opening = true
        error = false
        let activity = NSUserActivity(activityType: NSUserActivityTypeLockedCameraCapture)
        if let payload { activity.userInfo = ["teagScan": payload] }
        Task {
            defer { opening = false }
            do {
                try await session.openApplication(for: activity)
            } catch {
                self.error = true
            }
        }
    }
}

private struct ScannerCamera: UIViewControllerRepresentable {
    var onScan: (String) -> Void
    var onUnavailable: () -> Void

    func makeUIViewController(context: Context) -> CameraController {
        CameraController(onScan: onScan, onUnavailable: onUnavailable)
    }

    func updateUIViewController(_ controller: CameraController, context: Context) {}
}

private final class CameraController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    private let capture = AVCaptureSession()
    private let output = AVCaptureMetadataOutput()
    private let queue = DispatchQueue(label: "me.teag.scanner.locked-camera")
    private let onScan: (String) -> Void
    private let onUnavailable: () -> Void
    private var preview: AVCaptureVideoPreviewLayer?
    private var decoded = false

    init(onScan: @escaping (String) -> Void, onUnavailable: @escaping () -> Void) {
        self.onScan = onScan
        self.onUnavailable = onUnavailable
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
              let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let input = try? AVCaptureDeviceInput(device: camera),
              capture.canAddInput(input) else {
            onUnavailable()
            return
        }
        capture.addInput(input)
        guard capture.canAddOutput(output) else {
            onUnavailable()
            return
        }
        capture.addOutput(output)
        guard output.availableMetadataObjectTypes.contains(.qr) else {
            onUnavailable()
            return
        }
        output.setMetadataObjectsDelegate(self, queue: .main)
        output.metadataObjectTypes = [.qr]

        let preview = AVCaptureVideoPreviewLayer(session: capture)
        preview.videoGravity = .resizeAspectFill
        preview.frame = view.bounds
        view.layer.addSublayer(preview)
        self.preview = preview
        view.addInteraction(AVCaptureEventInteraction { _ in })
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard preview != nil else { return }
        queue.async { [capture] in capture.startRunning() }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        queue.async { [capture] in capture.stopRunning() }
    }

    func metadataOutput(
        _ output: AVCaptureMetadataOutput,
        didOutput metadataObjects: [AVMetadataObject],
        from connection: AVCaptureConnection
    ) {
        guard !decoded,
              let code = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
              let value = code.stringValue, !value.isEmpty, value.utf8.count <= 8_192 else { return }
        decoded = true
        onScan(value)
    }
}
