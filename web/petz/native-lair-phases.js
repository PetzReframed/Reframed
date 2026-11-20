import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_LAIR_TABLES,isNativeLairTable} from './native-family-room-lair.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeSceneMembership} from './native-scene-membership.js';

export function createNativeLairPhases(world,updateScenePhase){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Lair phases require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Lair phases require synchronous ${name}.`);return r;};
 const use=(name,f,...args)=>world[name]===undefined?f(...args):call(name,...args),nil=v=>v===null||v===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeLairPhaseVirtual!==undefined)return call('invokeNativeLairPhaseVirtual',actor,table,slot,...args);
  if(!isNativeLairTable(table))return call('invokeUnknownNativeLairPhaseVirtual',actor,table,slot,...args);
  const s=actor.execution;
  if(slot===0x1ac)return geometry(actor,...args);
  if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x34){const out=args[0],sum=(s.field148+s.field140)|0,top=s.field144,bottom=s.field14c;out.field0=Math.trunc(sum/2)|0;out.field4=Math.trunc(((bottom+top)|0)/2)|0;return out;}
  if(slot===0x44||slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
  if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,s.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState(Boolean(Number(args[0])&255));
  return call('invokeUnknownNativeLairPhaseVirtual',actor,table,slot,...args);
 }
 const child=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 function target(actor,table,slot,...args){
  if(world.invokeNativeLairChildVirtual!==undefined)return call('invokeNativeLairChildVirtual',actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root||isNativeLairTable(table)||isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
   if(slot===0x28){const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);}
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  }
  return call('invokeUnknownNativeLairChildVirtual',actor,table,slot,...args);
 }
 function admit(actor,other,flag){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);
  try{const table=actor.execution.field0,otherTable=other.execution.field0,point=invoke(actor,table,0x34,views.record(0,8)),y=point.field4,x=point.field0;target(other,otherTable,0x38,views.record(8,8),x,y);
   use('moveNativeLairChildInside',(a,b,_flag)=>createNativeSceneMembership(world).moveToArea(world.global66a810,b,a.execution.field3430,-1),actor,other,flag);heap.releaseStackStorage(raw);return 1;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function geometry(actor,force){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,raw=heap.registerStackStorage(new Uint8Array(36)),views=createNativeHeapRecordViews(heap,raw),vector=views.record(24,12),predicate=views.record(8,16),query=createNativeWorldFrameOutput(world);views.pointers.add(24);let stage=-1;
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;const storage=call('allocateNativePetConstruction',1);if(nil(storage)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Lair allocation failed.'),{nativeCode:error.code});}heap.bytes(storage).fill(0);vector.field0=storage;stage=0;
   query.constructPredicate(predicate);stage=1;query.enumerate(s.field3430,vector,predicate,0);stage=0;query.destroyPredicate(predicate);views.pointers.delete(8);views.pointers.delete(12);
   if((Number(child(actor,0x238))&255)||(Number(force)&255)){
    child(actor,0x23c,0);
    for(let i=0;i<(vector.field4|0);i++){
     const storage=vector.field0,table=s.field0,target=heap.readPointer(storage,i*4),other=target.execution.field0,out=views.record(0,8),point=invoke(actor,table,0x34,out),y=point.field4,x=point.field0;
     targetVirtual(target,other,0x38,views.record(8,8),x,y);
    }
   }
   for(let i=0;i<(vector.field4|0);i++){
    const storage=vector.field0,table=s.field0,target=heap.readPointer(storage,i*4),rect=targetVirtual(target,target.execution.field0,0x28);
    invoke(actor,table,0x48,rect,0);const currentStorage=vector.field0,current=s.field0,live=heap.readPointer(currentStorage,i*4),owner=nativeRuntimeMemoryFor(live);if(!owner)throw Error('Native Lair phases require shared child region.');const region=createNativeHeapRecordViews(owner,owner.owner(live)).record(0x160,0x34);invoke(actor,current,0x44,region,0);
   }
   const pointer=vector.field0;stage=-1;if(!nil(pointer))call('freeNativePetConstruction',pointer);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)query.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invokeHost(actor,table,slot,...args){
  if(table!==NATIVE_LAIR_TABLES.host)return call('invokeUnknownNativeLairHostPhase',actor,table,slot);
  if(slot===0)return createNativeAlpoUpdatePhases(actor,world,updateScenePhase).runInputPhase();
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8){use('runNativeLairBaseUpdate',a=>createNativePetUpdate(a,world,updateScenePhase).runAlpoUpdate(),actor);return child(actor,0x1ac,0);}
  if(slot===0x14)return admit(actor,...args);
  return call('invokeUnknownNativeLairHostPhase',actor,table,slot);
 }
 const targetVirtual=target;
 return{invoke,invokeHost,geometry,admit,target};
}
