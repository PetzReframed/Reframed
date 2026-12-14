import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativePetSaveSynchronization} from './native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from './native-pet-save-framing.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';

//4d9d20..4d9ef8. Native blocking file writes become explicit yielded intents.
// The caller keeps the world and borrowed owners stable while awaiting actual
// durable commit, then resumes with its boolean result. No success is returned
// before that result. Retry4 repeats framing, not a cached earlier byte buffer.
export function createNativePetSaveCoordinator(world){
 const fail=n=>{throw Error(`Native pet save coordinator requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...a);if(value?.then)fail(`synchronous ${n}`);return value;};
 function* save(descriptor,info,synchronize=1,renameFrom){
  const heap=nativeRuntimeMemoryFor(info);if(!heap||nativeRuntimeMemoryFor(descriptor)!==heap)fail('shared descriptor and PetzInfo');
  const bytes=call('getNativePetSaveCoordinatorStackBytes',0x12c);if(!(bytes instanceof Uint8Array)||bytes.length!==0x12c)fail('300 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const offset of[4,16,20,24])views.pointers.add(offset);const vector=views.record(4,12),filter=views.record(16,16),frames=createNativeWorldFrameOutput(world);let allocated=false,active=false;
  vector.field0=null;vector.field4=0;vector.field8=0;
  const retire=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);};
  try{
   const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native save vector allocation failed'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;allocated=true;
   const nameBytes=heap.bytes(descriptor,2,256),end=nameBytes.indexOf(0);if(end<0)fail('terminated descriptor name');
   const name=new TextDecoder('windows-1252').decode(nameBytes.subarray(0,end)),relativePath='\\Adopted Petz\\'+name+'.pet',pathBytes=Uint8Array.from([...Array.from('\\Adopted Petz\\',c=>c.charCodeAt(0)),...nameBytes.subarray(0,end),46,112,101,116,0]);if(pathBytes.length>260)fail('native filename buffer bounds');bytes.set(pathBytes,40);
   // A disabled save has no roster row to catch a duplicate name.
   if(world.nativeContentSwitch?.petOff?.(name+'.pet')){retire();return false;}
   if(Number(synchronize)&255){
    frames.constructPredicate(filter,0);active=true;filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;
    const registry={get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0};createNativeSceneCandidateQuery(world).enumerate(registry,vector,filter,0);frames.destroyPredicate(filter);active=false;
    const idBytes=heap.bytes(descriptor,0,2),id=new DataView(idBytes.buffer,idBytes.byteOffset,2).getUint16(0,true);
    const backing=vector.field0;for(let index=vector.field4-1;index>=0;index--){const actor=heap.readPointer(backing,index*4);if((actor.execution.field3694&65535)!==id)continue;const live=heap.readPointer(backing,index*4),table=live.execution.field0;
     if(world.invokeNativePetSaveCoordinatorVirtual!==undefined)call('invokeNativePetSaveCoordinatorVirtual',live,table,0x910,0);
     else if(isNativeBreedVtable(table)||table===NATIVE_PET_CONSTRUCTION_VTABLES.root)createNativePetSaveSynchronization(world).synchronize(live,0);
     else fail('canonical actor save virtual');break;
    }
   }
   const seed=heap.bytes(info,0x9bc,4);if(new DataView(seed.buffer,seed.byteOffset,4).getUint32(0,true)===0){call('queryPerformanceCounter',heap.bytes(raw,32,8));seed.set(heap.bytes(raw,32,4));}
   for(;;){const framed=createNativePetSaveFraming(world).frame(descriptor,info);let success=false;
    if(framed.success){
     // Each frame owns its completed output buffer, including on retry.
     const intent={kind:'write',relativePath,name,bytes:framed.bytes};
     if(renameFrom!==undefined)intent.renameFrom=renameFrom;
     success=yield Object.freeze(intent);if(typeof success!=='boolean')fail('durable write boolean result');
    }
    if(success){retire();return true;}
    if(world.global6587d0===undefined)fail('global6587d0');let response=2;
    if(!world.global6587d0){const args=[0x33,heap.bytes(descriptor,2,256),0x15a0,0x1589,0x15,1];
     if(world.showNativePetSaveFailure401380!==undefined)response=call('showNativePetSaveFailure401380',...args);
     else response=yield Object.freeze({kind:'retry-dialog',functionAddress:0x401380,args:Object.freeze([args[0],args[1].slice(),...args.slice(2)])});
     if(!Number.isInteger(response))fail('dialog integer result');
    }
    if(response!==4){retire();return false;}
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)frames.destroyPredicate(filter);if(allocated)retire();else heap.releaseStackStorage(raw);}throw error;}
 }
 return{save};
}
