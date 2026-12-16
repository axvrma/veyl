import Foundation
import CoreVideo
@main struct FrameTransportTest {
    nonisolated static func waitUntil(_ target: UInt64) {
        let now = DispatchTime.now().uptimeNanoseconds
        if target > now { usleep(useconds_t((target - now) / 1000)) }
    }
    static func main() {
        let group = "svtest\(getpid())"
        guard let writer = SharedFrames(group: group, create: true), let reader = SharedFrames(group: group, create: false) else { fatalError("Cannot map shared frames") }
        var pixels = [UInt8](repeating: 0, count: 1280 * 720 * 4)
        for i in stride(from: 0, to: pixels.count, by: 4) { pixels[i] = 17; pixels[i+1] = 44; pixels[i+2] = 93; pixels[i+3] = 255 }
        var buffer: CVPixelBuffer?
        CVPixelBufferCreate(nil, 1280, 720, kCVPixelFormatType_32BGRA, nil, &buffer)
        let start = DispatchTime.now().uptimeNanoseconds
        for _ in 0..<120 {
            pixels.withUnsafeBytes { writer.publish($0.baseAddress!, width: 1280, height: 720) }
            precondition(reader.copyLatest(to: buffer!))
        }
        let elapsed = Double(DispatchTime.now().uptimeNanoseconds - start) / 1_000_000
        CVPixelBufferLockBaseAddress(buffer!, .readOnly)
        let p = CVPixelBufferGetBaseAddress(buffer!)!.assumingMemoryBound(to: UInt8.self)
        precondition(p[0] == 93 && p[1] == 44 && p[2] == 17 && p[3] == 255, "RGBA/BGRA mismatch")
        CVPixelBufferUnlockBaseAddress(buffer!, .readOnly)
        // Deliberately align a consumer with publication to expose racing frame copies.
        let fixture = pixels
        let publicationGroup = DispatchGroup()
        let startTime = DispatchTime.now().uptimeNanoseconds + 50_000_000
        publicationGroup.enter()
        DispatchQueue(label: "snap.transport.writer").async {
            for frame in 0..<90 {
                waitUntil(startTime + UInt64(frame) * 33_333_333)
                fixture.withUnsafeBytes { writer.publish($0.baseAddress!, width: 1280, height: 720) }
            }
            publicationGroup.leave()
        }
        var delivered = 0
        for frame in 0..<90 {
            waitUntil(startTime + UInt64(frame) * 33_333_333 + 100_000)
            if reader.copyLatest(to: buffer!) { delivered += 1 }
        }
        publicationGroup.wait()
        print("Concurrent publish/read success: \(delivered)/90 frames (consumer phase offset 0.1 ms)")
        precondition(delivered >= 88, "Concurrent publication lost too many frames")
        // A future/invalid timestamp is rejected without exposing an old frame.
        let latest = writer.pointer.advanced(by: 64 + Int(sv_current_slot(writer.pointer)) * SharedFrames.slotSize)
        latest.storeBytes(of: UInt64(0), toByteOffset: 16, as: UInt64.self)
        precondition(!reader.copyLatest(to: buffer!))
        print("Shared-memory conversion + copy: \(elapsed / 120) ms/frame at 720p over 120 frames; channel order + stale frame rejection PASS")
    }
}
