// Runs tests/roundtrip.html (Markdown, paste, find) and tests/sync.html (two-way folder sync) in headless Chromium and prints failures.
// Usage: node tests/run.mjs   (needs Playwright)
// The pages are served from http://localhost because the folder tests use the browser's private file system, which needs a secure context.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}/tests/`;

const browser = await chromium.launch();
let failed = false;
for (const name of ['roundtrip.html', 'sync.html']) {
  const page = await browser.newPage();
  page.on('pageerror', e => console.log(`${name} page error:`, e.message));
  await page.goto(base + name);
  await page.waitForFunction(() => document.title === 'PASS' || document.title === 'FAIL', null, { timeout: 120000 });
  console.log(`${name}: ${await page.textContent('#sum')}`);
  for (const f of await page.$$('.bad')) { const row = await f.evaluateHandle(e => e.parentElement); console.log((await row.evaluate(e => e.innerText)).trim() + '\n'); }
  if ((await page.title()) === 'FAIL') failed = true;
  await page.close();
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
