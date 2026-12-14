// Bundles door.js (the 3D sale-year picture, used by the home page and the portal) and home.js (the home page's
// supply cubes and proof diagram) into /b/door.js and /b/home.js. three.js goes into a shared chunk, /b/c-<hash>.js,
// so a page that loads both downloads it once.  Run from this folder: node build-door.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../b');
for (const f of readdirSync(out)) if (/^c-[A-Z0-9]+\.js$/.test(f)) unlinkSync(path.join(out, f)); // old shared chunks
await build({
  entryPoints: { door: path.join(here, 'door.js'), home: path.join(here, 'home.js') },
  outdir: out, splitting: true, chunkNames: 'c-[hash]',
  bundle: true, minify: true, format: 'esm', target: ['es2020'], legalComments: 'none',
  nodePaths: [process.env.NODE_PATH || path.join(here, 'node_modules')],
});
console.log('built b/door.js and b/home.js');
