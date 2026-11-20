import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';
import {createNativePetSavePreparation} from './native-pet-save-preparation.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';

// StateEnterBasket moves a resting pet into Basket/Lair/Chest Host +3430. Only
// these canonical, reciprocal, live ancestors count; Case/cursor/off-room
// ownership never turns a retained registry actor into an active save target.
function inActiveRoom(actor,world,heap){
 let child=actor,host=actor.execution.field3b58?.fieldc;const seen=new Set();
 try{
  while(host!==world.global66a820){
   if(!host||nativeRuntimeMemoryFor(host)!==heap)return false;
   const token=heap.token(host);if(seen.has(token))return false;seen.add(token);
   heap.bytes(host,0,0x118);
   const allocation=heap.owner(host),ownerBytes=heap.bytes(allocation),hostBytes=heap.bytes(host);
   const offset=hostBytes.byteOffset-ownerBytes.byteOffset-0x3430;
   if(offset<0)return false;
   const parent=createNativeActorStorage(heap,heap.bytes(allocation,offset)),s=parent.execution;
   if(heap.token(s.field3430)!==token||(s.flag1c8&255))return false;
   const kind=nativeFamilyRoomToyKind(s.field0);
   if(!(isNativeLairTable(s.field0)&&host.field0===NATIVE_LAIR_TABLES.host)&&
      !(['bask','chest'].includes(kind)&&nativeFamilyRoomToyHostKind(host.field0)===kind))return false;
   const count=host.field114;if(!Number.isInteger(count)||count<1||count>heap.pointerWordCount(host.field110))return false;
   const childToken=heap.token(child);let matches=0;
   for(let i=0;i<count;i++)if(heap.token(heap.readPointer(host.field110,i*4))===childToken)matches++;
   if(matches!==1)return false;
   child=parent;host=s.field3b58?.fieldc;
  }
  return true;
 }catch{return false;} // Stale/freed or malformed ownership is not active.
}

// Called only while the application owns the exclusive save boundary. Native
// preparation updates live pets and dependent babies before their parent file
// is framed. Case-only files are not written by this browser autosave policy.
function livePets(world){
 const nil=x=>x===null||x===0,heap=nativeRuntimeMemoryFor(world.global66aa10),live=[];
 if(!heap)throw Error('Active pet saving requires the native registry.');
 if(!world.global66a820)return{heap,live};
 for(let i=0;i<world.global66a860;i++){
  const actor=heap.readPointer(world.global66a85c,i*4);if(nil(actor))continue;
  const s=actor.execution,table=s.field0;
  if(!isNativeBreedVtable(table)&&table!==NATIVE_PET_CONSTRUCTION_VTABLES.root)continue;
  // Put-away actors can remain registered in their old scene. Use current
  // scene ownership/activity, including canonical resting Basket/Lair/Chest hosts.
  if((s.flag1c8&255)||!inActiveRoom(actor,world,heap))continue;
  const id=s.field3694&65535,info=s.field4b64;
  if(id<3000||id>3999||!s.flag366a||(s.field39a8&0x200)||nil(info))continue;
  live.push({id,token:heap.token(info),dependent:Boolean(heap.bytes(info,0x5bbb2,1)[0])});
 }
 return{heap,live};
}
export function hasActiveBrowserPets(world){
 if(world.global66aa04===0)return false;
 const {live}=livePets(world),rows=nativeLoadInfoRows(world.global66aa00);
 for(let i=0;i<world.global66aa04;i++)if(live.some(p=>p.id===(rows[i].field0&65535)&&!p.dependent))return true;
 return false;
}
export function activeBrowserPetSaveRows(world){
 if(world.global66aa04===0)return[];
 const {heap,live}=livePets(world),nil=x=>x===null||x===0;
 const selected=[],seen=new Set(),descriptors=nativeLoadInfoRows(world.global66aa00);
 for(let i=0;i<world.global66aa04;i++){
  const info=heap.readPointer(world.global66aa10,i*16+12);if(nil(info))continue;
  const token=heap.token(info);
  if(!live.some(p=>p.token===token&&p.id===(descriptors[i].field0&65535))||seen.has(token)||heap.bytes(info,0x5bbb2,1)[0])continue;
  seen.add(token);selected.push({descriptor:descriptors[i],info});
 }
 return selected;
}

export async function saveActiveBrowserPets(world,persistence){
 // Avoid native preparation and its history/timestamp work in an empty room.
 if(!hasActiveBrowserPets(world))return{saved:0,failed:0,error:null};
 const result={saved:0,failed:0,error:null};
 function* task(){
  if(!createNativePetSavePreparation(world).prepare())return;
  // Synchronization can replace the registry's info references. Select from
  // the synchronized registry, retaining no actor access across durable await.
  const rows=activeBrowserPetSaveRows(world),coordinator=createNativePetSaveCoordinator(world);
  for(const {descriptor,info}of rows){
   const saved=yield* coordinator.save(descriptor,info,0);
   if(saved)result.saved++;else result.failed++;
  }
 }
 await persistence.save(task(),{resolveRetry:(_intent,error)=>{result.error=String(error?.message??error??'The pet file could not be saved.');return 2;}});
 return result;
}
