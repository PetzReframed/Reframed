import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeMouseTraitMapping} from './native-mouse-trait-mapping.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
// Mouse+48c52cdc0..52cfd8. Predicate storage is reused for relative points;
// signed DWORD square overflow precedes sqrt and original45b320 rounding.
export function createNativeMousePetProximity(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,state=a=>a.execution??a;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse proximity requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse proximity requires synchronous ${n}.`);return r;};
 const traits=createNativePetBiorhythmUpdate(world),frames=createNativeWorldFrameOutput(world);
 function invoke(a,t,slot,...args){if(world.invokeNativeMouseProximityVirtual!==undefined)return call('invokeNativeMouseProximityVirtual',a,t,slot,...args);
  if(slot===0xc||slot===0x10)return traits.traitVirtual(a,t,slot,...args);
  if(t===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(a,t,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}if(slot===0x318)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x4b4)return createNativeMouseTraitMapping(world).atLeastHalf(a,...args);}
  if(slot===0x310)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
  throw Error('Native Mouse proximity requires recovered captured virtual.');
 }
 function evaluate(actor){const heap=nativeRuntimeMemoryFor(actor),s=state(actor),bytes=call('getNativeMousePetProximityStackBytes',actor,48);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native Mouse proximity requires shared actor and48 automatic bytes.');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);for(const o of [12,16,20,36])v.pointers.add(o);const point=v.record(28,8),filter=v.record(12,16),relative=createNativeHeapRecordViews(heap,raw).record(12,8),vector=v.record(36,12);let stage=-1;
  const mouseTrait=()=>{const backing=heap.readPointer(actor,0x3d4c),views=createNativeHeapRecordViews(heap,backing);views.pointers.add(44);return views.record(44,44);};
  const at=i=>heap.readPointer(vector.field0,i*4),release=(unwind=false)=>{const owner=vector.field0;stage=-1;if(!nil(owner)){call('freeNativePetConstruction',owner);if(unwind)vector.field0=null;}};
  try{invoke(actor,s.field0,0x34,point);let trait=mouseTrait();if(invoke(trait,trait.field0,0xc)>90){heap.releaseStackStorage(raw);return 1;}
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.code=1;e.parameter='0';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mouse proximity allocation failed'),{nativeCode:e.code});}heap.bytes(vector.field0).fill(0);stage=0;
   frames.constructPredicate(filter,0);filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;stage=1;
   const found=world.queryNativeMouseProximityPets===undefined?createNativeSceneCandidateQuery(world).query(world.global66a820,vector,filter,0):call('queryNativeMouseProximityPets',world.global66a820,vector,filter,0);stage=0;frames.destroyPredicate(filter);
   let matched=false;if(found!==0)for(let i=0;i<vector.field4;i++){const backing=vector.field0,table=s.field0,target=heap.readPointer(backing,i*4);invoke(actor,table,0x318,relative,target);const dy=(relative.field4-point.field4)|0,dx=(relative.field0-point.field0)|0,square=(Math.imul(dy,dy)+Math.imul(dx,dx))|0,data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);data.setInt32(4,square,true);const distance=Math.sqrt(square);data.setFloat64(4,distance,true);const rounded=Number.isNaN(distance)?0:Math.floor(distance+0.5);
    if(low(invoke(actor,s.field0,0x4b4,1))){matched=true;break;}if(rounded<=200){const target=at(i),trait=nativePetzInfoTraits(state(target).field4b64.field9b0.field0)[8];if(invoke(trait,trait.field0,0xc)>=20){const current=at(i);if(!low(invoke(current,state(current).field0,0x310))){matched=true;break;}}}
   }
   if(matched&&!low(invoke(actor,s.field0,0x4b4,1))){const sample=call('nextRandom'),value=((sample>>2)%50)+50;trait=mouseTrait();invoke(trait,trait.field0,0x10,value);}
   release();heap.releaseStackStorage(raw);return Number(matched);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)createNativeReferenceLink(world).destroy(filter,0);if(stage>=0)release(true);heap.releaseStackStorage(raw);}throw error;}
 }
 return{evaluate,invoke};
}
