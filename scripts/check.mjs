// Fast project checks, no dependencies.  Usage: node scripts/check.mjs   (or: npm run check)
//   1. every script parses (node --check)
//   2. manifest.json (in the project root) is valid JSON and every file it names exists
//   3. every href / src in the HTML pages and every url() in the stylesheets points at a file that exists
//   4. the version is the same in manifest.json, package.json, the README badge and the top of CHANGELOG.md
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const problems = [];
const read = p => fs.readFileSync(p, 'utf8');
const rel = p => path.relative(root, p).split(path.sep).join('/');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? walk(p) : [p];
});
const files = walk(src);
const ours = f => !/[\\/](vendor|soft-glass)[\\/]/.test(f);   // bundled third-party and kit files are not checked

// 1. syntax
for (const f of files.filter(f => /\.(js|mjs)$/.test(f) && ours(f))) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) problems.push(`syntax: ${rel(f)}\n${r.stderr.trim()}`);
}

// 2. manifest
let manifest = {};
try { manifest = JSON.parse(read(path.join(root, 'manifest.json'))); } catch (e) { problems.push('manifest.json is not valid JSON: ' + e.message); }
const named = [
  manifest.side_panel?.default_path, manifest.options_ui?.page, manifest.background?.service_worker,
  ...Object.values(manifest.icons || {}), ...Object.values(manifest.action?.default_icon || {}),
].filter(Boolean);
for (const n of named) if (!fs.existsSync(path.join(root, n))) problems.push(`manifest.json names ${n}, which does not exist`);

for (const n of named) if (!n.startsWith('src/')) problems.push(`manifest.json names ${n}, which is outside src/`);

// 3. references
const exists = (from, ref) => {
  if (/^(https?:|data:|#|chrome|mailto:)/.test(ref)) return true;
  return fs.existsSync(path.resolve(path.dirname(from), ref.split(/[?#]/)[0]));
};
for (const f of files.filter(f => /\.html$/.test(f))) {
  for (const m of read(f).matchAll(/(?:href|src)="([^"]+)"/g)) if (!exists(f, m[1])) problems.push(`${rel(f)} points at ${m[1]}, which does not exist`);
}
for (const f of files.filter(f => /\.css$/.test(f) && ours(f))) {
  for (const m of read(f).matchAll(/url\(\s*['"]?([^)'"]+)/g)) if (!exists(f, m[1])) problems.push(`${rel(f)} uses url(${m[1]}), which does not exist`);
}

// 4. version
const v = manifest.version, pkg = JSON.parse(read(path.join(root, 'package.json')));
if (pkg.version !== v) problems.push(`package.json says ${pkg.version}, manifest.json says ${v}`);
const badge = read(path.join(root, 'README.md')).match(/badge\/version-([\d.]+)-/)?.[1];
if (badge !== v) problems.push(`the README version badge says ${badge}, manifest.json says ${v}`);
const top = read(path.join(root, 'CHANGELOG.md')).match(/^### (\d[\d.]*)/m)?.[1];
if (top !== v) problems.push(`the newest CHANGELOG.md entry is ${top}, manifest.json says ${v}`);

if (problems.length) { console.error(problems.join('\n\n')); console.error(`\n${problems.length} problem(s)`); process.exit(1); }
console.log(`ok: ${files.filter(f => /\.(js|mjs)$/.test(f) && ours(f)).length} scripts parse, manifest and ${files.filter(f => /\.(html|css)$/.test(f) && ours(f)).length} pages/stylesheets resolve, version ${v} everywhere`);
