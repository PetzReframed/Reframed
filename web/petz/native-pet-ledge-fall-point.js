import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
// Complete Pet+51c,523e50..523ee0. The source captures the e8/f8 table,
// reloads it for374, and lets the floor query mutate the same automatic point.
export function createNativePetLedgeFallPoint(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native ledge fall point requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native ledge fall point requires synchronous ${name}.`);return result;};
 const fallback=createNativePetStateLedgeJump(world);
 function child(actor,table,slot,...args){return world.invokeNativeLedgeFallPointVirtual!==undefined?call('invokeNativeLedgeFallPointVirtual',actor,table,slot,...args):fallback.invoke(actor,table,slot,...args);}
 function query(actor,out){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native ledge fall point requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8),s=actor.execution;
  try{const table=s.field0,ball=child(actor,table,0xe8,6);child(actor,table,0xf8,point,ball);const angle=child(actor,s.field0,0x374,actor);point.field4=(point.field4+50)|0;point.field0=(point.field0+(angle>0?-150:150))|0;const area=world.global66a820,areaTable=area.field0;
   const floor=world.invokeNativeLedgeFallPointAreaVirtual!==undefined?call('invokeNativeLedgeFallPointAreaVirtual',area,areaTable,0xbc,point):createNativePetRestoredAdmission(world).floor(area,areaTable,point);
   const accepted=point.field4<floor;if(accepted){out.field0=point.field0;out.field4=(floor+50)|0;}heap.releaseStackStorage(raw);return Number(accepted);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{query};
}
