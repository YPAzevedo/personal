#!/usr/bin/env bun
// Builds the static site into dist/ (or --outdir=<path>).
import { rm } from 'node:fs/promises';

const outdir = process.argv.find((a) => a.startsWith('--outdir='))?.slice(9) || 'dist';
await rm(outdir, { recursive: true, force: true });

const { outputs } = await Bun.build({
  entrypoints: ['src/index.html'],
  outdir,
  minify: true,
  splitting: true,
  sourcemap: 'linked',
  target: 'browser',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
});
for (const { path, size } of outputs) console.log(`${path}  ${(size / 1024).toFixed(0)} KB`);
