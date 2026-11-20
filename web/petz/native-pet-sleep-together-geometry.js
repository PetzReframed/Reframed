import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {normalizePetzAngle} from './motion.js';
// Pet+3d0 4b7610..4b7649 and +3e0 4b7800..4b78b8. The latter
// keeps eight automatic bytes and a mutable eight-byte by-value POINT.
export function createNativePetSleepTogetherGeometry(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sleep together geometry requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sleep together geometry requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(a,t,slot,...args){return world.invokeNativePetSleepTogetherGeometryVirtual===undefined?createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args):call('invokeNativePetSleepTogetherGeometryVirtual',a,t,slot,...args);}
 function aim(actor){const f=createNativeFudgerControls(actor,world);f.setAimTarget(0x6e8,70);f.setAimTarget(0x630,70);f.setAimTarget(0x858,10);f.setAimTarget(0x7a0,10);}
 function point(actor,out,x,y,angle,perpendicular,forward,adjust){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetSleepTogetherGeometryStackBytes',actor,16);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native sleep together geometry requires shared actor and16 stack bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),original=views.record(0,8),translated=views.record(8,8),s=actor.execution;
  original.field0=x;original.field4=y;translated.field0=x;translated.field4=y;
  try{
   const translate=createNativePetLocomotionCase(world).translate;
   if(perpendicular!==0)translate(translated,normalizePetzAngle((angle+64)|0),perpendicular);
   if(forward!==0)translate(translated,angle,forward);
   const facing=child(actor,s.field0,0x37c,translated,original);
   if((Number(adjust)&255)&&(Number(child(actor,s.field0,0x10))&255)){s.field3d60=normalizePetzAngle((facing-32)|0);s.field3d64=normalizePetzAngle((facing+32)|0);}
   const px=translated.field0,py=translated.field4;out.field0=px;out.field4=py;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);return out;
 }
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x3d0)return aim(actor);if(slot===0x3e0)return point(actor,...args);}return call('invokeUnknownNativePetSleepTogetherGeometryVirtual',actor,table,slot,...args);}
 return{invoke,aim,point};
}
