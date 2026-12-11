// App target: a Capacitor plugin with one method. take(nonce) returns the token
// the extension left, only if it was left for THIS request, and deletes it
// whatever the outcome, so a token is never taken twice or left lying around.
import Capacitor
import Foundation
import Security

@objc(SafariHandoffPlugin)
public class SafariHandoffPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SafariHandoffPlugin"
    public let jsName = "SafariHandoff"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
    ]

    @objc func take(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce") else { return call.reject("nonce missing") }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Handoff.service,
            kSecAttrAccount as String: Handoff.account,
            kSecAttrAccessGroup as String: Handoff.accessGroup,
        ]
        var read = query
        read[kSecReturnData as String] = true
        read[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        let status = SecItemCopyMatching(read as CFDictionary, &out)
        SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess, let data = out as? Data,
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              !nonce.isEmpty, obj["nonce"] as? String == nonce,
              let at = obj["at"] as? Double,
              Date().timeIntervalSince1970 - at <= Handoff.maxAge,
              let token = obj["token"] as? String
        else { return call.resolve(["token": NSNull()]) }
        call.resolve(["token": token])
    }
}
// `Handoff` (service, account, accessGroup) is shared with the extension: put
// SafariWebExtensionHandler.swift's enum in a file both targets compile.
