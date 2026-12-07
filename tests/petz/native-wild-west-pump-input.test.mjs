import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldSceneOrder} from '../../web/petz/native-world-scene-order.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';
import {createNativeWildWestAreaConstruction, nativeWildWestAreaTables, NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {createNativeWildWestPump} from '../../web/petz/native-wild-west-pump.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const module = {container: 'Area/Wild West.env', sha256: NATIVE_WILD_WEST_MODULE_SHA256};
const frame = (left, top, width, height) => ({left, top, width, height});
const text = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
const rectangle = ({field140, field144, field148, field14c}) => [field140, field144, field148, field14c];

function assembly(packets, restored=false) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2d: 1, flag2da: 0, flag2db: 0, field38: '', field368: 1,
    field378: 0, field4fc: 3, field518: module};
  const sounds = [], notifications = [], levels = [], loaded = [];
  // First-stroke drip chance and cue, one handle cue per stroke, and refill cue.
  const draws = [0, 2, 8, 7, 1, 6];
  const world = {
    ...heap.hostServices,
    restoredRoomSet: restored ? {'Wild West':{}} : undefined,
    global66a810: manager,
    global66a094: null,
    global66a088: {fieldc: null},
    global66a098: {fieldc: null},
    global66acf8: {},
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeWildWestPropsStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeWildWestPumpStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c ?? [], count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    mapNativeLoadInfoId: id => createNativeAlpoIdAllocation(null, world).getUniqueId(id),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    nextUnixTime: () => 1000,
    nextRandom() { assert.ok(draws.length, 'unexpected pump RNG draw'); return draws.shift() * 4; },
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(type.toLowerCase(), 'spr');
      const key = name.toUpperCase();
      const bytes = packets.get(key);
      assert.ok(bytes, name);
      loaded.push(key);
      return {bytes};
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    loadNativeWildWestPumpSounds() {},
    removeNativeSceneActorGraphics() {},
    readNativeWildWestTroughOption: () => false,
    writeNativeWildWestTroughOption(key, bytes) {
      const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      levels.push([text(key), data.getInt32(0, true), data.getInt32(4, true)]);
    },
    notifyNativeWildWestPumpEvent(event, actor) { notifications.push([event, actor]); },
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
    runNativeKitchenPropBaseUpdate() {},
  };
  initializeNativeFilmstripCache(world, heap);
  const allocate = world.allocateNativePetConstruction;
  const area = createNativeWildWestAreaConstruction(world).construct(allocate(0xcb0), module);
  manager.field4.fieldc = world.global66a820 = area;
  const native = createNativeWildWestPump({...world});
  world.invokeNativeWildWestPumpVirtual = (actor, table, slot, ...args) => {
    // Supply LoadInfo's identity without starting the full script and audio engines.
    if (slot === 0x1f4) {
      actor.execution.field3694 = args[0].field0;
      actor.execution.field3696.set(args[0].field330);
      return;
    }
    if (slot === 0x2a4) {
      sounds.push([nativeKitchenPropKind(table), ...args.slice(1)]);
      return args[0];
    }
    return native.invoke(actor, table, slot, ...args);
  };
  const api = createNativeWildWestPump(world), pump = api.construct('pump', allocate(0x3c84), module);
  api.initialize('pump', pump, 1000, null);
  const p = pump.execution, handle = p.field3c60, trough = p.field3c64, water = p.field3c68;
  const actors = [pump, handle, trough, water], films = actors.map(actor => actor.execution.field3c24);
  const frames = createNativeFilmstripFrames(world), phases = createNativeKitchenPropPhases(world, () => {});
  const phase = (actor, slot) => phases.invokeHost(actor, actor.execution.field3430.field0, slot);
  const advance = () => {
    for (const actor of actors) phase(actor, 4);
    for (const actor of actors) phase(actor, 8);
  };
  const press = (x, y, previous = 0) => {
    Object.assign(shell, {field2f8: x, field2fc: y, flag2da: 1, flag2db: previous});
    phase(handle, 0);
  };
  const queued = film => film.field114.field90 - film.field114.field98;

  return {heap,world,manager,area,api,pump,p,actors,films,frames,handle,trough,water,advance,press,queued,loaded,sounds,notifications,levels,draws};
}

test('authored Wild West pump accepts three fresh handle presses and animates a single trough refill', () => {
  const packets = new Map([
    ['PUMP_X1', [['Pump', [frame(100, 400, 60, 80)]]]],
    ['PMPH_X1', [['waterpumpanim', [frame(120, 420, 20, 20), frame(120, 428, 20, 20), frame(120, 420, 20, 20)]]]],
    ['TRGH_X1', [
      ['Refill0to1', [frame(150, 445, 60, 25)]],
      ['Refill1to2', [frame(150, 445, 60, 25), frame(150, 441, 60, 29)]],
    ]],
    ['PUMP_X2', [
      ['Drops', [frame(145, 444, 4, 6)]],
      ['Pumped', [frame(145, 433, 8, 15), frame(145, 431, 9, 17)]],
    ]],
  ].map(([name, groups]) => [name, authoredNativeFilmstripGroups(groups)]));
  const {heap,manager,area,api,pump,p,actors,films,frames,handle,trough,water,advance,press,queued,loaded,sounds,notifications,levels,draws}=assembly(packets);
  assert.deepEqual(loaded, [...packets.keys()]);
  assert.deepEqual(actors.map(actor => actor.execution.field3694), [1000, 1001, 1002, 1003]);
  assert.deepEqual(actors.slice(1).map(actor => actor.execution.field3b7c.fieldc), actors.slice(0, -1));
  assert.ok(actors.every(actor => actor.execution.field3b64 === area));
  assert.equal(manager.field50, 4);
  advance();
  assert.equal(queued(films[1]), 0);
  assert.equal(trough.execution.field3c68, 1);

  press(140, 430);
  assert.equal(p.field3c6c, 0, 'the right edge is outside the handle');
  press(130, 430);
  assert.equal(p.field3c6c, 1);
  assert.equal(queued(films[1]), 3);
  press(130, 430);
  assert.equal(p.field3c6c, 1, 'a new press cannot restart an active stroke');
  advance();
  advance();
  assert.deepEqual(rectangle(handle.execution), [120, 428, 140, 448]);
  advance();
  press(130, 430, 1);
  assert.equal(p.field3c6c, 1, 'a held button cannot start another stroke after playback');
  assert.equal(queued(films[1]), 0);

  press(130, 430);
  assert.equal(p.field3c6c, 2);
  for (let tick = 0; tick < 3; tick++) advance();
  assert.equal(trough.execution.field3c68, 1);
  press(130, 430);
  assert.equal(p.field3c6c, 0);
  assert.equal(trough.execution.field3c68, 2);
  assert.deepEqual([queued(films[2]), queued(films[3])], [2, 2]);
  advance();
  assert.equal(films[2].field112, frames.find(films[2], 'Refill1to2'));
  assert.equal(films[3].field112, frames.find(films[3], 'Pumped'));
  assert.deepEqual(rectangle(water.execution), [145, 433, 153, 448]);
  advance();
  assert.deepEqual(rectangle(water.execution), [145, 431, 154, 448]);
  assert.deepEqual(notifications, [[0x11, pump], [0x11, pump], [0x11, pump]]);
  assert.deepEqual(sounds.map(([kind, cue]) => [kind, cue]), [
    ['westpump', 2], ['westhandle', 8], ['westhandle', 7], ['westpump', 6], ['westhandle', 6],
  ]);
  assert.deepEqual(draws, []);

  assert.deepEqual(levels, [["Trough 1002's Level", 2, 1000]]);
  api.deleteActor(pump);
  assert.deepEqual(levels, [["Trough 1002's Level", 2, 1000], ["Trough 1002's Level", 2, 1000]]);
  assert.equal(manager.field50, 0);
  for (const owner of [...actors, ...films]) assert.throws(() => heap.bytes(owner), /has not been freed/);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});

function restoredPump() {
  return assembly(new Map([
    ['PUMP_X1','Pump',frame(80,90,40,60)],
    ['PMPH_X1','Handle',frame(12,10,22,16)],
    ['TRGH_X1','Refill0to1',frame(-6,2,52,20)],
    ['PUMP_X2','Drops',frame(14,0,8,12)],
  ].map(([file,group,bounds])=>[file,authoredNativeFilmstripGroups([[group,[bounds]]])])),true);
}

test('restored pump children keep their offsets from the pump body throughout idle updates',()=>{
  const {actors,advance,api,pump} = restoredPump();
  for(let i=0;i<3;i++){
    advance();
    const centers=actors.map(actor=>{
      const [left,top,right,bottom]=rectangle(actor.execution);
      return [Math.trunc((left+right)/2),Math.trunc((top+bottom)/2)];
    });
    assert.deepEqual(centers,[[130,505],[68,447],[147,594],[132,506]]);
  }
  api.deleteActor(pump);
});

function restoredPumpOrder() {
  const {world,heap,area,actors,pump,advance} = restoredPump();
  const pet = createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
  Object.assign(pet.execution,{field0:Object.freeze({address:0x5b7e28}),field3b64:area,
    field140:55,field148:168,field3c10:1,field3b6c:0,field3d04:4});
  // Populate exactly the live draw vector consumed and rewritten by the sorter.
  const rows = [...actors,pet];
  area.field110 = world.allocateNativePetConstruction(rows.length*4);
  rows.forEach((actor,i)=>heap.writePointer(area.field110,i*4,actor));
  area.field114 = area.field118 = rows.length;
  area.fieldc88 = pump;
  area.flag8 = 1;
  world.getNativeWorldSceneOrderScratch = size=>new Uint8Array(size);
  const sorter = createNativeWorldSceneOrder(world);
  function check(bottom,force,front) {
    pet.execution.field144 = bottom-150;
    pet.execution.field14c = bottom;
    sorter.sort(area,force);
    const parts = ['pump','handle','trough','water'];
    const names = new Map(rows.map((actor,i)=>[heap.token(actor),parts[i] ?? 'pet']));
    const actual = Array.from({length:area.field114},(_,i)=>names.get(heap.token(heap.readPointer(area.field110,i*4))));
    assert.deepEqual(actual,front ? [...parts,'pet'] : ['pet',...parts]);
  }
  return {world,heap,area,pet,advance,check,base:pump.execution.field14c};
}

test('a walking pet crosses the complete restored pump after ordinary child updates',()=>{
  const {base,advance,check} = restoredPumpOrder();
  check(base+20,1,true);
  advance();
  check(base-20,0,false);
  advance();
  check(base+20,0,true);
});

test('a pet on a registered restored building ledge retains its depth behind the pump',()=>{
  const {world,heap,area,pet,base,advance,check} = restoredPumpOrder();
  const ledge = {field0:nativeWildWestAreaTables(module).ledge};
  area.field658 = world.allocateNativePetConstruction(4);
  heap.writePointer(area.field658,0,ledge);
  area.field65c = 1;
  pet.execution.field4968 = ledge;
  pet.execution.field3d04 = 47;
  advance();
  check(base-150,1,false);
});
