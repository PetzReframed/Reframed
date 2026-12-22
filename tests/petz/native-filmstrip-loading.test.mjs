import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { breedResource } from './custom-breed-fixture.mjs';
import { gameFiles, gameFilesAvailable } from './game-files.mjs';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeFilmstripLoading, initializeNativeFilmstripCache, getNativeFilmstripCache } from '../../web/petz/native-filmstrip-loading.js';
import { createNativeTextureBitmap } from '../../web/petz/native-texture-bitmap.js';
import { createNativeBreedConstruction } from '../../web/petz/native-breed-construction.js';
import { initializeNativeBehaviorRegistries } from '../../web/petz/native-behavior-registry.js';
import { createNativeSpecialBreedInitialization } from '../../web/petz/native-special-breed-initialization.js';
import { createNativeBallzInitialization } from '../../web/petz/native-ballz-initialization.js';
import { createNativeBallzHeader } from '../../web/petz/native-ballz-header.js';

function fixture(bytes) {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const module = {}, events = [];
  const world = { ...memory.hostServices,
    getShlGlobals: () => ({ flag18: 0, field38: '', field518: module, field528: [], field52c: 0, field51c: [], field520: 0 }),
    getRawMemoryErrorState: () => ({ code: 0, parameter: '', previousCode: 0 }), updateInitGasGuage() {},
    getNativeFilmstripStackBytes: size => new Uint8Array(size).fill(0xcc),
    findResource(owner, name, type) { assert.equal(owner, module); events.push([name, type]); return { bytes }; },
    sizeofResource: (_, resource) => resource.bytes.length,
    loadResource: (_, resource) => resource, lockResource: resource => resource.bytes, freeResource() {},
  };
  initializeNativeFilmstripCache(world, memory);
  const api = createNativeFilmstripLoading(world);
  const construct = () => api.construct(world.allocateNativePetConstruction(0x150), null);
  return { memory, world, events, api, construct };
}
function packet() {
  const bytes = new Uint8Array(8 + 1 + 8 + 24 + 4 + 3), data = new DataView(bytes.buffer);
  data.setUint32(0, 1, true); // one offset0 sprite
  data.setUint32(9, 32, true); data.setUint32(13, 1, true);
  for (let i = 0; i < 6; i++) data.setInt32(17 + i * 4, i * 3, true);
  data.setUint32(41, 3, true); bytes.set([1, 2, 3], 45); return bytes;
}
test('cold and warm filmstrips share copied SPR data and retain separate native Stacks', () => {
  const f = fixture(packet()), first = f.construct();
  assert.equal(f.api.load(first, 'icons\\Icon.spr'), true);
  const cache = getNativeFilmstripCache(f.world);
  assert.equal(cache.field4, 1); assert.equal(first.field148, cache.field0[0]);
  assert.equal(first.field148.field0, 1); assert.equal(first.field148.field88, 1);
  assert.equal(first.field148.field84[0].field14, 0);
  assert.equal(first.field148.field84[0].field1c, 1);
  assert.equal(first.field114.field94, 256); assert.equal(first.field114.words.length, 256);
  assert.ok(first.field114.words.every(value => value === 0));
  const second = f.construct();
  assert.equal(f.api.load(second, 'icons\\Icon.spr'), true);
  assert.equal(second.field148, first.field148); assert.notEqual(second.field114, first.field114);
  assert.equal(first.field148.field0, 2); assert.equal(f.events.length, 1);
  assert.equal(f.api.load(second, null), true); // loaded flag precedes path checks
  assert.equal(f.memory.stackDiagnostics().frames, 0);
  assert.throws(() => initializeNativeFilmstripCache(f.world, f.memory), /one process/);
});
test('cache path comparison is case-sensitive and null paths retain an unloaded strip', () => {
  const f = fixture(packet()), first = f.construct();
  assert.equal(f.api.load(first, null), false); assert.equal(first.field110, 0);
  f.api.load(first, 'Icon.spr'); f.api.load(f.construct(), 'icon.spr');
  assert.equal(getNativeFilmstripCache(f.world).field4, 2);
});
test('imported items keep separate frames under the same SPR name as their template', () => {
  const f = fixture(packet()), stock = {bytes: packet()}, first = {importedItem: true, bytes: packet()};
  const second = {importedItem: true, bytes: packet()};
  first.bytes[45] = 8;
  second.bytes[45] = 9;
  Object.assign(f.world, {
    getRawMemoryLibrary: library => library,
    getRawMemoryLibraryHandles: library => [library.module, null],
    deleteRawMemoryLibrary() {},
    findResource: module => module
  });
  function load(module) {
    const film = f.construct();
    film.field4 = {module};
    assert.equal(f.api.load(film, 'Icon.spr'), true);
    return film.field148;
  }
  for (const module of [first, stock, second]) {
    const entry = load(module);
    assert.equal(f.memory.bytes(entry.field84[0].field8)[0], module.bytes[45]);
    assert.equal(load(module), entry);
  }
  assert.equal(getNativeFilmstripCache(f.world).field4, 3);
});
test('parked room owners keep their frames across live switches, including bare Circus filenames', () => {
  const f = fixture(packet()), original = packet(), restored = packet();
  restored[45] = 9;
  let restoredSource = false;
  f.world.findResource = () => restoredSource
    ? {bytes: restored, restored: 'Petz 4 Circus'} : {bytes: original};
  function load(path) {
    const film = f.construct();
    assert.equal(f.api.load(film, path), true);
    return film;
  }
  const paths = ['Band_X1.spr', '\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Fire.spr', '\\Art\\Sprites\\Adpt\\Adpt.spr'];
  const classic = paths.map(load);
  f.world.restoredRoomSet = {};
  restoredSource = true;
  const changed = paths.map(load);
  for (const [index, path] of paths.entries()) {
    const old = classic[index].field148, current = changed[index].field148;
    assert.notEqual(old, current);
    assert.equal(f.memory.bytes(old.field84[0].field8)[0], 1);
    assert.equal(f.memory.bytes(current.field84[0].field8)[0], 9);
    assert.equal(new TextDecoder().decode(current.name.subarray(0, current.name.indexOf(0))), path);
  }
  f.world.restoredRoomSet = null;
  restoredSource = false;
  for (const [index, path] of paths.entries()) {
    assert.equal(load(path).field148, classic[index].field148);
    createNativeTextureBitmap(f.world).destroy(changed[index], 1);
    assert.equal(classic[index].field148.field0, 2);
  }
  restoredSource = true;
  f.world.restoredRoomSet = {};
  for (const path of paths) assert.equal(f.memory.bytes(load(path).field148.field84[0].field8)[0], 9);
  assert.equal(getNativeFilmstripCache(f.world).field4, paths.length * 2);
});
test('unchanged breed and toy strips share their native entries in both room sets, even for a pinned basename', () => {
  const f = fixture(packet());
  const paths = ['Toyz\\Ball.spr', 'AdptIcon_BunnyF.spr', 'Handle.spr'];
  const originals = paths.map(path => {
    const film = f.construct();
    f.api.load(film, path);
    return film.field148;
  });
  f.world.restoredRoomSet = {};
  for (const [index, path] of paths.entries()) {
    const film = f.construct();
    f.api.load(film, path);
    assert.equal(film.field148, originals[index]);
  }
  assert.equal(getNativeFilmstripCache(f.world).field4, paths.length);
});
test('process cache662120 is reached through a breed module scoped world and adapters of the initialized world', () => {
  // registerStartupProvider gives every breed module a Proxy of the world; pet
  // states (State1/State12 Hair Ball, switchSprite Bone/Stick) spawn toys with it.
  const f = fixture(packet()), scoped = new Proxy(f.world, { get: (target, name, receiver) => Reflect.get(target, name, receiver) });
  const first = f.construct(), second = f.construct();
  assert.equal(createNativeFilmstripLoading(scoped).load(first, 'Toyz\\Ball.spr'), true);
  assert.equal(getNativeFilmstripCache(scoped), getNativeFilmstripCache(f.world));
  assert.equal(createNativeFilmstripLoading(Object.create(f.world)).load(second, 'Toyz\\Ball.spr'), true);
  assert.equal(second.field148, first.field148); assert.equal(first.field148.field0, 2); assert.equal(f.events.length, 1);
  assert.throws(() => initializeNativeFilmstripCache(scoped, f.memory), /one process/);
  assert.throws(() => getNativeFilmstripCache(new Proxy({}, {})), /explicit process cache initialization/);
});
test('native allocation unwind destroys XMemory and stack; ordinary host errors retain the reached prefix', () => {
  for (const native of [false, true]) {
    const f = fixture(packet()), strip = f.construct(), allocator = f.world.allocateNativePetConstruction;
    const error = new Error('allocation boundary'); if (native) error.nativeCode = 1;
    f.world.allocateNativePetConstruction = size => { if (size === 0x90) throw error; return allocator(size); };
    assert.throws(() => f.api.load(strip, 'Icon.spr'), value => value === error);
    assert.equal(strip.field148, null); assert.equal(strip.field110, 0);
    assert.equal(f.memory.stackDiagnostics().frames, native ? 0 : 1);
  }
});
test('all eight Bunny/Pig icons load through real cache and constructed actor tails', {
  skip: !process.env.PETZ_GAME_DIR && !gameFilesAvailable && 'Set PETZ_GAME_DIR or provide the tracked Petz assets and PETZ_TEST_PYTHON.',
}, async () => {
  const paths = ['Resource/Catz/Bunny.cat', 'Resource/Dogz/Pig.dog'];
  const [bunnyBytes, pigBytes] = process.env.PETZ_GAME_DIR
    ? paths.map(path => new Uint8Array(readFileSync(join(process.env.PETZ_GAME_DIR, path))))
    : gameFiles(...paths);
  function resource(bytes, type, name) {
    const { offset, size } = breedResource(bytes, type, name);
    return bytes.subarray(offset, offset + size);
  }
  // The tracked tree already separates this header from the species DLL and its pictures.
  const CAT = process.env.PETZ_GAME_DIR
    ? readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', 'Catz 5 Rez.dll')).subarray(11241920, 11241920 + 67334)
    : readFileSync(new URL('../../resources/petz/species/catz/animations/CAT.bhd', import.meta.url));
  const headers = { CAT, BN: resource(bunnyBytes, 'BHD', 'BN') };
  assert.equal(createHash('sha256').update(headers.CAT).digest('hex'), '59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67');
  const resources = [];
  for (const [bytes, stem] of [[bunnyBytes, 'NewBreed'], [pigBytes, 'pg']]) {
    for (const prefix of ['CaseIcon_', 'AdptIcon_']) for (const sex of ['F', 'M']) {
      const name = prefix + stem + sex;
      resources.push([name, resource(bytes, 'SPR', name)]);
    }
  }
  const data = new Map();
  for (const [name, bytes] of resources) {
    data.set(name.toUpperCase(), bytes);
    const f = fixture(bytes), strip = f.construct();
    assert.equal(f.api.load(strip, name + '.spr'), true, name);
    assert.ok(strip.field148.field88 > 0, name);
    assert.ok(strip.field148.field84[0].field1c > 0, name);
    assert.equal(strip.fieldc, 1); assert.equal(f.memory.stackDiagnostics().frames, 0);
  }
  const f = fixture(packet());
  Object.assign(f.world, { nextRandom: () => 0, nextUnixTime: () => 123, nextMilliseconds: () => 1234,
    getNativeNullSprite: () => null, resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getNativeBreedInitializationStackBytes: n => new Uint8Array(n).fill(0xa5),
    getNativeBreedFrameStackBytes: n => new Uint8Array(n).fill(0xa5),
    findResource(_, name, type) { const bytes = type.toLowerCase() === 'bhd' ? headers[name.toUpperCase()] : data.get(name.toUpperCase()); assert.ok(bytes); return { bytes }; },
  });
  initializeNativeBehaviorRegistries(f.world);
  for (const [bytes, pig] of [[bunnyBytes, false], [pigBytes, true]]) {
    const module = {};
    const factory = await createNativeBreedConstruction(module, bytes, f.memory, f.world);
    Object.assign(f.world, factory.hostServices);
    const actor = factory.getSprite(new Uint8Array(0x430), null);
    if (!pig) {
      const ballz = createNativeBallzInitialization(null, f.world).construct(f.world.allocateNativePetConstruction(0xb220), null);
      ballz.field14.set(new TextEncoder().encode('\\PtzFiles\\cat\\\0'));
      ballz.field118.set(new TextEncoder().encode('CAT\0'));
      createNativeBallzHeader(null, f.world).load(ballz);
      actor.execution.field3080 = ballz;
    }
    const special = await createNativeSpecialBreedInitialization(module, bytes, f.world);
    special.finishNativeSpecialBreedInitialization(actor, module, 0x468);
    if (!pig) assert.equal(actor.execution.field3080.field178.field150, actor.execution.field3080.field150);
    for (let i = 0; i < 4; i++) {
      const strip = actor.execution[`field${((pig ? 0x4bf4 : 0x4bdc) + i * 4).toString(16)}`];
      assert.equal(strip.field110, 1); assert.equal(strip.fieldc, 1); assert.ok(strip.field148.field88 > 0);
      assert.equal(strip.field0.module, module);
    }
  }
  assert.equal(getNativeFilmstripCache(f.world).field4, 8);
});
