import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { constructNativeAdoptionSprite, constructNativeAdoptionReference } from '../../web/petz/native-adoption-sprite-construction.js';
import { createNativeAdoptionSpriteInitialization } from '../../web/petz/native-adoption-sprite-initialization.js';

// Explicit coordinator seams. Real heap actor/LoadInfo/frame rows exercise the
// ordering; injected virtual/sound/manager bodies are not a production world.
function fixture(mode = 0) {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const events = [], world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 0,
    getNativeNullSprite: () => null, getShell: () => ({ field278: mode }), global66a810: {} };
  const actor = constructNativeAdoptionSprite(memory, world.allocateNativePetConstruction(0x3d2c), world);
  const scratch = memory.registerStackStorage(new Uint8Array(0x464).fill(0xcc));
  world.getNativeAdoptionInitializationScratch = () => scratch;
  world.mapNativeLoadInfoId = id => { events.push(['map', id]); return id + 1; };
  world.invokeNativeAdoptionSpriteVirtual = (a, table, slot, ...args) => {
    events.push(['virtual', slot]);
    if (slot === 0x1f4) { assert.equal(args[0].field0, 1001); assert.equal(args[1], 4); }
    if (slot === 0x2c) for (const offset of [0, 4, 8, 12]) a.execution[`field${(0x140 + offset).toString(16)}`] = args[0][`field${offset.toString(16)}`];
  };
  world.constructNativePetz5Filmstrip = (raw, library) => {
    events.push(['film-construct', library]);
    const views = createNativeHeapRecordViews(memory, raw); views.pointers.add(0x148);
    return views.record(0, 0x150, { words: [0x112] });
  };
  world.loadNativePetz5Filmstrip = (strip, path) => {
    events.push(['film-load', path]);
    assert.ok([actor.execution.field3c24, actor.execution.field3d08, actor.execution.field3d0c,
      actor.execution.field3d10, actor.execution.field3d14].includes(strip));
    const rows = world.allocateNativePetConstruction(72), data = new DataView(rows.buffer);
    for (let i = 0; i < 3; i++) { data.setInt16(i * 24, i * 10, true); data.setInt16(i * 24 + 2, 20, true);
      data.setUint16(i * 24 + 8, 30, true); data.setUint16(i * 24 + 10, 40, true); }
    strip.fieldc = 1; strip.field148 = { field88: 1, field84: [{ field10: new TextEncoder().encode('SizeA\0'), field14: 0, field1c: 3, field18: rows }] };
  };
  world.loadNativeAdoptionSounds = () => events.push(['sounds']);
  world.registerNativeAdoptionSprite = () => events.push(['register']);
  world.initializeNativeAdoptionHost = (a, host) => { assert.equal(host, a.execution.field3430); events.push(['host']); };
  world.constructNativeAdoptionDoor = raw => { events.push(['door-construct']); return { backing: raw }; };
  world.getNativeAdoptionSessionId = id => { assert.ok(actor.execution.field3d1c); events.push(['door-id', id]); return 1002; };
  world.initializeNativeAdoptionDoor = (door, id, name) => { assert.equal(door, actor.execution.field3d1c); events.push(['door-init', id, name]); };
  world.moveNativeActorToArea = (manager, door, host, flags) => { assert.equal(host, actor.execution.field3430); assert.equal(flags, 0); events.push(['move']); };
  return { memory, world, actor, events, scratch, api: createNativeAdoptionSpriteInitialization(world) };
}
test('restored shelter, selector icons and door use the Adoption Center art library', () => {
  const f = fixture(), library = {};
  let doorLibrary;
  f.world.initializeNativeAdoptionDoor = (_door, _id, _name, lib) => { doorLibrary = lib; };
  f.api.initialize(f.actor, 1000, library);
  const films = f.events.filter(([name]) => name === 'film-construct');
  assert.equal(films.length, 5);
  for (const [,owner] of films) assert.equal(owner, library);
  assert.equal(doorLibrary, library);
});
test('InitAdpt publishes each strip before load and selects actual shell-dependent frame geometry', () => {
  for (const mode of [0, 1, 2]) {
    const f = fixture(mode); f.api.initialize(f.actor, 1000);
    assert.equal(f.actor.execution.field140, mode * 10);
    assert.equal(f.actor.execution.field148, mode * 10 + 40);
    assert.equal(f.actor.execution.field3c24.field112, mode);
    assert.equal(f.actor.execution.field3b6c, -40000); assert.equal(f.actor.execution.flag3b78, 1);
    assert.deepEqual(f.events.filter(x => x[0] === 'virtual').map(x => x[1]), [0x1f4,0x190,0x190,0x190,0x190,0x190,0x2c,0x1ac]);
    assert.deepEqual(f.events.slice(-7), [['sounds'], ['register'], ['host'], ['door-construct'], ['door-id',1000], ['door-init',1002,'Adpt'], ['move']].concat([['virtual',0x1ac]]).slice(-7));
    assert.equal(f.scratch[0x34 + 0x306], 0xcc); //constructor preserves LoadInfo padding
  }
});
test('failure after first loaded strip preserves published ownership and stops subsequent work', () => {
  const f = fixture(), loader = f.world.loadNativePetz5Filmstrip, error = new Error('original resource failure');
  f.world.loadNativePetz5Filmstrip = (strip, path) => { loader(strip, path); throw error; };
  assert.throws(() => f.api.initialize(f.actor, 1000), error);
  assert.ok(f.actor.execution.field3c24); assert.equal(f.actor.execution.field3d08, null);
  assert.ok(!f.events.some(x => x[0] === 'register'));
});
test('ENV sequence publishes the real derived actor before session allocation and captures it across callbacks', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...memory.hostServices, nextUnixTime: () => 123, nextRandom: () => 0, getNativeNullSprite: () => null };
  constructNativeAdoptionReference(memory, memory.registerStaticStorage(new Uint8Array(16)), world);
  let captured;
  world.getNativeAdoptionSessionId = id => {
    assert.equal(id, 1000); captured = world.global66aacc;
    assert.equal(captured.execution.field0.rva, 0x5e34);
    assert.equal(captured.execution.field4, null);
    world.global66aacc = null; return 1007;
  };
  world.initializeNativeAdoptionSprite = (actor, id) => { assert.equal(actor, captured); assert.equal(id, 1007); };
  const module = { container: 'Area/Adoption Center.env', sha256: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6' };
  assert.equal(createNativeAdoptionSpriteInitialization(world).createEnvironmentSprite(module), captured);
  assert.equal(world.global66aacc, null);
});

test('InitAdpt owns raw automatic bytes on success and native failure while borrowed frame survives',()=>{for(const failing of [false,true]){const f=fixture(),error=Object.assign(Error('native load'),{nativeCode:9});f.memory.releaseStackStorage(f.scratch);f.world.getNativeAdoptionInitializationScratch=(_a,n)=>new Uint8Array(n).fill(0xcc);if(failing)f.world.loadNativePetz5Filmstrip=()=>{throw error;};if(failing)assert.throws(()=>f.api.initialize(f.actor,1000),e=>e===error);else f.api.initialize(f.actor,1000);assert.equal(f.memory.stackDiagnostics().frames,0);}const f=fixture();f.api.initialize(f.actor,1000);assert.equal(f.memory.stackDiagnostics().frames,1);});
