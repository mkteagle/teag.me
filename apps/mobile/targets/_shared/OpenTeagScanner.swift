import AppIntents

#if TEAG_SCANNER_HOST
internal import TeagScannerEntry
#endif

@available(iOS 18, *)
struct OpenTeagScanner: CameraCaptureIntent {
    static let title: LocalizedStringResource = "Scan a QR Code"
    static let description = IntentDescription("Open the teag.me QR scanner.")
    static let openAppWhenRun = true

    func perform() async throws -> some IntentResult {
        #if TEAG_SCANNER_HOST
        TeagScannerEntryBridge.openScanner()
        #endif
        return .result()
    }
}
