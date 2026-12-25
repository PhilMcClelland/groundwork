// Serves the groundwork folder for the component fixtures (fixtures/components/). The strict-CSP fixture gets a
// Content-Security-Policy stricter than any product's: scripts and styles from this origin only, no inline script or
// style, no style attributes.
//   node scripts/fixture-server.mjs [port=8882]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = +(process.argv[2] || 8882);
export const STRICT_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/favicon.ico') { res.writeHead(204); return res.end(); }
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  const h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' };
  if (/\/fixtures\/components\/(csp|react|svelte)\.html$/.test(p) || /\/fixtures\/ledger\/virtual-(react|svelte)\.html$/.test(p)) h['content-security-policy'] = STRICT_CSP;
  res.writeHead(200, h); res.end(fs.readFileSync(f));
}).listen(PORT, '127.0.0.1', () => console.log(`fixtures at http://127.0.0.1:${PORT}/fixtures/components/`));
