import Capacitor
import Foundation
import UIKit

/**
 * Keeps the screen on while reIS needs to stay in front. JS side:
 * src/mobile/screenAwake.ts, which counts holds and calls `keepAwake` on the
 * first and `allowSleep` after the last. The Android half is
 * android/app/src/main/java/cz/reis/app/ScreenAwakePlugin.java.
 *
 * Why: subject registration sends the student's picks at the faculty's opening
 * second, and iOS suspends the WebView once the phone locks, so nothing would
 * be sent. `isIdleTimerDisabled` stops the auto-lock while the app is in front.
 *
 * The plugin, not JS, owns the lifecycle: entering the background clears the
 * flag, so the phone never stays awake for an app the student has left, and
 * coming back puts it back while JS still holds it. JS may be suspended by the
 * time it would hear about the background, so it cannot be trusted to do this.
 *
 * Every `isIdleTimerDisabled` write happens on the main queue: UIKit requires
 * it, and plugin calls arrive on Capacitor's own queue.
 */
@objc(ScreenAwakePlugin)
public class ScreenAwakePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ScreenAwakePlugin"
    public let jsName = "ScreenAwake"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "allowSleep", returnType: CAPPluginReturnPromise),
    ]

    /// What JS asked for. Read and written on the main queue only.
    private var held = false
    /// Watches the page reloading; see load().
    private var loading: NSKeyValueObservation?

    override public func load() {
        let center = NotificationCenter.default
        // The app is single-scene (UIApplicationSupportsMultipleScenes false),
        // so the app-level notifications and the scene ones say the same thing.
        // Both are observed because a scene-based app may not post the former;
        // applying the same value twice is harmless.
        for name in [UIApplication.didEnterBackgroundNotification, UIScene.didEnterBackgroundNotification] {
            center.addObserver(self, selector: #selector(wentToBackground), name: name, object: nil)
        }
        for name in [UIApplication.willEnterForegroundNotification, UIScene.willEnterForegroundNotification] {
            center.addObserver(self, selector: #selector(cameToForeground), name: name, object: nil)
        }
        // A page load starts JS over with no holds, but this instance survives
        // it: iOS kills a background app's web content process under memory
        // pressure and Capacitor reloads the page. Without this the held flag
        // would come back on return with nobody left to release it, and the
        // phone would never auto-lock while reIS is in front. The app routes
        // in-page (pushState), so only a real reload sets isLoading.
        loading = bridge?.webView?.observe(\.isLoading, options: [.new]) { [weak self] _, change in
            guard change.newValue == true else { return }
            DispatchQueue.main.async {
                self?.held = false
                UIApplication.shared.isIdleTimerDisabled = false
            }
        }
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc func keepAwake(_ call: CAPPluginCall) {
        set(held: true, call)
    }

    @objc func allowSleep(_ call: CAPPluginCall) {
        set(held: false, call)
    }

    private func set(held: Bool, _ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.held = held
            // Written whatever the app state: the idle timer applies only to
            // the app in front, so a call landing in the background keeps
            // nothing awake, and one landing mid-return is not lost to a
            // state check.
            UIApplication.shared.isIdleTimerDisabled = held
            call.resolve()
        }
    }

    @objc private func wentToBackground() {
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = false }
    }

    @objc private func cameToForeground() {
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = self.held }
    }
}
