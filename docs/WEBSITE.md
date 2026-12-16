# VEYL website and Netlify

The standalone Angular 21 website lives in `website/`. It uses TypeScript 5.9, native CSS and system fonts. pnpm workspaces isolate its framework/tooling from extension runtime dependencies. `src/extension` remains vanilla TypeScript; only the WebGL compositor and GLSL are imported by the lazy website demonstration.

## Local workflow

```sh
nvm use
pnpm install --frozen-lockfile
pnpm build:website
pnpm preview:website
```

Open http://127.0.0.1:4173. `pnpm dev:website` starts the Angular development server. Use the production preview to check prerendering, CSP, headers, downloads and 404 status codes. Text assets are Brotli-compressed for browsers that accept it, as on production static hosting. Website builds validate the committed ZIP without running the extension build, preparing models or copying WASM into website runtime assets. Models inside the downloadable extension archive are intentionally preserved.

Routes `/`, `/engineering`, `/privacy` and `/404` are prerendered. Unknown URLs serve `404.html` with a 404 status, rather than an SPA success fallback. Main content and manual installation remain readable without JavaScript. Browser-only effects initialize after hydration, import only graphics code, pause offscreen/hidden, and have reduced-motion and unavailable-WebGL fallbacks. The hero plays one short illustrative sequence on demand; no GPU work starts on initial page load.

## Prepare an extension release

```sh
pnpm release:website
```

This explicit command compiles/packages the extension, validates the ZIP and refreshes `website/public/downloads/VEYL-Extension-0.2.0.zip` and its `release.json` checksum. Commit the artifact and metadata together. Version numbers in the root package, extension manifest, website package and website install copy must agree. A website build fails when its committed download is missing or its size/hash/version mismatches.

The release retains extension ID `hgkkkmginklcdbfinfkkbnomdpingoic`. Renaming display text does not rotate the manifest public key. Internal `snap-vanish-*` DOM and message identifiers remain compatible. Angular is never bundled into the extension. Version 0.2.0 is early-access software, not a verified Chrome Web Store release. Current installation instructions explain extracting the ZIP before Load unpacked.

The site omits GitHub and Store links because no verified URLs are configured. Meet and Teams Web are experimental targets; Zoom Web is planned. Local fixtures are not evidence of authenticated service compatibility.

## Deploy to Netlify

Configuration only: no site has been created, published or linked, and no DNS records have been changed by this task.

1. Push the repository, including the committed downloads, to your chosen Git host. No remote is currently configured.
2. Import that repository into a new Netlify project. Keep the repository root as the base directory.
3. Use `pnpm run build:website` and publish `website/dist/website/browser`. Root `netlify.toml` pins Node 24.24.0 and pnpm 10.32.1. There is no runtime server, adapter, Netlify Function or Edge Function.
4. Angular uses `outputMode: static`. Do not enable SSR adapters, an SPA catch-all rewrite, Netlify Forms, analytics or automatic image-CDN transforms. Local optimized WebP assets are already bundled.
5. After deploying, check direct navigation/refresh on all three public pages, an unknown URL returning 404, download checksum, generated CSP headers, security headers and the browser console. Local preview checks these policies, but cannot establish actual CDN configuration or public-network performance.

### Custom domain

Add `veyl.axvrma.com` as a custom domain in the Netlify project. With external DNS, create a **CNAME** for host `veyl` pointing to the exact `<your-site-name>.netlify.app` hostname assigned by Netlify. Replace any conflicting record for that subdomain. Preserve unrelated records. Netlify may request a domain-ownership TXT record; use the value it actually supplies. Wait for DNS verification and HTTPS certificate provisioning, then set `veyl.axvrma.com` as the primary domain and redirect the Netlify hostname to it. Canonicals, social metadata, robots and sitemap already use `https://veyl.axvrma.com`.

Reference: https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/

### Security and caching

`netlify.toml` sets nosniff, DENY framing, strict-origin referrers and a Permissions-Policy denying website camera, microphone and geolocation access. The finalization script derives SHA-256 hashes for inline prerender/hydration/structured-data scripts and writes the production `_headers` CSP. Scripts/styles/assets are self-hosted; evaluation, workers, frames, media, objects and forms are restricted. No unsafe-inline or unsafe-eval is needed. CSP hashes must be regenerated with every production build.

HTML and release metadata revalidate. Named artwork caches for one hour. Content-hashed JS/CSS and versioned ZIPs cache for one year. Never replace a publicly deployed versioned ZIP with different bytes; future extension changes require a new version and updated metadata/site copy.

## Verify and refresh evidence

```sh
pnpm test
pnpm test:e2e
pnpm test:website
pnpm test:website:isolation
pnpm capture:website
pnpm audit:website
```

Run browser suites serially so GPU initialization and timing are not distorted by concurrent inference. Tests use a fresh test browser; they never attach to a personal browser profile or join meetings. Website checks cover prerendered metadata/routes, headers, actual ZIP/hash, transitions/audio illustration, offscreen pause, reduced motion, WebGL failure, keyboard controls, five viewport widths and no JavaScript.

For genuine extension images, build the extension and run `node scripts/capture-extension.mjs`. This captures the real installed popup and disabled in-tab controls against a local HTML fixture on a targeted URL, without enabling the camera or microphone. It does not create a fake working-call screenshot. Encoding uses the website-only sharp development dependency.

Production website screenshots and viewport results are in `docs/design`. Lighthouse reports and their conditions are in `docs/audits`. Scores are local lab results, not a promise for every device or Netlify's public CDN. Re-run after changing production content or styles.
