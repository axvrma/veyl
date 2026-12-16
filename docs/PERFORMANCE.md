# Measured performance — 2026-12-16

Hardware: Apple M1 (7 GPU cores), 8 GiB unified RAM, macOS 27.2.1, Apple Silicon Electron 45.7.0. No installed virtual camera or meeting consumer was measured.

## Native transport

`pnpm native:check` compiled the real Swift/C transport, camera extension and activation helper. The latest three-slot implementation delivered **90/90 concurrent producer/consumer frames** and averaged **0.493 ms per 1280×720 serial publish/copy iteration** over 120 iterations. RGBA→BGRA conversion, WebGL row reversal, channel order and stale-frame rejection passed. Three rotating slots corrected dropped reads in an earlier single-slot prototype.

This excludes WebGL readback, Electron IPC, CMIO scheduling and meeting latency. Earlier serial measurements were 0.240 ms idle and 1.82 ms under concurrent capture/soak/compilation. Conditions matter; none is an end-to-end virtual-camera result.

## Physical capture and gestures

`measurements/physical-packaged-cpu-baseline.json` records a real FaceTime HD 1280×720/30 camera and built-in mono 48 kHz microphone. One CPU baseline sample measured 30 output FPS, 30 decoded camera FPS, 3.06 ms compositor GPU time, 46.6 ms hand inference, 19.8 ms segmentation, 39.3 ms Web Audio API latency estimate, 12.5% summed Electron CPU and 643 MB summed working set. A synthetic soak and development commands were running concurrently. API latency estimates are not receiving-device measurements.

The user supplied a real empty room, then physical finger snaps. The first human test triggered disappearance but missed return. Following detector/scheduling fixes and GPU hand inference, the user confirmed both disappearance and return worked. This functional retest does not establish rates, latency, hair-edge quality or resistance to ordinary gestures/noise. No human media was recorded. Brio opened but its image was dark; scene/shutter conditions were not verified.

`measurements/vision-delegates.json` is an eight-frame-per-delegate physical-camera probe: CPU median 25.2 ms, GPU median 14.9 ms, no hands detected in either. It supports delegate feasibility, not human accuracy. Production uses GPU hands with an explicit OffscreenCanvas and CPU initialization fallback, CPU segmentation, and bounded independent scheduling.

`measurements/physical-packaged-timeout.json` preserves a failed startup probe. A subsequent instrumented probe passed, showing a slower first GPU inference (645 ms) before normal responses. Two probes hit the old 3-second inference budget near startup; the exact cause is unconfirmed. First inference now gets a bounded 10-second warm-up, Vision ready waits for actual results, and subsequent requests retain the 3-second fail-closed watchdog. The physical probe script now explicitly fails if the engine stops.

The latest packaged probe, `measurements/physical-packaged.json`, passed 90 seconds with zero stopped-engine samples. Camera capture was 30 FPS and final output 29 FPS with zero >70 ms output intervals. Across 1,563 hand results, median inference was 16.8 ms (first 434 ms); across 1,326 segmentation results, median was 10.4 ms (first 123.9 ms). Final compositor GPU cost was 0.38 ms, summed app CPU 6.3%, summed working set 377 MB and Web Audio API latency estimate 5.3 ms. These short-run diagnostics are not sustained or end-to-end guarantees. The app was reopened in Standby with devices inactive after testing.

## Long runs

`measurements/physical-soak.json` monitored a **3,600-second session**, but **did not pass continuous capture**. Auditing its actual status samples found 37 of 120 marked Stopped safely, including the final sample. The historical `completed: true` / `errors: []` fields only tracked session duration and page errors; `postRunAudit` records the correction. The sampler now rejects a stopped engine. The starting CPU candidate predates final changes. No completed continuous-camera hour or meeting hour is claimed.

`measurements/soak.json` is an **incomplete** offline synthetic transition run: approximately 1,714 seconds before `Target page, context or browser has been closed`. Cause unconfirmed; `completed: false`. Synthetic fixtures contain no human foreground and do not validate physical snap detection. `baseline-preview.json`, `instanced-preview.json`, `pre-format-soak.json` and `pre-lifecycle-soak.json` are intentionally interrupted earlier checks.

## Memory

`measurements/memory-physical-cpu-baseline.json` captured a **622 MB** CPU baseline. The latest GPU package in `measurements/memory-physical.json` measured **676 MB** aggregate macOS physical footprint across all six Electron processes, above the active target of 350 MB. Summed resident working sets were lower under compression and cannot establish that target. No Swift writer was active. The optional native transport adds a bounded approximately 25 MB three-slot allocation at maximum 1080p size; native meeting memory is unmeasured.

## Targets still open

- Physical snap response below 250 ms and quantified false positives.
- End-to-end video processing below 100 ms and receiving-device audio processing below 50 ms.
- Sustained active footprint below 350 MB and idle below 200 MB.
- Signed camera readback/IPC/consumer performance, multiple consumers, 1080p, actual meetings and a completed final-binary hour.
