# Architecture and engineering decisions

## Framework boundary

`src/engine` holds the state machine, temporal detector, camera acquisition/scheduling, AudioWorklet controller, worker inference, and GPU compositor. The state/gesture modules have no Angular/Electron dependencies. The camera orchestrator uses a small optional `window.desktop` bridge for native frame output; that is the one portability seam to replace for an extension build. Angular owns controls and twice-per-second display values, never video frames.

The Angular library linker is explicitly configured in Electron Vite because the default Angular compilation plugin alone left partially compiled dependencies in the renderer. The initial blank-window defect was reproduced on screen, diagnosed through Playwright console errors, and corrected with AOT library linking. Renderer `unsafe-eval` was removed; WASM compilation retains the narrower `wasm-unsafe-eval` permission.

## State and privacy

`VanishMachine` synchronizes visible/vanishing/invisible/reappearing/error/disabled states. It rejects duplicate/overlapping triggers, requires a background, preserves the current local mute intent, gates output during both transitions and invisibility, and restores audio only after reconstruction. The meeting application's mute is outside the app and never touched.

All camera/vision/GPU/audio-disconnection failures stop the engine. Models have a 15-second initialization deadline; first inference has a bounded 10-second warm-up and subsequent requests a 3-second watchdog. Vision ready requires actual results from both workers. Disposal clears GPU output, closes tracks/audio, terminates workers, and ends native transport. The native consumer independently expires frames after 250 ms and emits black. Capture requests that time out have cleanup attached to stop any late-arriving stream. A fresh person mask is required before reverse animation.

A GPU test specifically moves a synthetic foreground outside the last segmentation mask while invisible and verifies that both central and corner pixels remain the captured room. Merely replacing the last body silhouette would have leaked moving foreground; the fully invisible branch deliberately samples no live pixels.

## Camera and inference

One physical capture stream feeds all paths. Output runs at 30 Hz using requestAnimationFrame scheduling; actual decoded camera FPS is measured with requestVideoFrameCallback. Negotiated resolution is shown separately. Two classic workers avoid blocking the renderer and avoid `importScripts` failures in module workers. Hands use a GPU delegate with an explicit OffscreenCanvas and CPU initialization fallback. Segmentation uses CPU. The visual effect is GPU rendered.

Hand bitmaps are 384×216 and mask bitmaps 256×256. One bitmap creation and one inference request per worker can be pending; slow frames are dropped rather than queued. Hand inference targets 20 Hz idle and 30 Hz during snap preparation, scheduled independently of the output throttle. The source camera's real frame rate limits distinct evidence; a 30 Hz schedule cannot manufacture rapid release frames. This still needs a physical reliability study.

Segmentation targets 18 Hz, uses a smoothed previous mask, and pauses while invisible. Its cost raises the scheduler period when needed. A pending reconstruction resumes inference before changing video state. The two MediaPipe tasks instantiate their own WASM runtimes; memory remains a material optimization issue.

## GPU work

Video uses a persistent RGBA texture; the reduced confidence mask uses R8. Calibrated background is built by GPU ping-pong averaging for three seconds. Visible background regions update slowly through the person mask. Calibration waits when a person is detected. A low-resolution corner comparison requests recalibration on a large scene change. It is a heuristic, not reliable optical camera-motion estimation.

GLSL erosion combines multi-scale noise and directional progression. Foreground mask sampling rejects particles outside the person. Instanced quads sample current foreground color and apply analytic GPU wind/turbulence/rotation/depth illusion/fading. Reverse progression reconstructs a live person. Particle count is bounded and reduced on high GPU timer-query cost. `EXT_disjoint_timer_query_webgl2` supplies nonblocking GPU timings where available; unavailable timing is shown explicitly.

No full-resolution output readback occurs for the normal unsigned processing preview. The movement heuristic samples the camera at 32×18 through a 2D canvas. The optional native camera uses one reusable RGBA array and permits one binary IPC request at a time. Its readback cost is separately exposed, but installation and end-to-end performance are still untested. Shared memory is RAM-backed; three rotating frame slots and C11 acquire/release atomics prevent the usual single-buffer writer/reader overlap, with per-slot seqlocks detecting any remaining race. See NATIVE.md.

## Audio and security

AudioWorklet transient detection alone cannot trigger a snap. The visual state machine requires compression, a fast release at hand-normalized scale, sufficient confidence, fresh contact observations, temporal audio confirmation, and cooldown. Analysis stays local and active while gated silent. Worklet output ramps over a few milliseconds to avoid clicks. Tests inspect actual output samples and verify that transient analysis stays active with output silent.

The renderer is sandboxed, context-isolated, and Node-free. Preload exposes only device permission status, app preferences, numeric diagnostics, fixed action events, and constrained native frame methods. IPC verifies the sender; native frame dimensions and byte length are validated. All remote requests are blocked outside the explicit loopback development server. Production CSP allows local model/WASM/worker assets. No browser permission store, signing policy, SIP, or endpoint protection is altered.

## Physical gesture correction

The initial human test triggered disappearance but missed the return snap. The detector previously required two compression samples and expired a held preparation after 700 ms. It now accepts a high-confidence contact observation followed by a distinct fast release and matching sound, keeps held contact armed while observed, and resets after a 200 ms tracking gap. A `canTrigger` guard prevents snaps during an animation from consuming cooldown. User retesting confirmed both transitions. This is a functional observation, not a quantified accuracy or latency study.
