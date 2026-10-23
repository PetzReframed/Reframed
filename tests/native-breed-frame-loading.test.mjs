import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeBallzInitialization } from '../web/native-ballz-initialization.js';
import { createNativeRawFrameHost } from '../web/native-raw-frame-groups.js';
import { createNativeBreedFrameLoading } from '../web/native-breed-frame-loading.js';

test('Bunny supplementary BN BHD owns real copied header/vectors and links beside main Ballz', { skip: !process.env.PETZ_GAME_DIR }, () => {
  const result = spawnSync('.venv/Scripts/python.exe', ['-c', "import base64,os;from pathlib import Path;from petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Catz/Bunny.cat').get('BHD','BN')).decode())"], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const bytes = new Uint8Array(Buffer.from(result.stdout.trim(), 'base64'));
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), module = {};
  const error = { code: 0, parameter: '', previousCode: 0 }, diagnostics = [];
  const world = { ...memory.hostServices,
    getNativeBreedFrameStackBytes: size => new Uint8Array(size).fill(0xcc),
    getRawMemoryErrorState: () => error, reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    getShlGlobals: () => ({ flag18: 0, field38: '', field518: module, field528: [], field52c: 0, field51c: [], field520: 0 }),
    updateInitGasGuage() {},
    findResource(owner, name, type) { assert.equal(owner, module); assert.equal(name, 'BN'); assert.equal(type.toLowerCase(), 'bhd'); return { bytes }; },
    sizeofResource: (_, value) => value.bytes.length, loadResource: (_, value) => value,
    lockResource: value => value.bytes, freeResource() {},
  };
  Object.assign(world, createNativeRawFrameHost(world).hostServices);
  const main = createNativeBallzInitialization(null, world).construct(world.allocateNativePetConstruction(0xb220), null);
  main.field150 = 67;
  const api = createNativeBreedFrameLoading(world), initial = memory.diagnostics().heapAllocations;
  api.load(main, '\\PtzFiles\\cat\\bn\\BN.bhd');
  const first = main.field178;
  assert.equal(first.field0, 0x5a94d4); assert.equal(first.fieldc, main);
  assert.equal(first.field150, 67); assert.ok(first.field154 > 0); assert.ok(first.field164);
  assert.equal(main.field4, first); assert.equal(first.field4, main); assert.equal(main.field8, first);
  assert.equal(memory.stackDiagnostics().frames, 0);
  api.load(main, '\\PtzFiles\\cat\\bn\\BN.bhd');
  assert.notEqual(main.field178, first); assert.throws(() => memory.bytes(first), /freed/);
  assert.equal(main.field4, main.field178); assert.equal(main.field8, main.field178);
  api.destroy(main.field178, 1); main.field178 = null;
  assert.equal(main.field4, main); assert.equal(main.field8, main);
  assert.equal(memory.diagnostics().heapAllocations, initial);
  main.field150 = 68;
  assert.throws(() => api.load(main, '\\PtzFiles\\cat\\bn\\BN.bhd'), value => value.nativeCode === 9);
  assert.equal(main.field178, null); assert.equal(main.field4, main);
  assert.equal(memory.diagnostics().heapAllocations, initial); assert.equal(memory.stackDiagnostics().frames, 0);
  assert.equal(diagnostics[0][0], 0x6444a8);
});
