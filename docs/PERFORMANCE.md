# Browser extension measurements

Current architecture: processed canvas/audio tracks inside the call tab, with bounded local MediaPipe workers in an extension-origin frame. There is no native frame writer, virtual device or full-resolution CPU output transport.

Unit tests inspect the actual shared audio processor and deterministic state/gesture behavior. Browser tests install the real extension in a fresh Chromium profile, use synthetic camera and a generated 440 Hz tone, enforce a strict page CSP/Trusted Types, and inspect received tracks/audio samples. A separate local WebRTC test exercises actual track transport and background operation. Its browser connects with Playwright defaults disabled, so document.hidden and background timers retain normal behavior. Synthetic WAV tests use Chromium’s test-only no-sandbox switch because its audio utility cannot read the generated fixture otherwise; physical checks and the installed extension use normal browser sandboxing. Passing fixtures does not establish a real Teams/Meet call or physical snap accuracy.

No sustained browser memory budget, end-to-end meeting latency, quantified snap reliability or final-extension hour is claimed. AudioWorklet is preferred; the ScriptProcessor policy fallback adds main-thread scheduling and buffering. Timing in a background tab or under power-saving modes needs validation.

## Historical evidence

`measurements/legacy-desktop/` preserves raw numeric/status evidence from the former 0.1.0 desktop/native prototype. It does not describe the current extension. The old native transport benchmark is no longer a shipping code path. The earlier user-reported physical snap success belongs to the desktop candidate.

The old physical monitoring session lasted 3,600 seconds but contained 37 stopped samples out of 120; its original completion flag was insufficient. The raw report’s postRunAudit marks that continuous capture did not pass. The old synthetic run was incomplete at approximately 1,714 seconds. Old physical footprints (622 MB CPU / 676 MB GPU across Electron processes) exceeded the original target. None is a passing extension-hour, memory or meeting-output result.

## Real browser capture probe

`measurements/extension-physical.json` records a real-camera, normal-sandbox local extension demo, not a meeting. Live outgoing video was 1280×720; processed audio was 48 kHz stereo. The final sample reported 30 camera/output FPS, hand GPU inference 18.0 ms, segmentation 10.6 ms, input/output level 0.0009 before mute, outgoing level 0.00000 after mute, and ended tracks after Stop. The probe ran for 15 seconds after connecting. It precedes the final permission-budget and pre-join queue hardening. Synthetic regressions cover a 16-second microphone approval wait and a call requesting capture before the user chooses processing. No camera/audio was recorded, and this does not measure remote network latency or snap success rates.
