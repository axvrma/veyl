# Snap Vanish browser extension

A Manifest V3 extension for Chrome. Initial target sites: Google Meet, Teams Web (`teams.microsoft.com`, `teams.live.com`, `teams.cloud.microsoft` and their subdomains). Native FaceTime and desktop meeting apps are outside this version’s scope. No Apple developer account or virtual-device driver is needed. Browser microphone/camera permissions are still required.

## Install locally

1. Build with `pnpm extension:build`, or unzip the provided extension archive.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select `dist/extension` (or the unzipped folder containing `manifest.json`).
3. Reload any already-open supported meeting tabs. Open the extension’s toolbar popup to show its controls, or try the local demo.
4. Each supported tab first waits for your choice: **Enable for this tab** or **Use regular camera**. Early pre-join camera requests are queued until that choice, so an already-cached raw preview cannot bypass the effect. Enable Snap Vanish **before joining**. Allow camera/microphone access. Choose physical inputs before enabling.
5. Capture an empty room: a 3-second lead-in followed by 3 seconds of averaging; capture waits while a person remains in view. Return after the status says room captured.
6. Join your browser call. The page’s new camera/microphone requests receive processed tracks. Existing streams require rejoining. Use the meeting’s ordinary mute controls normally.
7. Snap in camera view or use Vanish/Reappear. Snap detection needs both the hand release and corresponding sound. The outgoing microphone is silent during both transitions and invisibility.
8. **Stop camera & microphone** ends outgoing tracks and releases capture. The tab remains protected and rejects new requests until enabled again. **Turn off for this tab** explicitly restores ordinary capture for future requests. Reloading resets the tab to the initial choice. If regular capture has already been used, switching back to Snap Vanish requires a reload to invalidate cached raw tracks.

## Scope and privacy

Processing is opt-in per tab and resets on navigation. Supported call tabs each wait for a camera choice; unrelated sites and other apps are unaffected. Bundled models, WASM, workers and audio logic run locally. No backend, uploads, recordings, runtime CDN, native messaging host, system extension or loopback audio driver. The call service itself transmits the processed tracks normally when you join.

The extension hooks getUserMedia in the main document at document_start. It does not intercept screen sharing, bypass meeting mute, retrofit an existing call, or promise compatibility with every conferencing implementation. A site acquiring media in another frame/context or caching its APIs before installation may need additional integration. The host page can interfere with main-world code; this is a trusted-site effects tool, not a tamper-resistant privacy boundary against the call service.

The compositor and audio graph stay in the call tab. Reduced ImageBitmaps and masks cross a local MessagePort to an extension-origin frame, which owns bounded MediaPipe workers. No full-resolution JSON/base64 frames or remote model requests. Strict site policies can block AudioWorklet module loading; a local sample-equivalent ScriptProcessor fallback preserves gating. If processing cannot start, an enabled tab rejects capture rather than returning the unprocessed camera. Short local WebRTC tests verify received video continues with document.hidden true. Suspended tabs, power-saving modes and sustained actual-service calls still need validation.

The included local demo simulates a call requesting camera/microphone. It sends nothing to a meeting or another person. Passing that demo or automated fixtures does not establish an authenticated Teams/Meet call with a receiving participant.
