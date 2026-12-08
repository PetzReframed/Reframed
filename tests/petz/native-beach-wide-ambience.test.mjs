import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeBeachConstruction, NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeBeachProps} from '../../web/petz/native-beach-props.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

function fixture(restored, wide, kind) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const module = {container: 'Area/Beach.env', sha256: NATIVE_BEACH_MODULE_SHA256};
  const frame = (left, top, width, height) => ({left, top, width, height});
  const cloudNames = restored ? ['PropA', 'PropB', 'PropC'] : ['Cloud1A', 'Cloud2A'];
  // Each bounds lookup has an authored rectangle, isolating edge positioning
  // from the stock plane's unrelated missing leftward bounds names.
  const planeNames = restored ? ['PropA', 'PropB', 'PropC', 'PropD'] : ['planeright', 'planeleft', 'Green Shell', 'Purple Shell'];
  const resources = new Map([
    [restored ? 'BEACH_CLOUDS' : 'BEACHCLOUDS', cloudNames.map(name => [name, [frame(-5, -2, 120, 40)]])],
    [restored ? 'BEACH_PLANES' : 'BEACHPLANES', planeNames.map(name => [name, [frame(-3, -2, 44, 12)]])],
    ['BEACH_WAVES', [['PropA', [frame(-4, -2, 8, 4), frame(-6, -3, 12, 6), frame(-3, -1, 6, 2)]]]],
  ].map(([name, groups]) => [name, {bytes: authoredNativeFilmstripGroups(groups)}]));
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, field38: '', field378: 0, field4fc: 3, field518: module,
    field368: 1, field2bc: wide ? 448 : 0, field2c0: 0,
    field2ac: {left: wide ? -448 : 0, top: 0, right: wide ? 1472 : 1024, bottom: wide ? 1080 : 768}};
  const draws = [33], consumed = [];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66a094: null,
    getShlGlobals: () => shell,
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getAlpoInitializationRegistry: () => ({actors: manager.field4c ?? [], count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeBeachPropsStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    mapNativeLoadInfoId: id => createNativeAlpoIdAllocation(null, world).getUniqueId(id),
    nextRandom() {
      assert.ok(draws.length, 'unexpected Beach RNG draw');
      const value = draws.shift();
      consumed.push(value);
      return value * 4;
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
    updateInitGasGuage() {},
    notifyNativeAlpoDestruction4cefd0() {},
    removeNativeSceneActorGraphics() {},
    noteWideRoomMove() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
  };
  if (restored) world.restoredRoomSet = {Beach: true};
  if (wide) world.wideRoomActive = () => true;
  initializeNativeFilmstripCache(world, heap);
  const area = createNativeBeachConstruction(world).construct(world.allocateNativePetConstruction(0xcb4), module);
  const crib = createNativeAreaConstruction(world).constructCrib(world.allocateNativePetConstruction(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  manager.field34 = [{fieldc: area}, {fieldc: crib}];
  manager.field38 = 2;
  manager.field4.fieldc = world.global66a820 = area;

  const regions = heap.registerStaticStorage(new Uint8Array(7 * 52));
  const sky = heap.registerStaticStorage(new Uint8Array(16));
  [0, 35, 1024, 80].forEach((value, index) => new DataView(sky.buffer).setInt32(index * 4, value, true));
  heap.writePointer(regions, 6 * 52, sky);
  new DataView(regions.buffer).setInt32(6 * 52 + 4, 1, true);
  area.field668 = regions;
  area.field66c = 7;
  const skyBefore = sky.slice();
  const props = createNativeBeachProps(world), actor = props.make(module, kind);
  if (kind === 'bhwave') {
    const path = new TextEncoder().encode('\\Art\\Sprites\\Area\\Beach\\Beach_Waves.spr\0');
    props.invoke(actor, actor.execution.field0, 0x2d8, 1000, null, path, 1, 0, 0, 0, 0);
  } else props.initArt(actor, 1000, null);
  const state = actor.execution;
  const raw = heap.bytes(actor), data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const rect = () => [state.field140, state.field144, state.field148, state.field14c];
  const belongs = scene => heap.pointerWords(scene.field110).slice(0, scene.field114).some(value => value && heap.token(value) === heap.token(actor));
  const move = left => {
    const [oldLeft, top, right, bottom] = rect();
    props.invoke(actor, state.field0, 0x2c, {field0: left, field4: top, field8: left + right - oldLeft, fieldc: bottom});
  };
  const update = () => kind === 'bhcloud' ? props.cloudAfterUpdate(actor) : props.planeAfterUpdate(actor);
  const check = () => {
    assert.deepEqual(draws, []);
    assert.deepEqual(sky, skyBefore, 'authored sky region must remain unchanged');
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
  };
  return {heap, world, shell, area, crib, props, actor, state, data, draws, consumed, rect, belongs, move, update, check};
}

for (const restored of [false, true]) for (const kind of ['bhcloud', 'bhplane']) for (const rightward of [false, true]) {
  test(`${restored ? 'restored' : 'stock'} Beach ${kind} crosses both widescreen wings ${rightward ? 'rightward' : 'leftward'}`, () => {
    const classic = fixture(restored, false, kind), wide = fixture(restored, true, kind);
    for (const f of [classic, wide]) {
      f.draws.push(...(kind === 'bhcloud' ? (restored ? [0, 49, 0, 5, 7] : [0, 0, 5, 7]) : [0, 5, 7]));
      if (kind === 'bhcloud') f.props.startCloud(f.actor, Number(rightward));
      else f.props.startPlane(f.actor, 1, Number(rightward));
      const [left, , right] = f.rect(), bounds = f.shell.field2ac;
      assert.equal(rightward ? right : left, rightward ? bounds.left : bounds.right, 'spawn touches the outer room edge');
      assert.ok(f.belongs(f.area));
      f.check();
    }
    assert.deepEqual([wide.rect()[1], wide.rect()[3]], [classic.rect()[1], classic.rect()[3]], 'native sky height is retained');
    assert.equal(wide.data.getFloat64(0x3bd0, true), classic.data.getFloat64(0x3bd0, true), 'speed is unchanged');
    assert.equal(wide.data.getFloat64(0x3bd8, true), classic.data.getFloat64(0x3bd8, true), 'direction is unchanged');
    assert.deepEqual(wide.consumed, classic.consumed, 'widescreen consumes the same RNG draws');
    assert.equal(rightward ? wide.rect()[2] + wide.shell.field2bc : wide.rect()[0] + wide.shell.field2bc, rightward ? 0 : 1920, 'the draw origin is applied only once');
    wide.update();
    assert.ok(wide.belongs(wide.area), 'the first visible step must not retire the sprite');
    const width = wide.rect()[2] - wide.rect()[0], bounds = wide.shell.field2ac;
    wide.move(rightward ? 1025 : -width - 1);
    wide.update();
    assert.ok(wide.belongs(wide.area), 'the sprite remains active beyond the original frame');
    wide.move(rightward ? bounds.right - 5 : bounds.left - width + 5);
    wide.update();
    assert.ok(wide.belongs(wide.area), 'a partially visible sprite remains active');
    wide.move(rightward ? bounds.right : bounds.left - width);
    wide.update();
    assert.ok(wide.belongs(wide.crib), 'the sprite retires only beyond the outer edge');
    wide.check();
  });
}

for (const wide of [false, true]) for (const atRight of [false, true]) {
  test(`restored Beach wave starts from the ${atRight ? 'right' : 'left'} ${wide ? 'widescreen' : 'Classic'} edge`, () => {
    const f = fixture(true, wide, 'bhwave'), bounds = f.shell.field2ac;
    const x = atRight ? bounds.right - bounds.left - 1 : 0;
    f.draws.push(0, x, 30, 2);
    f.props.startWave(f.actor, 1);
    const [left, top, right, bottom] = f.rect();
    assert.equal((left + right) / 2, bounds.left + x);
    assert.equal((top + bottom) / 2, Math.max(bounds.bottom, 500) + 2);
    assert.deepEqual(f.consumed, [33, 0, x, 30, 2]);
    f.check();
  });
}

for(const restored of [false,true])for(const wide of [false,true]){
 test(`disabled waves stop and preserve their carried toy in ${restored?'restored':'stock'} ${wide?'wide':'classic'} Beach`,()=>{
  const f=fixture(restored,wide,'bhwave');let disabled=true;f.world.nativeSceneOptions={wavesDisabled:()=>disabled};
  f.props.startWave(f.actor,1);assert.ok(!f.belongs(f.area));f.check();
  disabled=false;f.draws.push(...(restored?[0,0,30,2]:[0]));f.props.startWave(f.actor,1);assert.ok(f.belongs(f.area));
  const toy=f.props.make(f.state.field0.module,'bhcloud'),allocation=f.heap.owner(toy);
  f.state.field3cac.fieldc=toy;disabled=true;
  f.world.nextRandom=()=>assert.fail('disabled wave must not choose or move a toy');
  f.props.waveAfterUpdate(f.actor);
  assert.ok(f.belongs(f.crib));assert.equal(f.state.field3cac.fieldc,null);
  assert.ok(f.heap.bytes(allocation).length>0,'stopping a wave must not delete its carried toy');f.check();
 });
}
