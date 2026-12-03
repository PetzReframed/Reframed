import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeKitchenConstruction, NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenLifecycle} from '../../web/petz/native-kitchen-lifecycle.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {bindNativeOberonGlobals, createNativeOberonConstruction, createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const module = {container: 'Area/Kitchen.env', sha256: NATIVE_KITCHEN_MODULE_SHA256};
const encode = text => new TextEncoder().encode(text + '\0');
const scratch = (_actor, size) => allocateNativeAutomaticBytes(size);
const frame = (left, top, width, height) => ({left, top, width, height});
const center = ({execution: s}) => [Math.trunc((s.field140 + s.field148) / 2), Math.trunc((s.field144 + s.field14c) / 2)];
const option = (id, tap) => `Sink ${id}'s ${tap}Pour`;

function kitchen(restored = false) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const entries = new Map(), registry = createBrowserOptionPlatform({namespace: 'authored-sink', storage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
  }});
  const shell = {flag18: 0, flag2b: 0, flag2c: 1, flag2d: 0, flag2d0: 0, flag2d1: 0, flag2da: 0, flag2db: 0,
    field30: 1, field38: '', field278: 2, field368: 0, field378: 0, field4fc: 0, field518: module,
    field288: 0, field28c: 0, field290: 1024, field294: 768,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 768}};
  const resources = new Map();
  function film(name, groups) {
    resources.set(name, {bytes: authoredNativeFilmstripGroups(groups.map(([group, pose]) => [group, Array.isArray(pose) ? pose : [pose]]))});
  }
  for (const [index, letter] of [...'ABCDE'].entries()) {
    const x = 60 + 176 * index;
    film(`KITCHEN_CABINET${letter}`, [['DoorA', frame(x, 170, 120, 120)], ['OpenA', frame(x, 170, 20, 100)],
      ['ShutA', frame(x + 100, 170, 20, 100)], ['ToyzA', frame(x + 20, 190, 90, 90)]]);
  }
  for (const [name, left, top, width, height] of [
    ['WINDOWA', 310, 96, 100, 140], ['WINDOWB', 610, 96, 100, 140],
    ['HANDLEA', 470, 386, 22, 26], ['HANDLEB', 530, 386, 22, 26],
  ]) {
    if (!restored) film(`KITCHEN_${name}`, [['OpenA', frame(left - 2, top, width + 4, height)], ['ClosedA', frame(left, top, width, height)]]);
  }
  if (restored) {
    film('KITCHEN_WINDOWA', [['OpenA',frame(366,0,155,133)]]);
    film('KITCHEN_WINDOWB', [['OpenA',frame(521,0,144,133)]]);
    film('KITCHEN_SINK', [
      ['SinkA',frame(452,99,141,61)],
      ['KnobA',[frame(452,121,48,18),frame(453,122,46,17)]],
      ['KnobB',[frame(542,120,50,21),frame(543,121,48,20)]],
      ['PourA',frame(541,119,8,12)],['PourB',frame(541,119,8,38)],
      ['PourC',frame(542,122,6,35)],['DripA',frame(540,119,10,1)],
    ]);
  } else film('KITCHEN_SINK', [['SinkA', frame(500, 414, 24, 4)], ['PourA', frame(500, 414, 24, 16)],
    ['PourB', frame(500, 414, 24, 30)], ['PourC', frame(500, 414, 24, 20)], ['DripA', frame(508, 425, 8, 5)]]);
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const events = [];
  let propIdBase = 1000;
  const world = {
    ...heap.hostServices, ...registry.hostServices,
    restoredRoomSet: restored ? {Kitchen:{}} : undefined,
    global66a094: null, global66ab54: null, global66acf8: null,
    getShell: () => shell, getShlGlobals: () => shell, getScriptCallbackGlobals: () => shell,
    getCursorSprite: () => cursor, getPettingScene: () => null,
    getNativeShellGlobalStorage: () => ({global668a84: {flag10: 0}}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeFamilyRoomPhaseStackBytes: scratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeHostLoadStackBytes: allocateNativeAutomaticBytes,
    getNativeHostSaveStackBytes: allocateNativeAutomaticBytes,
    getNativeKitchenCabinetStackBytes: scratch,
    getNativeKitchenPropsStackBytes: scratch,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id === 1000 ? propIdBase : id,
    nextRandom: () => 396,
    updateInitGasGuage() {}, removeNativeSceneActorGraphics() {},
    loadNativeKitchenCabinetSounds() {}, loadNativeKitchenPropSounds() {},
    notifyNativeKitchenPropEvent(event, actor) { events.push([event, actor]); },
    readNativeHostOption(_receiver, name, cell, size, type, readOnly) {
      assert.deepEqual([size, type], [4, 3]);
      cell.field0 = scalars.read(world.global6658d0, name, cell.field0, readOnly);
    },
    writeNativeHostOption(_receiver, name, cell, size, type) {
      assert.deepEqual([size, type], [4, 3]);
      scalars.write(world.global6658d0, name, cell.field0);
    },
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(type.toLowerCase(), 'spr');
      const resource = resources.get(name.toUpperCase());
      assert.ok(resource, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
  };
  const allocate = world.allocateNativePetConstruction;
  createNativeOberonConstruction(world).construct(manager);
  bindNativeOberonGlobals(world, manager);
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  const {castNativeHost, initNativeHostOptions} = createNativeSharedWorldRouting(world, heap).hostServices;
  Object.assign(world, {castNativeHost, initNativeHostOptions});
  const options = createNativeOptionStorage(world), scalars = createNativeApplicationScalarOptions(world);
  world.global6658d0 = options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  for (const [index, letter] of [...'ABCDE'].entries()) {
    scalars.write(world.global6658d0, `Host Kitchen_Cabinet ${letter} ${5000 + index}'s OnceOnly`, 2);
  }
  initializeNativeFilmstripCache(world, heap);
  const area = createNativeKitchenConstruction(world).construct(allocate(0xcc0), module);
  area.field32a.set(encode('Kitchen'));
  area.flag8 = 1;
  area.field10c = 3;
  manager.field4.fieldc = area;
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  const lifecycle = createNativeKitchenLifecycle(world), phases = createNativeKitchenPropPhases(world, () => {});
  const frames = createNativeFilmstripFrames(world);
  const members = () => heap.pointerWords(area.field110).slice(0, area.field114).filter(Boolean);
  const phase = (actor, slot) => phases.invokeHost(actor, actor.execution.field3430.field0, slot);
  function step([x, y], down) {
    Object.assign(shell, {field2f8: x, field2fc: y, flag2db: shell.flag2da, flag2da: Number(down), field368: shell.field368 + 1});
    for (const slot of [0, 4, 8]) {
      for (const actor of [area.fieldc84, area.fieldc88, area.fieldc8c, area.fieldc90, area.fieldc80].filter(Boolean)) phase(actor, slot);
    }
  }
  return {heap, registry, events, step, world, frames, phases,
    enter(start = 1000) {
      propIdBase = start;
      lifecycle.invoke(area, area.field0, 0x8c);
      assert.equal(members().length, restored ? 8 : 10);
      assert.ok(members().every(actor => actor.execution.field3b64 === area));
      const sink = area.fieldc80, warm = restored ? area.fieldc84 : area.fieldc8c, cold = restored ? area.fieldc88 : area.fieldc90;
      assert.equal(sink.execution.field3c68, warm);
      assert.equal(sink.execution.field3c6c, cold);
      return {sink, warm, cold, id: sink.execution.field3694};
    },
    leave() {
      const owners = members().map(actor => heap.owner(actor));
      const films = members().map(actor => actor.execution.field3c24);
      lifecycle.invoke(area, area.field0, 0x90);
      assert.deepEqual([area.fieldc80, area.fieldc8c, area.fieldc90], [null, null, null]);
      assert.deepEqual(members(), []);
      assert.equal(manager.field50, 0);
      for (const allocation of [...owners, ...films]) assert.throws(() => heap.bytes(allocation), /has not been freed/);
    },
    assertGroup(actor, name) {
      const film = actor.execution.field3c24, index = frames.find(film, name);
      assert.notEqual(index & 0xffff, 0xffff, name);
      assert.equal(film.field112, index, name);
    },
    readOption(id, tap) {
      const value = Uint8Array.of(0xa5);
      return options.read(world.global6658d0, option(id, tap), value, 1, 3, 0) ? value[0] : null;
    },
  };
}

test('authored Kitchen tap input follows both handles and restores the sink by its native ID', () => {
  const fixture = kitchen();
  const {step, assertGroup, readOption} = fixture;
  const outside = [950, 650];
  function expectTaps({sink, warm, cold}, hot, cool, pouring) {
    assert.deepEqual([warm.execution.flag3c60, cold.execution.flag3c60], [hot, cool]);
    const s = sink.execution;
    assert.deepEqual([s.flag3c60, s.flag3c61, s.flag3c62], [hot, cool, pouring]);
  }
  function toggle(handle) {
    const at = center(handle);
    step(at, true);
    step(at, false);
  }
  const first = fixture.enter();
  step(outside, false);
  expectTaps(first, 0, 0, 0);
  assertGroup(first.sink, 'SinkA');
  step(center(first.warm), true);
  expectTaps(first, 1, 0, 1);
  assertGroup(first.warm, 'OpenA');
  assertGroup(first.sink, 'PourA');
  step(center(first.warm), true);
  expectTaps(first, 1, 0, 1);
  assertGroup(first.sink, 'PourB');
  step(outside, false);
  assert.deepEqual([readOption(first.id, 'Warm'), readOption(first.id, 'Cold')], [null, null]);
  fixture.leave();
  assert.deepEqual([readOption(first.id, 'Warm'), readOption(first.id, 'Cold')], [1, 0]);

  const restored = fixture.enter();
  assert.notEqual(restored.sink, first.sink);
  assert.equal(restored.id, first.id);
  step(outside, false);
  step(outside, false);
  expectTaps(restored, 1, 0, 1);
  assertGroup(restored.sink, 'PourA');
  toggle(restored.cold);
  expectTaps(restored, 1, 1, 1);
  toggle(restored.warm);
  expectTaps(restored, 0, 1, 1);
  const cold = center(restored.cold);
  step(cold, true);
  expectTaps(restored, 0, 0, 0);
  assertGroup(restored.sink, 'PourC');
  step(cold, false);
  assertGroup(restored.sink, 'DripA');
  assert.deepEqual(fixture.events.filter(([, actor]) => actor === restored.sink).map(([event]) => event), [0x11, 0x12]);
  toggle(restored.cold);
  fixture.leave();
  assert.deepEqual([readOption(first.id, 'Warm'), readOption(first.id, 'Cold')], [0, 1]);

  const shifted = fixture.enter(1050);
  assert.notEqual(shifted.id, first.id);
  step(outside, false);
  expectTaps(shifted, 0, 0, 0);
  assertGroup(shifted.sink, 'SinkA');
  assert.deepEqual([readOption(shifted.id, 'Warm'), readOption(shifted.id, 'Cold')], [null, null]);
  assert.deepEqual([readOption(first.id, 'Warm'), readOption(first.id, 'Cold')], [0, 1]);
  fixture.leave();
  assert.deepEqual(fixture.registry.diagnostics(), {openKeys: 0});
  assert.deepEqual(fixture.heap.stackDiagnostics(), {frames: 0, bytes: 0});
});

test('Petz 4 Kitchen dispatches overlapping presses to the tap and adjacent presses to the window', () => {
  const {enter, leave, step, events} = kitchen(true);
  const {sink, warm: leftWindow, cold: rightWindow} = enter();
  step([950, 650], false);
  const state = () => [
    sink.execution.flag3c60, sink.execution.flag3c61, sink.execution.flag3c62,
    leftWindow.execution.flag3c60, rightWindow.execution.flag3c60,
  ];
  const windowEvents = () => events.filter(([, actor]) => actor === leftWindow || actor === rightWindow);
  function press(window, x, y, expected) {
    const s = window.execution;
    assert.ok(x >= s.field140 && x < s.field148 && y >= s.field144 && y < s.field14c,
      'the window under the pointer must also contain the point');
    step([x, y], true);
    assert.deepEqual(state(), expected);
    step([x, y], false);
  }
  // Both windows receive RunClicks before the sink. The points share a scanline
  // with both knob films, including after the sink advances to PourB.
  press(leftWindow, 499, 126, [1, 0, 1, 0, 0]);
  press(rightWindow, 542, 126, [1, 1, 1, 0, 0]);
  assert.deepEqual(windowEvents(), []);
  press(leftWindow, 500, 126, [1, 1, 1, 1, 0]);
  press(rightWindow, 541, 126, [1, 1, 1, 1, 1]);
  press(leftWindow, 499, 126, [0, 1, 1, 1, 1]);
  press(rightWindow, 542, 126, [0, 0, 0, 1, 1]);
  const reported = windowEvents();
  assert.deepEqual(reported.map(([event]) => event), [0x11, 0x11]);
  assert.equal(reported[0][1], leftWindow);
  assert.equal(reported[1][1], rightWindow);
  leave();
});

test('restored tap hit areas and knob artwork stay on the faucet during pouring', () => {
  const {enter,leave,step,world,frames,phases,heap} = kitchen(true);
  const {sink,warm,cold} = enter();
  const s = sink.execution, strip = s.field3c24;
  const warmIndex = frames.find(strip,'KnobA'), coldIndex = frames.find(strip,'KnobB');
  const room = {field0:0,field4:0,field8:1024,fieldc:768}, surface = {};
  const draws = [];
  world.drawNativeBitmap = (film,index,target,rect) => {
    assert.equal(film,strip);
    assert.equal(target,surface);
    draws.push([index,rect.field0,rect.field4,rect.field8,rect.fieldc]);
  };
  function knobs() {
    draws.length = 0;
    const bounds = {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
    phases.invoke(sink,s.field0,0x74,room,bounds,surface,0);
    return draws.filter(([index]) => [warmIndex,warmIndex+1,coldIndex,coldIndex+1].includes(index));
  }
  const warmBounds = [452,121,500,139], coldBounds = [542,120,592,141];
  step([950,650],false);
  step([480,136],true);
  assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62],[1,0,1]);
  assert.deepEqual(knobs(),[[warmIndex,...warmBounds]]);
  step([480,136],false);
  step([566,137],true);
  assert.deepEqual([s.flag3c60,s.flag3c61],[1,1]);
  assert.deepEqual(knobs(),[[warmIndex,...warmBounds],[coldIndex,...coldBounds]]);
  // The second frame has different authored bounds. Opening each window
  // changes its knob image while preserving the first frame's destination.
  step([400,50],false);
  step([400,50],true);
  step([600,50],false);
  step([600,50],true);
  assert.deepEqual([warm.execution.flag3c60,cold.execution.flag3c60],[1,1]);
  assert.deepEqual(knobs(),[[warmIndex+1,...warmBounds],[coldIndex+1,...coldBounds]]);
  s.field3c68 = null;
  assert.deepEqual(knobs(),[[warmIndex,...warmBounds],[coldIndex+1,...coldBounds]]);
  s.field3c68 = warm;
  step([480,136],false);
  step([480,136],true);
  assert.deepEqual(knobs(),[[coldIndex+1,...coldBounds]]);
  leave();
  assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
