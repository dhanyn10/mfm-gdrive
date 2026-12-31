import { build, context } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const watch = process.argv.includes('--watch');

const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: true,
  logLevel: 'info',
  absWorkingDir: root,
};

// Main process: keep npm dependencies external (Electron runtime resolves them
// from node_modules), bundle local shared TypeScript sources.
const mainOptions = {
  ...common,
  entryPoints: [path.join(root, 'src/main/main.ts')],
  outfile: path.join(root, 'dist-main/main.cjs'),
  packages: 'external',
};

// Preload runs sandboxed: it may only require 'electron'; everything else
// (shared IPC contract, types) is bundled into a single file.
const preloadOptions = {
  ...common,
  entryPoints: [path.join(root, 'src/main/preload.ts')],
  outfile: path.join(root, 'dist-main/preload.cjs'),
  external: ['electron'],
};

if (watch) {
  const [mainCtx, preloadCtx] = await Promise.all([
    context(mainOptions),
    context(preloadOptions),
  ]);
  await Promise.all([mainCtx.watch(), preloadCtx.watch()]);
} else {
  await Promise.all([build(mainOptions), build(preloadOptions)]);
}
