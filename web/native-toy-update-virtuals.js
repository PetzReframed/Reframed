import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
const nil=value=>value===null||value===0;
const midpoint=(a,b)=>{const value=(a+b)|0;return ((value-(value>>31))|0)>>1;};
// The four original starter toys share these inherited Alpo methods.
// Only constructor-owned table identities enter these bodies.
export function createNativeToyUpdateVirtuals(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native toy update requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native toy update requires synchronous ${name}.`);return result;};
 function virtual(actor,table,slot,...args){
  if(nativeAdoptionBallKind(table)||nativeStarterToyKind(table)){
   const s=actor.execution,views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor);
   if(slot===0x28)return views.record(0x140,16);
   if(slot===0x34){const out=args[0],x=midpoint(s.field148,s.field140),y=midpoint(s.field144,s.field14c);out.field0=x;out.field4=y;return out;}
   if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
   if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
   if(slot===0x21c)return s.field3c38;
   if(slot===0x228){const r=views.record(0x3bb0,16);return r.field0||r.field8||r.field4||r.fieldc?r:virtual(actor,s.field0,0x28);}
   if(slot===0x1d0)return !nil(virtual(actor,s.field0,0x21c))&&nil(s.field3c48)?1:0;
   if(slot===0x1d4)return nil(virtual(actor,s.field0,0x21c))&&!nil(s.field3c48)?1:0;
   if(slot===0x1d8)return s.flag3b9c;
   if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  }
  return call('invokeUnknownNativeToyUpdateVirtual',actor,table,slot,...args);
 }
 return virtual;
}
