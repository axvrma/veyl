import Foundation
import SystemExtensions
final class Activation: NSObject, OSSystemExtensionRequestDelegate {
    func request(_ request: OSSystemExtensionRequest, actionForReplacingExtension existing: OSSystemExtensionProperties, withExtension ext: OSSystemExtensionProperties) -> OSSystemExtensionRequest.ReplacementAction { .replace }
    func requestNeedsUserApproval(_ request: OSSystemExtensionRequest) { print("APPROVAL_REQUIRED"); fflush(stdout) }
    func request(_ request: OSSystemExtensionRequest, didFinishWithResult result: OSSystemExtensionRequest.Result) { print(result == .completed ? "ACTIVATED" : "REBOOT_REQUIRED"); fflush(stdout); exit(0) }
    func request(_ request: OSSystemExtensionRequest, didFailWithError error: Error) { fputs("\(error)\n", stderr); exit(1) }
}
@main struct ActivateCamera { static func main() { let delegate = Activation(); let request = OSSystemExtensionRequest.activationRequest(forExtensionWithIdentifier: "com.snapvanish.camera", queue: .main); request.delegate = delegate; OSSystemExtensionManager.shared.submitRequest(request); withExtendedLifetime(delegate) { RunLoop.main.run() } } }
