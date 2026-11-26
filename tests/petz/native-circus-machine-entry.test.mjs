import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCircusAreaConstruction, NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeCircusProps} from '../../web/petz/native-circus-props.js';
import {createNativeCircusPump} from '../../web/petz/native-circus-pump.js';
import {createNativeCircusRoomContents} from '../../web/petz/native-circus-room-contents.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeSceneAreaVirtuals} from '../../web/petz/native-scene-area-virtuals.js';
import {authoredNativeFilmstrip, authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

function circusFixture(resources, randomValues) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const module = {container: 'Area/Circus.env', sha256: NATIVE_CIRCUS_MODULE_SHA256};
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2d: 0, field38: '', field278: 1, field378: 0, field4fc: 3, field518: module};
  const loaded = [], released = [], sounds = [];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66a094: null,
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeCircusContentsStackBytes: (_room, size) => new Uint8Array(size),
    getNativeCircusPropsStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeCircusPumpStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeCircusWagonStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    nextRandom() {
      assert.ok(randomValues.length, 'unexpected layout or shelf RNG draw');
      return randomValues.shift();
    },
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(type.toLowerCase(), 'spr');
      const resource = resources.get(name.toUpperCase());
      assert.ok(resource, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource(_owner, resource) { loaded.push(resource.name); return resource; },
    lockResource: resource => resource.bytes,
    freeResource: resource => released.push(resource.name),
    loadNativeCircusPropSounds: (actor, name) => sounds.push([actor, name]),
    updateInitGasGuage() {},
    initializeNativeCircusWagonAlpo(actor, info, mode) {
      assert.equal(mode, 5);
      actor.execution.field3694 = info.field0;
      actor.execution.field3696.set(info.field2.subarray(0, actor.execution.field3696.length));
    },
    readNativeHostOption(_actor, key, value) {
      assert.equal(key, "Host Circus_Shelves A 3000's OnceOnly");
      value.field0 = 1;
    },
    writeNativeHostOption() {},
    loadNativeCircusWagonChildren() {},
    saveNativeAlpoHost4c18d0() {},
    removeNativeAlpoHostOption477fd0() {},
    notifyNativeAlpoDestruction4cefd0() {},
    removeNativeSceneActorGraphics() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) {
      assert.ok(slot === 0x4c || slot === 0x208);
    },
  };
  initializeNativeFilmstripCache(world, heap);
  const room = createNativeCircusAreaConstruction(world).construct(world.allocateNativePetConstruction(0xcc8), module);
  const areaVirtuals = createNativeSceneAreaVirtuals(world);
  const frames = createNativeFilmstripFrames(world);
  const stackBaseline = heap.stackDiagnostics();
  const sceneTokens = () => heap.pointerWords(room.field110).slice(0, room.field114)
    .filter(Boolean).map(actor => heap.token(actor));
  const enter = () => {
    manager.field4.fieldc = room;
    areaVirtuals.invoke(room, room.field0, 0x8c);
    const shelves = room.fieldcb8;
    const state = shelves.execution;
    assert.deepEqual([state.field140, state.field144, state.field148, state.field14c], [682, 130, 898, 230]);
    assert.deepEqual([state.field3c70, state.field3c74, state.field3430.field114], [4, 2, 8]);
    assert.equal(state.field3b64, room);
    return shelves;
  };
  const leave = shelves => {
    areaVirtuals.invoke(room, room.field0, 0x90);
    manager.field4.fieldc = null;
    assert.equal(room.fieldcb8, null);
    assert.throws(() => heap.bytes(shelves), /has not been freed/);
    assert.deepEqual(heap.stackDiagnostics(), stackBaseline);
  };
  return {heap, world, room, manager, frames, loaded, released, sounds, stackBaseline, sceneTokens, enter, leave};
}

test('authored Circus entry places the machine once and recreates the shelves on return', () => {
  const resources = new Map([
    ['BLLN_M1', 'Machine'], ['DIAL01', 'Turn'], ['DIAL02', 'Turn'], ['HANDLE', 'Pump'],
  ].map(([name, frame]) => [name, {name, bytes: authoredNativeFilmstrip(frame)}]));
  const randomValues = [...Array(8).fill(0), 50 * 4, ...Array(8).fill(0)];
  const {heap, world, room, manager, frames, loaded, released, stackBaseline, sceneTokens, enter, leave} =
    circusFixture(resources, randomValues);

  const firstShelves = enter();
  assert.equal(room.fieldc98, null);
  const machine = () => [room.fieldc88, room.fieldc90, room.fieldc94, room.fieldc8c];
  const parts = machine();
  const tokens = parts.map(part => heap.token(part));
  assert.equal(new Set(tokens).size, 4);
  const filmstripEntries = parts.map((part, index) => {
    const state = part.execution;
    assert.equal(state.field3b64, room);
    const film = state.field3c24;
    const group = ['Machine', 'Turn', 'Turn', 'Pump'][index];
    assert.equal(frames.find(film, group), 0);
    assert.equal(film.field114.field90, 1);
    assert.equal(film.field114.field98, 1);
    assert.equal(film.field114.words[0], 0);
    assert.equal(film.field112, 0);
    assert.equal(state.field148 - state.field140, 11);
    assert.equal(state.field14c - state.field144, 7);
    return film.field148;
  });
  assert.deepEqual(parts.map(({execution: state}) => [
    state.field3b6c, Math.trunc((state.field140 + state.field148) / 2), Math.trunc((state.field144 + state.field14c) / 2),
  ]), [[-50010, 376, 249], [-49950, 452, 301], [-49900, 382, 240], [-49950, 294, 268]]);
  assert.equal(heap.token(parts[3].execution.field3c64), tokens[1]);
  assert.equal(heap.token(parts[3].execution.field3c68), tokens[2]);
  assert.equal(manager.field50, 5);
  assert.deepEqual(sceneTokens(), [heap.token(firstShelves), ...tokens]);
  leave(firstShelves);
  assert.equal(manager.field50, 4);
  assert.deepEqual(sceneTokens(), tokens);

  const secondShelves = enter();
  assert.notEqual(secondShelves, firstShelves);
  assert.deepEqual(machine().map(part => heap.token(part)), tokens);
  assert.equal(manager.field50, 5);
  assert.deepEqual(sceneTokens(), [...tokens, heap.token(secondShelves)]);
  leave(secondShelves);
  assert.equal(randomValues.length, 0);
  assert.deepEqual(loaded, [...resources.keys()]);
  assert.deepEqual(released, loaded);

  createNativeCircusPump(world).deleteActor(parts[3]);
  for (const part of parts.slice(0, 3)) createNativeCircusProps(world).deleteActor(part);
  assert.equal(manager.field50, 0);
  assert.deepEqual(sceneTokens(), []);
  assert.deepEqual(filmstripEntries.map(entry => [entry.field0, entry.field88]), Array(4).fill([0, 0]));
  assert.deepEqual(heap.stackDiagnostics(), stackBaseline);
});

test('authored Circus band keeps its instruments and placement across room re-entry', () => {
  const expected = [
    ['fieldc98', 'Band', 421, 637, null],
    ['fieldc9c', 'Bell', 509, 616, 'Bell'],
    ['fieldca0', 'Cymbal', 355, 588, 'Cymbals'],
    ['fieldca4', 'Drum', 444, 626, 'Drum'],
    ['fieldca8', 'Horns', 324, 671, 'Trumpet'],
    ['fieldcac', 'SnareDrum', 419, 527, 'SDrum'],
    ['fieldcb0', 'Tuba', 479, 526, 'Tuba'],
    ['fieldcb4', 'Xylophone', 374, 679, 'Xyl'],
  ];
  const bytes = authoredNativeFilmstripGroups(expected.map(([, group], i) =>
    [group, [{left: -2, top: -3, width: 12 + 2 * i, height: 8 + 2 * i}]]));
  const resources = new Map([['BAND_X1', {name: 'BAND_X1', bytes}]]);
  const shelfDraws = Array(8).fill(0);
  const randomValues = [...shelfDraws, 49 * 4, 199 * 4, 49 * 4, ...shelfDraws];
  const {heap, world, room, manager, frames, loaded, released, sounds, stackBaseline, sceneTokens, enter, leave} =
    circusFixture(resources, randomValues);

  const firstShelves = enter();
  assert.equal(room.fieldc88, null);
  const currentParts = () => expected.map(([key]) => room[key]);
  const parts = currentParts(), tokens = parts.map(part => heap.token(part));
  const band = parts[0], filmData = band.execution.field3c24.field148;
  assert.equal(new Set(tokens).size, 8);
  assert.equal(manager.field50, 9);
  assert.deepEqual(sceneTokens(), [heap.token(firstShelves), ...tokens]);
  assert.deepEqual([filmData.field0, filmData.field88], [8, 8]);
  const placement = ({execution: state}) => [state.field140, state.field144, state.field148, state.field14c];
  const published = expected.map(([, , x, y], i) => [x - 6 - i, y - 4 - i, x + 6 + i, y + 4 + i]);
  assert.deepEqual(parts.map(placement), published);
  for (const [i, part] of parts.entries()) {
    const state = part.execution, film = state.field3c24;
    assert.equal(state.field3b64, room);
    assert.equal(film.field148, filmData);
    assert.equal(frames.find(film, expected[i][1]), i);
    assert.equal(film.field112, i);
  }
  const instruments = parts.slice(1);
  function assertInstrumentLinks() {
    const head = band.execution.field3c70, links = [];
    for (let link = head.field4; link !== head; link = link.field4) {
      assert.ok(links.length < instruments.length, 'the band parent list terminates');
      links.push(heap.token(link));
    }
    assert.deepEqual(new Set(links), new Set(instruments.map(part => heap.token(part.execution.field3b7c))));
    for (const {execution: state} of instruments) {
      assert.equal(heap.token(state.field3b7c.fieldc), tokens[0]);
      assert.equal(state.field3b8c, 2);
    }
  }
  assertInstrumentLinks();
  const soundFiles = expected.slice(1).map(([, , , , name]) => `\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_${name}.txt`);
  assert.deepEqual(sounds.map(([part, filename]) => [heap.token(part), filename]), tokens.slice(1).map((token, i) => [token, soundFiles[i]]));

  leave(firstShelves);
  assert.equal(manager.field50, 8);
  assert.deepEqual(sceneTokens(), tokens);
  const secondShelves = enter();
  assert.notEqual(secondShelves, firstShelves);
  assert.deepEqual(currentParts().map(part => heap.token(part)), tokens);
  assert.deepEqual(currentParts().map(placement), published);
  assert.deepEqual(sceneTokens(), [...tokens, heap.token(secondShelves)]);
  assertInstrumentLinks();
  assert.equal(sounds.length, 7);
  leave(secondShelves);
  assert.equal(randomValues.length, 0);
  assert.deepEqual([loaded, released], [['BAND_X1'], ['BAND_X1']]);

  createNativeCircusRoomContents(world).cleanupBand(room);
  for (const part of parts) assert.throws(() => heap.bytes(part), /has not been freed/);
  assert.deepEqual(currentParts(), Array(8).fill(null));
  assert.equal(manager.field50, 0);
  assert.deepEqual(sceneTokens(), []);
  assert.deepEqual([filmData.field0, filmData.field88], [0, 0]);
  assert.deepEqual(heap.stackDiagnostics(), stackBaseline);
});
