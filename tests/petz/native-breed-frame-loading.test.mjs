import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeBallzInitialization } from '../../web/petz/native-ballz-initialization.js';
import { createNativeRawFrameHost } from '../../web/petz/native-raw-frame-groups.js';
import { createNativeBreedFrameLoading } from '../../web/petz/native-breed-frame-loading.js';
import { createNativeResourceLibrary, NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE } from '../../web/petz/native-resource-library.js';

// The repository root, so the Python helper and its petz package resolve from any working directory.
const root = fileURLToPath(new URL('../..', import.meta.url));

test('Bunny supplementary BN BHD owns real copied header/vectors and links beside main Ballz', { skip: !process.env.PETZ_GAME_DIR }, () => {
  const result = spawnSync(root + '.venv/Scripts/python.exe', ['-c', "import base64,os;from pathlib import Path;from server.petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Catz/Bunny.cat').get('BHD','BN')).decode())"], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || String(result.error));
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

// A toy's downloaded frames (LoadDownloadedScripts 47d2f0 with its frames byte set) carry the
// toy's library: the XBallzData clones it into +10 (452af0, virtual +8) and the destructor
// deletes it through its virtual +0 (452c87..452c94), not as an XMemory. The Music Box's dog
// frames (_DOG_MBOX_H1) are version 14, so _LoadBallzHeader rejects them (451ae5..451aed,
// code 9) and LoadBreedFrames' catch destroys the half-built node, library included.
function moduleWorld(file, resourceName, type, field150) {
  const result = spawnSync(root + '.venv/Scripts/python.exe', ['-c', `import base64,os;from pathlib import Path;from server.petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/${JSON.stringify(file)}).get('BHD',${JSON.stringify(resourceName)})).decode())`], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || String(result.error));
  const bytes = new Uint8Array(Buffer.from(result.stdout.trim(), 'base64'));
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), module = { toy: file }, base = {};
  const error = { code: 0, parameter: '', previousCode: 0 }, diagnostics = [];
  const world = { ...memory.hostServices,
    getNativeBreedFrameStackBytes: size => new Uint8Array(size).fill(0xcc),
    getRawMemoryErrorState: () => error, reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    getShlGlobals: () => ({ flag18: 0, field38: '', field518: base, field528: [], field52c: 0, field51c: [], field520: 0 }),
    updateInitGasGuage() {}, getLastError: () => 0,
    findResource(owner, name, kind) { if (owner !== module) return null; assert.equal(name.toUpperCase(), resourceName); /* FindResourceA ignores case */ assert.equal(kind.toLowerCase(), type); return { bytes }; },
    sizeofResource: (_, value) => value.bytes.length, loadResource: (_, value) => value,
    lockResource: value => value.bytes, freeResource() {},
  };
  const libraries = createNativeResourceLibrary(world);
  world.getRawMemoryLibrary = value => libraries.clone(value); world.getRawMemoryLibraryHandles = value => libraries.handles(value);
  Object.assign(world, createNativeRawFrameHost(world).hostServices);
  const owner = createNativeBallzInitialization(null, world).construct(world.allocateNativePetConstruction(0xb220), null);
  owner.field150 = field150;
  const toy = libraries.constructSmall({}, module, null); //the toy's +4 library list
  return { memory, world, owner, toy, diagnostics };
}
test('a toy library cloned into downloaded frames is deleted with them', { skip: !process.env.PETZ_GAME_DIR }, () => {
  const { memory, world, owner, toy } = moduleWorld('Resource/Catz/Bunny.cat', 'BN', 'bhd', 67);
  const api = createNativeBreedFrameLoading(world), initial = memory.diagnostics().heapAllocations;
  const node = api.create(owner, String.raw`\PtzFiles\cat\bn\BN.bhd`, toy);
  assert.equal(node.field10.field0, NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE); assert.equal(toy.field4.field4, node.field10.field4);
  api.destroy(node, 1);
  assert.equal(toy.field4.field4, toy.field4, 'the clone leaves the toy library ring');
  assert.equal(memory.diagnostics().heapAllocations, initial); assert.equal(memory.stackDiagnostics().frames, 0);
});
test('the Music Box dog frames are version 14 and fail as the original fails, freeing the node', { skip: !process.env.PETZ_GAME_DIR }, () => {
  const { memory, world, owner, toy, diagnostics } = moduleWorld('Resource/Toyz/Music Box.toy', '_DOG_MBOX_H1', 'bhd', 67);
  const api = createNativeBreedFrameLoading(world), initial = memory.diagnostics().heapAllocations;
  assert.throws(() => api.create(owner, String.raw`\ptzfiles\dog\_dog_mbox_h1\_dog_mbox_h1.scp`, toy), value => value.nativeCode === 9);
  assert.deepEqual(diagnostics[0].slice(0, 1).concat(diagnostics[0].slice(2)), [0x63fbb8, 14, 15], 'Verison number is 14 and should be 15');
  assert.equal(toy.field4.field4, toy.field4);
  assert.equal(memory.diagnostics().heapAllocations, initial); assert.equal(memory.stackDiagnostics().frames, 0);
});
test('with a shared deleteRawMemoryLibrary service (production routing) the frames library goes to it', { skip: !process.env.PETZ_GAME_DIR }, () => {
  const { memory, world, owner, toy } = moduleWorld('Resource/Catz/Bunny.cat', 'BN', 'bhd', 67), deleted = [];
  const libraries = createNativeResourceLibrary(world);world.deleteRawMemoryLibrary = (value, flags) => { deleted.push(value); return libraries.deleteLibrary(value, flags); };
  const api = createNativeBreedFrameLoading(world), initial = memory.diagnostics().heapAllocations;
  const node = api.create(owner, String.raw`\PtzFiles\cat\bn\BN.bhd`, toy), library = node.field10;
  api.destroy(node, 1);
  assert.equal(deleted.length, 2, 'the BHD XMemory deletes its own +1c clone, then the node its +10');
  assert.equal(deleted[1], library);
  assert.equal(memory.diagnostics().heapAllocations, initial);
});
