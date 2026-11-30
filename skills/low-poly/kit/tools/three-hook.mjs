// Resolves `three` and `three/addons/` to a three.js 0.186.1 folder on disk, so
// the pieces' modules load in Node. It looks in ./node_modules/three (npm i -D
// three@0.186.1) unless THREE_DIR points at another copy.
import { resolve as resolvePath } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = process.env.THREE_DIR ?? resolvePath('node_modules/three');
const three = pathToFileURL(`${dir}/`).href;

export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: `${three}build/three.module.js`, shortCircuit: true };
  if (specifier.startsWith('three/addons/')) return { url: `${three}examples/jsm/${specifier.slice(13)}`, shortCircuit: true };
  return next(specifier, context);
}
