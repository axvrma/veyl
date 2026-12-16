# VEYL

**Control your presence.**

Local finger-snap disappearance effects for browser calls. This is a standalone Manifest V3 Chrome extension targeting **Teams Web and Google Meet**. It provides processed camera and microphone tracks inside each enabled tab. No Apple developer account, native camera extension, system driver or virtual microphone is required.

Native FaceTime and desktop Teams are outside this version’s scope. The product runs entirely as a browser extension; no companion application is needed. A separate static Angular website presents the extension and provides its manual installation download.

## Build and install the extension

```sh
nvm use
pnpm install
pnpm build
```

Node 24 and pnpm 10.32.1 are pinned. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and choose **dist/extension**. Reload any already-open supported call tabs. For an archive, run `pnpm package`; it produces `release/VEYL-Extension-0.2.0.zip`.

On each supported tab, early camera requests wait until you choose **Enable for this tab** or **Use regular camera**. This avoids a cached raw pre-join stream bypassing the effect. Enable VEYL **before joining**. Allow camera/microphone access, capture an empty room, then join the browser call. Snap in camera view or click Vanish/Reappear. The processed microphone gates silent during transitions and invisibility. Meeting mute remains under the meeting app’s control. An existing call must rejoin to acquire processed tracks.

The toolbar popup opens the tab controls or a **local call demo**. The demo requests the same processed streams as a call, displays outgoing video, and measures outgoing audio without connecting to another person. No media is recorded.

**Stop camera & microphone** ends outgoing tracks and keeps the tab protected. **Turn off for this tab** explicitly restores ordinary capture for future requests. Navigation resets the tab to the initial choice. After regular capture has been used, switching to VEYL requires a reload. [Installation, behavior and compatibility limits](docs/BROWSER-EXTENSION.md).

## Verify

```sh
pnpm test          # state, gesture and actual audio sample processing
pnpm test:e2e      # installed extension, GPU privacy, lifecycle, watchdogs and WebRTC
pnpm package       # build and ZIP the extension
```

Install the test browser if necessary with `pnpm exec playwright install chromium`. Extension tests use a fresh Chromium profile, synthetic camera and a generated tone. Tests never join a real meeting. Authenticated Teams/Meet delivery and physical snap reliability in the extension require separate validation; source URL targeting alone is not a compatibility guarantee.

Pinned models, icons and license notices live under `assets`. `pnpm build` verifies model hashes, compiles workers/audio processing from TypeScript, and copies WASM from the pinned MediaPipe dependency into `dist/extension`. Generated JavaScript and WASM are build outputs rather than duplicate checked-in source. No runtime downloads or account are needed. `pnpm models` only verifies/downloads pinned models.

[Architecture](docs/ARCHITECTURE.md) · [Acceptance evidence](docs/ACCEPTANCE.md) · [Measurements and limits](docs/PERFORMANCE.md) · [Progress](PROGRESS.md)

## Website

```sh
pnpm build:website     # isolated Angular static build; no extension/model compilation
pnpm preview:website   # http://127.0.0.1:4173 with production security headers
pnpm dev:website       # Angular development server
pnpm release:website   # explicitly refresh the committed extension ZIP + checksum
pnpm test:website      # production-site browser checks
pnpm test:website:isolation # build without extension source/models/output
pnpm capture:website   # responsive visual evidence; start preview first
pnpm audit:website     # Lighthouse lab reports; start preview first
```

The homepage, engineering and privacy pages use **VEYL** branding. The illustrative demo never requests camera/microphone access, and real extension screenshots are labelled separately. Angular is isolated to `website/`; extension bundles remain framework-free.

[Website setup, release workflow and Netlify/DNS instructions](docs/WEBSITE.md). `netlify.toml` builds only the static website. This task does not publish the site or modify DNS. No GitHub or Store URL is invented. Meet and Teams Web are experimental; Zoom Web is planned.

[Measured website audit](docs/audits/README.md) · [Verification evidence](docs/design/verification.json) · [Original assets and imagegen prompts](docs/design/ASSETS.md)
