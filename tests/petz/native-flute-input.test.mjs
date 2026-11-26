import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFamilyRoomConstruction, NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {NATIVE_FLUTE_SHA256} from '../../web/petz/native-flute.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference, createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const module = {container: 'Toyz/Flute.toy', sha256: NATIVE_FLUTE_SHA256};
const roomModule = {container: 'Area/Family Room.env', sha256: NATIVE_FAMILY_ROOM_MODULE_SHA256};
const soundDirectory = '\\Art\\Sprites\\Toyz\\Flte_X1\\sounds';
const tunes = ['flute01.wav', 'flute02.wav', 'flute03.wav', 'flute04.wav'];
// The frames and the native hold point are in the same sprite-local coordinates.
const pose = {left: 122, top: 86, width: 12, height: 8};
const bounds = state => [state.field140, state.field144, state.field148, state.field14c];

test('authored Flute pickup plays the selected tune and animates during drag before release', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {
    flag18: 0, flag2b: 0, flag2e: 0, flag3ec: 1, flag3ee: 0, flag2d0: 0, flag2d1: 0,
    field38: '', field378: 0, field4fc: 3, field518: module,
    field288: 0, field28c: 0, field290: 1024, field294: 700,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 700},
  };
  const manager = {field4: {fieldc: null}, field4c: null, field50: 0};
  const packet = {bytes: authoredNativeFilmstripGroups([
    ['RestingA', [pose]], ['GrabbedA', [pose]], ['DroppedA', [pose]], ['Playing', [pose, pose, pose]],
  ])};
  const soundList = new TextEncoder().encode(`Sounds root path=${soundDirectory.slice(1)}\r\n${tunes.join('\r\n')}\r\n`);
  const soundName = {value: ''}, mixer = {}, sounds = [], events = [], randoms = [];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66ab54: null,
    global66acf8: null,
    global663238: {field120: -1},
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getShlGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeAlpoEventSoundStackBytes: (_actor, size) => allocateNativeAutomaticBytes(size),
    getNativeFamilyRoomPhaseStackBytes: (_actor, size) => allocateNativeAutomaticBytes(size),
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeFluteStackBytes: (_actor, size) => allocateNativeAutomaticBytes(size),
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeSoundPlaybackFxScratch: (_actor, size) => allocateNativeAutomaticBytes(size),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(name.toUpperCase(), 'FLTE_X1');
      assert.equal(type.toLowerCase(), 'spr');
      return packet;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    registerNativeExitHandler() {},
    loadNativeAlpoGlobalSound: () => 0,
    lockSoundList() {},
    unlockSoundList() {},
    getSoundNameBuffer: () => soundName,
    playCachedSound(actor, actorMixer, name, fx, owner) {
      assert.equal(actor, flute);
      assert.equal(actorMixer, mixer);
      assert.deepEqual([fx.field0, fx.field4, fx.field8, fx.flagc, owner], [0, 0, 0, 0, 0]);
      sounds.push(name.value);
      return [0, 1, 1, 0, 0];
    },
    isSoundHandleValid: (_actor, handle) => handle[2],
    notifyNativeToyPickup(event, actor, target) { events.push([event, actor, target]); },
    notifyNativeFluteEvent(event, actor, target) { events.push([event, actor, target]); },
    nextRandom() {
      assert.ok(randoms.length, 'only tune selection and the pickup charm roll use randomness');
      return randoms.shift();
    },
    resetNativeAlpoInputCursor() {},
    setNativeAlpoInputCursor() {},
    runNativeFamilyRoomToyBaseUpdate(actor) {
      if (actor.execution.field3c38 === cursor) createNativeAlpoGrabbed(world).run(actor);
    },
  };
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  const allocate = world.allocateNativePetConstruction;
  const area = createNativeFamilyRoomConstruction(world).construct(allocate(0xc8c), roomModule);
  area.field10c = 3;
  world.global66a820 = manager.field4.fieldc = area;
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  const flute = createNativeFamilyRoomToyConstruction(world).construct(allocate(0x3c74), module);
  const state = flute.execution;
  initializeNativeFilmstripCache(world, heap);
  const films = createNativeFilmstripLoading(world), film = films.construct(allocate(0x150), null);
  assert.equal(films.load(film, '\\Art\\Sprites\\Toyz\\FLTE_X1\\FLTE_X1.spr'), true);
  Object.assign(state, {
    field3c24: film, flag3666: 1, field140: 214, field144: 286, field148: 226, field14c: 294,
    flag18: 1, field1c: tunes.length, field20: {field4: soundList, field8: soundList.length}, field24: {}, field28: mixer,
  });
  state.field2c.set(new TextEncoder().encode(soundDirectory + '\0'));
  createNativeSceneMembership(world).addToCurrent(manager, flute, -1);
  createNativeFilmstripPlayback(world).selectNamed(film, 'RestingA');
  const frames = createNativeFilmstripFrames(world), phases = createNativeFamilyRoomToyPhases(world, () => {});
  const links = createNativeReferenceLink(world);
  const phase = slot => phases.invokeHost(flute, state.field3430.field0, slot);
  const point = (x, y, pressed, previous) => {
    Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc,
      field2f8: x, field2fc: y, flag2da: pressed, flag2db: previous});
    phase(0);
  };
  const update = () => {
    phase(4);
    phase(8);
    // The scene frame releases its transient selection before the next pointer sample.
    if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
  };
  update();
  for (const [index, tune] of tunes.entries()) {
    const [left, top, right, bottom] = bounds(state);
    const x = (left + right) / 2, y = (top + bottom) / 2;
    // The tune uses (rand >> 2) % 4. The next draw loses the 15% charm roll.
    randoms.push(99 + 4 * index, 396);
    point(x, y, 1, 0);
    assert.equal(state.field3c38, cursor);
    assert.equal(world.global66a088.fieldc, flute);
    assert.equal(sounds[index], `${soundDirectory}\\${tune}`);
    assert.deepEqual(events.slice(-2), [[2, flute, cursor], [8, flute, null]]);
    const playing = frames.find(film, 'Playing');
    update();
    assert.equal(film.field112, frames.find(film, 'GrabbedA'));

    point(x + 15, y + 20, 1, 1);
    update();
    assert.equal(film.field112, playing);
    point(x + 15, y + 20, 1, 1);
    update();
    assert.equal(film.field112, playing + 1);
    assert.deepEqual(bounds(state), [left + 15, top + 20, right + 15, bottom + 20]);
    assert.equal(state.field3c38, cursor);
    assert.equal(sounds.length, index + 1);

    point(x + 18, y + 24, 0, 1);
    assert.equal(state.field3c38, null);
    assert.equal(world.global66a088.fieldc, null);
    const raw = heap.bytes(flute);
    assert.equal(new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getFloat64(0x3bd0, true), 5);
    update();
    assert.equal(film.field112, frames.find(film, 'DroppedA'));
    update();
    assert.equal(film.field112, frames.find(film, 'RestingA'));
    assert.equal(state.field3b64, area);
    assert.equal(area.field114, 1);
    assert.equal(heap.readPointer(area.field110, 0), flute);
    assert.deepEqual(events.at(-1), [3, flute, cursor]);
    assert.deepEqual(randoms, []);
  }
  assert.equal(events.length, 3 * tunes.length);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
