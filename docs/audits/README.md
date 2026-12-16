# VEYL production website audit

Measured 16 December 2026 using Lighthouse 13.0.3 against the local static production preview in headless Chrome for Testing. Text responses used Brotli compression. Mobile runs use Lighthouse's default simulated mobile viewport, network and CPU throttling; the desktop run uses a 1440×900 viewport, 40 ms RTT, 10 Mbps throughput and no CPU slowdown. These are single local lab runs on the development computer, not public Netlify CDN or real-user measurements.

| Page / profile       | Performance | Accessibility | Best practices | SEO |   LCP | CLS |
| -------------------- | ----------: | ------------: | -------------: | --: | ----: | --: |
| Homepage / mobile    |          99 |           100 |            100 | 100 | 2.0 s |   0 |
| Homepage / desktop   |         100 |           100 |            100 | 100 | 0.4 s |   0 |
| Engineering / mobile |          99 |           100 |            100 | 100 | 1.7 s |   0 |
| Privacy / mobile     |          99 |           100 |            100 | 100 | 1.7 s |   0 |

The corresponding HTML reports include full audit details and browser/environment information. JSON files retain the measured metrics and remaining opportunities; `summary.json` is the compact result. Reproduce with `pnpm build:website`, `pnpm preview:website`, then `pnpm audit:website` from another terminal.

An earlier iteration autoplayed the hero's real WebGL renderer on load. The headless software rendering path caused heavy main-thread work: homepage performance scored 60 mobile / 70 desktop. The final site starts hero graphics only after Play effect and stops after one short cycle; the interactive playground also pauses outside the viewport. Brotli compression was added to the production preview to avoid auditing uncompressed transfers unlike ordinary static hosting. Final scores above measure that revised build. No audit-specific feature detection or user-agent bypass was added.

Targets of 95+ in all four categories, LCP below 2.5 seconds and CLS below 0.1 were met in these runs. Validate again after deployment: local tests cannot prove DNS, certificate, CDN headers, deployed downloads or public-network timing. Actual extension inference, gesture reliability and meeting delivery are separate from website performance. Remaining lab opportunities include unused Angular runtime code and cache-lifetime recommendations; no fabricated inference/latency benchmark is shown on the site.
