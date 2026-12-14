// Bundles sale.src.js with ethers into /b/sale.js.  Run: node build-sale.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
await build({ entryPoints: [path.join(here, 'sale.src.js')], outfile: path.join(here, '../../b/sale.js'), bundle: true, minify: true, format: 'esm', target: ['es2022'], legalComments: 'none', loader: { '.json': 'json' },
  nodePaths: [process.env.NODE_PATH || path.join(here, 'node_modules')] });
console.log('built b/sale.js');
