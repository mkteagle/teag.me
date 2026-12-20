import SwiftUI
import WidgetKit

@main
struct TeagScannerControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "me.teag.scanner.scan") {
            ControlWidgetButton(action: OpenTeagScanner()) {
                Label("Scan QR Code", systemImage: "qrcode.viewfinder")
            }
        }
        .displayName("teag.me Scanner")
        .description("Open the QR scanner from Control Center, the Lock Screen, or the Action button.")
    }
}
