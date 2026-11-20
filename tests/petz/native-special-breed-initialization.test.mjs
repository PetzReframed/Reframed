import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSpecialBreedBehavior} from '../../web/petz/native-special-breed-behavior.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { initializeNativeBehaviorRegistries, getNativeGoalRegistry, getNativePlanRegistry, getNativeActionRegistry } from '../../web/petz/native-behavior-registry.js';
import { createNativeSpecialBreedInitialization } from '../../web/petz/native-special-breed-initialization.js';
import { createNativeBehaviorRegistration } from '../../web/petz/native-behavior-registration.js';
import { createNativeBreedConstruction } from '../../web/petz/native-breed-construction.js';

function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...memory.hostServices, nextRandom: () => 0 };
  initializeNativeBehaviorRegistries(world);
  return { memory, world };
}
test('dynamic registration uses WORD goal keys and exact plan name pointer identity', () => {
  const { world } = fixture(), plans = getNativePlanRegistry(world), goals = getNativeGoalRegistry(world);
  let clones = 0;
  const registration = createNativeBehaviorRegistration(world, source => { clones++; return { ...source }; });
  assert.equal(registration.registerGoal({ field24: goals.field0[0].field24, field28: goals.field0[0].field28 + 65536 }, null), 0);
  const existing = plans.field0[0];
  assert.equal(registration.registerPlan({ field10: existing.field10, field8: existing.field8 }, null), 0);
  const differentPointer = { ...existing.field8 };
  assert.equal(registration.registerPlan({ field10: existing.field10, field8: differentPointer, field4: null }, null), 110);
  assert.equal(plans.field0[110].field8, differentPointer); assert.equal(clones, 1);
});
test('clone publication precedes library replacement and preserves the cloned index', () => {
  const { world } = fixture(), goals = getNativeGoalRegistry(world), old = {}, library = {}, replacement = {};
  const copy = { field4: old };
  const registration = createNativeBehaviorRegistration(world, () => copy);
  world.deleteRawMemoryLibrary = (value, flags) => {
    assert.equal(value, old); assert.equal(flags, 1); assert.equal(goals.field0[107], copy);
    assert.equal(copy.field20, 107); assert.equal(copy.field4, old);
  };
  world.getRawMemoryLibrary = value => { assert.equal(value, library); assert.equal(copy.field4, null); return replacement; };
  assert.equal(registration.registerGoal({ field24: 123, field28: 456 }, library), 107);
  assert.equal(copy.field4, replacement);
});

for (const name of ['Bunny.cat', 'Pig.dog']) test(`${name} actual module tail appends canonical descriptors in native order`, { skip: !process.env.PETZ_GAME_DIR }, async () => {
  const { memory, world } = fixture(), module = {}, pig = name === 'Pig.dog';
  const bytes = new Uint8Array(readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', pig ? 'Dogz' : 'Catz', name)));
  const api = await createNativeSpecialBreedInitialization(module, bytes, world);
  Object.assign(world, { nextUnixTime: () => 123, getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`] });
  const factory = await createNativeBreedConstruction(module, bytes, memory, world);
  Object.assign(world, factory.hostServices);
  const actor = factory.getSprite(new Uint8Array(0x430), null);
  actor.execution.field4bd8 = 77;
  if (pig) actor.execution.field4bdc = 88;
  const state = actor.execution, events = [];
  world.getNativeBreedInitializationStackBytes = size => new Uint8Array(size).fill(0xcc);
  world.nextMilliseconds = () => 0xffffffff;
  world.loadNativeBreedFrames = (ballz, path) => { assert.equal(ballz, state.field3080); events.push(path); };
  world.constructNativePetz5Filmstrip = (strip, library) => { assert.equal(library, null); assert.equal(memory.bytes(strip).length, 0x150); };
  world.loadNativePetz5Filmstrip = (strip, path) => {
    const index = events.filter(x => x.endsWith('.spr')).length;
    assert.equal(state[`field${((pig ? 0x4bf4 : 0x4bdc) + index * 4).toString(16)}`], strip);
    assert.equal(memory.readPointer(strip, 0).module, module);
    assert.equal(getNativeGoalRegistry(world).field4, pig ? 111 : 107);
    events.push(path);
  };
  api.finishNativeSpecialBreedInitialization(actor, module, 0x468);
  const goals = getNativeGoalRegistry(world), plans = getNativePlanRegistry(world), states = getNativeActionRegistry(world);
  assert.deepEqual([goals.field4, plans.field4, states.field4], pig ? [111, 112, 87] : [108, 111, 86]);
  assert.equal(goals.field0[107].field0.module, module);
  assert.equal(goals.field0[107].field2c, pig ? 88 : 77);
  assert.equal(goals.field0[107].field1c, plans.field0[110].field8);
  assert.equal(goals.field0[107].field16, pig ? 0x20 : 0x4e);
  assert.equal(state.field48f8, pig ? 0x50494720 : 0x42554e);
  const native = new DataView(memory.bytes(actor).buffer, memory.bytes(actor).byteOffset);
  assert.equal(native.getInt32(0x4bd8, true), state.field4bd8);
  assert.equal(native.getInt32(0x4bec, true), state.field4bec);
  if (pig) {
    assert.equal(state.field4c04, Math.floor(0xffffffff / 17));
    assert.equal(goals.field0[108].field2c, 0); // this derived clone does not copy the reused local tail
    assert.equal(goals.field0[109].field2c, 77);
    assert.equal(goals.field0[110].field1b, 1);
    assert.equal(states.field0[86].field10, 0x6200);
  }

  if(pig){
   const shell=createNativeShellStorage(memory.registerStaticStorage(new Uint8Array(0x764))),behavior=createNativeSpecialBreedBehavior(world),descriptor=plans.field0.find(d=>d?.field0?.module===module&&d.field0.rva===0x8dbc);assert.ok(descriptor);
   state.field3d50={field0:{address:0x5bf1ec}};const trace=[];world.getShlGlobals=()=>{trace.push('shell');return shell;};state.field3e04=10;
   for(const left of [0,-100,150])for(const [x,y,heading,dx,dy,draws,pass]of [[50,50,64,40,50,1,true],[10,50,64,0,50,1,true],[0,50,64,10,50,2,true],[110,50,64,120,50,2,false],[50,90,0,50,80,2,true],[50,-10,0,50,0,1,true],[50,110,0,50,100,2,false]]){
    Object.assign(shell.field2ac,{left,top:0,right:left+100,bottom:100});trace.length=0;let n=0;
    world.nextRandom=()=>{trace.push('rand');n++;return 60;};
    world.invokeNativeSpecialBreedOwnerVirtual=(a,t,slot,...args)=>{assert.equal(a,actor);trace.push(slot);if(slot===0x318)return Object.assign(args[0],{field0:left+x,field4:y});if(slot===0x374)return heading;};
    world.invokeNativeSpecialBreedManagerVirtual=(a,m,t,slot)=>{assert.equal(a,actor);trace.push('manager'+slot);};
    const raw=memory.registerStaticStorage(new Uint8Array(0xf4)),plan=createNativeHeapRecordViews(memory,raw).record(0,0xf4);plan.field4=111;plan.field34=1;plan.field38=0;
    runNativeSynchronousTask(behavior.executePlanTask(descriptor,actor,plan));
    assert.equal(n,draws,JSON.stringify({left,x,y,heading}));assert.deepEqual([plan.field70,plan.field74],[left+dx,dy]);
    assert.deepEqual(trace,[0x318,0x374,'rand','shell',...(draws===2?['rand']:[]),'shell',...(pass?[0x740,0x3ac,0x6b4]:['manager88'])]);
   }
  }
  assert.equal(events.filter(x => x.endsWith('.spr')).length, 4);
  assert.equal(memory.stackDiagnostics().frames, 0);
});
