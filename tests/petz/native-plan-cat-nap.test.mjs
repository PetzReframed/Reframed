import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';import {createNativePlanCatNap} from '../../web/petz/native-plan-cat-nap.js';import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
// Plan13 catNap 555c40..556127. plan+8 is a real sprite reference whose +c is plan+14.
function fixture(phase){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[],heads=new Map();
 const sprite=name=>{const x={name,field130:{field4:0}},h={};h.field4=h;h.field8=h;heads.set(x,h);return x;},target=sprite('target'),empty=sprite('empty'),second={};
 const views=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(16)),ref=constructNativeSpriteReference(views.record(0,16));
 const plan={field4:13,field34:1,field38:phase,field8:ref,get field14(){return ref.fieldc;},field24:second,field28:-1,field2c:777,field3c:0,field40:0,field4c:9},manager={field0:{address:1}};
 const world={getNativeCatNapPlanStackBytes:n=>{assert.equal(n,20);return new Uint8Array(n).fill(0xa5);},resolveReferenceLinkHead:x=>heads.get(x),global66acf8:empty,nextRandom:()=>0,
  invokeNativeCatNapPlanVirtual(a,t,slot,...args){events.push([slot,...args]);return slot===0xe8?123:slot===0x374?-33:0;},
  invokeNativeCatNapPlanManagerVirtual(m,t,slot,...args){events.push(['m',slot,...args]);return slot===0xc?{field14:target}:undefined;}};
 const links=createNativeReferenceLink(world);links.assign(ref,target);s.field0={address:0x5b88c0};s.field3d50=manager;
 const answer=(map)=>{world.invokeNativeCatNapPlanVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);return map[slot]??0;};};
 return{heap,actor,s,heads,target,empty,second,plan,ref,world,events,links,answer,run:()=>createNativePlanCatNap(world).execute(actor,plan)};
}
test('entry publishes status1 and jumps to a stored phase, otherwise phase0 locomotes with the 10% flag',()=>{
 const f=fixture(0);f.plan.field34=0;f.plan.field28=5;f.run();assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[['m',0x68,f.plan,5]]);
 for(const [draw,flag] of[[9,1],[10,0]]){const g=fixture(0);g.plan.field34=0;g.world.nextRandom=()=>draw*4;g.run();assert.equal(g.s.flag3d70,flag);assert.deepEqual(g.events,[[0x740],[0x6b8,g.target]]);assert.equal(g.heap.stackDiagnostics().frames,0);}
});
test('phases1 and5 release plan+8 to Empty after eight attempts, then jump to8',()=>{
 for(const phase of[1,5]){const f=fixture(phase);f.plan.field40=8;f.run();assert.equal(f.plan.field14,f.empty);assert.equal(f.heads.get(f.empty).field4,f.ref);assert.equal(f.heads.get(f.target).field4,f.heads.get(f.target));assert.deepEqual(f.events,[['m',0x68,f.plan,8]]);}
});
test('phase4 attaches +3b7c, resets aiming and records ball27 and facing',()=>{
 const f=fixture(4),ref=constructNativeSpriteReference(f.s.field3b7c);f.s.field3b88=null;f.run();
 assert.equal(ref.fieldc,f.target);assert.notEqual(ref.field4,ref);assert.equal(f.s.field3b8c,3);assert.equal(f.plan.field4c,0);assert.equal(f.actor.fudgers['0x20c8'].field20,100);assert.equal(f.s.field3cb0,123);assert.equal(f.s.field3c80,-33);
 assert.deepEqual(f.events,[[0x744],[0xe8,27],[0x374,f.actor],[0x654,f.target,-1]]);
});
test('action phases request 441, 454 and plan+2c with the goal pair',()=>{
 for(const [phase,action,clears] of[[8,441,true],[12,454,true],[36,777,false]]){const f=fixture(phase);f.run();assert.equal(f.plan.field4c,clears?0:9);assert.deepEqual(f.events,[[0x6e0,action,0,f.target,f.second,1]]);}
});
test('phases9 and13 hand off to20 only when held elsewhere',()=>{
 for(const phase of[9,13])for(const [held,holder,jumps] of[[0,null,false],[1,'self',false],[1,'other',true]]){const f=fixture(phase);f.answer({0x33c:held});f.world.invokeNativeCatNapPlanVirtual=(a,t,slot,...args)=>{f.events.push([slot,...args]);return slot===0x33c?held:slot===0x340?(holder==='self'?f.target:{}):0;};f.run();
  assert.deepEqual(f.events.filter(e=>e[0]==='m'),jumps?[['m',0x68,f.plan,20]]:phase===9?[]:[]);if(held)assert.deepEqual(f.events[1],[0x340,f.actor]);}
});
test('phases16 and38 drop the goal target to Empty and complete; phase22 succeeds and phase7 restarts',()=>{
 for(const phase of[16,38]){const f=fixture(phase);f.run();assert.deepEqual(f.events,[['m',0xc],[0x8a8,f.target,f.empty,1,0],['m',0x54]]);}
 const g=fixture(22);g.run();assert.deepEqual(g.events,[['m',0x58]]);
 const h=fixture(7);h.run();assert.deepEqual(h.events,[['m',0x68,h.plan,0]]);
});
test('phase20 retires the +3b7c attachment, resets posture and requests510',()=>{
 const f=fixture(20),ref=constructNativeSpriteReference(f.s.field3b7c);f.links.assign(ref,f.target);f.run();
 assert.equal(ref.fieldc,null);assert.equal(f.s.field3b8c,-1);assert.deepEqual(f.events,[[0x84,2,5],[0xbc],[0x6e0,510,0,f.target,f.second,1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('phase%4==1 tail: a held non-Empty target succeeds; Empty or unheld falls to the twenty-retry release',()=>{
 const f=fixture(1);f.answer({0x358:1});f.run();assert.deepEqual(f.events,[[0x358,f.target],['m',0x58]]);assert.equal(f.heads.get(f.empty).field4,f.heads.get(f.empty),'temporary Empty reference retired');
 const g=fixture(1);g.plan.field3c=20;g.run();assert.deepEqual(g.events,[[0x358,g.target],['m',0x68,g.plan,8]]);assert.equal(g.plan.field14,g.empty);
 const h=fixture(9);h.plan.field3c=20;h.run();assert.deepEqual(h.events,[[0x33c,h.target],[0x358,h.target]]);
 const e=fixture(1);e.links.assign(e.ref,e.empty);e.answer({0x358:1});e.run();assert.deepEqual(e.events,[]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('remainders2 and3 finish or fail; a replaced plan ID skips the tail',()=>{
 const f=fixture(2);f.run();assert.equal(f.plan.field34,5);assert.deepEqual(f.events,[['m',0x50,f.plan]]);
 const g=fixture(3);g.run();assert.deepEqual(g.events,[['m',0x58]]);
 const h=fixture(9);h.plan.field3c=20;h.world.invokeNativeCatNapPlanVirtual=(a,t,slot)=>{h.events.push([slot]);h.plan.field4=99;return 0;};h.run();assert.deepEqual(h.events,[[0x33c]]);assert.equal(h.plan.field14,h.target);
});
test('native failure releases the automatic frame',()=>{
 const f=fixture(0),e=Object.assign(Error('native'),{nativeCode:1});f.world.invokeNativeCatNapPlanVirtual=()=>{throw e;};assert.throws(f.run,x=>x===e);assert.equal(f.heap.stackDiagnostics().frames,0);
});
