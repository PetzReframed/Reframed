import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetLookRandom} from './native-pet-look-random.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetCaseOpen} from './native-pet-case-open.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {randomSample} from './goal-selection.js';
// State35/table5be1a8, complete50b1f0..50b55f (879 bytes).
// ce2209bc3d02a7fc72da1b19126340eb77904f94136b02b4d8b76cb1bb915de7.
export function createNativePetStateLookAroundAtToys(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native look-around-at-toys state requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native look-around-at-toys state requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 function child(actor,table,slot,...args){
  if(world.invokeNativeLookAroundAtToysVirtual!==undefined)return call('invokeNativeLookAroundAtToysVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x350)return createNativePetStartupWorldReferences(world).shelfHere();
   if(slot===0x34c)return createNativePetCaseOpen(world).invoke(actor,table,slot,...args);
   if(slot===0x384)return createNativePetSocialObjects(world).query(actor,...args);
   if(slot===0x3a8)return createNativePetLookRandom(world).execute(actor);
   if([0xdc,0x4a0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if(slot===0x4e8)return createNativePetActionViewport(world).adjust(actor);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args);
  }
  if(world.invokeUnknownNativeLookAroundAtToysVirtual===undefined)throw Error(`Native look-around-at-toys state requires owner+0x${slot.toString(16)} for table0x${Number(table?.address).toString(16)}.`);
  return call('invokeUnknownNativeLookAroundAtToysVirtual',actor,table,slot,...args);
 }
 function* executeTask(owner,enter,exit){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),rng=world.nextRandom,s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  if(!heap)throw Error('Native look-around-at-toys state requires shared actor.');
  //32 local bytes, then the three overwritten incoming argument DWORDs.
  const raw=heap.registerStackStorage(new Uint8Array(44)),views=createNativeHeapRecordViews(heap,raw);for(let n=0;n<32;n+=4)views.pointers.add(n);
  const selected=views.record(0,16),caseRef=views.record(16,16),status=views.record(32,4);heap.writePointer(raw,32,owner);
  const links=createNativeReferenceLink(world),v=(slot,...args)=>child(actor,s.field0,slot,...args),sample=()=>randomSample(()=>{if(typeof rng!=='function')throw Error('Native look-around-at-toys state requires nextRandom.');return rng.call(world);})>>2;
  const row=index=>heap.readPointer(s.field48e0.field0,Math.imul(index,16)+12),finish=()=>heap.releaseStackStorage(raw);
  const manager=function*(slot,...args){const m=s.field3d50,t=m.field0;if(world.invokeNativeLookAroundAtToysManagerVirtual!==undefined)return (yield* resolveNativeTaskResultTask(call('invokeNativeLookAroundAtToysManagerVirtual',m,t,slot,...args)));if(world.callNativePetManagerVirtual!==undefined)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,slot,...args)));if(t?.address===0x5bf1ec){if(slot===0xc)return m.field14[0];if(slot===0x5c){m.field14[0].field74=args[0];if(m.field0?.address===0x5bf1ec)return (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(m)));return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14)));}}return (yield* resolveNativeTaskResultTask(call('invokeUnknownNativeLookAroundAtToysManagerVirtual',m,t,slot,...args)));};
  let active=null;
  try{
   if(low(enter)){
    if(low(v(0x350))&&sample()%100<50&&!low(v(0x34c))){createNativePetStartupWorldReferences(world).caseReference(caseRef);active=caseRef;v(0x384,0,caseRef.fieldc,s.field48e0,0,0);active=null;links.destroy(caseRef,0);}else v(0x384,0,0,s.field48e0,0,0);
    const action=s.field4b30;s.field4b90=0;s.field4b68=0;s.flag3ea0=0;if(action!==0)v(0x8b8,action);
    const target=s.field48e4>0?row(s.field4b90):null;if(!nil(target))v(0xdc,1,target,0,2500,0);else v(0x3a8);
   }
   if(low(exit)){v(0x600);finish();return;}
   v(0x4e8);if(low(v(0x4a0,status))){finish();return;}
   s.field4b68=(s.field4b68+1)|0;
   if(s.field4b68>8&&sample()%100<10){do{s.field4b90=(s.field4b90+1)|0;}while(s.field4b90<s.field48e4&&nil(row(s.field4b90)));if(s.field4b90<s.field48e4)v(0xdc,1,row(s.field4b90),0,2500,0);s.field4b68=0;}
   if(!(status.field0&1)){finish();return;}
   const index=s.field4b90,threshold=Math.min((Math.imul(index,3)+5)|0,100);views.record(36,4).field0=100;views.record(40,4).field0=(Math.imul(index,3)+5)|0;
   if(index<s.field48e4&&sample()%100>=threshold){v(0x8b8,s.field4b30);v(0x4a0,status);finish();return;}
   constructNativeSpriteReference(selected);active=selected;const count=s.field48e4;if(count>0)links.assign(selected,row(sample()%count));
   if(!nil(selected.fieldc)&&(yield* resolveNativeTaskResultTask(manager(0xc))).field38<=75){const target=selected.fieldc,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');child(actor,table,0x790,21,target,empty);}
   (yield* resolveNativeTaskResultTask(manager(0x5c,3)));const next=selected.field4;if(next!==selected){next.field8=selected.field8;selected.field8.field4=selected.field4;}active=null;finish();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);finish();}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,child};
}
