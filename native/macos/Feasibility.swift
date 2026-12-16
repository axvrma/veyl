import AVFoundation
import CoreMediaIO
import CoreAudio
import Metal
let gpu = MTLCreateSystemDefaultDevice()
print("GPU: \(gpu?.name ?? "unavailable")")
print("Camera permission: \(AVCaptureDevice.authorizationStatus(for: .video).rawValue)")
print("Microphone permission: \(AVCaptureDevice.authorizationStatus(for: .audio).rawValue)")
let devices = AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInWideAngleCamera, .external], mediaType: .video, position: .unspecified).devices
for device in devices { print("Camera: \(device.localizedName)") }
print("CMIO camera extension API linked; minimum macOS 12.3")
