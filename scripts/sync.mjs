// Copies the guides from the MaxiEditor repository into content/, unchanged.
// The main repo's docs/ folder is the single source of truth: edit there,
// then run this to update the site.
//
//   node scripts/sync.mjs            # from main (the latest release)
//   node scripts/sync.mjs v3.2.0     # from a tag or branch
//   node scripts/sync.mjs ../maxi-editor   # from a local checkout
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const REPO = 'Williamug/maxi-editor';
const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
const files = [manifest.home, ...manifest.sections.flatMap(s => s.items)].map(p => p.file.replace(/^content\//, ''));

const source = process.argv[2] || 'main';
const local = existsSync(source) ? resolve(source, 'docs') : null;

async function fetchDoc(name) {
  if (local) return readFile(join(local, name), 'utf8');
  const url = `https://raw.githubusercontent.com/${REPO}/${encodeURIComponent(source)}/docs/${name}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

await mkdir(join(root, 'content'), { recursive: true });
for (const name of files) {
  await writeFile(join(root, 'content', name), await fetchDoc(name));
  console.log('  ' + name);
}

// Guides added upstream but not yet in manifest.json
const upstream = local ? (await readdir(local)).filter(f => f.endsWith('.md')) : [];
const missing = upstream.filter(f => !files.includes(f));
if (missing.length) console.warn('Not in manifest.json yet: ' + missing.join(', '));

await writeFile(join(root, 'content', '.source'), `${local ? 'local checkout' : REPO + '@' + source}\n${new Date().toISOString()}\n`);
console.log(`Synced ${files.length} guides from ${local || REPO + '@' + source}`);
