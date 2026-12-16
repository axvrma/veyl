# Snap Vanish progress — browser extension pivot

## Current scope

The user requested removal of native functionality and a browser extension. Version 0.2.0 targets Chrome tabs on Teams Web and Google Meet. Native FaceTime and desktop Teams are outside scope. The former native prototype is available only in Git history.

## Changes

- Removed CMIO/Swift/C sources, RAM transport, activation/signing/readiness scripts, native IPC and desktop loopback output routing.
- Added an opt-in per-tab Manifest V3 extension with controls, room calibration, manual vanish/return, finger-snap analysis, local mute and device selection.
- Early pre-join camera requests wait for a per-tab choice, preventing a cached raw preview from surviving enable. Regular capture is explicitly available; switching back after using it requires a reload. Enabled camera/microphone requests receive independently cloned processed tracks. Existing calls must rejoin. Stopped/failed protected tabs reject capture; explicit Turn off restores ordinary requests.
- Reused the WebGL2/MediaPipe engine. A local extension-origin frame hosts bounded inference workers across a MessagePort; the call page retains its own physical capture/compositor/audio graph.
- Shared DSP for AudioWorklet and strict-page-policy fallback. DOM-built controls support Trusted Types without changing site CSP. Audio pulses drive hidden-tab processing.
- Added local call demo, extension build/ZIP scripts and installed-extension tests using synthetic camera/continuous tone.
- Retained the Electron/Angular local preview. Removed its system camera/device setup claims. Older measurements moved to docs/measurements/legacy-desktop and are explicitly historical.

## Verification

- Shared unit suite: 15 tests passed. The obsolete native-loopback input test was removed with that functionality.
- Desktop preview: 4 Electron tests passed after native removal, including GPU pixel privacy, lifecycle release, offline flow and first-inference watchdog behavior.
- Browser extension: all 5 installed-extension tests passed, covering offline transitions/sample gate/mute retention, worker-failure fail-closed behavior, strict-policy audio fallback, actual local WebRTC audio/video with received frames advancing while document.hidden is true, and explicit regular-camera choice/reload. A full 5-test run passed in 37.3 seconds after the watchdog correction and pre-join queue change. The affected offline/regular-camera flows passed again after two small control-state refinements.
- Strict fixture uses script-src self, worker-src none, frame-src self and require-trusted-types-for script. It loads the actual extension, not a test copy of the engine.

## Acceptance still open

Authenticated Teams/Meet calls with a receiver, physical extension snap tests, quantified false positives/latency, sustained background/power-mode behavior, segmentation edge quality, final-extension hour and memory/latency targets. No media recording or meeting transmission has been performed by the local fixture.

## Physical browser probe

The real extension’s local demo opened physical camera/microphone capture and delivered live 1280×720 video plus 48 kHz processed audio tracks. The 15-second probe reported 30 camera/output FPS, hands GPU 18.0 ms and segmentation 10.6 ms in its final sample. Muting produced measured outgoing level 0.00000 and Stop ended the issued tracks. See docs/measurements/extension-physical.json. No meeting or human snap accuracy is implied.

The permission flow exposed an initialization deadline that included time spent approving the microphone. The inference budget now starts when the processing loop can run; a regression delays microphone acquisition 16 seconds, then separately tests slow first inference and a steady-state stall. This small deadline correction follows the physical probe. The final 4 Electron tests passed in 47.4 seconds, including the delayed-permission/first-frame/steady-state regression; the final 5 extension tests also passed.

## Deliverable

The unpacked extension is built at dist/extension. The current ZIP is release/Snap-Vanish-Extension-0.2.0.zip; archive validation and a SHA-256 record accompany the final build. The obsolete 0.1.0 app/DMG and uninstalled audio-driver download were removed from generated outputs. No system driver or camera extension was installed. Fresh browser test profiles are closed and their camera/microphone tracks released.
