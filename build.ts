#!/usr/bin/env bun
// Builds the static site into dist/ (or --outdir=<path>).
// With --debug, builds the one with the debug menu into dist-debug/, so the two can't be mixed up.
import { rm } from 'node:fs/promises';

const debug = process.argv.includes('--debug');
const outdir = process.argv.find((a) => a.startsWith('--outdir='))?.slice(9) || (debug ? 'dist-debug' : 'dist');
await rm(outdir, { recursive: true, force: true });

const { outputs } = await Bun.build({
  entrypoints: [debug ? 'src/debug/index.html' : 'src/index.html'],
  outdir,
  minify: true,
  splitting: true,
  sourcemap: 'linked',
  target: 'browser',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
});
for (const { path, size } of outputs) console.log(`${path}  ${(size / 1024).toFixed(0)} KB`);
