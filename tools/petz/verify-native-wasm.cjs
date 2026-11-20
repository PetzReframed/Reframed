const {readFileSync, mkdtempSync, rmSync, realpathSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {resolve, join, dirname, basename} = require('node:path');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const root = resolve(__dirname, '../..');
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json')));
for (const name of ['assemblyscript', 'binaryen', 'long']) {
  const installed = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'))).version;
  const pinned = lock.packages[`node_modules/${name}`].version;
  if (installed !== pinned) throw Error(`${name}: installed ${installed}, lockfile ${pinned}; run npm ci`);
}
const temporaryRoot = realpathSync(tmpdir());
const directory = realpathSync(mkdtempSync(join(temporaryRoot, 'petz-wasm-verify-')));
try {
  // Match build:wasm exactly, except its output destinations. Never rewrite web/.
  const common = ['wasm/native-wasm-kernels.ts', '-O3', '--noAssert', '--runtime', 'stub', '--initialMemory', '32'];
  for (const simd of [true, false]) {
    const name = `native-wasm-kernels${simd ? '' : '-scalar'}.wasm`;
    const output = join(directory, name);
    const result = spawnSync(process.execPath, [join(root, 'node_modules/assemblyscript/bin/asc.js'), ...common, ...(simd ? ['--enable', 'simd'] : []), '-o', output], {cwd: root, stdio: 'inherit'});
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error(`Compiler failed for ${name}: ${result.status}`);
    const actual = readFileSync(output), committed = readFileSync(join(root, 'web', 'petz', name));
    const hash = bytes => createHash('sha256').update(bytes).digest('hex');
    console.log(`${name}: ${actual.length} bytes; rebuilt sha256 ${hash(actual)}; committed sha256 ${hash(committed)}`);
    if (!actual.equals(committed)) throw Error(`${name} does not match the committed binary`);
  }
  console.log('Both committed WASM modules reproduce byte for byte.');
} finally {
  const cleanupTarget = realpathSync(directory);
  if (cleanupTarget !== directory || dirname(cleanupTarget) !== temporaryRoot || !basename(directory).startsWith('petz-wasm-verify-')) {
    throw Error("Refusing cleanup outside the verifier's temporary directory");
  }
  rmSync(directory, {recursive: true, force: true});
}
