import { brotliCompressSync, constants } from 'node:zlib';
// Static production preview, with the same security/cache policies as netlify.toml.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
const root = resolve(fileURLToPath(new URL('../dist/website/browser/', import.meta.url)));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.zip': 'application/zip',
};
const server = createServer(async (req, res) => {
  try {
    const csp = (await readFile(resolve(root, '_headers'), 'utf8'))
      .split('Content-Security-Policy: ')[1]
      .trim();
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    let file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    let status = 200;
    try {
      if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
      await stat(file);
    } catch {
      file = resolve(root, '404.html');
      status = 404;
    }
    const cache =
      pathname.endsWith('.zip') || /\.(js|css)$/.test(pathname)
        ? 'public, max-age=31536000, immutable'
        : pathname.startsWith('/assets/')
          ? 'public, max-age=3600'
          : 'public, max-age=0, must-revalidate';
    let body = await readFile(file);
    const compress =
      /\.(html|js|css|json|xml|txt|svg)$/.test(file) &&
      (req.headers['accept-encoding'] || '').includes('br');
    if (compress)
      body = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });
    res.writeHead(status, {
      Vary: 'Accept-Encoding',
      ...(compress ? { 'Content-Encoding': 'br' } : {}),
      'Content-Length': body.length,
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Security-Policy': csp,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cache-Control': status === 404 ? 'no-store' : cache,
      ...(pathname.endsWith('.zip') && status === 200
        ? { 'Content-Disposition': 'attachment' }
        : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    console.error(error);
    res.writeHead(500);
    res.end('Production build unavailable');
  }
});
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
  console.log(`VEYL production preview http://127.0.0.1:${server.address().port}`),
);
