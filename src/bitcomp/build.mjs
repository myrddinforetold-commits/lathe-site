// Bundles main.js with three.js, GSAP and Lenis into /b/bitcomp.js.
// Run from this folder: node build.mjs   (needs: npm i three gsap lenis esbuild)
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [path.join(here, 'main.js')],
  outfile: path.join(here, '../../b/bitcomp.js'),
  bundle: true, minify: true, format: 'esm', target: ['es2020'], legalComments: 'none',
  nodePaths: [process.env.NODE_PATH || path.join(here, 'node_modules')],
});
console.log('built b/bitcomp.js');
