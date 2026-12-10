// Runs tests/roundtrip.html in headless Chromium and prints failures.  Usage: node tests/run.mjs   (needs Playwright)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto('file://' + path.join(here, 'roundtrip.html'));
await page.waitForFunction(() => document.title === 'PASS' || document.title === 'FAIL');
console.log(await page.textContent('#sum'));
for (const f of await page.$$('.bad')) { const row = await f.evaluateHandle(e => e.parentElement); console.log((await row.evaluate(e => e.innerText)).trim() + '\n'); }
const failed = (await page.title()) === 'FAIL';
await browser.close();
process.exit(failed ? 1 : 0);
