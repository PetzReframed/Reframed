import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWorldSceneOrder } from '../../web/petz/native-world-scene-order.js';
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';

function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const world = { ...memory.hostServices, getNativeWorldSceneOrderScratch: n => new Uint8Array(n).fill(0x9c) };
  const allocate = size => { const value = world.allocateNativePetConstruction(size); memory.bytes(value).fill(0); return value; };
  function scene(actors) {
    const raw = allocate(0x224), views = createNativeHeapRecordViews(memory, raw);
    views.pointers.add(0); views.pointers.add(0x110);
    const value = views.record(0, 0x224); value.field0 = NATIVE_AREA_TABLES.root;
    value.flag8 = 1; value.field114 = actors.length; value.field118 = actors.length;
    value.field110 = allocate(actors.length * 4);
    actors.forEach((actor, i) => { memory.writePointer(value.field110, i * 4, actor); if (actor) actor.execution.field3b64 = value; });
    return value;
  }
  function actor(bottom, left = 0) {
    const value = createNativeActorStorage(memory, allocate(0x4be4), 'pet'), s = value.execution;
    s.field0 = Object.freeze({ address: 0x5b7e28 });
    s.field140 = left; s.field144 = bottom - 20; s.field148 = left + 20; s.field14c = bottom;
    s.field3c10 = 1;
    return value;
  }
  const api = createNativeWorldSceneOrder(world);
  return { memory, world, api, actor, scene, order: s => memory.pointerWords(s.field110).slice(0, s.field114) };
}
test('stationary scene actors reuse order rows and changing one depth replaces only its snapshot',()=>{
 const f=fixture(),actors=[10,20,30,40,50,60].map(depth=>f.actor(depth)),scene=f.scene(actors);
 f.world.global66a820=scene;
 const saved=WeakMap.prototype.set,rows=[];
 try{
  WeakMap.prototype.set=function(key,value){
   if(actors.includes(key)&&value&&Object.hasOwn(value,'depth')&&Object.getOwnPropertyDescriptor(value,'actor')?.value===key)rows.push(value);
   return saved.call(this,key,value);
  };
  for(let i=0;i<20;i++)f.api.sort(scene,1);
  assert.equal(rows.length,6);assert.deepEqual(f.order(scene),actors);
  actors[0].execution.field3b6c=100;f.api.sort(scene,1);
  assert.equal(rows.length,7);assert.equal(rows[0].depth,10);assert.equal(rows[6].depth,110);
  assert.deepEqual(f.order(scene),[...actors.slice(1),actors[0]]);
 }finally{WeakMap.prototype.set=saved;}
});
test('overlap retains order until forced/dirty, then real depth sorting publishes indices and clears dirty bytes', () => {
  const f = fixture(), a = f.actor(30), b = f.actor(20), scene = f.scene([a, b]);
  f.world.global66a820 = scene;
  const baseline = f.memory.diagnostics();
  f.api.sort(scene, 0); assert.deepEqual(f.order(scene), [a, b]);
  a.execution.flag3b78 = 1;
  f.api.sort(scene, 0); assert.deepEqual(f.order(scene), [b, a]);
  assert.equal(b.execution.field3b74, 0); assert.equal(a.execution.field3b74, 1);
  assert.equal(a.execution.flag3b78, 0); assert.deepEqual(f.memory.diagnostics(), baseline);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
  a.execution.field14c = 10;
  f.api.sort(scene, 1); assert.deepEqual(f.order(scene), [a, b]);
});
test('a late depth change travels left until an overlap blocks it or a dirty flag permits the swap', () => {
  function run(live, dirty) {
    const f = fixture(), actors = Array.from({length: 16}, (_, i) => f.actor(10 * (i + 1), 30 * i));
    const moved = f.actor(70, 180);
    moved.execution.field3b6c = -55; // Depth 15, sharing the rectangle of the actor at depth 70.
    moved.execution.flag3b78 = dirty;
    const scene = f.scene([...actors.slice(0, 13), moved, ...actors.slice(13)]);
    if (live) f.world.invokeNativeWorldSceneOrderVirtual = () => assert.fail('mode 1 needs no ground offset');
    f.api.sort(scene, 0);
    const order = f.order(scene);
    assert.equal(order.indexOf(moved), dirty ? 1 : 7);
    assert.deepEqual(order.filter(actor => actor !== moved), actors);
    return actors.map(actor => actor.execution.field3b74);
  }
  for (const dirty of [0, 1]) assert.deepEqual(run(false, dirty), run(true, dirty));
});
test('flat enumeration removes null/unavailable children, sorts disjoint rectangles, and recursively orders child Hosts', () => {
  const f = fixture(), a = f.actor(80, 100), b = f.actor(20), hidden = f.actor(0);
  hidden.execution.flag1c8 = 1;
  const scene = f.scene([a, null, hidden, b]), nested = b.execution.field3430;
  const childA = f.actor(90, 100), childB = f.actor(10), childScene = f.scene([childA, childB]);
  nested.flag8 = 1; nested.field110 = childScene.field110; nested.field114 = 2; nested.field118 = 2;
  f.world.global66a820 = scene;
  f.api.sort(scene, 0);
  assert.deepEqual(f.order(scene), [b, a]); assert.deepEqual(f.order(nested), [childB, childA]);
  assert.equal(childB.execution.field3b74, 0);
});
test('four relative-order modes preserve original move semantics and byte flag cleanup', () => {
  for (const [mode, start, expected] of [
    [0, 3, [0, 3, 1, 2]], [1, 0, [0, 1, 2, 3]], [1, 3, [0, 3, 1, 2]],
    [2, 0, [1, 0, 2, 3]], [2, 3, [0, 1, 3, 2]], [3, 0, [1, 0, 2, 3]], [3, 3, [0, 1, 2, 3]],
  ]) {
    const f = fixture(), actors = Array.from({length:4}, () => f.actor(20)), scene = f.scene(actors);
    const chosen = actors[start]; chosen.execution.field3b88 = actors[1]; chosen.execution.field3b8c = mode;
    f.api.sort(scene, 0);
    assert.deepEqual(f.order(scene), expected.map(i => actors[i]), `mode${mode}/index${start}`);
    assert.equal(chosen.execution.flag3b90, 0);
  }
});
test('ground offset uses live rectangle/current Area and signed subtraction wrap', () => {
  const f = fixture(), actor = f.actor(20), scene = f.scene([actor]); f.world.global66a820 = scene;
  actor.execution.field3c10 = 0; actor.execution.field3c0c = -15;
  assert.equal(f.api.groundOffset(actor), 15);
  actor.execution.field3c0c = 5; assert.equal(f.api.groundOffset(actor), 0);
  actor.execution.field3c0c = -2147483648; assert.equal(f.api.groundOffset(actor), 0);
  scene.field0 = {};
  f.world.invokeNativeWorldSceneOrderVirtual = (owner, table, slot, left, right) => {
    assert.equal(owner, scene); assert.equal(table, scene.field0); assert.deepEqual([slot, left, right], [0xc0, 0, 20]);
    actor.execution.field3c0c = 7; return 30;
  };
  assert.equal(f.api.groundOffset(actor), 23);
});
test('disabled Hosts still allocate/free temporary vector; native failures unwind while host errors retain scratch', () => {
  const f = fixture(), scene = f.scene([]); scene.flag8 = 0;
  const base = f.memory.diagnostics(); f.api.sort(scene, 0); assert.deepEqual(f.memory.diagnostics(), base);
  scene.flag8 = 1; const actor = f.actor(1); scene.field110 = f.world.allocateNativePetConstruction(4);
  f.memory.writePointer(scene.field110, 0, actor); scene.field114 = 1; scene.field118 = 1;
  const error = Object.assign(new Error('native predicate'), { nativeCode: 9 });
  f.world.isNativeSceneActorUnavailable = () => { throw error; };
  const before = f.memory.diagnostics();
  assert.throws(() => f.api.sort(scene, 0), value => value === error);
  assert.deepEqual(f.memory.diagnostics(), before); assert.equal(f.memory.stackDiagnostics().frames, 0);
  f.world.isNativeSceneActorUnavailable = () => { throw new Error('host predicate'); };
  assert.throws(() => f.api.sort(scene, 0), /host predicate/);
  assert.equal(f.memory.stackDiagnostics().frames, 1); assert.equal(f.memory.diagnostics().heapAllocations, before.heapAllocations + 1);
});


test('pure native bubble schedule matches live virtual dispatch for overlap, ties, dirty flags, overflow and relative modes',()=>{
 let seed=0x35ab891;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return seed>>>0;};
 for(let iteration=0;iteration<48;iteration++){
  const input=Array.from({length:6},(_,i)=>({left:(random()%41)-20,top:(random()%31)-15,right:(random()%41)-20,bottom:i%3===0?20:(random()%61)-30,offset:[0,-2147483648,2147483647,13][random()%4],dirty:random()%2})),force=iteration%2;
  function run(live){const f=fixture(),actors=input.map(r=>{const a=f.actor(r.bottom),s=a.execution;Object.assign(s,{field140:r.left,field144:r.top,field148:r.right,field14c:r.bottom,field3b6c:r.offset,flag3b78:r.dirty});return a;}),scene=f.scene(actors);f.world.global66a820=scene;
   const chosen=actors[iteration%actors.length];chosen.execution.field3b88=actors[(iteration+2)%actors.length];chosen.execution.field3b8c=iteration%4;
   let calls=0;if(live){f.world.isNativeSceneActorUnavailable=a=>a.execution.flag1c8;const unknown=Object.freeze({address:0x123456});for(const a of actors)a.execution.field0=unknown;f.world.invokeUnknownNativeFramePointVirtual=(a,t,slot)=>{assert.equal(slot,0x28);calls++;const s=a.execution;return{get left(){return s.field140;},get top(){return s.field144;},get right(){return s.field148;},get bottom(){return s.field14c;}};};}
   f.api.sort(scene,force);assert.equal(f.memory.stackDiagnostics().frames,0);return{order:f.order(scene).map(a=>actors.indexOf(a)),indices:actors.map(a=>a.execution.field3b74),flags:actors.map(a=>a.execution.flag3b78),calls};
  }
  const pure=run(false),live=run(true);assert.ok(live.calls>0);assert.deepEqual({...pure,calls:0},{...live,calls:0},'seed case'+iteration);
 }
});

test('custom scalar aliases and ground callbacks retain live repeated comparison effects',()=>{
 const f=fixture(),actors=[f.actor(50,100),f.actor(30,50),f.actor(10)],scene=f.scene(actors);f.world.global66a820=scene;
 let reads=0;Object.defineProperty(actors[0].execution,'field140',{get(){reads++;return 100;}});
 f.api.sort(scene,0);assert.ok(reads>1);assert.deepEqual(f.order(scene),[actors[2],actors[1],actors[0]]);
 for(const a of actors)a.execution.field3c10=0;scene.field0=Object.freeze({address:0x234567});let calls=0;
 f.world.invokeNativeWorldSceneOrderVirtual=()=>{calls++;return calls%2?15:0;};f.api.sort(scene,1);assert.ok(calls>=12);
});

test('force coercion remains per comparison when caller supplies an observable conversion',()=>{
 const f=fixture(),actors=[f.actor(50),f.actor(30),f.actor(10)],scene=f.scene(actors);let conversions=0;
 f.api.sort(scene,{valueOf(){conversions++;return 1;}});assert.equal(conversions,6);assert.deepEqual(f.order(scene),[actors[2],actors[1],actors[0]]);
});


test('actual Snowflake raw aliases retain canonical sorting and match the live comparison path',async()=>{
 const {createNativeLegacySnowflake}=await import('../../web/petz/native-legacy-snowflake.js');
 const {nativeActorStorageExecution}=await import('../../web/petz/native-actor-storage.js');
 const module={container:'Toyz/Snow Globe.toy',sha256:'a1237fc2ce9ff472d21d91585208c2011d2a4ae966a547ac5b0dc0f645de6284'};
 function run(rawAliases,live,force){
  const f=fixture();Object.assign(f.world,{getNativeLegacySnowflakeStackBytes:(_a,n)=>new Uint8Array(n),rand2:lo=>lo,global66a094:null});
  const actors=Array.from({length:12},(_,i)=>{
   if(i%3===0)return f.actor((i*17)%43,i*5);
   const raw=f.world.allocateNativePetConstruction(0x3c94),a=createNativeLegacySnowflake(f.world).construct(raw,module),s=a.execution;
   Object.assign(s,{field140:i*5,field144:(i*17)%43-8,field148:i*5+12,field14c:(i*17)%43,field3b6c:i%2?0:2147483647,flag3b78:i%2});
   assert.equal(raw.execution,s);assert.ok(nativeActorStorageExecution(raw)===s);
   return rawAliases?raw:a;
  });
  const scene=f.scene(actors);f.world.global66a820=scene;
  actors[5].execution.field3b88=actors[2];actors[5].execution.field3b8c=2;
  if(live)f.world.invokeNativeWorldSceneOrderVirtual=()=>assert.fail('mode1 has no Area callback');
  const before=f.memory.diagnostics();f.api.sort(scene,force);
  assert.deepEqual(f.memory.diagnostics(),before);assert.equal(f.memory.stackDiagnostics().frames,0);
  return{order:f.order(scene).map(a=>actors.findIndex(b=>b.execution===a.execution)),indices:actors.map(a=>a.execution.field3b74),flags:actors.map(a=>a.execution.flag3b78)};
 }
 for(const force of [0,1])assert.deepEqual(run(true,false,force),run(true,true,force));
 for(const force of [0,1])assert.deepEqual(run(true,false,force),run(false,false,force));
});
