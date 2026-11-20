import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {createNativePlushBehavior} from './native-plush-behavior.js';
import {randomSample} from './goal-selection.js';

// Catz, Dogz and Parrot Plush: Sprite_Chew (495910) modules with their own
// destructor, +1ec, +274, +2a8, +2e4 and Host +8. The Dogz and Parrot layouts sit
// four bytes lower (no registered state). Bodies (Catz/Dogz/Parrot):
// +2e4 12b0, Host +8 1700/15f0/15f0, +274 1970/1830/1810, +2a8 19d0/1890/18b0,
// +1ec PatchDownloadedScripts 1a70/1930/1950. +2e4 also registers the module's
// goal, plan and (Catz) state; see native-plush-behavior.js.
const rows=(two,six)=>Object.freeze([[2,two,0],[6,six,0],[7,10,0],[8,65,11],[9,65,11],[10,28,5],[11,65,11],[19,90,11],[23,55,11],[24,55,11],[26,25,11]]);
const low=Object.freeze({count:0x3c6c,wait:0x3c70,sound:0x3c74,stamps:0x3c78,pet:0x3c98,slot:0x3c9c});
const chew=Object.freeze(['ChewA','ChewB','ChewC']);
const MODULES=Object.freeze({
 'Toyz/Catz Plush.toy':Object.freeze({rows:rows(38,8),fields:Object.freeze({count:0x3c70,wait:0x3c74,sound:0x3c78,stamps:0x3c7c,pet:0x3c9c,slot:0x3ca0}),waits:[50,30,35,35,20,20],groups:chew,scan:'cat'}),
 'Toyz/Dogz Plush.toy':Object.freeze({rows:rows(39,9),fields:low,waits:[65,20,35,45,15,45],groups:chew,scan:'dog'}),
 'Toyz/Parrot Plush.toy':Object.freeze({rows:rows(71,5),fields:low,waits:[50,50,55,25,25,50],groups:Object.freeze(['DroppedA','BlinkLeft','BlinkStraight','TurnLeft','TurnRight','TurnRight','LeanLeft','DroppedA','LeanRight','LeanRight','SquawkLeft']),scan:'parrot'})
});
export const NATIVE_TOY_PLUSH_MODULES=Object.freeze(Object.keys(MODULES));
export const NATIVE_TOY_PLUSH_SLOTS=Object.freeze([0x1ec,0x274,0x2a8,0x2e4]);
const ANY=Object.freeze({address:0x5a79b8}); //Match: the accept-all predicate
const nil=value=>value===null||value===0||value===undefined;
const key=offset=>`field${offset.toString(16)}`;

export function createNativeToyPlush(world,invokeVirtual){
 const fail=name=>{throw Error(`Native plush toy requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const v=(actor,slot,...args)=>invokeVirtual(actor,actor.execution.field0,slot,...args);
 const module=actor=>{const found=MODULES[actor.execution.field0?.module?.container];if(!found)fail('a verified Plush module table');return found;};
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 // Toy +2b8 in all three module tables is the imported AlpoSprite::percentChance 420b90.
 const chance=percent=>draw()%100<percent;
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const adjective=(sprite,index)=>createNativePetSocialObjects(world).actorVirtual(sprite,sprite.execution.field0,0x18c,index);
 const notify=(toy)=>world.notifyNativeToyEvent4cefd0===undefined?createNativeAlpoDestruction(world).notify(13,toy,empty(),0):call('notifyNativeToyEvent4cefd0',13,toy,empty(),0); //PushEventToAllPetz 4cefd0
 const push=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name); //PushGroup 4351a0
 const ended=film=>{const current=nativeStackStorage((film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field114);return current.field90<=current.field98;};
 // Automatic storage: native unwinds release it, host failures keep it for diagnosis.
 function frame(actor,size,fn){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(size)),views=createNativeHeapRecordViews(heap,raw);
  try{const result=fn(views,raw);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // +2a4 PlaySoundIndex(out, id, 0, 100, 0, 0) into a DxSHandle in the caller's frame.
 const play=(actor,views,offset,id)=>v(actor,0x2a4,views.record(offset,20),id,0,100,0,0);
 // 100034b0: Host::GetHostList on g_Oberon+10 (the current area) appended to the caller's
 // PetzNew(0) vector, which the caller frees when it returns.
 function scene(vector,predicate){
  const frames=createNativeWorldFrameOutput(world),filter=frames.constructPredicate({},0);filter.field0=predicate;
  const base=createNativeSceneCandidateQuery(world);
  const test=(match,table,slot,candidate,...rest)=>{ //Match 5a79b8, as the Spider Snacks box queries
   if(table!==ANY)return call('invokeNativeSceneCandidatePredicate',match,table,slot,candidate,...rest);
   if(slot===0x14)return 1;if(nil(candidate)||(Number(base.invokeActor(candidate,0x68))&255))return null;return match.fieldc===2?null:candidate;
  };
  const query=predicate===ANY?createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return test;const x=o[k];return typeof x==='function'?x.bind(world):x;}})):base;
  try{query.query(world.global66a820,vector,filter,0);}finally{frames.destroyPredicate(filter);}
  const list=[];for(let i=0;i<vector.field4;i++)list.push(nativeRuntimeMemoryFor(vector.field0).readPointer(vector.field0,i*4));
  return list;
 }
 function withVector(fn){const vector={field0:call('allocateNativePetConstruction',0),field4:0,field8:0};try{return fn(vector);}finally{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}}
 // Every scanned sprite publishes XSprite::GetDrawRect 420c10 (+140); the toy's own +28 is a call.
 const rectangle=sprite=>{const heap=nativeRuntimeMemoryFor(sprite);return createNativeHeapRecordViews(heap,heap.owner(sprite)).record(heap.bytes(sprite).byteOffset-heap.bytes(heap.owner(sprite)).byteOffset+0x140,16);};
 const overlaps=(toy,sprite)=>{const r=rectangle(sprite),t=v(toy,0x28);return t.field0<r.field8&&t.field4<r.fieldc&&t.field8>r.field0&&t.fieldc>r.field4;};
 // Sound id for an overlapping sprite, or -1. Catz: an adjective-0 sprite whose +1c
 // holds (the mouse) is 0; adjective 0 = 6 with adjective 2 = 5 or 6 classifies like Dogz.
 function classify(kind,sprite){
  if(kind==='cat'){const first=adjective(sprite,0);if(first===0)return (Number(createNativeSceneCandidateQuery(world).invokeActor(sprite,0x1c))&255)?0:-1;if(first!==6)return -1;}
  const type=adjective(sprite,2);
  if(kind==='dog'&&type===4)return 0;
  if(type===5){const seven=adjective(sprite,7);return seven<0?-1:seven<=3?2:seven===14?3:-1;}
  return type===6?5:-1;
 }
 // Host +8 (owner; the original's ECX is owner+3430). After ToySprite 58bd00 a countdown
 // gates an area scan; 14 consecutive matching scans before it plays and tells every pet.
 function runUpdate(actor,runToy){
  const s=actor.execution,data=module(actor),f=data.fields;
  return withVector(vector=>{
   runToy(actor);
   if(s[key(f.wait)]!==0){s[key(f.wait)]=(s[key(f.wait)]-1)|0;return;}
   const list=scene(vector,ANY);
   frame(actor,0x34,views=>{
    if(data.scan==='parrot'){
     // Parrot 15f0: adjective 0 = 0 arms a sticky percentChance(10) flag; any adjective 2 of
     // 5, 6 or 63 (or the flag) matches. The count is never reset; the sound id is random.
     let flag=false;
     for(let i=list.length-1;i>=0;i--){
      const sprite=list[i];if(!overlaps(actor,sprite))continue;const first=adjective(sprite,0);
      if(first===0){if(chance(10))flag=true;}else if(first!==6)continue;
      const type=adjective(sprite,2);if(!(type===5||type===6||type===0x3f||flag))continue;
      if(s[key(f.count)]<14){s[key(f.count)]=(s[key(f.count)]+1)|0;return;}
      const id=draw()%6;s[key(f.wait)]=data.waits[id];push(s.field3c24,data.groups[draw()%11]);
      play(actor,views,8,id);notify(actor);return;
     }
     return;
    }
    let id=-1;for(let i=list.length-1;i>=0&&id<0;i--){if(overlaps(actor,list[i]))id=classify(data.scan,list[i]);}
    if(id>=0){
     if(s[key(f.count)]<14){s[key(f.count)]=(s[key(f.count)]+1)|0;return;}
     s[key(f.sound)]=id;s[key(f.wait)]=data.waits[id];play(actor,views,8,id);notify(actor);return;
    }
    // The match ended: one parting sound (1 after id 0, 4 after ids 2..3), then forget the id.
    s[key(f.count)]=0;const last=s[key(f.sound)];if(last<0)return;
    if(last===0)play(actor,views,0x20,1);else if(last>=2&&last<=3)play(actor,views,0xc,4);
    s[key(f.sound)]=-1;
   });
  });
 }
 // +274 (the argument is unused): once the sequence ends push a random group; the Parrot
 // then plays a random sound 40% of the time, otherwise foley 1.
 function setUsed(actor){
  const s=actor.execution,data=module(actor),parrot=data.scan==='parrot';
  if(ended(s.field3c24))push(s.field3c24,data.groups[draw()%(parrot?11:3)]);
  if(parrot&&chance(40))return frame(actor,0x14,views=>play(actor,views,0,draw()%6));
  return v(actor,0x2a8,1,-1);
 }
 // +2a8: events 0, 1 and 5 with percentChance(20) and no countdown play a random sound,
 // reload the countdown and tell every pet; every event then reaches PlayFoleySound 4a8ce0.
 function sound(actor,event,flavor){
  const s=actor.execution,data=module(actor),f=data.fields;
  if(event>=0&&(event<=1||event===5)&&chance(20)&&s[key(f.wait)]<=0){
   const id=draw()%6;frame(actor,0x14,views=>play(actor,views,0,id));s[key(f.wait)]=data.waits[id];notify(actor);
  }
  return world.playNativeToyFoleySound4a8ce0===undefined?createNativeAlpoEventSound(world,invokeVirtual).handle(actor,event,flavor):call('playNativeToyFoleySound4a8ce0',actor,event,flavor);
 }
 // +1ec PatchDownloadedScripts(pet, script, frames): the pet's slot among the area's pets,
 // four pet gates, a timeGetTime/17 stamp 180 ticks apart, then LoadDownloadedScripts.
 function patch(actor,pet,script,withFrames,f=module(actor).fields){ //the Music Box (24c0) passes its own field offsets
  return withVector(vector=>{
  const s=actor.execution,list=scene(vector,NATIVE_PET_SCENE_PREDICATE);
  let slot=0;if(list.length>0){for(let i=0;i<list.length;i++)if(list[i]===pet)slot=i;if(slot<0||slot>=8)slot=0;}
  const p=pet.execution;
  if(p.field338c>0)return 0;
  if(Number(world.invokeNativePlushPetVirtual===undefined?p.flag3389:call('invokeNativePlushPetVirtual',pet,p.field0,0x134))&255)return 0; //GetHasRemoveDownloadActionReqest 420d20
  if(Number(p.flag3e0c)&255)return 0;
  if(!(Number(p.field3d50.flag20)&255))return 0;
  const stamp=key(f.stamps+slot*4),tick=()=>Math.floor((call('timeGetTime')>>>0)/17)>>>0;
  if(((s[stamp]+180)>>>0)>=tick())return 0;
  s[stamp]=tick()|0;
  const loaded=world.loadNativeDownloadedScripts47d2f0===undefined?createNativeDownloadedScripts(world).load(pet,script,withFrames,s.field4):call('loadNativeDownloadedScripts47d2f0',pet,script,withFrames,s.field4);
  if(!(Number(loaded)&255))return 0;
  s[key(f.pet)]=pet;s[key(f.slot)]=slot;return 1;
  });
 }
 // +2e4: the property rows when asked, then always the stamps, the patched pet and the registrations.
 function properties(actor,first){
  const s=actor.execution,data=module(actor),f=data.fields;
  if(Number(first)&255)for(const [index,base,divisor] of data.rows){const value=divisor?draw()%divisor+base:base;v(actor,0x190,index,value);}
  for(let i=0;i<8;i++)s[key(f.stamps+i*4)]=0;s[key(f.pet)]=null;s[key(f.slot)]=0;
  const ids=world.registerNativePlushBehavior===undefined?createNativePlushBehavior(world).register(actor):call('registerNativePlushBehavior',actor);
  s.field3c68=ids.plan;if(ids.state!==undefined)s.field3c6c=ids.state;
 }
 function invoke(actor,table,slot,...args){
  if(!Object.hasOwn(MODULES,table?.module?.container??''))fail('canonical module table');
  if(slot===0x1ec)return patch(actor,...args);
  if(slot===0x274)return setUsed(actor);
  if(slot===0x2a8)return sound(actor,...args);
  if(slot===0x2e4)return properties(actor,...args);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{invoke,runUpdate,setUsed,sound,patch,properties,classify};
}
