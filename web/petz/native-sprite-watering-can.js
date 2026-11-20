import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';

// Sprite_WCan, EXE 4a5d30..4a653c (tables 5b5168/5b5134/5b5124/5b5114), built by
// Watering Can.toy (Sprite_WCan_X1: GetSprite 10001300, 0x3c8c bytes, head 0x3c80).
// The module keeps its destructor, +2a8 foley (100011c0) and +2e4 adjectives
// (10001110). Fields: byte3c68 pouring, 3c6c..3c7f the pour loop's DxSHandle.
export const NATIVE_SPRITE_WATERING_CAN_SLOTS=Object.freeze([0x1fc,0x2a8,0x2e4]);
const ADJECTIVES=Object.freeze([[2,37],[6,10],[7,13],[8,100],[9,90,11],[10,28,5],[26,15,11]]);
const overlap=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;
const nil=value=>value===null||value===0||value===undefined;
export function createNativeSpriteWateringCan(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_WCan requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const can=actor=>{if(nativeFamilyRoomToyKind(actor.execution.field0)!=='wcan')fail('canonical Watering Can module table');return actor.execution;};
 const drawRect=actor=>{const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);}; //+28 420c10
 const adjective=(sprite,index)=>{const table=sprite.execution.field0;return nativeFamilyRoomToyKind(table)?dispatch(sprite,table,0x18c,index):createNativePetSocialObjects(world).actorVirtual(sprite,table,0x18c,index);};
 const ready=film=>{const stack=film.field114;return (stack.field90|0)<=(stack.field98|0);};
 const push=(film,name)=>createNativeFilmstripPlayback(world).selectNamed(film,name); //PushGroup 4351a0
 const handle=actor=>{const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c6c,20);};
 // Constructor 4a5d30: the handle and pouring flag cleared, +365d set.
 function construct(actor){const s=actor.execution;s.field3c6c=0;s.field3c70=0;s.flag3c74=0;s.field3c78=0;s.field3c7c=0;s.flag365d=1;s.flag3c68=0;return actor;}
 // Module +2e4 10001110: only on the first call.
 function adjectives(actor,first){const s=can(actor);if(!(Number(first)&255))return;for(const r of ADJECTIVES)s[`field${(0x3ac4+Math.imul(r[0],4)).toString(16)}`]=(r.length===2?r[1]:r[1]+(random()%r[2]))|0;}
 // Module +2a8 100011c0 (jump table 100012b0): pickups 0 play sound 3..5, drops 1 and
 // slides 4 the surface sound then 0..2, event 5 0..2 alone, event 6 the pour's end
 // (sound 7) and event 7 the looping pour (sound 6) kept in the 20-byte handle 3c6c.
 function foley(actor,event,flavor){
  if(event===2||event===3||event<0||event>7)return createNativeAlpoEventSound(world,dispatch).handle(actor,event,flavor);
  if(event===1||event===4)virtual(actor,0x2ac);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x14)),out=createNativeHeapRecordViews(heap,raw).record(0,20);
  const play=(id,loop)=>use('playNativeWateringCanSound',(...a)=>createNativeFamilyRoomBackgroundPhases(world).sound(...a),actor,out,id,loop,100,0,0); //+2a4 4a8c90
  try{
   if(event===0)play(3+random()%3,0);else if(event===6)play(7,0);
   else if(event===7){const returned=play(6,1);heap.bytes(actor,0x3c6c,20).set(nativeRuntimeMemoryFor(returned).bytes(returned,0,20));} //rep movsd
   else play(random()%3,0);
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function stopPour(actor){
  const loop=handle(actor),fr=createNativeFamilyRoomBackgroundPhases(world);
  if(Number(use('isNativeWateringCanSoundValid',h=>fr.valid(actor,h),loop))&255){use('stopNativeWateringCanSound',(a,h)=>fr.stop(a,h),actor,loop);virtual(actor,0x2a8,6,-1);} //DxSHandle::IsValid 42eb80, XSoundStop 48c810
 }
 // AddInHostExtraCode 4a64f0: a pouring can stops its loop, then ToySprite's 4ebdb0.
 function added(actor,host){const s=can(actor);if(s.flag3c68&255)stopPour(actor);s.flag3c68=0;return createNativeToySceneMembership(world).added(actor,host);}
 // Host RunUpdate 4a5ed0. Held by the cursor (or by a pet's script, +3320), the can
 // pours over the left quarter of its lower half (the left half once pouring). The
 // first sprite there starts PourA and the loop; while pouring each overlapped pet
 // gets Event 14 (can, holder), each mouse drops what it holds and is frightened,
 // and each toy is wetted (adjective 14), a bowl (2 = 5, 7 != 4) rushed with
 // SetRush(3) (+2f0) and a seed (2 = 31) with SetRush(3) (+2f8). PourC ends it.
 function runUpdate(actor,base){
  const s=can(actor),heap=nativeRuntimeMemoryFor(actor);
  const scratch=heap.registerStackStorage(new Uint8Array(28)),views=createNativeHeapRecordViews(heap,scratch);for(const n of[0,12,16,20])views.pointers.add(n);
  const vector=views.record(0,12),predicate=views.record(12,16),output=createNativeWorldFrameOutput(world);let predicated=false;
  vector.field0=null;vector.field4=0;vector.field8=0;
  const release=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(scratch);};
  try{
   const allocation=call('allocateNativePetConstruction',1);
   if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Sprite_WCan PetzNew failed.'),{nativeCode:error.code});}
   heap.bytes(allocation).fill(0);vector.field0=allocation;
   base(actor);
   const holder=virtual(actor,0x21c),cursor='global66a338' in world?world.global66a338:call('getCursorSprite');
   if(!nil(holder)&&(virtual(actor,0x21c)===cursor||!nil(s.field3320))){
    const r=drawRect(actor),left=r.field0|0,bottom=r.fieldc|0,pouring=!!(s.flag3c68&255);
    const area={field0:left,field4:(r.field4+Math.trunc(((bottom-r.field4)|0)/2))|0,field8:(left+Math.trunc(((r.field8-left)|0)/(pouring?2:4)))|0,fieldc:bottom};
    output.constructPredicate(predicate,0);predicated=true;
    const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}});
    createNativeSceneCandidateQuery(adapter).query(world.global66a820,vector,predicate,0,0); //41b990
    output.destroyPredicate(predicate);predicated=false;
    const types=createNativeGoalTargetTypes(world),is=(t,slot)=>(Number(types.invoke(t,t.execution.field0,slot))&255)!==0;
    for(let i=0;i<(vector.field4|0);i++){
     const target=heap.pointerWords(vector.field0)[i];if(target===actor)continue;
     if(!is(target,0xc)&&!is(target,0x20))continue;
     if(!overlap(drawRect(target),area))continue;
     if(!(s.flag3c68&255)){push(s.field3c24,'PourA');s.flag3c68=1;virtual(actor,0x2a8,7,-1);break;}
     if(ready(s.field3c24))push(s.field3c24,'PourB');
     if(is(target,0x10))pet(actor,target,area);else if(is(target,0x1c))mouse(target,area);else toy(target,area);
    }
    if(ready(s.field3c24)&&(s.flag3c68&255)){push(s.field3c24,'PourC');s.flag3c68=0;stopPour(actor);}
   }else{if(s.flag3c68&255)stopPour(actor);s.flag3c68=0;}
   virtual(actor,0x1f8);release();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicated)output.destroyPredicate(predicate);release();}throw error;}
 }
 // 4a60c5..4a62a6: a pet behind the Case stays eligible while 50 pixels of its width
 // or height are uncovered; then Event 14 with the can and its holder (+3c38).
 function pet(actor,target,area){
  const references=createNativePetStartupWorldReferences(world),heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(32)),views=createNativeHeapRecordViews(heap,raw);
  for(const n of[0,4,8,12,16,20,24,28])views.pointers.add(n);
  const temporary=ref=>{const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}};
  let eligible=true;
  try{
   const first=references.caseReference(views.record(0,16)),behind=Number(createNativePetLocomotionCase(world).invoke(target,target.execution.field0,0x1b8,first.fieldc,1))&255;temporary(first);
   if(behind){
    const p=drawRect(target),width=(p.field8-p.field0)|0,height=(p.fieldc-p.field4)|0,second=references.caseReference(views.record(16,16)),c=drawRect(second.fieldc);
    let i={field0:p.field0,field4:p.field4,field8:p.field8,fieldc:p.fieldc};
    if(overlap(i,c))i={field0:Math.max(i.field0,c.field0),field4:Math.max(i.field4,c.field4),field8:Math.min(i.field8,c.field8),fieldc:Math.min(i.fieldc,c.fieldc)};
    else i={field0:0,field4:0,field8:0,fieldc:0}; //439310
    temporary(second);
    eligible=((width-((i.field8-i.field0)|0))|0)>=50||((height-((i.fieldc-i.field4)|0))|0)>=50;
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  if(eligible&&overlap(drawRect(target),area))createNativePetEventInsertion(world).invoke(target,target.execution.field0,0x790,14,actor,actor.execution.field3c38);
 }
 // 4a62c6..4a633f: a mouse not in its hole (state 1) is frightened (brain 1 = 100) and drops what it holds.
 function mouse(target,area){
  if(!overlap(drawRect(target),area))return;const t=target.execution;if(t.field3d00.field4===1)return; //GlobalMouseStateMachine::GetCurState
  const heap=nativeRuntimeMemoryFor(target),traits=createNativeHeapRecordViews(heap,heap.readPointer(target,0x3d4c));traits.pointers.add(0x2c);
  const brain=traits.record(0x2c,44);createNativePetBiorhythmUpdate(world).traitVirtual(brain,brain.field0,0x10,100);
  createNativeScriptSpriteAttachment(world).drop(target,-1,666);
 }
 // 4a6344..4a63e9: toys.
 function toy(target,area){
  if(!overlap(drawRect(target),area))return;
  const set=(index,value)=>dispatch(target,target.execution.field0,0x190,index,value);
  if(adjective(target,14)===0)set(14,1);
  if(adjective(target,2)===5&&adjective(target,7)!==4)dispatch(target,target.execution.field0,0x2f0,3);
  if(adjective(target,2)===31)dispatch(target,target.execution.field0,0x2f8,3);
 }
 function invoke(actor,table,slot,...args){
  if(slot===0x1fc)return added(actor,...args);
  if(slot===0x2a8)return foley(actor,...args);
  if(slot===0x2e4)return adjectives(actor,...args);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{construct,adjectives,foley,added,runUpdate,invoke};
}
