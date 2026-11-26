import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeNurseryConstruction, NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
import {createNativeNurseryLifecycle} from '../../web/petz/native-nursery-lifecycle.js';
import {createNativeNurseryPropPhases} from '../../web/petz/native-nursery-prop-phases.js';
import {createNativeNurseryProps} from '../../web/petz/native-nursery-props.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

test('authored Nursery visits retire the running Mobile and restore the clicked Window', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const module = {container: 'Area/Nursery.env', sha256: NATIVE_NURSERY_MODULE_SHA256};
  const open = {left: 205, top: 140, width: 30, height: 40};
  const closed = {left: 208, top: 142, width: 24, height: 36};
  const mobileIdle = {left: 365, top: 60, width: 38, height: 28};
  const mobileFrames = {
    StartA: [mobileIdle, {left: 363, top: 60, width: 42, height: 28}],
    TurnA: [{left: 362, top: 59, width: 44, height: 30}, {left: 368, top: 59, width: 32, height: 30}],
    EndA: [{left: 366, top: 60, width: 36, height: 28}, mobileIdle],
  };
  const resources = new Map([
    ['NurseryWindows', {bytes: authoredNativeFilmstripGroups([['OpenA', [open]], ['ClosedA', [closed]]])}],
    ['NurseryMobile', {bytes: authoredNativeFilmstripGroups(Object.entries(mobileFrames))}],
  ]);
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2d: 0, field38: '', field368: 1, field378: 0, field4fc: 3, field518: module};
  const registry = {
    get actors() { return manager.field4c; },
    get count() { return manager.field50; },
  };
  const values = new Map();
  const options = createBrowserOptionPlatform({
    storage: {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)},
    namespace: 'nursery-window-test',
  });
  const acquired = [], released = [], events = [];
  const world = {
    ...heap.hostServices,
    ...options.hostServices,
    global66a810: manager,
    global66a088: {fieldc: null},
    global66a094: null,
    global66a098: {fieldc: null},
    global66a85c: [],
    global66a860: 0,
    global66acf8: null,
    getCursorSprite: () => cursor,
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    getAlpoInitializationRegistry: () => registry,
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeNurseryPropsStackBytes: (_actor, size) => new Uint8Array(size).fill(0xa5),
    getNativeFamilyRoomPhaseStackBytes: (_actor, size) => allocateNativeAutomaticBytes(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    nextRandom: () => 396,
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(type.toLowerCase(), 'spr');
      return resources.get(name);
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource(_owner, resource) { acquired.push(resource); return resource; },
    lockResource: resource => resource.bytes,
    freeResource: resource => released.push(resource),
    updateInitGasGuage() {},
    loadNativeNurseryPropSounds() {},
    notifyNativeNurseryPropEvent(event, actor, empty, parameter) { events.push([event, actor, empty, parameter]); },
    removeNativeSceneActorGraphics() {},
  };
  const cursor = world.global66a338 = constructNativeCursor(heap, world.allocateNativePetConstruction(0x3cdc), world);
  const nativeOptions = createNativeOptionStorage(world);
  world.global6658d0 = nativeOptions.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  const room = createNativeNurseryConstruction(world).construct(world.allocateNativePetConstruction(0xc84), module);
  const lifecycle = createNativeNurseryLifecycle(world);
  const props = createNativeNurseryProps(world);
  const frames = createNativeFilmstripFrames(world);
  const phases = createNativeNurseryPropPhases(world, () => {});
  initializeNativeFilmstripCache(world, heap);

  // Supply the host services around sprite initialization. The Nursery owns
  // allocation, filmstrip loading, registration, scene membership, and teardown.
  function initializeProp(actor, _table, slot, ...args) {
    const state = actor.execution;
    switch (slot) {
      case 0x2d8: return props.initializeWindow(actor, ...args);
      case 0x1f4: {
        const [info] = args;
        state.field3694 = info.field0;
        state.field3696.set(info.field2.subarray(0, state.field3696.length));
        return;
      }
      case 0x2c: {
        const [rect] = args;
        state.field140 = rect.field0;
        state.field144 = rect.field4;
        state.field148 = rect.field8;
        state.field14c = rect.fieldc;
        return;
      }
      case 0x2b8: return 1;
      case 0x1f8: return;
      default: assert.fail(`Unexpected Nursery prop virtual ${slot.toString(16)}`);
    }
  }
  const sceneActors = () => heap.pointerWords(room.field110).slice(0, room.field114).filter(Boolean);
  const registeredActors = () => heap.pointerWords(manager.field4c).slice(0, manager.field50);
  const phase = (actor, slot) => phases.invokeHost(actor, actor.execution.field3430.field0, slot);
  const update = actor => {
    phase(actor, 4);
    phase(actor, 8);
  };
  const expectWindow = (actor, isOpen) => {
    const state = actor.execution, film = state.field3c24;
    const {left, top, width, height} = isOpen ? open : closed;
    assert.equal(state.flag3c60, Number(isOpen));
    assert.equal(film.field112, frames.find(film, isOpen ? 'OpenA' : 'ClosedA'));
    assert.deepEqual([state.field140, state.field144, state.field148, state.field14c],
      [left, top, left + width, top + height]);
  };
  function clickMobile(actor) {
    const s = actor.execution;
    Object.assign(shell, {field2f8: Math.trunc((s.field140 + s.field148) / 2),
      field2fc: Math.trunc((s.field144 + s.field14c) / 2), flag2da: 1, flag2db: 0});
    phase(actor, 0);
    Object.assign(shell, {flag2da: 0, flag2db: 1});
    phase(actor, 0);
  }
  function expectMobile(actor, mode, name, frameIndex) {
    const s = actor.execution, film = s.field3c24, index = frames.find(film, name);
    const {width, height} = mobileFrames[name][frameIndex];
    assert.equal(s.field3c60, mode);
    assert.equal(film.field112, index + frameIndex, `${name} frame ${frameIndex}`);
    assert.deepEqual([s.field148 - s.field140, s.field14c - s.field144], [width, height]);
  }
  function playMobile(actor, sequence) {
    for (const frame of sequence) {
      update(actor);
      expectMobile(actor, ...frame);
    }
  }
  const saved = new Uint8Array(1);
  const stackBaseline = heap.stackDiagnostics();
  let previousOwners = [];
  for (let visit = 0; visit < 2; visit++) {
    manager.field4.fieldc = world.global66a820 = room;
    world.invokeNativeNurseryPropVirtual = initializeProp;
    lifecycle.invoke(room, room.field0, 0x8c);
    delete world.invokeNativeNurseryPropVirtual;

    const children = [room.fieldc6c, room.fieldc70];
    const owners = children.map(child => heap.owner(child));
    assert.ok(owners.every(owner => !previousOwners.includes(owner)));
    const tokens = owners.map(owner => heap.token(owner));
    assert.deepEqual(sceneActors().map(child => heap.token(child)), tokens);
    assert.deepEqual(registeredActors().map(child => heap.token(child)), tokens);
    assert.deepEqual(children.map(child => child.execution.field3694), [1000, 1001]);
    const filmstrips = children.map(child => {
      assert.equal(child.execution.field3b64, room);
      return child.execution.field3c24;
    });
    const shared = filmstrips.map(strip => strip.field148);
    assert.deepEqual(shared.map(entry => [entry.field0, entry.field88]), [[1, 2], [1, 3]]);

    const [window, mobile] = children;
    update(window);
    expectWindow(window, visit === 1);
    playMobile(mobile, [[0, 'StartA', 0]]);
    if (visit === 0) {
      for (const isOpen of [true, false, true]) {
        Object.assign(shell, {field2f8: 220, field2fc: 160, flag2da: 1, flag2db: 0});
        phase(window, 0);
        update(window);
        expectWindow(window, isOpen);
        assert.deepEqual(events.at(-1), [isOpen ? 17 : 18, window, null, 0]);
        Object.assign(shell, {flag2da: 0, flag2db: 1});
        phase(window, 0);
      }
      assert.equal(values.size, 0, 'clicks leave the teardown option unwritten');

      clickMobile(mobile);
      const start = [[1, 'StartA', 0], [1, 'StartA', 1], [2, 'TurnA', 0]];
      playMobile(mobile, [...start, [2, 'TurnA', 1], [2, 'TurnA', 0]]);
      clickMobile(mobile);
      playMobile(mobile, [[3, 'TurnA', 1], [3, 'EndA', 0], [3, 'EndA', 1], [0, 'StartA', 0]]);
      clickMobile(mobile);
      playMobile(mobile, start);
    }
    assert.equal(events.length, 3);

    lifecycle.invoke(room, room.field0, 0x90);
    manager.field4.fieldc = world.global66a820 = null;
    saved[0] = 0xa5;
    assert.equal(nativeOptions.read(world.global6658d0, "Window 1000's Open", saved, 1, 3, 0), true);
    assert.equal(saved[0], 1);
    assert.equal(room.fieldc6c, null);
    assert.equal(room.fieldc70, null);
    assert.deepEqual(sceneActors(), []);
    assert.deepEqual(registeredActors(), []);
    assert.deepEqual(shared.map(entry => [entry.field0, entry.field88]), [[0, 0], [0, 0]]);
    for (const allocation of [...owners, ...filmstrips]) {
      assert.throws(() => heap.bytes(allocation), /has not been freed/);
    }
    assert.deepEqual(heap.stackDiagnostics(), stackBaseline);
    previousOwners = owners;
  }
  assert.deepEqual(acquired, [...resources.values(), ...resources.values()]);
  assert.deepEqual(released, acquired);
  assert.deepEqual(options.diagnostics(), {openKeys: 0});
});
