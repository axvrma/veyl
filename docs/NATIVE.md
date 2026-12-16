# macOS native integration

## Current evidence

`pnpm native:check` compiles the CMIO camera extension, shared-memory writer, and activation helper with the installed macOS SDK. The transport test checks real native memory, RGBA → BGRA channel conversion, stale-frame rejection, 120 iterations of 720p publish/copy, and a concurrent 90-frame producer/consumer run. The latest run delivered 90/90 frames and averaged 0.493 ms per serial publish/copy iteration. It does **not** install a device, validate sandbox entitlements, or test a meeting consumer.

The local machine has Command Line Tools, no full Xcode, and zero valid signing identities. Native binaries compile with the command-line SDK, but signed activation remains untested. System-wide output is unavailable in the unsigned development DMG. No driver or system extension was installed.

## Native-camera decision and enrollment gate

The user selected Snap Vanish’s own camera, without an OBS bridge, and currently has no Apple Developer Program membership. No OBS configuration or extension approval was changed. A signed BlackHole installer was downloaded and verified during feasibility checks, but was not installed.

Apple’s [macOS capability table](https://developer.apple.com/help/account/reference/supported-capabilities-macos/) enables **System Extension** for paid-program/Developer ID signing, not the free Apple Developer account. Apple’s [camera-extension guide](https://developer.apple.com/documentation/coremediaio/creating-a-camera-extension-with-core-media-i-o) requires the host’s System Extension and App Groups capabilities. A free Xcode Personal Team or local ad-hoc signature is insufficient for this native integration.

The next external dependency is an enrolled developer team and an Apple-issued signing identity with the required capabilities. The user can [enroll](https://developer.apple.com/programs/enroll/) or work with an existing enrolled team. Apple lists USD 99 per membership year, with local pricing and eligible fee waivers. This is a developer requirement; users installing the eventual signed app do not need their own developer memberships. Enrollment/payment/legal agreement acceptance has not been performed.

Run `pnpm native:doctor` for read-only local readiness checks, or `pnpm native:doctor --report` to save `docs/measurements/native-readiness.json`. A blocked check returns exit code 1. The tool checks the SDK, signing identity availability, compiled components, embedded extension, host signature, registered camera and virtual audio. It does not create credentials, install drivers or activate an extension. An available identity still requires team/capability/provisioning validation; this check does not certify a distributable build.

After signing/provisioning is available, complete the installation workflow below and verify actual consumers. The camera becomes an additional selectable device; each app must select it. It does not replace or intercept the physical webcam globally, and individual app compatibility must still be tested. Audio gating additionally needs a virtual microphone route.

## Camera implementation

`CameraExtension.swift` implements a stable provider/device/stream with fixed UUIDs, 720p/1080p BGRA at 30 FPS, CoreVideo buffer pooling, IOSurface-backed output buffers, monotonic host-clock timestamps, multiple-client reference counting, and black output whenever the producer is missing, racing, or older than 250 ms. A single selected format is shared across consumers; independent per-consumer resolutions are not supported.

`SharedFrames.swift` uses RAM-backed POSIX shared memory (`TEAM_ID.sv/v`, under macOS's 31-character limit), not a persistent frame file. Three rotating frame slots allow the reader to copy a completed frame while the producer fills another; C11 acquire/release atomics publish the slot and seqlocks detect racing copies. The bounded shared allocation is approximately 25 MB at the maximum 1080p size. The producer converts RGBA and flips WebGL rows with Accelerate. The reader copies/scales into a bounded CVPixelBufferPool. This is a deliberate initial copy-based transport. IOSurface allocation is used for the output; end-to-end zero-copy is not claimed.

`NativeCamera` in Electron starts a writer only when a packaged signed distribution includes `Contents/Resources/native/config.json` and `frame-writer`. The renderer issues one bounded binary IPC request at a time; pipe backpressure drops frames. Frames are never JSON or base64. GPU readback occurs only when this optional writer is connected. `nativeReadbackMs` measures the readPixels call; signed end-to-end timing is unmeasured.

The helper clears/unlinks shared RAM on normal EOF. If killed, the extension expires the timestamp and emits black; stale RAM may exist until the next producer zeroes the shared object. No frames are stored on disk. Emergency stop ends the helper pipe. A maximum 250 ms watchdog window remains after a crash.

## Signing and installation work still required

Apple's [camera extension guide](https://developer.apple.com/documentation/coremediaio/creating-a-camera-extension-with-core-media-i-o) describes the host entitlement, embedding, activation, and administrator approval requirements. [App-group IPC rules](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.application-groups) define the shared-memory service names.

1. Supply a valid Apple Developer signing identity and register the short App Group `TEAM_ID.sv`. Full Xcode is recommended for managing capabilities/provisioning; the native binaries already compile with Command Line Tools.
2. Run `pnpm native:doctor` to inspect readiness. Compile native sources with `pnpm native:check`. Build the Electron app with `pnpm package`. The bundler validates the host identity and inputs, and supplies the host’s system-extension usage message. Prepare native embedding with `node scripts/bundle-native.mjs '/path/Snap Vanish.app' TEAM_ID`.
3. Create the Camera Extension target in Xcode using the provided Swift/C sources, Info.plist, and generated `camera.entitlements`. Match the group identifier in the extension, writer, and host. Verify Xcode's generated capabilities/provisioning against the included template; device activation has not been tested here.
4. The extension belongs in `Contents/Library/SystemExtensions/com.snapvanish.camera.systemextension`. Sign it and the frame writer with the same team and the group entitlement. Sign the Electron host/helpers using Electron Builder's supported hardened-runtime workflow. The host needs `com.apple.developer.system-extension.install`, app-group, camera, audio input, and Electron JIT entitlements. The extension is sandboxed. It processes supplied frames and does not open a physical camera.
5. The bundler puts `SnapVanishActivate` in the containing app’s `Contents/MacOS`. A compiled secondary-executable probe verified that this location resolves `Bundle.main` to the outer app and its bundle identifier; `Contents/Resources/native` did not. Sign that helper with the system-extension install and group entitlements. The app exposes an **Activate camera extension** button only when the embedded helper and extension are present. Activation is explicit, reports approval/reboot/failure status, and is never automatic. The default unsigned DMG contains no installable extension. OS activation and signed sandbox validation still require testing.
6. Move the signed host into `/Applications`, use the activation button, and have the user approve the extension in System Settings. Do not disable SIP, extension validation, or camera privacy protections.
7. Verify `Snap Vanish Camera` discovery, consumer format negotiation, two simultaneous consumers, process crashes, sleep/wake, stale-frame black output, and actual meeting delivery. Only then sign/notarize/staple the final DMG.

## Virtual microphone: documented development fallback

A standalone device named **Snap Vanish Microphone is not implemented or registered** in this build. Apple's [AudioServerPlugIn guide](https://developer.apple.com/documentation/coreaudio/creating-an-audio-server-driver-plug-in) requires a native HAL plug-in installed into `/Library/Audio/Plug-Ins/HAL`, normally needing administrator authorization and Core Audio restart/reboot. No privileged install is attempted.

For development, the app detects a user-installed BlackHole, Loopback, VB-Audio, or Snap Vanish audio output. Enable the engine, choose the virtual output in Meeting output, and select its corresponding input in the meeting app. Physical speaker routing is deliberately rejected to prevent feedback. The physical microphone remains local for acoustic analysis while the processed output is gated closed. Meeting app mute is never changed.

On process termination Chromium closes the output stream. Silence and recovery semantics must be verified for the particular third-party loopback device. The app never substitutes a physical microphone for a missing virtual route. Test the output with a receiving application before any meeting. A dedicated HAL device with a producer heartbeat and fail-silent ring buffer is still future work.

## Temporary video fallback

If OBS is already installed, capture the processed preview region/window in OBS and start OBS Virtual Camera. This is a manual development fallback, includes the preview's mirror setting, and is not automatic standalone integration. No OBS installation or meeting transmission was performed.
