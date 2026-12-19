import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalHairballFilter} from '../../web/petz/native-goal-hairball-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;},owner=make(),peer=make(),empty=make();
 const ref=()=>{const c=createNativeHeapRecordViews(heap,alloc(16));for(const p of[0,4,8,12])c.pointers.add(p);return constructNativeSpriteReference(c.record(0,16));};const first=ref(),second=ref();
 const world={getShell:()=>{events.push('shell');return{field30:1};},global66acf8:empty,getNativeGoalHairballFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual:(actor,table,slot,...args)=>{events.push(slot);if(slot===0x47c||slot===0x480)return 0;if(slot===0x14)return 1;if(slot===0x18)return 0;if(slot===0x414){assert.deepEqual(args,[owner,11]);return 1;}if(slot===0x18c)return 0;if(slot===0x2ec)return actor;if(slot===0x958){assert.deepEqual(args,[0]);return peer;}throw Error('unknown');}};
 world.nextRandom=()=>0;world.evaluateNativeSocialGoalTrait530a80=(_p,r,index)=>{assert.equal(index,11);assert.equal(r.field4,100);assert.equal(r.field8,75);return 40;};const traitsRaw=alloc(9*44),traitViews=createNativeHeapRecordViews(heap,traitsRaw);for(let i=0;i<9;i++)traitViews.pointers.add(i*44);const rawTrait=traitViews.record(132,44);rawTrait.field0={address:0x5a95bc};rawTrait.field4=10;owner.execution.field4b64={field9b0:{field0:traitsRaw}};owner.execution.flag3ed5=1;owner.execution.field3e1c=600;const out={field0:7},v28={field0:8},descriptor={flag19:1,flag1a:0,flag1b:0},api=createNativeGoalHairballFilter(world);return{rawTrait,heap,owner,peer,empty,heads,world,first,second,out,v28,descriptor,events,run:(mode=3)=>api.filter(descriptor,owner,mode,0,out,first,second,v28,{},{} )};}
test('the Test Pen skips hairball goals without changing the pet or normal room settings',()=>{
 const f=fixture();
 f.world.nativeAssetTrial=true;
 assert.equal(f.run(),0);
 assert.equal(f.out.field0,7);
 assert.equal(f.owner.execution.flag3ed5,1);
 f.world.nativeAssetTrial=false;
 assert.equal(f.run(),40);
});
test('inactive hairball flag rejects before RNG or scratch',()=>{const f=fixture();f.owner.execution.flag3ed5=0;f.world.nextRandom=()=>{throw Error('unexpected RNG');};assert.equal(f.run(1),0);assert.equal(f.out.field0,7);});
test('first random strict5 gate bypasses timer and second draw',()=>{const f=fixture();let count=0;f.world.nextRandom=()=>{count++;return 16;};assert.equal(f.run(1),40);assert.equal(count,1);assert.equal(f.out.field0,99);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.empty);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('timer600 rejects after first draw, timer599 enables strict25 second gate',()=>{for(const [timer,last,expected,draws]of[[600,0,0,1],[599,96,40,2],[599,100,0,2]]){const f=fixture();f.owner.execution.field3e1c=timer;let count=0;f.world.nextRandom=()=>++count===1?20:last;assert.equal(f.run(1),expected);assert.equal(count,draws);}});
test('second draw calls captured RNG import and reads timer changed by first draw',()=>{const f=fixture();let count=0;f.world.nextRandom=()=>{count++;if(count===1){f.owner.execution.field3e1c=599;f.world.nextRandom=()=>{throw Error('replacement RNG must not run');};return 20;}return 0;};assert.equal(f.run(1),40);assert.equal(count,2);});
test('trait11 nonpositive uses200 baseline and raw trait3 strict10 triples it',()=>{for(const [raw,expected]of[[10,200],[11,600]]){const f=fixture(),orig=f.world.invokeNativeGoalCandidateOwnerVirtual;f.rawTrait.field4=raw;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>s===0x414?0:orig(a,t,s,...args);f.world.evaluateNativeSocialGoalTrait530a80=()=>{throw Error('must not score');};assert.equal(f.run(3),expected);}});
test('second target rejection follows first clearing and consumed RNG',()=>{const f=fixture();createNativeReferenceLink(f.world).assign(f.second,f.peer);let draws=0;f.world.nextRandom=()=>{draws++;return 0;};assert.equal(f.run(1),0);assert.equal(draws,1);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.peer);assert.equal(f.out.field0,7);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native scoring exception preserves priority/targets and releases automatic storage',()=>{const f=fixture();f.world.evaluateNativeSocialGoalTrait530a80=()=>{throw{nativeCode:42};};assert.throws(()=>f.run(),e=>e.nativeCode===42);assert.equal(f.out.field0,99);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.empty);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('_ftol preserves low DWORD of positive and negative threefold trait weight',()=>{for(const sign of[1,-1]){const f=fixture();f.rawTrait.field4=11;f.world.evaluateNativeSocialGoalTrait530a80=()=>sign*1000000000;assert.equal(f.run(),Math.trunc(sign*3000000000)|0);}});
