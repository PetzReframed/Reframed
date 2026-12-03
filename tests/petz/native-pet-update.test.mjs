import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from 'node:fs';
import { createNativePetUpdate } from "../../web/petz/native-pet-update.js";
import { createNativePetState, constructNativeGlobalPetStateMachine } from "../../web/petz/native-pet-state.js";
import { createNativePetEmotions, createNativeEmotionManager } from "../../web/petz/native-pet-emotions.js";
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';
import {runNativeTask,isNativeTaskContinuation,claimNativeTaskContinuation,resolveNativeTaskResultTask} from '../../web/petz/native-runtime-continuation.js';

function reference(target = null) {
  const value = { field0: { address: 0x5b57ec }, fieldc: target };
  value.field4 = value; value.field8 = value;
  return value;
}
function fixture() {
  const events = [];
  const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16),
    stateMachine: { field4: 0x34, flag40: 0, flag41: 0 }, execution: {
      field4b64: { flag5bc80: 1, field9b0: {}, field5bbb8: {} },
      field4bd4: 7, field3e1c: 0, flag4912: 1, flag4913: 1, field3ed0: 3,
      flag3ed4: 0, flag4916: 0, field4930: reference(), field4928: 0,
      field3d54: {}, field3d50: { flag20: 0 }, field3d48: {},
      field3d4c: null, field330c: null, flag490c: 1, flag496c: 0,
    } };
  const shell = { flag19: 0, flag2da: 1, field540: {} };
  const world = {
    getPetUpdateSceneName: () => "Family Room",
    getScriptCallbackGlobals: () => shell,
    getAdjValue: () => 0,
  };
  for (const name of ["runAlpoUpdate", "updatePetLifecycle", "handleCatnipped", "handleEvents",
    "handleMiscEnvironment", "handleMiscLayering", "handleSocialAwareness", "handleUserTugging",
    "handlePetting", "handleBiorhythms", "updatePetEmotions", "updatePetGoals", "updatePetGlobalState",
    "updatePetState", "handleCaseZSort", "updatePetSliders", "updateShiftSprite", "updatePetCarriedSprite"]) {
    world[name] = function (owner, ...args) {
      assert.equal(this, world); assert.equal(owner, actor); events.push([name, ...args]);
    };
  }
  return { actor, state: actor.execution, shell, world, events, api: createNativePetUpdate(actor, world) };
}
const names = f => f.events.map(([name]) => name);

test('petting handlers follow the live actor and world across updates', async()=>{
 const url=new URL('../../web/petz/native-pet-update.js',import.meta.url);
 const source=readFileSync(url,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,q,path)=>'from '+JSON.stringify(new URL(path,url).href))
  .replace('import { createNativePetting }','import { createNativePetting as makePetting }');
 const {createNativePetUpdate:update,constructed}=await import('data:text/javascript;base64,'+Buffer.from(source+`
  export const constructed=[];
  function createNativePetting(...args){constructed.push(args.slice(0,2));return makePetting(...args);}
 `).toString('base64'));
 const first=fixture(),second=fixture(),world=first.world;
 // The fixture's phase stubs check their original actor. Petting and goals use the real actor and manager below.
 for(const [name,fn] of Object.entries(world))world[name]=(actor,...args)=>fn.call(world,first.actor,...args);
 const other={...world};
 update(first.actor,world).runUpdate();
 assert.equal(constructed.length,0,'installed game hooks handle both phases');
 for(const w of [world,other]){delete w.handlePetting;delete w.updatePetGoals;}
 for(const actor of [first.actor,second.actor,first.actor])update(actor,world).runUpdate();
 update(first.actor,other).runUpdate();
 assert.deepEqual(constructed,[[first.actor,world],[second.actor,world],[first.actor,other]]);
 first.actor.execution={...first.state,field3d50:{flag20:-1}};
 assert.throws(()=>update(first.actor,world).runUpdate(),/GoalManager.flag20/);
 first.actor.execution.field3d50.flag20=0;
 let calls=0;world.handlePetting=owner=>{assert.equal(owner,first.actor);calls++;};
 update(first.actor,world).runUpdate();
 assert.equal(calls,1);assert.equal(constructed.length,3);
});

test('unheld pet updates reuse the native tugging dispatcher while sampling the live held pointer',async()=>{
 const url=new URL('../../web/petz/native-pet-update.js',import.meta.url);
 const source=readFileSync(url,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,q,path)=>'from '+JSON.stringify(new URL(path,url).href))
  .replace('import { createNativePetUserTugging }','import { createNativePetUserTugging as makeTugging }');
 const instrumented=source+`
  export const owners=[];
  function createNativePetUserTugging(world){owners.push(world);return makeTugging(world);}
 `;
 const {createNativePetUpdate:update,owners}=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
 const first=fixture(),second=fixture(),other=fixture(),seen=[];
 for(const f of [first,second,other]){
  f.state.field0={address:0x5b88c0};
  Object.defineProperty(f.state,'field32fc',{get(){seen.push(f.actor);return null;}});
 }
 const w=first.world;
 // Both actors run the same world. Other native stages remain inert in this fixture.
 for(const key of Object.keys(w))if(typeof w[key]==='function'&&!['getPetUpdateSceneName','getScriptCallbackGlobals','getAdjValue'].includes(key))w[key]=()=>{};
 update(first.actor,w).runUpdate();assert.equal(owners.length,0);
 delete w.handleUserTugging;
 for(const f of [first,second,first])update(f.actor,w).runUpdate();
 w.handleUserTuggingTask=function*(actor){seen.push('override');assert.equal(actor,second.actor);};
 update(second.actor,w).runUpdate();delete w.handleUserTuggingTask;
 delete other.world.handleUserTugging;update(other.actor,other.world).runUpdate();
 assert.deepEqual(seen,[first.actor,second.actor,first.actor,'override',other.actor]);
 // Suspend the active tug's native +620 call. An update of the second pet
 // uses the same dispatcher without borrowing the suspended task's actor.
 first.state.flag496c=1;first.state.field3d50.field0={};
 const intent={kind:'durable-save'},tug=[];
 w.invokeNativePetUserTuggingGoalVirtual=()=>first.actor;
 w.invokeNativePetUserTuggingVirtual=function*(actor,table,slot,value){
  assert.equal(table,first.state.field0);assert.equal(slot,0x620);assert.equal(value,0);
  tug.push(actor);yield intent;tug.push(actor);
 };
 const task=update(first.actor,w).runUpdateTask();assert.deepEqual(task.next(),{done:false,value:intent});
 update(second.actor,w).runUpdate();assert.equal(seen.at(-1),second.actor);
 assert.equal(task.next().done,true);assert.deepEqual(tug,[first.actor,first.actor]);
 assert.equal(owners.length,2);assert.equal(owners[0],w);assert.equal(owners[1],other.world);
});

test('pet update builds one default environment per world across ticks and nested actors',async()=>{
 // Count the real factory without exposing mutable service objects to the game.
 const url=new URL('../../web/petz/native-pet-update.js',import.meta.url);
 const source=readFileSync(url,'utf8').replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,quote,path)=>'from '+JSON.stringify(new URL(path,url).href))
  .replace('import { createNativePetUpdateEnvironment }','import { createNativePetUpdateEnvironment as makeEnvironment }');
 const instrumented=source+`
  export const constructions=[];
  function createNativePetUpdateEnvironment(world){
   constructions.push(world);
   return makeEnvironment(world);
  }`;
 const {createNativePetUpdate:update,constructions}=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
 const outer=fixture(),inner=fixture(),other=fixture(),w=outer.world,events=[];
 for(const f of [outer,inner,other])Object.assign(f.state,{flag4b54:0,field4b4c:0,field4b48:{field0:null},
  field3b6c:0,flag4914:0,field3dbc:0,field3e9c:0,field3e98:4,flag4910:0});
 update(outer.actor,w).runUpdate();
 assert.deepEqual(constructions,[],'world overrides bypass construction');
 for(const name of ['handleEvents','handleMiscEnvironment','handleMiscLayering'])delete w[name];
 for(const name of ['runAlpoUpdate','updatePetLifecycle'])w[name]=()=>{};
 inner.state.field4928=2;
 w.invokeNativePetUpdateEnvironmentVirtual=function(owner,table,slot){
  assert.equal(this,w);assert.equal(owner,outer.actor);assert.equal(slot,0x4f0);
  update(inner.actor,w).runUpdate();events.push('nested return');
  w.handleEvents=owner=>{assert.equal(owner,outer.actor);events.push('override');};
 };
 update(outer.actor,w).runUpdate();
 assert.deepEqual(events,['nested return','override']);
 assert.equal(inner.state.field4928,1);assert.equal(inner.state.field3e98,4);assert.equal(outer.state.field3e98,3);
 w.invokeNativePetUpdateEnvironmentVirtual=()=>events.push('replacement');
 delete w.handleEvents;
 update(outer.actor,w).runUpdate();
 assert.deepEqual(events,['nested return','override','replacement']);assert.equal(outer.state.field3e98,2);
 delete other.world.handleEvents;
 update(other.actor,other.world).runUpdate();
 assert.equal(constructions.length,2);
 assert.equal(constructions[0],w);assert.equal(constructions[1],other.world);
});

test('RunUpdate task suspends goals and state in order without replaying lifecycle or earlier effects',()=>{const f=fixture(),goalIntent={kind:'goal-save'},stateIntent={kind:'state-save'};f.world.updatePetGoalsTask=function*(owner,manager){assert.equal(this,f.world);assert.equal(owner,f.actor);assert.equal(manager,f.state.field3d50);f.events.push(['goal-start']);assert.equal(yield goalIntent,7);f.events.push(['goal-resume']);};f.world.updatePetStateTask=function*(owner){assert.equal(owner,f.actor);f.events.push(['state-start']);assert.equal(yield stateIntent,9);f.events.push(['state-resume']);};const task=f.api.runUpdateTask();assert.deepEqual(task.next(),{done:false,value:goalIntent});assert.equal(f.state.field3e1c,1);assert.equal(f.state.flag490c,1);assert.equal(names(f).includes('handleCaseZSort'),false);assert.deepEqual(task.next(7),{done:false,value:stateIntent});assert.equal(names(f).filter(n=>n==='runAlpoUpdate').length,1);assert.equal(names(f).filter(n=>n==='updatePetLifecycle').length,1);assert.equal(names(f).includes('updatePetGoals'),false);assert.equal(names(f).includes('handleCaseZSort'),false);assert.deepEqual(task.next(9),{done:true,value:undefined});assert.equal(f.state.flag490c,0);assert.deepEqual(names(f).slice(-4),['state-start','state-resume','handleCaseZSort','updateShiftSprite']);assert.equal(f.state.field3e1c,1);});
test('RunUpdate synchronous wrapper retains its pending task and resumes without replay',()=>{const f=fixture(),intent={kind:'save'};f.world.updatePetStateTask=function*(){f.events.push(['state-start']);yield intent;f.events.push(['state-end']);};let continuation;assert.throws(()=>f.api.runUpdate(),error=>{continuation=error.continuation;return isNativeTaskContinuation(continuation);});const before=names(f).slice(),task=claimNativeTaskContinuation(continuation);assert.deepEqual(task.next(),{done:false,value:intent});assert.deepEqual(names(f),before);assert.deepEqual(task.next(true),{done:true,value:undefined});assert.equal(names(f).filter(n=>n==='runAlpoUpdate').length,1);assert.equal(f.state.flag490c,0);});
test('native failure injected at suspended state stops RunUpdate tail without resetting completed prefix',()=>{const f=fixture(),error={nativeCode:73};f.world.updatePetStateTask=function*(){yield{kind:'save'};assert.fail('failed save must not return');};const task=f.api.runUpdateTask();assert.equal(task.next().done,false);assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.state.field3e1c,1);assert.equal(f.state.flag490c,1);assert.equal(names(f).includes('handleCaseZSort'),false);});
test('base Alpo child phase task suspends before holder physics and lifecycle',()=>{const f=fixture(),intent={kind:'child-save'};delete f.world.runAlpoUpdate;Object.assign(f.state,{field3430:{},field3c38:null,flag3669:0});f.world.getCursorSprite=()=>({});let phaseCalls=0;const api=createNativePetUpdate(f.actor,f.world,function*(host,slot){assert.equal(host,f.state.field3430);assert.equal(slot,8);phaseCalls++;yield intent;});const task=api.runUpdateTask();assert.deepEqual(task.next(),{done:false,value:intent});assert.deepEqual(f.events,[]);assert.equal(f.state.field3e1c,0);assert.equal(task.next().done,true);assert.equal(phaseCalls,1);assert.equal(names(f)[0],'updatePetLifecycle');});
test('shared result resolver consumes owned continuation once and rejects promises',()=>{let calls=0;const intent={kind:'platform'},continuation=runNativeTask((function*(){calls++;const n=yield intent;return n+1;})()),task=resolveNativeTaskResultTask(continuation);assert.deepEqual(task.next(),{done:false,value:intent});assert.equal(calls,1);assert.deepEqual(task.next(40),{done:true,value:41});assert.throws(()=>resolveNativeTaskResultTask(continuation).next(),/one claim/);assert.throws(()=>resolveNativeTaskResultTask(Promise.resolve(1)).next(),/not a Promise/);assert.deepEqual(resolveNativeTaskResultTask(3).next(),{done:true,value:3});});

test('base update attachment default casts Host to Area and preserves explicit overrides', () => {
  const f = fixture(), area = { field0: NATIVE_AREA_TABLES.root };
  delete f.world.runAlpoUpdate;
  Object.assign(f.state, { field3430: {}, field3c38: null, flag3669: 1, field3b64: area });
  f.world.getCursorSprite = () => ({});
  f.world.emptyPetSoundQueue = () => f.events.push(['empty-sound']);
  const update = createNativePetUpdate(f.actor, f.world, () => {});
  update.runUpdate(); assert.equal(names(f)[0], 'empty-sound');
  f.events.length = 0;
  f.world.castPetUpdateAttachment = (owner, attachment) => { assert.equal(owner, f.actor); assert.equal(attachment, area); return null; };
  update.runUpdate(); assert.equal(names(f).includes('empty-sound'), false);
});

test('unknown attachment uses canonical Host RTTI with Area target and retains synchronous failure', () => {
  const f = fixture(), host = { field0: {} };
  delete f.world.runAlpoUpdate;
  Object.assign(f.state, { field3430: {}, field3c38: null, flag3669: 1, field3b64: host });
  f.world.getCursorSprite = () => ({});
  f.world.castNativeHost = function (actor, receiver, type) {
    assert.equal(this, f.world); assert.equal(actor, f.actor); assert.equal(receiver, host); assert.equal(type, 'Area'); return null;
  };
  const update = createNativePetUpdate(f.actor, f.world, () => {});
  update.runUpdate();
  f.world.castNativeHost = () => Promise.resolve(null);
  assert.throws(() => update.runUpdate(), /synchronous castNativeAreaHost/);
});

test("pet RunUpdate preserves the original input, manager, state and render-maintenance order", () => {
  const f = fixture();
  f.api.runUpdate();
  assert.deepEqual(names(f), ["runAlpoUpdate", "updatePetLifecycle", "handleEvents",
    "handleMiscEnvironment", "handleMiscLayering", "handleSocialAwareness", "handleUserTugging",
    "handlePetting", "handleBiorhythms", "handleEvents", "updatePetEmotions", "updatePetGoals",
    "updatePetGlobalState", "updatePetState", "handleCaseZSort", "updateShiftSprite"]);
  assert.deepEqual([f.state.field4bd4, f.state.field3e1c, f.state.field3ed0,
    f.state.flag4912, f.state.flag4913, f.state.flag490c], [0, 1, 2, 0, 0, 0]);
  assert.equal(f.events.find(([name]) => name === "updatePetGoals")[1], f.state.field3d50);
});
test("RunUpdate uses the constructed original global state machine, not a trait callback", () => {
  const f = fixture();
  delete f.world.updatePetGlobalState;
  const machine = constructNativeGlobalPetStateMachine({});
  f.state.field3d48 = machine;
  for (const [name, event] of [["flag41", "global-exit"], ["flag40", "global-entry"]]) {
    Object.defineProperty(machine, name, { get() { f.events.push([event]); return 0; } });
  }
  f.api.runUpdate();
  const start = names(f).indexOf("updatePetGoals");
  assert.deepEqual(names(f).slice(start, start + 4),
    ["updatePetGoals", "global-exit", "global-entry", "updatePetState"]);
});

test("RunUpdate reaches actual native lifecycle before events without a lifecycle override", () => {
  const f = fixture();
  delete f.world.updatePetLifecycle;
  Object.defineProperty(f.state.field4b64, "flag5bbb0", {
    get() { f.events.push(["native-lifecycle"]); return 0; },
  });

  test("RunUpdate advances a genuinely constructed EmotionManager at its original threshold", () => {
    const f = fixture(), manager = createNativeEmotionManager();
    f.state.field3ce8 = null;
    const emotions = createNativePetEmotions(f.actor, f.world);
    emotions.initEmotions(manager);
    for (let i = 0; i < 39; i++) emotions.updateEmotions(manager);
    assert.equal(manager.field10, 1);
    f.state.field3d54 = manager;
    delete f.world.updatePetEmotions;
    f.api.runUpdate();
    assert.equal(f.state.field3d54, manager);
    assert.equal(manager.field10, 20);
    assert.equal(f.state.field3e1c, 1);
  });
  f.api.runUpdate();
  assert.deepEqual(names(f).slice(0, 3), ["runAlpoUpdate", "native-lifecycle", "handleEvents"]);
  assert.equal(f.state.field3e1c, 1);
});

test("base update traverses native children before grabbed ownership and rereads after release", () => {
  const f = fixture(), cursor = {}, backing = {};
  delete f.world.runAlpoUpdate;
  Object.assign(f.state, { field3430: backing, field3c38: cursor, flag3669: 1, field3b64: {} });
  f.world.getCursorSprite = () => cursor;
  f.world.runUpdateGrabbed = () => { f.events.push(["grabbed"]); f.state.field3c38 = null; };
  f.world.castPetUpdateAttachment = (_, attachment) => {
    assert.equal(attachment, f.state.field3b64); f.events.push(["cast"]); return attachment;
  };
  f.world.emptyPetSoundQueue = () => f.events.push(["empty-sound"]);
  const update = createNativePetUpdate(f.actor, f.world, (receiver, slot) => {
    assert.equal(receiver, backing); assert.equal(slot, 8); f.events.push(["children"]);
  });
  update.runUpdate();
  assert.deepEqual(names(f).slice(0, 5), ["children", "grabbed", "cast", "empty-sound", "updatePetLifecycle"]);
  delete f.world.emptyPetSoundQueue;
  f.state.field0={address:0x5b7e28}; // Pet2bc is the verified405ce0 empty body.
  update.runUpdate();
  f.state.flag3669 = 0;
  delete f.world.castPetUpdateAttachment;
  update.runUpdate();
  assert.throws(() => createNativePetUpdate(f.actor, f.world).runUpdate(), /native child updateScenePhase/);
});

test("nursery threshold uses two live case-insensitive ANSI reads, strict >20 and signed increment", () => {
  const f = fixture();
  f.world.getPetUpdateSceneName = () => "NURSERY\0ignored";
  f.state.field4bd4 = 19;
  f.api.runUpdate(); assert.equal(f.shell.flag19, 0);
  f.api.runUpdate(); assert.equal(f.shell.flag19, 1);
  f.state.field4bd4 = 2147483647; f.shell.flag19 = 0;
  f.api.runUpdate();
  assert.equal(f.state.field4bd4, -2147483648); assert.equal(f.shell.flag19, 0);
  let reads = 0;
  f.state.field4bd4 = 20;
  f.world.getPetUpdateSceneName = () => ++reads === 1 ? "Nursery" : "Family Room";
  f.api.runUpdate(); assert.equal(f.state.field4bd4, 21); assert.equal(f.shell.flag19, 0);
});

for (const queued of [true, false]) {
  test(`pet notice preserves actual pointer test and ${queued ? "queue" : "window"} delivery`, () => {
    const f = fixture(), data = f.state.field4b64;
    data.flag5bc80 = 0;
    f.world.getPetUpdateBrainValue = (_, brain, offset) => {
      assert.equal(brain, data.field9b0); return offset === 0x134 ? 10 : 50;
    };
    f.world.getPetUpdateNamePointer = (_, text) => { assert.equal(text, data.field5bbb8); return 0x123456; };
    f.world.isPetUpdateNoticeQueued = () => { assert.equal(data.flag5bc80, 1); return queued; };
    f.world.getMyAdoptedPetIndex = (_, active) => { assert.equal(active, 1); return 3; };
    f.world.queuePetUpdateNotice = (_, notice) => {
      assert.deepEqual(notice, { field0: 12, field8: 3 });
      assert.equal("field4" in notice, false); f.events.push(["notice"]);
    };
    f.world.postPetUpdateMessage = (_, ...args) => {
      assert.deepEqual(args, [f.shell.field540, 0x865, 0x84a50000, 3]); f.events.push(["notice"]);
    };
    f.api.runUpdate();
    assert.equal(data.flag5bc80, 1);
    assert.equal(names(f)[2], "notice");
  });
}
test('certificate index defaults to the shared pet v+8fc (57e3b0) on a production world without the callback', async () => {
  const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
  for (const [alternate, expected] of [[0, 1], [1, 0], [0, -1]]) {
    const f = fixture(), data = f.state.field4b64, heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
    Object.assign(f.world, heap.hostServices, {getNativePetUpdateStackBytes: (_a, n) => new Uint8Array(n)});
    heap.bindView(f.actor, f.world.allocateNativePetConstruction(4));
    Object.assign(f.state, {field0: {address: 0x5b7e28}, field3694: expected === -1 ? 5 : 7, field3e16: 9});
    f.shell.flag2b = alternate; data.flag5bc80 = 0;
    f.world.getPetUpdateBrainValue = (_, _brain, offset) => offset === 0x134 ? 10 : 50;
    f.world.getPetUpdateNamePointer = () => 0x123456;
    f.world.isPetUpdateNoticeQueued = () => false;
    f.world.getReservedAlpoInitializationIds = () => ({count: 2, entries: [{field0: 9}, {field0: 7}]});
    f.world.postPetUpdateMessage = (_, ...args) => f.events.push(['post', ...args]);
    assert.equal(f.world.getMyAdoptedPetIndex, undefined);
    f.api.runUpdate();
    assert.deepEqual(f.events.find(e => e[0] === 'post'), ['post', f.shell.field540, 0x865, 0x84a50000, expected]);
  }
});
test("notice thresholds and Adoption Center exclusion do not read later unavailable consumers", () => {
  for (const [first, scene, second, pointer] of [[11, "Family Room"], [10, "Adoption Center"],
    [10, "Family Room", 49], [10, "Family Room", 50, 0x5b6428]]) {
    const f = fixture();
    f.state.field4b64.flag5bc80 = 0;
    f.world.getPetUpdateSceneName = () => scene;
    f.world.getPetUpdateBrainValue = (_, brain, offset) => offset === 0x134 ? first : second;
    f.world.getPetUpdateNamePointer = () => pointer;
    f.api.runUpdate();
    assert.equal(f.state.field4b64.flag5bc80, 0);
  }
});
test("catnip, input latch and update counters retain signed wrap and write-before-callback", () => {
  const f = fixture();
  Object.assign(f.state, { field3e1c: 2147483647, field3ed0: -2147483648, flag3ed4: 1, flag4916: 1 });
  f.shell.flag2da = 0;
  f.world.handleCatnipped = (_, value) => {
    assert.equal(value, 0); assert.equal(f.state.flag3ed4, 0);
    assert.equal(f.state.field3ed0, 2147483647);
  };
  f.api.runUpdate();
  assert.equal(f.state.field3e1c, -2147483648); assert.equal(f.state.flag4916, 0);
  f.state.field3ed0 = 0;
  f.api.runUpdate(); assert.equal(f.state.field3ed0, 0);
});
test("linked pet references detach both owners before events, retaining record identities", () => {
  const f = fixture(), other = { execution: { field3b7c: reference({}), field3b8c: 9 } };
  const link = f.state.field4930;
  link.fieldc = other;
  f.world.handleEvents = () => {
    assert.equal(link.fieldc, null); assert.equal(other.execution.field3b7c.fieldc, null);
    assert.equal(other.execution.field3b8c, -1);
  };
  f.api.runUpdate();
  assert.equal(f.state.field4930, link);
});
test("dependent countdown skips every normal update and retains flag490c even when the goal is queued", () => {
  const f = fixture();
  f.state.field4928 = 2;
  f.api.runUpdate();
  assert.deepEqual(names(f), ["runAlpoUpdate", "updatePetLifecycle", "handleEvents"]);
  assert.equal(f.state.flag490c, 1);
  f.world.carryBaby = () => true;
  f.state.field4900 = 65535;
  f.world.queuePetUpdateCarryGoal = (_, id) => { assert.equal(id, -1); f.events.push(["carry-goal"]); };
  f.events.length = 0; f.api.runUpdate();
  assert.deepEqual(names(f), ["runAlpoUpdate", "updatePetLifecycle", "handleEvents", "carry-goal"]);
  assert.equal(f.state.flag490c, 1);
  f.state.field4928 = 1; f.world.carryBaby = () => false;
  delete f.world.queuePetUpdateCarryGoal;
  f.api.runUpdate(); assert.equal(f.state.field4928, 0);
});
test("normal update defaults reach native petting/GoalManager gates and actual state dispatch", () => {
  const f = fixture();
  for (const name of ["handlePetting", "updatePetGoals", "updatePetState"]) delete f.world[name];
  f.world.dispatchPetState = (actor, machine, enter, exit) => {
    assert.equal(actor, f.actor); assert.equal(machine, f.actor.stateMachine);
    assert.deepEqual([enter, exit], [0, 0]); f.events.push(["dispatch"]);
  };
  f.api.runUpdate();
  assert(names(f).includes("dispatch"));
  assert(!names(f).includes("handlePetting"));
});
test("carried sprite receives original state exclusions, UBall mapping and disable byte", () => {
  for (const [state, enabled] of [[0x18, false], [0x1b, false], [0x34, true]]) {
    const f = fixture(), target = {};
    f.state.field330c = target; f.state.field3310 = 7; f.state.flag496c = 255;
    f.actor.stateMachine.field4 = state;
    f.state.field3d4c = {};
    f.world.getPetUpdateTargetAdjective = (_, value, index) => {
      assert.equal(value, target); return index === 0 ? 6 : 100;
    };
    f.api.runUpdate();
    assert.deepEqual(f.events.at(-1), ["updatePetCarriedSprite", target, enabled, true, 255]);
    assert.equal(f.state.flag490c, 0);
    assert(names(f).indexOf("updatePetSliders") < names(f).indexOf("updateShiftSprite"));
  }
});
test("missing and async real services leave native preceding writes visible", () => {
  const f = fixture();
  f.world.handleBiorhythms = () => { throw new Error("biorhythm service failed"); };
  assert.throws(() => f.api.runUpdate(), /biorhythm service failed/);
  assert.equal(f.state.field3e1c, 1); assert.equal(f.state.flag490c, 1);
  f.world.runAlpoUpdate = () => Promise.resolve();
  assert.throws(() => f.api.runUpdate(), /synchronous runAlpoUpdate/);
  assert.equal(f.state.field3e1c, 1);
});
test("StateMachine UpdateState forwards its live entry/exit bytes without new transitions", () => {
  const f = fixture(), machine = f.actor.stateMachine;
  machine.flag40 = 3; machine.flag41 = 9;
  f.world.dispatchPetState = (_, backing, enter, exit) => {
    assert.equal(backing, machine); assert.deepEqual([enter, exit], [3, 9]); backing.field4 = 0x35;
  };
  createNativePetState(f.actor, f.world).updateState();
  assert.equal(machine.field4, 0x35);
  assert.deepEqual([machine.flag40, machine.flag41], [3, 9]);
});
test('petting task suspension postpones biorhythms and all subsequent phases',()=>{const f=fixture(),intent={kind:'durable-save'};let calls=0;f.world.handlePettingTask=function*(actor){assert.equal(this,f.world);assert.equal(actor,f.actor);calls++;yield intent;};const task=f.api.runUpdateTask();assert.equal(task.next().value,intent);assert.equal(calls,1);assert(!names(f).includes('handleBiorhythms'));assert.equal(task.next().done,true);assert.equal(calls,1);assert(names(f).includes('handleBiorhythms'));});

for(const failure of [false,true])test('biorhythm task defers the second event pass and goals without replay '+(failure?'on failure':'until commit'),()=>{
 const f=fixture(),intent={kind:'durable-save'},error={nativeCode:19};let calls=0;
 f.world.handleBiorhythmsTask=function*(actor){assert.equal(this,f.world);assert.equal(actor,f.actor);calls++;yield intent;};
 const task=f.api.runUpdateTask();assert.equal(task.next().value,intent);assert.equal(calls,1);assert.equal(names(f).filter(n=>n==='handleEvents').length,1);assert.equal(names(f).includes('updatePetGoals'),false);
 if(failure){assert.throws(()=>task.throw(error),e=>e===error);assert.equal(names(f).filter(n=>n==='handleEvents').length,1);}else{assert.equal(task.next().done,true);assert.equal(names(f).filter(n=>n==='handleEvents').length,2);}
 assert.equal(calls,1);assert.equal(names(f).filter(n=>n==='handlePetting').length,1);
});

test('both event passes suspend in order and never replay update prefix',()=>{const f=fixture();let count=0;f.world.handleEventsTask=function*(a){assert.equal(a,f.actor);const pass=++count;f.events.push(['event-start',pass]);yield pass;f.events.push(['event-end',pass]);};const task=f.api.runUpdateTask();assert.equal(task.next().value,1);assert.equal(f.state.field3e1c,1);assert.ok(!names(f).includes('handlePetting'));assert.equal(task.next().value,2);assert.ok(names(f).includes('handlePetting'));assert.ok(!names(f).includes('updatePetGoals'));assert.equal(task.next().done,true);assert.equal(count,2);assert.equal(names(f).filter(n=>n==='updatePetLifecycle').length,1);assert.equal(f.state.field3e1c,1);});

test('real348-byte RunUpdate frame survives base suspension and queues native20-byte row padding',async()=>{const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js'),{createNativeApplicationConstruction}=await import('../../web/petz/native-application-construction.js');const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});Object.assign(f.world,heap.hostServices,{registerNativeExitHandler:()=>0});heap.bindView(f.actor,f.world.allocateNativePetConstruction(4));const app=createNativeApplicationConstruction(f.world).initialize(heap.registerStaticStorage(new Uint8Array(72)));app.flag10=1;let bytes;f.world.getNativePetUpdateStackBytes=(_a,n)=>(bytes=new Uint8Array(n).fill(0xb6));delete f.world.isPetUpdateNoticeQueued;delete f.world.queuePetUpdateNotice;f.state.field4b64.flag5bc80=0;f.world.getPetUpdateBrainValue=(_a,_b,o)=>o===0x134?10:50;f.world.getPetUpdateNamePointer=()=>0x1234;f.world.getMyAdoptedPetIndex=()=>7;f.world.runAlpoUpdateTask=function*(){yield 'base';};const task=f.api.runUpdateTask();assert.deepEqual(task.next(),{done:false,value:'base'});assert.equal(heap.stackDiagnostics().bytes,348);new DataView(bytes.buffer).setUint32(12,0x12345678,true);assert.equal(task.next().done,true);const q=f.world.global6587e0,raw=heap.bytes(q.field0,0,20),view=new DataView(raw.buffer,raw.byteOffset,20);assert.equal(q.field4,1);assert.equal(view.getInt32(0,true),12);assert.equal(view.getUint32(4,true),0x12345678);assert.equal(view.getInt32(8,true),7);assert.equal(view.getUint32(12,true),0xb6b6b6b6);assert.equal(view.getUint32(16,true),0xb6b6b6b6);assert.equal(heap.stackDiagnostics().frames,0);});

// 4d326e: a carried sprite whose adjective 0 is 6 and 5 is 100 gets +2f0. The Auto-Rolling Ball
// is a ToySprite3D like the Bone, so with no host override its +2f0 is AlignToPet 4ecc30.
test('a carried Auto-Rolling Ball reaches AlignToPet 4ecc30 through +2f0 without a host override',async()=>{
  const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js'),{createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js'),{createNativeAdoptionStarterToyConstruction}=await import('../../web/petz/native-adoption-starter-toy-construction.js'),{NATIVE_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-toy-resource-inventory.js');
  const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
  const world={...heap.hostServices,nextUnixTime:()=>1,nextRandom:()=>0,getNativeNullSprite:()=>null,global66a338:{},getShlGlobals:()=>({field2f8:0,field2fc:0}),getNativeRegionAddStackBytes:n=>new Uint8Array(n),getNativePetUpdateStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getPetUpdateSceneName:()=>'Family Room',getScriptCallbackGlobals:()=>f.shell,getAdjValue:()=>0};
  for(const name of["runAlpoUpdate","updatePetLifecycle","handleCatnipped","handleEvents","handleMiscEnvironment","handleMiscLayering","handleSocialAwareness","handleUserTugging","handlePetting","handleBiorhythms","updatePetEmotions","updatePetGoals","updatePetGlobalState","updatePetState","handleCaseZSort","updatePetSliders","updateShiftSprite"])world[name]=()=>events.push(name);
  const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');pet.stateMachine=f.actor.stateMachine;
  const ball=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3d1c),'autoroll',NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Auto-Rolling Ball.toy')),b=ball.execution;
  b.field3ac4=6;b.field3ad8=100; // adjectives 0 and 5, as its property row sets them
  b.field3ca4=1;[b.field3c8c,b.field3c98,b.field3c80]=[7,8,9];
  Object.assign(pet.execution,f.state,{field3b64:{field0:NATIVE_AREA_TABLES.root},field330c:ball,field3310:7,field31fc:100,field31f8:-20,field3200:5,field3210:60,field320c:30,field3214:-2});
  createNativePetUpdate(pet,world).runUpdate();
  // AlignToPet mode 1 aims 1de8/1ea0/1f58 from the mode rows 3c8c/3c98/3c80.
  assert.deepEqual([b.field1df8,b.field1eb0,b.field1f68],[7,8,9]);
  assert.equal(pet.execution.flag490c,0);assert.equal(events.at(-1),'updateShiftSprite');
});
