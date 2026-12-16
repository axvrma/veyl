import { readFile, writeFile, copyFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../dist/website/browser/', import.meta.url);
const hashes = new Set();
const paths = ['', 'engineering/', 'privacy/', '404/'];
for (const path of paths) {
  const file = new URL(path + 'index.html', root);
  let html = await readFile(file, 'utf8');
  if (!html.includes('<h1') || !html.includes('rel="canonical"'))
    throw new Error('Incomplete prerender: ' + path);
  if (!path) {
    const data = {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'VEYL',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Chrome 120+',
      softwareVersion: '0.2.0',
      url: 'https://veyl.axvrma.com/',
      downloadUrl: 'https://veyl.axvrma.com/downloads/VEYL-Extension-0.2.0.zip',
      description:
        'Local finger-snap disappearance effects for experimental browser-call integrations.',
      author: { '@type': 'Person', name: 'Abhishek Verma', url: 'https://axvrma.com' },
      license: 'https://opensource.org/license/mit',
    };
    html = html.replace(
      '</head>',
      `<script type="application/ld+json">${JSON.stringify(data)}</script></head>`,
    );
  }
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!/\bsrc\s*=/.test(match[1]) && match[2])
      hashes.add(`'sha256-${createHash('sha256').update(match[2]).digest('base64')}'`);
  }
  await writeFile(file, html);
}
await copyFile(new URL('404/index.html', root), new URL('404.html', root));
const csp = `default-src 'self'; script-src 'self' ${[...hashes].join(' ')}; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'none'; media-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'`;
await writeFile(new URL('_headers', root), `/*\n  Content-Security-Policy: ${csp}\n`);
await writeFile(
  new URL('robots.txt', root),
  'User-agent: *\nAllow: /\nSitemap: https://veyl.axvrma.com/sitemap.xml\n',
);
await writeFile(
  new URL('sitemap.xml', root),
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ['/', '/engineering', '/privacy']
      .map((path) => `<url><loc>https://veyl.axvrma.com${path}</loc></url>`)
      .join('') +
    '</urlset>',
);
const names = await readdir(root);
if (names.some((name) => name.endsWith('.wasm') || name === 'models' || name === 'server'))
  throw new Error('Website must remain static and model-free.');
console.log('Finalized static SEO, CSP hashes and 404. No server or functions output.');
