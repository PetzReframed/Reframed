import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
//580f50..581040: captured installed-actor registry scan, then actual dependent attachment.
export function createNativePetCarryBaby(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native carry baby requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native carry baby requires synchronous ${name}.`);return value;};
 const pet=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 function child(actor,table,slot,...args){
  if(world.invokeNativePetCarryBabyVirtual!==undefined)return call('invokeNativePetCarryBabyVirtual',actor,table,slot,...args);
  if(pet(table)&&(slot===0xe8||slot===0xf8))return createNativePetCaseZSort(world).invoke(actor,table,slot,...args);
  if(slot===0x38&&isNativeAlpoDrawPointTable(table))return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(pet(table)&&slot===0x18c)return actor.execution['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];
  //IsSafeToAttachSprite 4b6b10, AttachSprite 4b6c90 and SetPetIAmCarrying 4f5d20 in every pet and breed table.
  if(pet(table)&&(slot===0x38c||slot===0x394||slot===0x738))return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
  return call('invokeUnknownNativePetCarryBabyVirtual',actor,table,slot,...args);
 }
 function carry(actor){
  const count=world.global66a860,heap=nativeRuntimeMemoryFor(actor);if(!Number.isInteger(count)||!heap)throw Error('Native carry baby requires actual registry count and actor storage.');
  const word=(a,o)=>{const b=heap.bytes(a,o,2);return new DataView(b.buffer,b.byteOffset,2).getUint16(0,true);},id=word(actor,0x4900);let target=null;
  if(count>0){const backing=world.global66a85c;if(backing===undefined)throw Error('Native carry baby requires registry backing66a85c.');for(let i=0;i<count;i++){const candidate=heap.readPointer(backing,i*4);if(word(candidate,0x3694)===id){target=heap.readPointer(backing,i*4);break;}}}
  if(id===0xffff||target===null||target===0)return false;
  // Both DWORDs are written by f8 before any reads; same automatic POINT is reused by38.
  const raw=heap.registerStackStorage(new Uint8Array(8)),out=createNativeHeapRecordViews(heap,raw).record(0,8),s=actor.execution;
  try{const ownerTable=s.field0,targetTable=target.execution.field0,ball=child(actor,ownerTable,0xe8,3),point=child(actor,ownerTable,0xf8,out,ball),y=point.field4,x=point.field0;child(target,targetTable,0x38,out,x,y);
   const mouth=s.field3cc0;if(!(Number(child(actor,s.field0,0x38c,target,mouth,30))&255)){heap.releaseStackStorage(raw);return false;}
   const adjective=child(target,target.execution.field0,0x18c,1),table=s.field0;child(actor,table,0x394,target,s.field3cc0,0,adjective===0?36:54,0,1,0);child(actor,s.field0,0x738,target);heap.releaseStackStorage(raw);return true;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{carry,child};
}
