import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePettingCursor} from './native-petting-cursor.js';
import {createNativePetting} from './native-petting.js';
import {createNativePetTricks} from './native-pet-tricks.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePlanTrickPreWait} from './native-plan-trick-pre-wait.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {randomSample} from './goal-selection.js';
const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,half=x=>((x-(x>>31))|0)>>1;
export function createNativeCursorUpdate(world,updateScenePhase){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native cursor update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native cursor update requires synchronous ${n}.`);return r;};
 const shell=()=>call('getShlGlobals'),state=a=>a.execution;
 function virtual(actor,table,slot,...args){if(table===NATIVE_CURSOR_TABLES.root){const s=state(actor),views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor);
  if(slot===0x28)return views.record(0x140,16);
  if(slot===0x34){args[0].field0=half((s.field148+s.field140)|0);args[0].field4=half((s.field14c+s.field144)|0);return args[0];}
  if(slot===0x21c)return s.field3c38;
  if(slot===0x228){const r=views.record(0x3bb0,16);return r.field0||r.field4||r.field8||r.fieldc?r:virtual(actor,s.field0,0x28);}
  if(slot===0x1d0)return !nil(virtual(actor,s.field0,0x21c))&&nil(s.field3c48)?1:0;
  if(slot===0x1d4)return nil(virtual(actor,s.field0,0x21c))&&!nil(s.field3c48)?1:0;
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x2e0)return sample(actor);
  if(slot===0x2e4){nativeRuntimeMemoryFor(actor).bytes(actor,0x3c64,80).fill(0);return;}
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //4a8c90
 }return call('invokeUnknownNativeCursorUpdateVirtual',actor,table,slot,...args);}
 function sample(actor){
  const heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(actor),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),get=o=>d.getInt32(o,true),set=(o,v)=>d.setInt32(o,v,true);
  if(get(0x3cc0)!==-1){const stack=world.global663238.field124;if(stack.field90<=stack.field98){set(0x3cc0,-1);set(0x3cc4,0);}}
  if(get(0x3c60)>=20){let run=0,changes=0;d.setUint8(0x3cc8,1);for(let i=0;i<19;i++){if(get(0x3c64+i*4)!==get(0x3c68+i*4)){if(run<4)changes++;run=0;d.setUint8(0x3cc8,0);}else run++;}
   if(changes>=10)activity(actor);
   else{for(let i=0;i<15;i++)set(0x3c64+i*4,get(0x3c78+i*4));set(0x3c60,15);for(const o of [0x3ca0,0x3ca4,0x3ca8,0x3cac,0x3cb0])set(o,0);}
  }
  const cursor=world.global66a338,point=virtual(cursor,state(cursor).field0,0x34,{}),x=point.field0,y=point.field4;
  if(x!==get(0x3cb4)||y!==get(0x3cb8))set(0x3cbc,0);else{set(0x3cbc,get(0x3cbc)+1);const threshold=()=>shell().field274&&shell().field30?1200:6000;if(get(0x3cbc)>=threshold()&&get(0x3cbc)%threshold()===0)notify(0x31);}
  const code=x<get(0x3cb4)?(y<get(0x3cb8)?1:3):(y<get(0x3cb8)?2:4);set(0x3c64+get(0x3c60)*4,code);set(0x3cb4,x);set(0x3cb8,y);set(0x3c60,get(0x3c60)+1);
 }
 // 4baa96..4bad9e, a shaken cursor (>=10 direction changes in 20 samples):
 // the Area's pets (41b990, predicate 5a76e0); unless one is being petted
 // (+5f8), the first pet with no session (+3cc0 -1) and a treat held (+798 of
 // 66a094) starts a trick session: +838 nearby target -> session 0, else the
 // +8a4 side 1..4, each with a cursor command, sound and banner row. Otherwise
 // a held Mouse gets trait1 100 and event4 is posted. History is then cleared.
 const SESSIONS=[[0x13,5,10],[0x13,8,6],[0x11,9,7],[0x12,6,8],[0x14,7,9]];
 function pet(a,slot,...args){const t=a.execution.field0;
  if(world.invokeNativeCursorTrainingPetVirtual!==undefined)return call('invokeNativeCursorTrainingPetVirtual',a,t,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);
  if(slot===0x5f8)return createNativePetting(a,world).amIPetting();
  if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);
  if(slot===0x330)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);
  if(slot===0x798||slot===0x838||slot===0x8a4)return createNativePetTricks(world,pet).invoke(a,slot,...args);
  return createNativePlanTrickPreWait(world).ownerVirtual(a,t,slot,...args);
 }
 function session(actor,index){
  const [command,sound,row]=SESSIONS[index],s=state(actor);createNativePettingCursor(actor,world).queuePettingCursorCommand(world.global663238,command,1);
  createNativeSoundPlayback(actor,world).play(new Array(5),sound,s,0);
  const storage=world.global66a240.execution.field3650;if(world.global647d28===undefined)throw Error('Native cursor update requires global647d28 banner storage.');
  nativeRuntimeMemoryFor(world.global647d28).bytes(world.global647d28,0,576).set(nativeRuntimeMemoryFor(storage).bytes(storage,row*576,576));
 }
 function activity(actor){
  const s=state(actor),heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);
  const vector=views.record(0,12),frames=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=0;vector.field8=0;
  const free=()=>{if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}};
  try{
   vector.field0=call('allocateNativePetConstruction',0);
   const predicate=frames.constructPredicate({},0);predicate.field0={address:0x5a76e0};
   let count;try{count=createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);}finally{frames.destroyPredicate(predicate);}
   const pets=count>0?heap.pointerWords(vector.field0):[];let petting=false;
   for(let i=0;i<count;i++)if(low(pet(pets[i],0x5f8)))petting=true;
   let held=world.global66a094===undefined?world.global66a088?.fieldc:world.global66a094;if(held===undefined)throw Error('Native cursor update requires held sprite reference66a088.');
   if(!petting){
    const first=count>0?pets[0]:null;
    if(!nil(first)&&s.field3cc0===-1&&low(pet(first,0x798,held))){
     world.global663238.field12c=0;const target=pet(first,0x838,held);s.field3cc4=nil(target)?0:target;
     if(!nil(target)){s.field3cc0=0;session(actor,0);}
     else{const side=pet(first,0x8a4);s.field3cc0=side;if(side>=1&&side<=4)session(actor,side);}
    }else{
     if(nil(held))held=world.global66a338;
     else if(low(createNativeSceneCandidateQuery(world).invokeActor(held,0x1c))){const traits=createNativeHeapRecordViews(nativeRuntimeMemoryFor(held),held.execution.field3d4c.field0);traits.pointers.add(0x2c);const trait=traits.record(0x2c,44);createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,100);}
     deliver(4,held,world.global66a338);
    }
   }
   s.field3c60=0;virtual(actor,s.field0,0x2e4);free();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){free();heap.releaseStackStorage(raw);}throw error;}
 }
 //4eace0 is the Empty singleton accessor, not a reference constructor.
 //The cursor argument is captured before that accessor and4cefd0 owns delivery.
 function notify(event){const captured=world.global66a338,empty=world.getNativeNullSprite===undefined?world.global66acf8:call('getNativeNullSprite');if(empty===undefined)throw Error('Native cursor update requires actual global66acf8.');return deliver(event,empty,captured);}
 function deliver(event,target,captured){if(world.notifyNativeCursorEvent4cefd0!==undefined)return call('notifyNativeCursorEvent4cefd0',event,target,captured,0);return createNativeAlpoDestruction(world).notify(event,target,captured,0);}
 function reset(manager){const stack=manager.field124;stack.field98=0;stack.field90=0;manager.field12c=0;manager.field130=-1;manager.field128=-1;}
 // 490a00/490a30: one CRT draw, shifted, picks one of two or three arguments.
 const pick=(...choices)=>choices[(randomSample(()=>call('nextRandom'))>>2)%choices.length];
 function run(actor){const cursor=createNativePettingCursor(actor,world);
  if(shell().flag2ee&&!shell().flag2d0){if(shell().field514===0){const mode=shell().field278,table=state(actor).field0,choice=mode===0?(world.randomNativeCursorPair490a00===undefined?pick(3,4):call('randomNativeCursorPair490a00',3,4)):(world.randomNativeCursorTriple490a30===undefined?pick(2,3,4):call('randomNativeCursorTriple490a30',2,3,4)),heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(20));try{virtual(actor,table,0x2a4,createNativeHeapRecordViews(heap,raw).record(0,20),choice,0,100,0,0);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);reset(world.global663238);cursor.queuePettingCursorCommand(world.global663238,15,1);cursor.setPettingCursorState(world.global663238,0);notify(0x2f);}}
  else if(!shell().flag2da&&!shell().flag2d0)cursor.setPettingCursorState(world.global663238,0);
  const countdown=Math.max(0,(shell().field514-1)|0);shell().field514=countdown;virtual(actor,state(actor).field0,0x2e0);
 }
 function initialize(actor,id){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCursorInitializationStackBytes',actor,0x430);if(!(bytes instanceof Uint8Array)||bytes.length!==0x430)throw Error('Native cursor initialization requires original automatic bytes.');const raw=heap.registerStackStorage(bytes),table=state(actor).field0,info=createNativeBreedLoadInfo(world).construct(raw,id,'Cursor');virtual(actor,table,0x1f4,info,4);reset(world.global663238);createNativePettingCursor(actor,world).setPettingCursorState(world.global663238,0);const tail=heap.bytes(actor),data=new DataView(tail.buffer,tail.byteOffset,tail.length);for(const o of [0x3c60,0x3cb4,0x3cb8,0x3cbc,0x3cc4])data.setInt32(o,0,true);data.setInt32(0x3cc0,-1,true);virtual(actor,state(actor).field0,0x2e4);createNativeSoundStartup(actor,world).load('\\Art\\Sprites\\Toyz\\Curs\\Sounds_Cursor.txt');createNativePetUtilitySprites(actor,world).register(actor);heap.releaseStackStorage(raw);}
 function invoke(actor,capturedHost,slot){if(capturedHost!==NATIVE_CURSOR_TABLES.update)throw Error('Native cursor update requires canonical captured Host.');if(slot===0)return createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();if(slot===8)return run(actor);throw Error('Native cursor update requires Host phase0/4/8.');}
 return{invoke,run,sample,virtual,reset,initialize};
}
