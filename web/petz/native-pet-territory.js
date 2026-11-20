import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';

// Alpo+3e8 4b7ce0..4b7e5f, +3ec 4b7e60..4b7efa and clear4b5030.
// The two 24-byte territory rows occupy the original zero-initialized BSS
// at66a250..66a280. Clearing only retires their WORD owner identifiers.
export function createNativePetTerritory(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native territory requires ${n}.`);const value=world[n](...args);if(value?.then)throw Error(`Native territory requires synchronous ${n}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function storage(){const raw=world.global66a250,heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native territory requires shared static66a250 storage.');const bytes=heap.bytes(raw,0,48);return new DataView(bytes.buffer,bytes.byteOffset,48);}
 function bind(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==48)throw Error('Native territory requires48-byte static storage.');world.global66a250=raw;return raw;}
 function clear(){const data=storage();data.setUint16(0,0,true);data.setUint16(24,0,true);}
 function ownerId(actor){const bytes=nativeRuntimeMemoryFor(actor).bytes(actor,0x3694,2);return new DataView(bytes.buffer,bytes.byteOffset,2).getUint16(0,true);}
 function child(actor,table,slot,...args){if(world.invokeNativePetTerritoryVirtual!==undefined)return call('invokeNativePetTerritoryVirtual',actor,table,slot,...args);if(known(table)&&slot===0x318)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);return call('invokeUnknownNativePetTerritoryVirtual',actor,table,slot,...args);}
 function find(actor,output){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native territory requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(28)),point=createNativeHeapRecordViews(heap,raw).record(20,8);
  function body(){
   child(actor,actor.execution.field0,0x318,point,actor);
   const data=storage();let selected=-1,best=0;
   for(let i=0;i<2;i++){
    const offset=i*24,id=data.getUint16(offset,true);if(id===0||id===ownerId(actor))continue;
    const dx=(point.field0-data.getInt32(offset+4,true))|0,dy=(point.field4-data.getInt32(offset+8,true))|0;
    const distance=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
    const rounded=Number.isNaN(distance)?0:(Math.trunc(distance)+(distance%1>=0.5?1:0))|0;
    const divisor=Math.max(1,Math.trunc(rounded/10)),score=Math.max(1,Math.trunc(data.getInt32(offset+12,true)/divisor));
    if(selected===-1||score>best){selected=i;best=score;}
   }
   if(selected===-1)return 0;
   output.field0=data.getInt32(selected*24+4,true);output.field4=data.getInt32(selected*24+8,true);return 1;
  }
  let result;try{result=body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);return result;
 }
 function mark(actor,x,y,strength){
  const data=storage();let empty=-1,candidate=-1,comparison=0;
  for(let i=0;i<2&&empty===-1;i++){
   const id=data.getInt16(i*24,true);if(id===0)empty=i;
   // The original compares the previous timestamp with the next signed WORD
   // identifier, then retains that row's timestamp. Preserve that ordering.
   if(comparison===0||comparison>id){comparison=data.getInt32(i*24+20,true);candidate=i;}
  }
  const offset=(empty===-1?candidate:empty)*24;
  data.setInt32(offset+4,x,true);data.setInt32(offset+8,y,true);data.setInt32(offset+12,strength,true);data.setUint8(offset+16,1);data.setUint16(offset,ownerId(actor),true);
  const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');data.setInt32(offset+20,shell.field368,true);
 }
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x3e8)return find(actor,...args);if(slot===0x3ec)return mark(actor,...args);}return child(actor,table,slot,...args);}
 return{bind,clear,find,mark,invoke};
}
