// Bundles door.js with three.js into /b/door.js.  Run from this folder: node build-door.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
await build({
  entryPoints: [path.join(here, 'door.js')],
  outfile: path.join(here, '../../b/door.js'),
  bundle: true, minify: true, format: 'esm', target: ['es2020'], legalComments: 'none',
  nodePaths: [process.env.NODE_PATH || path.join(here, 'node_modules')],
});
console.log('built b/door.js');
