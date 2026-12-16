# Browser-call architecture

## Per-tab interception

A Manifest V3 MAIN-world content script installs at `document_start` on the allowlisted Teams Web and Google Meet origins. The engine remains off while early getUserMedia calls wait for a per-tab choice: processed capture or the regular camera. This covers call apps that acquire and cache their pre-join stream before the user can interact with the extension. After enabling, new requests receive clones of the processed canvas and audio destination tracks. A failed or manually stopped engine rejects requests while the tab remains protected; it never silently returns raw media. Explicitly choosing the regular camera resolves queued requests through the original API. If regular capture has been used, enabling the effect requires a reload to invalidate cached raw tracks and their clones.

The physical capture function is saved before interception and injected into the engine. This prevents recursive requests and multiple physical captures for separate preview/call consumers. Each consumer receives its own track clones, so meeting mute/stop affects its clone without changing local snap analysis or other consumers. Engine shutdown ends every issued clone. When all consumers close their tracks, a short idle grace releases the engine automatically.

The extension does not retrofit existing MediaStreams or intercept screen sharing. Initial injection targets the top document. Sites acquiring media in another frame/context or caching APIs before installation can need additional integration. Main-world code shares the page’s trust boundary: the site can interfere with it. The tool does not defend against a malicious call service.

## Vision and page policies

The existing WebGL2 compositor and AudioContext remain in the call tab. A small web-accessible extension-origin iframe owns two bounded MediaPipe workers. Reduced 384×216 hand ImageBitmaps and 256×256 segmentation ImageBitmaps cross a local MessagePort; landmarks and masks return through that port. Workers close transferred bitmaps and transfer mask buffers. No video encoding, full-resolution JSON/base64 frame transport, loopback network server or native messaging process is needed.

The frame accepts a single parent connection only from a supported site or the extension’s own origin, and creates at most two workers. Model/WASM access occurs within the extension origin under its own CSP. The call page’s own CSP remains intact. UI construction uses DOM APIs and textContent rather than string-to-HTML sinks, so Trusted Types enforcement does not require relaxing page policy.

Hand inference uses an explicit OffscreenCanvas GPU delegate with CPU initialization fallback; segmentation uses CPU. One request per worker can be pending. Inference scheduling is independent of 30 Hz output. Segmentation pauses while invisible and resumes for a fresh mask before reconstruction. Model initialization and first inference have bounded warm-up; subsequent inference has a three-second watchdog. Actual results are required before Vision ready.

## Graphics and audio

GPU textures hold the live video, smoothed R8 mask and averaged clean plate. Calibration has a three-second lead-in and three-second average, guarded against visible people. Fully invisible output samples the clean plate across the entire frame. Instanced foreground-colored quads perform erosion, wind, turbulence, rotation, fade and reverse reconstruction in GLSL. No per-particle JavaScript objects or native full-resolution readbacks. A tiny 32×18 sample supports a coarse scene-change heuristic.

A shared sample processor runs in an AudioWorklet. If site policy blocks the worklet module, a local ScriptProcessor fallback uses the same gate and transient detector. It never sends audio to physical speakers. Both transitions and invisibility close the gate; acoustic analysis remains active. The engine receives audio-processing pulses while the document is hidden because requestAnimationFrame alone pauses in background tabs. Output canvas frames are explicitly requested after drawing. Background behavior needs sustained validation in actual call services and browser power modes.

## Source and build boundary

`src/extension` owns the content scripts, per-tab controls, extension-origin vision bridge, popup and local demo. `src/engine` owns browser-only capture, audio, state/gesture logic and graphics. The engine receives explicit capture/worker/audio dependencies; it has no desktop defaults or platform bridge. Camera and microphone failures stop processing.

`pnpm build` type-checks browser source, verifies the checked-in model manifest, compiles JavaScript into `dist/extension`, and copies the pinned dependency’s WASM alongside the model/static assets. Builds never rewrite expected model hashes. `pnpm package` reads the built manifest version and creates the matching ZIP. Former Electron/Angular source, dependencies, application packaging and desktop scripts are removed.

Browser tests share a fresh-profile fixture and a generated tone with deterministic cleanup. The original GPU pixel, cancellation/restart and permission/warm-up/watchdog checks now run in the browser suite. No test needs a desktop executable or application installer.

## Independent marketing site

The VEYL website lives in the isolated `website` workspace and is statically prerendered with Angular. Only its lazy illustrative demo imports the graphics compositor and GLSL; it does not import camera/audio/MediaPipe processing. Extension builds only copy shared brand tokens/assets and never compile Angular. Website builds validate the committed extension ZIP without compiling the extension or preparing models. See WEBSITE.md for release and Netlify details.
