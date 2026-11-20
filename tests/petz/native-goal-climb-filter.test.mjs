import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalClimbFilter} from '../../web/petz/native-goal-climb-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;
 const head={};head.field4=head;head.field8=head;const empty={field130:{field4:0}},cursor={field130:{field4:0}},cursorHead={};cursorHead.field4=cursorHead;cursorHead.field8=cursorHead;
 const ref=()=>{const views=createNativeHeapRecordViews(heap,alloc(16));for(const n of[0,4,8,12])views.pointers.add(n);return constructNativeSpriteReference(views.record(0,16));};
 const first=ref(),second=ref(),out={field0:9},value={field0:8},events=[];
 const world={global66a820:{field0:{address:0x1234}},invokeNativeGoalClimbSceneVirtual:(scene,table,slot)=>{events.push([scene,table,slot]);return 1;},global66acf8:empty,getPettingCursor:()=>cursor,getShell:()=>({field30:1}),resolveReferenceLinkHead:a=>a===empty?head:cursorHead,getNativeGoalClimbFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),nextRandom:()=>200,invokeNativeGoalCandidateOwnerVirtual:(a,t,s,...args)=>{events.push(s);if(s===0x47c||s===0x480||s===0x18c)return 0;if(s===0x7e8||s===0x14)return 1;if(s===0x2ec)return actor;throw Error('unrecovered');},evaluateNativeSocialGoalTrait530a80:(_p,r,index)=>{events.push([index,r.field4,r.field8]);return [60,0,30,30,0,40][index];}};
 const descriptor={flag19:0,flag1a:0,flag1b:0};const api=createNativeGoalClimbFilter(world);return{heap,actor,first,second,out,value,world,events,descriptor,head,empty,cursor,cursorHead,run:(mode=2,priority=55)=>api.filter(descriptor,actor,mode,priority,out,first,second,value,{},{} )};
}
test('mode1 rejection precedes scene and material callbacks',()=>{const f=fixture();delete f.world.getNativeGoalClimbFilterStackBytes;assert.equal(f.run(1),0);assert.deepEqual(f.events,[0x47c,0x480]);assert.equal(f.out.field0,9);});
test('scene table is captured and failed scene predicate stops before shell',()=>{const f=fixture(),scene=f.world.global66a820,table=scene.field0;f.world.invokeNativeGoalClimbSceneVirtual=(a,t,s)=>{assert.equal(a,scene);assert.equal(t,table);assert.equal(s,0xec);return 0;};f.world.getShell=()=>{throw Error('unexpected shell');};assert.equal(f.run(),0);});

test('canonical Area climbing gate rejects before shell lookup or scratch allocation',()=>{
 for(const address of[0x5b590c,0x5b7c54,0x5b5a7c]){
  const f=fixture();f.world.global66a820={field0:{address}};
  delete f.world.invokeNativeGoalClimbSceneVirtual;
  f.world.getShell=()=>assert.fail('Area rejects before shell lookup');
  f.world.getNativeGoalClimbFilterStackBytes=()=>assert.fail('Area rejects before scratch allocation');
  assert.equal(f.run(),0);assert.equal(f.out.field0,9);assert.equal(f.value.field0,8);
  assert.equal(f.first.fieldc,null);assert.equal(f.second.fieldc,null);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('material climb sets both null references and source outputs; variation75 for traits5 then0',()=>{const f=fixture();f.world.evaluateNativeSocialGoalTrait530a80=(_p,r,index)=>{assert.equal(r.field4,100);assert.equal(r.field8,75);f.events.push(['trait',index]);return index===5?61:40;};assert.equal(f.run(),50);assert.equal(f.out.field0,75);assert.equal(f.value.field0,0);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.empty);assert.deepEqual(f.events.filter(x=>Array.isArray(x)&&x[0]==='trait'),[['trait',5],['trait',0]]);assert.equal(f.head.field4.field4.field4,f.head);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('nonnull second target rejects after first reference publication without clearing second',()=>{const f=fixture();createNativeReferenceLink(f.world).assign(f.second,f.cursor);assert.equal(f.run(),0);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.cursor);assert.equal(f.out.field0,9);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('signed wrapped trait sum truncates toward zero',()=>{const f=fixture();f.world.evaluateNativeSocialGoalTrait530a80=(_p,_r,i)=>i===5?-11:4;assert.equal(f.run(),-3);});
test('native second trait failure retains caller references and releases scratch',()=>{const f=fixture();f.world.evaluateNativeSocialGoalTrait530a80=(_p,_r,i)=>{if(i===0)throw Object.assign(Error('native trait'),{nativeCode:1});return 10;};assert.throws(()=>f.run(),/native trait/);assert.equal(f.first.fieldc,f.empty);assert.equal(f.second.fieldc,f.empty);assert.equal(f.head.field4.field4.field4,f.head);assert.equal(f.heap.stackDiagnostics().frames,0);});
