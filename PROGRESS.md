# Snap Vanish engineering progress

## Current milestone — 2026-12-16

The local macOS studio is implemented, packaged and tested on real hardware. The user confirmed physical disappearance and return snaps after a timing correction. Standalone meeting output remains blocked by signing and virtual-device setup; the product is not fully accepted.

## Environment and repository

- macOS 27.2.1 (26B131), Apple M1 with 7 GPU cores, 8 GiB RAM.
- Swift 6.4.2 / Command Line Tools compile all native sources. Full Xcode is absent; it is recommended for provisioning, not required for the source compile checks.
- Zero valid code-signing identities. No system extension or virtual audio driver installed; no privileged settings changed.
- Physical FaceTime HD Camera, Brio 100 and built-in microphone opened. Brio's received image was dark; its scene/shutter was not verified.
- Git initialized on `main`; Node 24 and pnpm versions pinned.

## Implemented

- Electron/Angular studio, settings, diagnostics, stable device selection/restart, tray, configurable global snap/emergency shortcuts, opt-in background operation and launch at login.
- One camera capture, bounded local MediaPipe workers, GPU hand tracking with CPU initialization fallback, CPU segmentation, independent inference/output scheduling, temporal mask smoothing and GPU edge refinement.
- Person-guarded GPU empty-room averaging, background update, coarse scene-change heuristic, up to 30,000 instanced foreground-colored dust quads and fresh-mask reverse reconstruction. Fully invisible output uses the clean plate across the whole frame.
- AudioWorklet level/transient analysis and fail-closed gated output, preserved local mute intent, recognized virtual loopback routing without physical-speaker fallback. Snap analysis remains active while output is silent.
- Native Swift CMIO provider/device/stream, three-slot RAM transport, bounded binary IPC, stale-frame black output and explicit optional activation helper. Compiles; unsigned and uninstalled.
- Offline model/WASM assets and provenance, sandbox/context isolation, narrow validated IPC, remote-request blocking, unsigned Apple Silicon app and approximately 134 MB DMG.

## Verification and corrections

- 16 unit tests and 4 Electron tests pass. Electron tests cover offline capture/calibration/transitions, actual GPU pixel privacy, lifecycle/device-release/selector persistence and first-inference warm-up versus steady-state timeout.
- FaceTime HD 1280×720 at 30 FPS and the built-in mono 48 kHz microphone opened in development and packaged probes. Empty-room capture, human textured disappearance, silent gate and return were inspected through computer controls. No human video/audio recordings were saved.
- Initial human test: disappearance worked, return did not. Removed the two-contact-sample/held-contact timing failure, added tracking-gap and animation guards, moved hand inference to GPU and separated inference from the output throttle. The user then confirmed both snaps worked. Accuracy/false-positive rates and trigger latency remain unmeasured.
- Two subsequent packaged probes hit the inference watchdog near startup; another passed. Added a bounded 10-second first-inference warm-up, retained the 3-second steady-state watchdog, and made Vision ready require actual results from both workers. This addresses startup-budget sensitivity; it does not prove the precise underlying cause of the earlier stalls.
- Final packaged capture probe passed 90 seconds with zero stopped-engine samples: 30 camera FPS, final output 29 FPS, median hands 16.8 ms and segmentation 10.4 ms. DMG checksum verified; app left open in Standby with devices inactive.
- Native transport: 90/90 concurrent frames delivered; latest serial 720p conversion/publish/copy averaged 0.493 ms over 120 iterations, with channel-order and stale-frame checks passing. No installed-camera latency measurement.
- A physical monitoring session lasted 3,600 seconds, but post-run auditing found 37 of 120 samples stopped, including the final sample. Its original completion flag was based only on elapsed time/page errors and must not be treated as a continuous-camera pass. The sampler now rejects a stopped engine. No continuous final-binary hour has passed.
- Offline synthetic transition soak stopped after approximately 1,714 seconds when its page/app closed; cause unconfirmed. Its completion flag is false.
- CPU baseline physical footprint was 622 MB; the latest GPU package measured 676 MB across six Electron processes, above the 350 MB target. Compressed working sets must not be substituted for physical footprint.

## Remaining acceptance

- Developer ID/provisioning, signed camera activation, format negotiation, multiple consumers, crash/sleep behavior and meeting delivery.
- User-installed compatible loopback device and receiver-side silent-audio validation. A custom Snap Vanish Microphone HAL driver is not implemented.
- Quantified snap success/false positives/latency, human segmentation edge quality, final-binary hour, end-to-end video/audio latency and memory targets.
- Automatic gesture-calibration profile, optional inpainting and recorded human fixtures are absent. Windows/Linux directories are roadmaps only.

Raw evidence and exact limits are in [performance](docs/PERFORMANCE.md), [acceptance](docs/ACCEPTANCE.md), and [native setup](docs/NATIVE.md).

## System-level integration follow-up

- User chose the native Snap Vanish Camera, not the installed OBS bridge, and confirmed no developer membership.
- Verified Apple’s capability table: free Apple Developer accounts cannot provision System Extensions. An enrolled developer team/signing identity is the current external dependency. Enrollment/payment was not started.
- Added `pnpm native:doctor` and a local readiness report; no extension, driver or security setting was changed.
- Native sources rebuilt successfully: 90/90 concurrent frames; latest serial copy benchmark 0.468 ms/frame. Bundle fixture verified host usage-message insertion, extension/group metadata, helper placement and rejection of the wrong host app.
- Fixed native bundling to validate all inputs before mutation and include the required system-install usage message on the host. This changes native preparation tooling, not the existing unsigned preview DMG.
- Audio remains unconnected system-wide; the signed/notarized BlackHole installer was downloaded and verified, but not installed. Native signing, activation, virtual audio and consumer testing remain outstanding.
