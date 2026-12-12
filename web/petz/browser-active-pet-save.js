import {activeRoomPetz} from './native-active-room-pets.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetSavePreparation} from './native-pet-save-preparation.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';

// Called only while the application owns the exclusive save boundary. Native
// preparation updates live pets and dependent babies before their parent file
// is framed. Case-only files are not written by this browser autosave policy.
function livePets(world){
 const nil=x=>x===null||x===0,heap=nativeRuntimeMemoryFor(world.global66aa10),live=[];
 if(!heap)throw Error('Active pet saving requires the native registry.');
 for(const actor of activeRoomPetz(world)){
  const s=actor.execution,id=s.field3694&65535,info=s.field4b64;
  if(!s.flag366a||nil(info))continue;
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
