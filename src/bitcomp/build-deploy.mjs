// Bundles deploy.src.js with ethers and the compiled contracts into /b/deploy.js.  Run: node build-deploy.mjs
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
await build({ entryPoints: [path.join(here, 'deploy.src.js')], outfile: path.join(here, '../../b/deploy.js'), bundle: true, minify: true, format: 'esm', target: ['es2022'], legalComments: 'none', loader: { '.json': 'json' },
  nodePaths: [process.env.NODE_PATH || path.join(here, 'node_modules')] });
console.log('built b/deploy.js');
