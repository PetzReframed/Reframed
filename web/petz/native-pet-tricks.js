import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
import {nativePetTrainingTreat} from './native-pet-goal-target-predicate.js';
import {randomSample} from './goal-selection.js';
import {createNativePetStartupWorldReferences,castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';

// Pet trick bodies: +894 choose57a1a0..57a2e6, +898 select57a2f0, +89c learn
// 57a4a0..57a6ef, +8a0 step57a6f0, +798 trainable500980, +838 nearby target
// 571710..5718c8 and +8a4 gesture side57a710..57a74f. PetzInfo+50 holds the
// per-pet trick table: 8 sprite kinds x 5 gestures x 3 rows of 20 bytes
// {plan +0, action +4, alternate +8, parameter +c, weight +10}. 4098f0 trace
// calls are RETs and are omitted. `dispatch(receiver,slot,...args)` is the
// caller's owner dispatch, so nested virtuals keep the calling plan's routing.
export function createNativePetTricks(world,dispatch){
 const fail=name=>{throw Error(`Native pet tricks require ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0,signed=value=>Number(value)|0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const v=(receiver,slot,...args)=>dispatch(receiver,slot,...args);
 function table(actor){const info=actor.execution.field4b64,heap=nativeRuntimeMemoryFor(info);if(!heap)fail('shared PetzInfo');
  const view=offset=>{const b=heap.bytes(info,offset,4);return new DataView(b.buffer,b.byteOffset,4);};
  return{get:offset=>view(offset).getInt32(0,true),set:(offset,value)=>view(offset).setInt32(0,value|0,true)};}
 const row=(kind,gesture,index)=>(Math.imul((Math.imul(kind,5)+gesture)|0,3)+index)|0;
 // +894(sprite, gesture, partner, &plan, &action, &parameter).
 function choose(actor,sprite,gesture,partner,plan,action,parameter){
  let kind=signed(v(sprite,0x18c,7));if(kind<0||kind>=8)kind=0;
  const t=table(actor),group=row(kind,gesture,0);let sum=0;
  for(let i=0;i<3;i++)sum=(sum+t.get(0x60+Math.imul(group+i,20)))|0;
  let remaining=rand2(0,sum),chosen=-1,weight=0;
  for(let i=0;i<3&&chosen===-1;i++){weight=t.get(0x60+Math.imul(group+i,20));if(remaining>weight)remaining=(remaining-weight)|0;else chosen=i;}
  const at=Math.imul((group+chosen)|0,20);plan.field0=t.get(0x50+at);
  const alternate=t.get(0x58+at),normal=t.get(0x54+at);
  action.field0=alternate!==-1&&weight>=0x4b&&low(v(actor,0x2b8,0x4b))?alternate:normal;
  parameter.field0=nil(partner)?table(actor).get(0x5c+at):(partner.execution.field3694<<16)>>16;
  const s=actor.execution;s.field3e24=kind;s.field3e28=gesture;s.field3e2c=chosen;
 }
 const step=rewarded=>low(rewarded)?30:20;
 function copyBanner(index){
  const banner=world.global66a240,storage=banner.execution.field3650,heap=nativeRuntimeMemoryFor(storage);
  if(world.global647d28===undefined)fail('global647d28 banner storage');
  const source=heap.bytes(storage,Math.imul(index,576),576),destination=heap.bytes(world.global647d28,0,576);
  for(let i=0;i<144;i++)destination.set(source.subarray(i*4,i*4+4),i*4);
 }
 // +89c(rewarded): weight +-(+8a0), clamp 0..100; an emptied row is replaced by +898.
 function learn(actor,rewarded){
  const s=actor.execution,t=table(actor),index=()=>Math.imul(row(s.field3e24,s.field3e28,s.field3e2c),20);
  let weight=t.get(0x60+index());const delta=signed(v(actor,0x8a0,rewarded));
  if(low(rewarded)){weight=(weight+delta)|0;if(weight>100)weight=100;copyBanner(14);}
  else{weight=(weight-delta)|0;if(weight<0)weight=0;}
  if(weight>0){t.set(0x60+index(),weight);return;}
  const fresh=v(actor,0x898,s.field3e28);
  t.set(0x60+index(),10);t.set(0x50+index(),fresh.field0);t.set(0x54+index(),fresh.field4);t.set(0x58+index(),fresh.field8);t.set(0x5c+index(),fresh.fieldc);
 }
 // +798 shares the event/goal predicate, including Healthy Treats admission.
 const trainable=(actor,sprite)=>nativePetTrainingTreat(sprite,(target,index)=>signed(v(target,0x18c,index)));
 // +8a4 (57a710): side of the cursor relative to the pet's heading, +31c(cursor, pet).
 function gesture(actor){
  const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),angle=signed(v(actor,0x31c,cursor,actor));
  if(angle>0x60||angle<-0x60)return 1;if(angle<-0x20)return 4;return angle>=0x20?3:2;
 }
 // +838(held): a type-6 sprite, not in the Case, overlapping the held sprite's
 // relative rectangle inflated by20; the local candidate vector is retired.
 function nearby(actor,held){
  const own=v(actor,0x328,{},held),left=(own.field0-20)|0,top=(own.field4-20)|0,right=(own.field8+20)|0,bottom=(own.fieldc+20)|0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');
  const raw=heap.registerStackStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);
  const vector=views.record(0,12),rows=createNativeSocialCandidateQuery(world);let found=0;
  try{
   const pointer=call('allocateNativePetConstruction',1);if(nil(pointer))fail('candidate allocation');
   vector.field0=pointer;vector.field4=0;vector.field8=0;
   const count=signed(v(actor,0x384,0,0,vector,1,0));
   for(let i=0;i<count;i++){
    const target=heap.readPointer(vector.field0,i*16+12);
    if(nil(target)||target===held||signed(v(target,0x18c,0))!==6||low(v(actor,0x330,target)))continue;
    const rect=v(actor,0x328,{},target);
    if(left<rect.field8&&top<rect.fieldc&&right>rect.field0&&bottom>rect.field4){found=target;break;}
   }
   rows.destroyRows(vector.field0,vector.field4);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
  }finally{heap.releaseStackStorage(raw);}
  return found;
 }
 // +82c 5713f0..571593 (bounce target) and +830 5715a0..57170d (fetch target):
 // ordered +380 scene searches (actor, recursive0, parent, adjective triplets, -1),
 // then on the shelf (+350) the Case host through a temporary Case reference
 // (4e0950), each retired at once; a Case find is kept only when +35c rejects it
 // not. +830 first returns its preferred play target (+768) whose host casts to
 // an Area, and its last Case find is tested by +35c even when null (false).
 function caseFind(actor,...terms){
  const references=createNativePetStartupWorldReferences(world),ref=references.caseReference(),links=createNativeReferenceLink(world);
  try{return v(actor,0x380,actor,0,ref.fieldc,...terms,-1);}finally{links.destroy(ref,0);}
 }
 const search=(actor,...terms)=>v(actor,0x380,actor,0,0,...terms,-1);
 function bounceTarget(actor){
  let found=search(actor,0x19,0,0x64,0x1a,0,0x64);if(!nil(found))return found;
  found=search(actor,0x1a,0,0x64);if(!nil(found))return found;
  found=search(actor,0,0,6);if(!nil(found))return found;
  if(!low(v(actor,0x350)))return 0;
  found=caseFind(actor,0x19,0,0x64,0x1a,0,0x64);
  if(!nil(found)&&!low(v(actor,0x35c,found)))return found;
  found=caseFind(actor,0,0,6);
  if(nil(found))return 0;
  return low(v(actor,0x35c,found))?0:found;
 }
 function fetchTarget(actor){
  const preferred=v(actor,0x768);
  if(!nil(preferred)){const host=preferred.execution.field3b64;
   if(!nil(host)&&!nil(castNativePetUpdateAttachment(actor,host,world)))return preferred;}
  let found=search(actor,0x19,0,0x64,0x1a,0,0x64);if(!nil(found))return found;
  found=search(actor,0x13,1,1);if(!nil(found))return found;
  found=search(actor,0,0,6);if(!nil(found))return found;
  if(!nil(preferred))return preferred;
  if(!low(v(actor,0x350)))return preferred;
  found=caseFind(actor,0,0,6);
  return low(v(actor,0x35c,found))?0:found;
 }
 function invoke(actor,slot,...args){
  if(slot===0x894)return choose(actor,...args);
  if(slot===0x898)return createNativePetTrickSelection(actor,world).select(...args);
  if(slot===0x89c)return learn(actor,...args);
  if(slot===0x8a0)return step(...args);
  if(slot===0x798)return trainable(actor,...args);
  if(slot===0x838)return nearby(actor,...args);
  if(slot===0x8a4)return gesture(actor);
  if(slot===0x82c)return bounceTarget(actor);
  if(slot===0x830)return fetchTarget(actor);
  fail(`trick slot0x${slot.toString(16)}`);
 }
 return{choose,learn,step,trainable,gesture,nearby,bounceTarget,fetchTarget,invoke,slots:[0x894,0x898,0x89c,0x8a0,0x798,0x838,0x8a4,0x82c,0x830]};
}
