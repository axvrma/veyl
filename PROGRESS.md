# Snap Vanish progress — extension-only cleanup

## Current project

Version 0.2.0 is a standalone Chrome extension targeting Teams Web and Google Meet. It contains the browser controls, local demo and WebGL2/MediaPipe/audio engine. No desktop application, native driver, companion process or Apple developer account is required. FaceTime and desktop meeting apps are outside scope.

## Cleanup

- Removed Electron/Angular application code, preload/IPC, desktop configs, DMG packaging, platform icon assets and obsolete development/benchmark scripts.
- Removed unused runtime/tooling dependencies and regenerated the lockfile offline: 423 packages removed. MediaPipe is the only runtime dependency.
- Consolidated the workflow: `pnpm build` creates the unpacked extension; `pnpm package` creates its versioned ZIP; `pnpm test:e2e` runs browser tests. Previous extension-prefixed commands remain aliases.
- Workers and AudioWorklet compile from TypeScript directly into dist/extension. WASM comes from the pinned dependency. Generated SDK/runtime copies are no longer checked into the repository.
- Model hashes are checked against the committed manifest, including downloads; builds never rewrite the expected hashes.
- The engine takes explicit browser dependencies. Removed desktop-only defaults and the obsolete microphone-less preview path; failed capture stops processing.
- Browser tests share a fresh-profile/tone fixture with deterministic cleanup. GPU privacy, camera lifecycle and permission/inference watchdog coverage migrated from Electron into Chromium.
- Removed obsolete desktop measurements from the active tree; earlier evidence remains in Git history at commit 9f4ca7f. The existing physical extension probe remains clearly labeled as an earlier local-demo run.

## Verification

- Strict browser TypeScript check and extension build passed.
- 15 state/gesture/audio sample tests passed. Worklet tests compile the actual source in memory rather than reading a checked-in build output.
- All 8 browser tests passed: offline pre-join processing, vanish/return and mute retention; worker failure; audio fallback; local WebRTC/background video; regular-camera choice/reload; GPU privacy pixels; cancellation/device restart; and separate permission/first-inference/steady-state timing budgets.
- The prior real-camera demo delivered 1280×720 at 30 FPS with processed 48 kHz audio, measured silence on mute and released tracks on Stop. It predates this cleanup; see docs/measurements/extension-physical.json. No new human accuracy or meeting-delivery claim is made.

## Remaining acceptance

Authenticated Teams/Meet calls with a receiver, quantified physical snap success/false positives/latency, sustained background/power-mode behavior, detailed segmentation edges, final-extension hour and memory/latency targets. Automated fixtures never join a meeting or record human media.
