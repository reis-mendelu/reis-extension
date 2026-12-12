// Safari extension target: receives the hand-off from background.js and puts
// the token where the app (and only the app) can take it once.
import Foundation
import SafariServices
import Security

/// Same Keychain sharing group in both targets' entitlements:
/// $(AppIdentifierPrefix)cz.reis.app.shared. The team prefix is what keeps any
/// other developer's app out of it.
enum Handoff {
    static let service = "cz.reis.app.safarihandoff"
    static let account = "pending"
    /// A hand-off older than this is refused by the app even with the right nonce.
    static let maxAge: TimeInterval = 10 * 60
    static var accessGroup: String {
        // AppIdentifierPrefix is read from Info.plist ($(AppIdentifierPrefix) in a
        // custom key), because Swift cannot see the build setting.
        let prefix = Bundle.main.object(forInfoDictionaryKey: "AppIdentifierPrefix") as? String ?? ""
        return prefix + "cz.reis.app.shared"
    }
    /// The same allowlist as src/platform/sessionToken.ts (TOKEN_CHARSET).
    static func plausibleToken(_ s: String) -> Bool {
        s.count >= 16 && s.range(of: "^[A-Za-z0-9%._~+/=-]+$", options: .regularExpression) != nil
    }
    static func plausibleNonce(_ s: String) -> Bool {
        s.range(of: "^[A-Za-z0-9_-]{16,64}$", options: .regularExpression) != nil
    }
}

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        let item = context.inputItems.first as? NSExtensionItem
        let message = item?.userInfo?[SFExtensionMessageKey] as? [String: Any] ?? [:]
        let ok: Bool
        switch message["type"] as? String {
        case "ping":
            ok = true
        case "handoff":
            ok = store(nonce: message["nonce"] as? String, token: message["token"] as? String)
        default:
            ok = false
        }
        let response = NSExtensionItem()
        response.userInfo = [SFExtensionMessageKey: ["ok": ok]]
        context.completeRequest(returningItems: [response], completionHandler: nil)
    }

    private func store(nonce: String?, token: String?) -> Bool {
        guard let nonce, let token, Handoff.plausibleNonce(nonce), Handoff.plausibleToken(token),
              let data = try? JSONSerialization.data(withJSONObject: [
                "nonce": nonce, "token": token, "at": Date().timeIntervalSince1970,
              ] as [String: Any])
        else { return false }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Handoff.service,
            kSecAttrAccount as String: Handoff.account,
            kSecAttrAccessGroup as String: Handoff.accessGroup,
        ]
        SecItemDelete(query as CFDictionary)
        var add = query
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        return SecItemAdd(add as CFDictionary, nil) == errSecSuccess
    }
}
