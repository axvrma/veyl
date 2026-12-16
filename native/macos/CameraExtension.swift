import Foundation
import CoreMediaIO
import CoreMedia
import CoreVideo
import IOKit.audio

final class CameraStream: NSObject, CMIOExtensionStreamSource {
    var stream: CMIOExtensionStream!
    let formats: [CMIOExtensionStreamFormat]
    private var selected = 0
    private var timer: DispatchSourceTimer?
    private let queue = DispatchQueue(label: "com.snapvanish.camera.frames", qos: .userInteractive)
    private var shared: SharedFrames?
    private var pool: CVPixelBufferPool?
    private var clients = 0
    private let group: String
    override init() {
        group = Bundle.main.object(forInfoDictionaryKey: "SnapAppGroup") as? String ?? "UNSIGNED.sv"
        formats = [(1280,720),(1920,1080)].map { w,h in
            var description: CMFormatDescription?
            CMVideoFormatDescriptionCreate(allocator: kCFAllocatorDefault, codecType: kCVPixelFormatType_32BGRA, width: Int32(w), height: Int32(h), extensions: nil, formatDescriptionOut: &description)
            return CMIOExtensionStreamFormat(formatDescription: description!, maxFrameDuration: CMTime(value: 1, timescale: 30), minFrameDuration: CMTime(value: 1, timescale: 30), validFrameDurations: nil)
        }
        super.init()
        stream = CMIOExtensionStream(localizedName: "Snap Vanish Output", streamID: UUID(uuidString: "E6C40A97-A29B-4884-A080-87FBC74DA244")!, direction: .source, clockType: .hostTime, source: self)
        makePool()
    }
    var availableProperties: Set<CMIOExtensionProperty> { [.streamActiveFormatIndex, .streamFrameDuration] }
    func streamProperties(forProperties properties: Set<CMIOExtensionProperty>) throws -> CMIOExtensionStreamProperties {
        let values = CMIOExtensionStreamProperties(dictionary: [:]); values.activeFormatIndex = selected; values.frameDuration = CMTime(value: 1, timescale: 30); return values
    }
    func setStreamProperties(_ properties: CMIOExtensionStreamProperties) throws {
        if let duration = properties.frameDuration, CMTimeCompare(duration, CMTime(value: 1, timescale: 30)) != 0 { throw NSError(domain: "SnapVanish", code: 2) }
        if let index = properties.activeFormatIndex {
            guard index >= 0 && index < formats.count else { throw NSError(domain: "SnapVanish", code: 1) }
            queue.sync { if selected != index { selected = index; makePool() } }
        }
    }
    func authorizedToStartStream(for client: CMIOExtensionClient) -> Bool { true }
    func startStream() throws {
        queue.sync {
            clients += 1; guard timer == nil else { return }
            let source = DispatchSource.makeTimerSource(queue: queue)
            source.schedule(deadline: .now(), repeating: .nanoseconds(33_333_333), leeway: .milliseconds(1))
            source.setEventHandler { [weak self] in self?.sendFrame() }; timer = source; source.resume()
        }
    }
    func stopStream() throws { queue.sync { clients = max(0, clients - 1); if clients == 0 { timer?.cancel(); timer = nil; shared = nil } } }
    private func makePool() {
        let dimensions = CMVideoFormatDescriptionGetDimensions(formats[selected].formatDescription)
        let attributes: [CFString: Any] = [kCVPixelBufferWidthKey: Int(dimensions.width), kCVPixelBufferHeightKey: Int(dimensions.height), kCVPixelBufferPixelFormatTypeKey: kCVPixelFormatType_32BGRA, kCVPixelBufferIOSurfacePropertiesKey: [:] as [String: Any]]
        CVPixelBufferPoolCreate(nil, [kCVPixelBufferPoolMinimumBufferCountKey: 3] as CFDictionary, attributes as CFDictionary, &pool)
    }
    private func sendFrame() {
        guard let pool else { return }; var pixel: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBufferWithAuxAttributes(nil, pool, [kCVPixelBufferPoolAllocationThresholdKey: 5] as CFDictionary, &pixel) == kCVReturnSuccess, let pixel else { return }
        if shared == nil { shared = SharedFrames(group: group, create: false) }
        if !(shared?.copyLatest(to: pixel) ?? false) {
            CVPixelBufferLockBaseAddress(pixel, []); if let base = CVPixelBufferGetBaseAddress(pixel) { memset(base, 0, CVPixelBufferGetBytesPerRow(pixel) * CVPixelBufferGetHeight(pixel)) }; CVPixelBufferUnlockBaseAddress(pixel, [])
            // Re-open after producer termination/restart. Expired buffers never expose stale video.
            shared = nil
        }
        let time = CMClockGetTime(CMClockGetHostTimeClock())
        var timing = CMSampleTimingInfo(duration: CMTime(value: 1, timescale: 30), presentationTimeStamp: time, decodeTimeStamp: .invalid)
        var sample: CMSampleBuffer?
        CMSampleBufferCreateReadyWithImageBuffer(allocator: kCFAllocatorDefault, imageBuffer: pixel, formatDescription: formats[selected].formatDescription, sampleTiming: &timing, sampleBufferOut: &sample)
        if let sample { stream.send(sample, discontinuity: [], hostTimeInNanoseconds: UInt64(CMTimeGetSeconds(time) * 1_000_000_000)) }
    }
}
final class CameraDevice: NSObject, CMIOExtensionDeviceSource {
    var device: CMIOExtensionDevice!
    let source = CameraStream()
    override init() {
        super.init(); device = CMIOExtensionDevice(localizedName: "Snap Vanish Camera", deviceID: UUID(uuidString: "D09BC3FB-AB0E-45AB-8BCF-E652A0D02210")!, legacyDeviceID: "com.snapvanish.camera", source: self)
        do { try device.addStream(source.stream) } catch { fatalError("Cannot add camera stream: \(error)") }
    }
    var availableProperties: Set<CMIOExtensionProperty> { [.deviceTransportType, .deviceModel] }
    func deviceProperties(forProperties properties: Set<CMIOExtensionProperty>) throws -> CMIOExtensionDeviceProperties {
        let values = CMIOExtensionDeviceProperties(dictionary: [:]); values.transportType = Int(kAudioDeviceTransportTypeVirtual); values.model = "Snap Vanish Camera"; return values
    }
    func setDeviceProperties(_ properties: CMIOExtensionDeviceProperties) throws {}
}
final class CameraProvider: NSObject, CMIOExtensionProviderSource {
    var provider: CMIOExtensionProvider!
    let device = CameraDevice()
    override init() { super.init(); provider = CMIOExtensionProvider(source: self, clientQueue: nil); do { try provider.addDevice(device.device) } catch { fatalError("Cannot register camera: \(error)") } }
    var availableProperties: Set<CMIOExtensionProperty> { [.providerManufacturer] }
    func providerProperties(forProperties properties: Set<CMIOExtensionProperty>) throws -> CMIOExtensionProviderProperties { let values = CMIOExtensionProviderProperties(dictionary: [:]); values.manufacturer = "Snap Vanish"; return values }
    func setProviderProperties(_ properties: CMIOExtensionProviderProperties) throws {}
    func connect(to client: CMIOExtensionClient) throws {}
    func disconnect(from client: CMIOExtensionClient) {}
}
@main struct CameraService { static func main() { let source = CameraProvider(); CMIOExtensionProvider.startService(provider: source.provider); CFRunLoopRun(); withExtendedLifetime(source) {} } }
