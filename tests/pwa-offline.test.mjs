import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const distDir = path.join(rootDir, 'dist');
const swPath = path.join(rootDir, 'public', 'sw.js');

function listDistFiles(dir, prefix = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listDistFiles(full, rel));
    } else if (rel !== 'sw.js') {
      out.push(`./${rel.replaceAll('\\', '/')}`);
    }
  }
  return out;
}

function parseCoreAssets(swSource) {
  const match = swSource.match(/const\s+CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(match, 'CORE_ASSETS array not found in public/sw.js');
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

describe('PWA Offline Readiness — Service Worker Sync Audit', () => {
  it('uses release cache name safar-riazi-2-v1-0-0', () => {
    const sw = fs.readFileSync(swPath, 'utf8');
    assert.match(sw, /const CACHE_NAME = 'safar-riazi-2-v1-0-0';/);
  });

  it('lists EVERY single file emitted in dist/ inside CORE_ASSETS (excluding sw.js)', () => {
    const sw = fs.readFileSync(swPath, 'utf8');
    const cachedSet = new Set(parseCoreAssets(sw));
    const distFiles = listDistFiles(distDir);
    const missing = distFiles.filter((f) => !cachedSet.has(f));
    assert.deepEqual(missing, [], `Missing from public/sw.js CORE_ASSETS: ${missing.join(', ')}`);

    const extra = [...cachedSet].filter((f) => f !== './' && !distFiles.includes(f));
    assert.deepEqual(extra, [], `Stale entries in public/sw.js CORE_ASSETS: ${extra.join(', ')}`);
  });
});
