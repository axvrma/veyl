# Snap Vanish

**Don't leave the meeting. Vanish.**

A local macOS webcam-effects development application built with Electron, Angular signals, MediaPipe, WebGL2, and AudioWorklet. Source and unsigned Apple Silicon builds are provided. This is **not yet a complete system-wide meeting product**: camera-extension activation, virtual microphone installation, and meeting delivery are not validated. The user confirmed physical disappearance and return snaps after a timing fix; reliability rates remain unmeasured.

## Run the development app

```sh
nvm use
pnpm install
pnpm models
pnpm dev
```

Node 24 is pinned in `.nvmrc`. pnpm 10.32.1 is declared in `package.json`. If pnpm reports ignored Electron install scripts and the binary is missing, run `node node_modules/electron/install.js` once. MediaPipe models, their provenance/hashes, inference worker, WASM, and notices live under `assets`; runtime model downloads are unnecessary.

For a production renderer development build:

```sh
pnpm build
pnpm exec electron .
```

## Use the studio

1. Enable the engine and allow camera/microphone access in macOS. Select your physical camera and microphone. Changing devices safely restarts processing and invalidates the captured room.
2. Click **Calibrate room**, then leave the frame. There is a 3-second lead-in followed by 3 seconds of averaged capture. Capture waits if the segmentation model still sees a person. Return after **CAPTURED** appears. Keep the camera still.
3. Click **Snap now**, or use **⌘⇧V**. The body erodes into foreground-textured GPU dust and the captured room appears. Audio gates closed at the start of disappearance. Reappear reconstructs the current person using a fresh segmentation mask.
4. Test a physical finger snap: bring thumb and middle finger together briefly, then release with a snap in camera view. Hand tracking and a corresponding microphone transient must both agree. Sensitivity and cooldown are adjustable. Real-world calibration and false-positive testing are still needed.
5. **⌘⇧Esc** or **Emergency stop** in the tray releases devices. Sleep stops processing. Closing the window quits unless **Keep running when window closes** was explicitly enabled.

No meeting audio is transmitted without a selected virtual loopback output. No system-wide video is transmitted without the signed native camera integration. The meeting application's mute state is never modified. The studio's mirror switch affects only its preview and should be considered when using a temporary OBS window capture.

## Build and verify

```sh
pnpm test          # deterministic gesture/state tests and real AudioWorklet sample logic
pnpm test:e2e      # Electron synthetic-media flow, offline loading, GPU privacy pixel tests
pnpm native:check # compile Swift/C integration + real shared-memory benchmark
pnpm native:doctor # report native signing/device readiness without installing anything
pnpm soak         # one-hour offline synthetic capture/vanish/reappear test
pnpm package      # unsigned Apple Silicon .app + DMG in release/
```

`pnpm models` also rebuilds the classic inference worker. Run `pnpm build` after engine changes before application tests. A classic worker is intentional: MediaPipe's WASM loader uses `importScripts`.

The long test writes raw numeric/status measurements to `docs/measurements/soak.json`. `completed: true` and `durationSeconds >= 3600` are required to claim a completed hour. It uses Chromium synthetic camera/audio, **not recorded human fixtures or the physical camera**. Review [performance evidence](docs/PERFORMANCE.md) and [the acceptance matrix](docs/ACCEPTANCE.md).

The unsigned DMG is a development artifact. It is not notarized. No system drivers are installed by dragging the app. A verified Developer ID distribution and user-approved native setup are required before standalone meeting use. See [native setup and blockers](docs/NATIVE.md).

## Processing architecture

A single camera stream feeds a GPU compositor and two bounded inference workers. Hand inference uses a GPU delegate with an explicit OffscreenCanvas and CPU initialization fallback; segmentation uses CPU. Inference scheduling runs independently of the 30 Hz output throttle. Hand inference adapts from 20 Hz to 30 Hz during preparation; segmentation targets 18 Hz and backs off with measured inference cost. Segmentation pauses while invisible. A reappearance request resumes segmentation and waits for a new mask. Frames are transferred as reduced-size ImageBitmaps with at most one outstanding frame per worker. Workers close every transferred bitmap.

The WebGL renderer uses reusable video/mask/background textures, ping-pong temporal background averaging, edge refinement, and up to 30,000 instanced dust quads. Particle motion, erosion, wind, turbulence, rotation, sizing, and fading are calculated in GLSL. There is no per-particle JavaScript object or 3D engine. Mask smoothing happens at 256×256. Fully invisible output uses only the captured room across the entire frame, including when the user moves outside the last mask.

Microphone samples pass through a local AudioWorklet with a fail-closed gate and short-lived transient/RMS analysis. Audio is not recorded. The gated MediaStream can route only to a recognized virtual loopback output, never to physical speakers. Hand/audio analysis stays active while invisible. CPU/memory diagnostics are requested only when their panel is open; video frames never pass through Angular signals.

The optional native camera path uses bounded binary IPC → Swift frame writer → RAM-backed app-group shared memory → CoreVideo/CMIO. No frame is transported as base64 or JSON. Full-resolution output readback is inactive in the unsigned preview build; a tiny 32×18 camera sample supports the movement heuristic. [Architecture details and tradeoffs](docs/ARCHITECTURE.md).

## Privacy and limitations

No backend, telemetry, recording, runtime CDN, cloud inference, database, or account. Clean room frames exist only in GPU memory. Electron runs an isolated sandboxed renderer with Node disabled, validated IPC, denied popups/navigation, a restrictive CSP, and remote requests blocked by the main process. No permission database was modified and no OS security setting was bypassed.

Known limitations include unquantified real-world snap reliability and segmentation edges, a coarse corner-based camera-movement heuristic, no local inpainting fallback, no automatic gesture-calibration profile, no custom virtual microphone driver, unvalidated native extension activation, and physical memory footprint above the original target in the CPU baseline. Cross-platform support is not claimed. [Windows](native/windows/README.md) and [Linux](native/linux/README.md) contain implementation roadmaps.
