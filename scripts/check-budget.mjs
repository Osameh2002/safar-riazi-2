import { readdir, readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
const distDir = join(rootDir, 'dist');

const MAX_MINIGAME_GZIP_BYTES = 35 * 1024; // 35 KB Gzip per mini-game
const MAX_FONT_RAW_BYTES = 90 * 1024; // 90 KB raw total for Vazirmatn WOFF2
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|flac|aac|webm)$/i;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

function fmtKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

try {
  await stat(distDir);
} catch {
  console.error('ERROR: dist/ not found. Run `node scripts/build.mjs` first.');
  process.exit(1);
}

const allFiles = (await walk(distDir)).sort();
const rows = [];

let totalRaw = 0;
let totalGzip = 0;
let codeRaw = 0;
let codeGzip = 0;
let fontRaw = 0;
let fontGzip = 0;
const miniGames = [];
const audioViolations = [];

for (const file of allFiles) {
  const rel = relative(distDir, file).replaceAll('\\', '/');
  const buf = await readFile(file);
  const raw = buf.length;
  const gzip = gzipSync(buf, { level: 9 }).length;

  totalRaw += raw;
  totalGzip += gzip;

  if (rel.endsWith('.woff2')) {
    fontRaw += raw;
    fontGzip += gzip;
  } else {
    codeRaw += raw;
    codeGzip += gzip;
  }

  if (rel.startsWith('js/games/') && rel.endsWith('.js')) {
    miniGames.push({ rel, raw, gzip });
  }

  if (AUDIO_EXT_RE.test(rel)) {
    audioViolations.push({ rel, raw });
  }

  rows.push({ rel, raw, gzip });
}

// Also verify assets/audio contains zero audio binaries
const audioDir = join(rootDir, 'assets', 'audio');
try {
  for (const file of await walk(audioDir)) {
    if (AUDIO_EXT_RE.test(file)) {
      const info = await stat(file);
      audioViolations.push({ rel: relative(rootDir, file).replaceAll('\\', '/'), raw: info.size });
    }
  }
} catch {
  // Ignore if assets/audio missing
}

console.log('=== Safar-e Riazi-ye Dovvom — Bundle Budget Report ===\n');
console.log(`${'File'.padEnd(52)} ${'Raw'.padStart(11)} ${'Gzip'.padStart(11)}`);
console.log('-'.repeat(76));
for (const row of rows) {
  console.log(`${row.rel.padEnd(52)} ${fmtKb(row.raw).padStart(11)} ${fmtKb(row.gzip).padStart(11)}`);
}
console.log('-'.repeat(76));
console.log(`${'App Shell + Code (excl. fonts)'.padEnd(52)} ${fmtKb(codeRaw).padStart(11)} ${fmtKb(codeGzip).padStart(11)}`);
console.log(`${'Local Vazirmatn WOFF2 Fonts'.padEnd(52)} ${fmtKb(fontRaw).padStart(11)} ${fmtKb(fontGzip).padStart(11)}`);
console.log(`${'TOTAL BUILD (dist/)'.padEnd(52)} ${fmtKb(totalRaw).padStart(11)} ${fmtKb(totalGzip).padStart(11)}`);
console.log('');

let failed = false;

if (fontRaw > MAX_FONT_RAW_BYTES) {
  console.error(`FAIL: Vazirmatn WOFF2 raw size (${fmtKb(fontRaw)}) exceeds 90.00 KB limit.`);
  failed = true;
} else {
  console.log(`PASS: Vazirmatn WOFF2 raw size (${fmtKb(fontRaw)}) <= 90.00 KB.`);
}

for (const game of miniGames) {
  if (game.gzip > MAX_MINIGAME_GZIP_BYTES) {
    console.error(`FAIL: Mini-game ${game.rel} (${fmtKb(game.gzip)} Gzip) exceeds 35.00 KB limit.`);
    failed = true;
  } else {
    console.log(`PASS: Mini-game ${game.rel} (${fmtKb(game.gzip)} Gzip) <= 35.00 KB.`);
  }
}

const byIsland = new Map();
for (const game of miniGames) {
  const parts = game.rel.split('/');
  const group = parts.length >= 4 ? parts[2] : parts[2]?.replace(/\.js$/, '');
  if (!group) continue;
  const prev = byIsland.get(group) ?? { raw: 0, gzip: 0 };
  byIsland.set(group, { raw: prev.raw + game.raw, gzip: prev.gzip + game.gzip });
}
for (const [islandKey, totals] of byIsland.entries()) {
  const label = `Island bundle js/games/${islandKey}/ (${fmtKb(totals.raw)} raw, ${fmtKb(totals.gzip)} Gzip)`;
  if (totals.gzip > MAX_MINIGAME_GZIP_BYTES) {
    console.error(`FAIL: ${label} exceeds 35.00 KB Gzip combined limit.`);
    failed = true;
  } else {
    console.log(`PASS: ${label} <= 35.00 KB Gzip.`);
  }
}

if (audioViolations.length > 0) {
  for (const v of audioViolations) {
    console.error(`FAIL: Audio binary forbidden (${v.rel}, ${v.raw} bytes). Use Web Audio API.`);
  }
  failed = true;
} else {
  console.log('PASS: Audio file budget = 0 bytes (100% procedural Web Audio API).');
}

if (failed) {
  process.exit(1);
}
