import ExpoModulesCore
import Foundation
import LockedCameraCapture
import UIKit

public enum TeagScannerEntryBridge {
    fileprivate static let notification = Notification.Name("TeagScannerEntryReceived")
    private static let lock = NSLock()
    private static var pending: [String: String]?

    public static func openScanner() {
        enqueue(["kind": "scanner"])
    }

    fileprivate static func enqueue(_ entry: [String: String]) {
        lock.lock()
        pending = entry
        lock.unlock()
        NotificationCenter.default.post(name: notification, object: nil)
    }

    fileprivate static func takePending() -> [String: String]? {
        lock.lock()
        defer { lock.unlock() }
        let entry = pending
        pending = nil
        return entry
    }
}

public final class TeagScannerEntrySubscriber: ExpoAppDelegateSubscriber {
    public func application(
        _ application: UIApplication,
        continue activity: NSUserActivity,
        restorationHandler: @escaping ([any UIUserActivityRestoring]?) -> Void
    ) -> Bool {
        guard #available(iOS 18, *),
              activity.activityType == NSUserActivityTypeLockedCameraCapture else { return false }

        if let value = activity.userInfo?["teagScan"] as? String,
           !value.isEmpty, value.utf8.count <= 8_192 {
            TeagScannerEntryBridge.enqueue(["kind": "scan", "value": value])
        } else {
            TeagScannerEntryBridge.openScanner()
        }
        return true
    }
}

public final class TeagScannerEntryModule: Module {
    private var observer: NSObjectProtocol?

    public func definition() -> ModuleDefinition {
        Name("TeagScannerEntry")
        Events("onScannerEntry")
        Function("takePendingEntry") {
            TeagScannerEntryBridge.takePending()
        }
        OnStartObserving {
            guard self.observer == nil else { return }
            self.observer = NotificationCenter.default.addObserver(
                forName: TeagScannerEntryBridge.notification,
                object: nil,
                queue: .main
            ) { [weak self] _ in self?.sendEvent("onScannerEntry", [:]) }
        }
        OnStopObserving { self.removeObserver() }
        OnDestroy { self.removeObserver() }
    }

    private func removeObserver() {
        guard let observer else { return }
        NotificationCenter.default.removeObserver(observer)
        self.observer = nil
    }
}
