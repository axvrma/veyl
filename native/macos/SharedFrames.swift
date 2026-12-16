import Foundation
import Darwin
import CoreVideo
import Accelerate

// RAM-backed shared memory only. No video/background file is persisted.
// A published-slot index precedes three seqlocked frame slots. A reader can copy the
// completed slot while the sole producer fills another; no frame data goes to disk.
final class SharedFrames: @unchecked Sendable {
    static let slotSize = 64 + 1920 * 1080 * 4
    static let capacity = 64 + 3 * slotSize
    private var nextSlot: UInt32 = 0
    private let descriptor: Int32
    private let name: String
    let pointer: UnsafeMutableRawPointer
    private let owner: Bool
    init?(group: String, create: Bool) {
        name = group + "/v"; owner = create
        guard name.utf8.count < 31 else { return nil }
        descriptor = sv_shm_open(name, create ? 1 : 0)
        guard descriptor >= 0 else { return nil }
        if create && ftruncate(descriptor, off_t(Self.capacity)) != 0 { close(descriptor); return nil }
        var statbuf = stat()
        guard fstat(descriptor, &statbuf) == 0, statbuf.st_size >= Self.capacity else { close(descriptor); return nil }
        guard let mapped = mmap(nil, Self.capacity, create ? PROT_READ | PROT_WRITE : PROT_READ, MAP_SHARED, descriptor, 0), mapped != MAP_FAILED else { close(descriptor); return nil }
        pointer = mapped
        if create { memset(pointer, 0, Self.capacity); sv_publish_slot(pointer, UInt32.max) }
    }
    deinit {
        if owner { memset(pointer, 0, Self.capacity); shm_unlink(name) }
        munmap(pointer, Self.capacity); close(descriptor)
    }
    func publish(_ bytes: UnsafeRawPointer, width: Int, height: Int) {
        guard owner, width > 0, height > 0, width <= 1920, height <= 1080 else { return }
        let slot = pointer.advanced(by: 64 + Int(nextSlot) * Self.slotSize)
        sv_sequence_begin(slot)
        let stride = width * 4
        let destination = slot.advanced(by: 64)
        // Reverse GL rows while converting RGBA to CoreVideo's BGRA.
        let permutation: [UInt8] = [2, 1, 0, 3]
        for row in 0..<height {
            var input = vImage_Buffer(data: UnsafeMutableRawPointer(mutating: bytes.advanced(by: row * stride)), height: 1, width: vImagePixelCount(width), rowBytes: stride)
            var output = vImage_Buffer(data: destination.advanced(by: (height - row - 1) * stride), height: 1, width: vImagePixelCount(width), rowBytes: stride)
            permutation.withUnsafeBufferPointer { _ = vImagePermuteChannels_ARGB8888(&input, &output, $0.baseAddress!, vImage_Flags(kvImageNoFlags)) }
        }
        slot.storeBytes(of: UInt32(0x53564e31), as: UInt32.self)
        slot.storeBytes(of: UInt32(width), toByteOffset: 4, as: UInt32.self)
        slot.storeBytes(of: UInt32(height), toByteOffset: 8, as: UInt32.self)
        slot.storeBytes(of: UInt32(stride * height), toByteOffset: 12, as: UInt32.self)
        slot.storeBytes(of: DispatchTime.now().uptimeNanoseconds, toByteOffset: 16, as: UInt64.self)
        sv_sequence_end(slot)
        sv_publish_slot(pointer, nextSlot)
        nextSlot = (nextSlot + 1) % 3
    }
    func copyLatest(to buffer: CVPixelBuffer) -> Bool {
        let index = sv_current_slot(pointer)
        guard index < 3 else { return false }
        let slot = pointer.advanced(by: 64 + Int(index) * Self.slotSize)
        let sequence = sv_sequence_load(slot)
        guard sequence > 0, sequence % 2 == 0, slot.load(as: UInt32.self) == 0x53564e31 else { return false }
        let width = Int(slot.load(fromByteOffset: 4, as: UInt32.self))
        let height = Int(slot.load(fromByteOffset: 8, as: UInt32.self))
        let timestamp = slot.load(fromByteOffset: 16, as: UInt64.self)
        let now = DispatchTime.now().uptimeNanoseconds
        guard width > 0, height > 0, width <= 1920, height <= 1080, timestamp <= now, now - timestamp < 250_000_000 else { return false }
        CVPixelBufferLockBaseAddress(buffer, []); defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        guard let destination = CVPixelBufferGetBaseAddress(buffer) else { return false }
        let outWidth = CVPixelBufferGetWidth(buffer), outHeight = CVPixelBufferGetHeight(buffer), outStride = CVPixelBufferGetBytesPerRow(buffer)
        if width == outWidth && height == outHeight {
            for row in 0..<height { memcpy(destination.advanced(by: row * outStride), slot.advanced(by: 64 + row * width * 4), width * 4) }
        } else {
            var source = vImage_Buffer(data: slot.advanced(by: 64), height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: width * 4)
            var target = vImage_Buffer(data: destination, height: vImagePixelCount(outHeight), width: vImagePixelCount(outWidth), rowBytes: outStride)
            guard vImageScale_ARGB8888(&source, &target, nil, vImage_Flags(kvImageNoFlags)) == kvImageNoError else { return false }
        }
        return sequence == sv_sequence_load(slot)
    }
}
