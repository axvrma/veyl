# Snap Vanish

**Don't leave the meeting. Vanish.**

Local finger-snap disappearance effects for browser calls. The primary deliverable is a Manifest V3 Chrome extension targeting **Teams Web and Google Meet**. It provides processed camera and microphone tracks inside each enabled tab. No Apple developer account, native camera extension, system driver or virtual microphone is required.

Native FaceTime and desktop Teams are outside this version’s scope. The former CMIO integration, activation/signing tools, binary frame transport and loopback routing have been removed. An optional Electron/Angular studio remains for local effect development and preview.

## Build and install the extension

```sh
nvm use
pnpm install
pnpm extension:build
```

Node 24 and pnpm 10.32.1 are pinned. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and choose **dist/extension**. Reload any already-open supported call tabs. For an archive, run `pnpm extension:package`; it produces `release/Snap-Vanish-Extension-0.2.0.zip`.

On each supported tab, early camera requests wait until you choose **Enable for this tab** or **Use regular camera**. This avoids a cached raw pre-join stream bypassing the effect. Enable Snap Vanish **before joining**. Allow camera/microphone access, capture an empty room, then join the browser call. Snap in camera view or click Vanish/Reappear. The processed microphone gates silent during transitions and invisibility. Meeting mute remains under the meeting app’s control. An existing call must rejoin to acquire processed tracks.

The toolbar popup opens the tab controls or a **local call demo**. The demo requests the same processed streams as a call, displays outgoing video, and measures outgoing audio without connecting to another person. No media is recorded.

**Stop camera & microphone** ends outgoing tracks and keeps the tab protected. **Turn off for this tab** explicitly restores ordinary capture for future requests. Navigation resets the tab to the initial choice. After regular capture has been used, switching to Snap Vanish requires a reload. [Installation, behavior and compatibility limits](docs/BROWSER-EXTENSION.md).

## Verify

```sh
pnpm test                 # state, gesture and actual audio sample processing
pnpm test:extension       # real installed extension, strict-policy call fixture + local WebRTC
pnpm build
pnpm test:e2e             # optional Electron preview lifecycle and GPU privacy checks
```

Install the test browser if necessary with `pnpm exec playwright install chromium`. Extension tests use a fresh Chromium profile, synthetic camera and a generated tone. Tests never join a real meeting. Authenticated Teams/Meet delivery and physical snap reliability in the extension require separate validation; source URL targeting alone is not a compatibility guarantee.

Models, WASM, inference workers and license notices are bundled under `assets`. No runtime downloads or account are needed. `pnpm models` rebuilds the worker and AudioWorklet from source and verifies model provenance/hashes.

## Optional desktop preview

```sh
pnpm dev
# or
pnpm build
pnpm exec electron .
```

The studio uses the same engine but does not transmit to another application. Its camera/microphone permissions belong to Electron independently of Chrome. `pnpm package` can generate an unsigned Apple Silicon preview DMG; it does not install drivers or enable native meeting output.

[Architecture](docs/ARCHITECTURE.md) · [Acceptance evidence](docs/ACCEPTANCE.md) · [Measurements and limits](docs/PERFORMANCE.md) · [Progress](PROGRESS.md)
