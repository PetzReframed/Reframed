import test from 'node:test';
import {execFileSync} from 'node:child_process';

// Each case has its own process and VM module realm: no changes to production,
// its import.meta URL, or other tests' WebAssembly globals. The unchanged source
// is evaluated with an HTTPS identifier to exercise its browser loading branch.
const runner = String.raw`
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const mode = process.argv[1];
const source = readFileSync('web/petz/native-wasm-kernels.js', 'utf8');
const simd = readFileSync('web/petz/native-wasm-kernels.wasm');
const scalar = readFileSync('web/petz/native-wasm-kernels-scalar.wasm');
const requests = [], attempts = [];
const wasm = Object.create(WebAssembly);
wasm.instantiate = async bytes => {
  const name = Buffer.from(bytes).equals(simd) ? 'simd' : 'scalar';
  attempts.push(name);
  if (mode === 'refused' || (mode === 'scalar' && name === 'simd')) throw new WebAssembly.CompileError('host refuses compilation');
  return WebAssembly.instantiate(bytes);
};
wasm.instantiateStreaming = async response => {
  attempts.push('stream');
  // Real streaming compilation rejects our intentionally incorrect MIME type.
  return WebAssembly.instantiateStreaming(response);
};
const context = vm.createContext({URL, Uint8Array, Uint8ClampedArray, Uint16Array,
  WebAssembly: mode === 'absent' ? undefined : wasm,
  fetch: async url => {
    const scalarRequest = url.pathname.endsWith('-scalar.wasm');
    requests.push(scalarRequest ? 'scalar' : 'simd');
    return new Response(scalarRequest ? scalar : simd, {status: mode === 'missing' ? 404 : 200, headers: {'Content-Type': 'application/octet-stream'}});
  }});
const module = new vm.SourceTextModule(source, {context, identifier: 'https://wasm.test/native-wasm-kernels.js', initializeImportMeta(meta) {meta.url = 'https://wasm.test/native-wasm-kernels.js';}});
await module.link(() => {throw Error('Unexpected dependency');});
await module.evaluate();
const kernels = await module.namespace.nativeWasmKernelsLoaded;
if (['absent', 'refused', 'missing'].includes(mode)) {
  assert.equal(kernels, null);
  assert.equal(module.namespace.nativeWasmKernels.ready, false);
  assert.deepEqual(requests, mode === 'absent' ? [] : ['simd', 'scalar']);
  assert.deepEqual(attempts, mode === 'refused' ? ['stream', 'simd', 'stream', 'scalar'] : []);
} else {
  assert.equal(kernels.ready, true);
  assert.equal(kernels.simd, mode !== 'scalar');
  assert.equal(module.namespace.nativeWasmKernels.ready, true);
  assert.deepEqual(requests, mode === 'scalar' ? ['simd', 'scalar'] : ['simd']);
  assert.deepEqual(attempts, mode === 'scalar' ? ['stream', 'simd', 'stream', 'scalar'] : ['stream', 'simd']);
  const {u8} = kernels.reserve(64);
  u8.set([7, 19, 241, 8, 20, 242]);
  kernels.bgrToRgba(0, 32, 2);
  assert.deepEqual([...u8.slice(32, 40)], [241, 19, 7, 255, 242, 20, 8, 255]);
}
`;
for (const [mode, description] of [
  ['stream', 'wrong MIME falls back to byte compilation and runs the real SIMD kernel'],
  ['scalar', 'SIMD rejection loads and runs the real scalar kernel'],
  ['refused', 'refused compilation of both modules leaves JS fallback available'],
  ['absent', 'no WebAssembly leaves JS fallback available without fetching'],
  ['missing', 'failed HTTP loads leave JS fallback available without compiling'],
]) test(description, () => {
  execFileSync(process.execPath, ['--experimental-vm-modules', '--input-type=module', '-e', runner, mode], {
    cwd: new URL('../..', import.meta.url), encoding: 'utf8', timeout: 30000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
});
