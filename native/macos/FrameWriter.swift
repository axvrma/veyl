import Foundation
@main struct FrameWriter {
    static func exact(_ count: Int) -> Data? {
        var data = Data(); data.reserveCapacity(count)
        while data.count < count { let chunk = FileHandle.standardInput.readData(ofLength: count - data.count); if chunk.isEmpty { return nil }; data.append(chunk) }
        return data
    }
    static func main() {
        guard CommandLine.arguments.count == 2, let shared = SharedFrames(group: CommandLine.arguments[1], create: true) else { fputs("Shared memory unavailable; check app-group signing.\n", stderr); exit(1) }
        FileHandle.standardOutput.write(Data("READY\n".utf8))
        while let header = exact(8) {
            let width = header.withUnsafeBytes { Int($0.loadUnaligned(as: UInt32.self).littleEndian) }
            let height = header.withUnsafeBytes { Int($0.loadUnaligned(fromByteOffset: 4, as: UInt32.self).littleEndian) }
            guard width > 0, height > 0, width <= 1920, height <= 1080, let pixels = exact(width * height * 4) else { break }
            pixels.withUnsafeBytes { shared.publish($0.baseAddress!, width: width, height: height) }
        }
        // SharedFrames deinit clears and unlinks the RAM mapping on normal termination.
        withExtendedLifetime(shared) {}
    }
}
