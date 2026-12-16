import { chromium } from '@playwright/test';
import { createServer } from 'node:net';
import lighthouse from '../website/node_modules/lighthouse/core/index.js';
import { writeFile, mkdir } from 'node:fs/promises';
await mkdir('docs/audits', { recursive: true });
// Reserve an ephemeral local debug port rather than attaching to an unrelated browser.
const probe = createServer();
await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', resolve);
});
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
const browser = await chromium.launch({
  headless: true,
  args: [`--remote-debugging-port=${port}`],
});
try {
  const summary = [];
  for (const [name, path, desktop] of [
    ['home-mobile', '/', false],
    ['home-desktop', '/', true],
    ['engineering', '/engineering', false],
    ['privacy', '/privacy', false],
  ]) {
    const result = await lighthouse('http://127.0.0.1:4173' + path, {
      port,
      output: 'html',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      ...(desktop
        ? {
            formFactor: 'desktop',
            screenEmulation: {
              mobile: false,
              width: 1440,
              height: 900,
              deviceScaleFactor: 1,
              disabled: false,
            },
            throttling: {
              rttMs: 40,
              throughputKbps: 10240,
              cpuSlowdownMultiplier: 1,
              requestLatencyMs: 0,
              downloadThroughputKbps: 0,
              uploadThroughputKbps: 0,
            },
          }
        : {}),
    });
    await writeFile(`docs/audits/${name}.html`, result.report.replace(/[ \t]+$/gm, ''));
    const lhr = result.lhr;
    const scores = Object.fromEntries(
      Object.entries(lhr.categories).map(([key, value]) => [key, Math.round(value.score * 100)]),
    );
    const failed = Object.entries(lhr.audits)
      .filter(([, audit]) => audit.score !== null && audit.score < 1)
      .map(([id, audit]) => ({
        id,
        score: audit.score,
        title: audit.title,
        displayValue: audit.displayValue,
        details: audit.details,
      }));
    await writeFile(
      `docs/audits/${name}.json`,
      JSON.stringify(
        {
          at: lhr.fetchTime,
          lighthouse: lhr.lighthouseVersion,
          url: lhr.finalDisplayedUrl,
          scores,
          lcp: lhr.audits['largest-contentful-paint'].numericValue,
          cls: lhr.audits['cumulative-layout-shift'].numericValue,
          failed,
        },
        null,
        2,
      ) + '\n',
    );
    summary.push({
      name,
      scores,
      lcp: lhr.audits['largest-contentful-paint'].displayValue,
      cls: lhr.audits['cumulative-layout-shift'].displayValue,
    });
    console.log(JSON.stringify(summary.at(-1)));
  }
  await writeFile('docs/audits/summary.json', JSON.stringify(summary, null, 2) + '\n');
} finally {
  await browser.close();
}
