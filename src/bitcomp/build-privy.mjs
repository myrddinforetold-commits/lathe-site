// Bundles privy.src.jsx (Privy + React) into b/privy.js, loaded only when a buyer picks "Sign in with email".
// Needs the packages from a folder holding @privy-io/react-auth, react, react-dom and viem:
//   NODE_PATH=/path/to/node_modules node build-privy.mjs
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const nm = process.env.NODE_PATH || path.join(here, 'node_modules');
await build({
  entryPoints: [path.join(here, 'privy.src.jsx')],
  outfile: path.join(here, '../../b/privy.js'),
  bundle: true, minify: true, format: 'esm', target: ['es2022'], legalComments: 'none',
  jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment',
  define: { 'process.env.NODE_ENV': '"production"', global: 'globalThis' },
  nodePaths: [nm],
  logLevel: 'warning',
});
