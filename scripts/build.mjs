import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
const distDir = join(rootDir, 'dist');
const tscPath = join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');

await rm(distDir, { recursive: true, force: true });
await mkdir(join(distDir, 'assets', 'fonts'), { recursive: true });

execFileSync(process.execPath, [tscPath, '-p', join(rootDir, 'tsconfig.json')], {
  cwd: rootDir,
  stdio: 'inherit',
});

await cp(join(rootDir, 'index.html'), join(distDir, 'index.html'));
await cp(join(rootDir, 'src', 'ui', 'styles.css'), join(distDir, 'styles.css'));

const publicDir = join(rootDir, 'public');
for (const entry of await readdir(publicDir)) {
  await cp(join(publicDir, entry), join(distDir, entry), { recursive: true });
}

const fontsDir = join(rootDir, 'assets', 'fonts');
for (const entry of await readdir(fontsDir)) {
  if (entry.endsWith('.woff2')) {
    await cp(join(fontsDir, entry), join(distDir, 'assets', 'fonts', entry));
  }
}

console.log('Build completed successfully -> dist/');
