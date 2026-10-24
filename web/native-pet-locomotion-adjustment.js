import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
// Pet550528f60..529146. Nested97c/3dc/560/558/554 require their real
// captured-table dispatch. Each pass has separate target projection and start
// point outputs; the two previous coordinates stay on the native call stack
// through97c and belong to3dc's six arguments.
export function createNativePetLocomotionAdjustment(world){
 const fail=n=>{throw new Error(`Native pet locomotion adjustment requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n](...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function invoke(actor,table,slot,...args){
  if(slot===0x550&&known(table))return adjust(actor);
  if(world.invokeNativePetLocomotionAdjustmentVirtual!==undefined)return call('invokeNativePetLocomotionAdjustmentVirtual',actor,table,slot,...args);
  if(known(table)&&[0x97c,0x3dc].includes(slot))return createNativePetPickupApproach(world).invoke(actor,table,slot,...args);
  if(known(table)&&slot===0x18c)return actor.execution[`field${(0x3ac4+args[0]*4).toString(16)}`];
  return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
 }
 function field(shell,o){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof shell.field2ac==='object')return shell.field2ac[['left','top','right','bottom'][(o-0x2ac)/4]];return shell[`field${o.toString(16)}`];}
 function adjust(actor){
  const s=actor.execution,child=(slot,...a)=>invoke(actor,s.field0,slot,...a);
  if(s.field3e20<=0||s.field3d84!==2||child(0x18c,1)!==1)return false;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetLocomotionAdjustmentStackBytes',actor,0x54);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x54)fail('shared actor and 0x54 automatic bytes');
  const stack=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,stack),mode=views.record(0,4),point=views.record(12,8),saved=views.record(8,4);
  try{
   function pass(offset,distance){
    const target=s.field3dd4,captured=s.field0;
    let p=invoke(actor,captured,0x97c,views.record(offset,8),target,1);
    const y=p.field4,nextTable=s.field0,x=p.field0;
    p=invoke(actor,nextTable,0x97c,views.record(offset+8,8),target,0);
    const nextY=p.field4,nextX=p.field0;
    p=invoke(actor,captured,0x3dc,views.record(offset+16,8),distance,nextX,nextY,x,y);
    const targetX=p.field0,startTable=s.field0,targetY=p.field4;
    p=invoke(actor,startTable,0x560,views.record(offset+24,8),distance);
    const fromX=p.field0;saved.field0=p.field4;
    const shell=call('getShlGlobals');
    if(targetX<field(shell,0x2ac)||targetX>=field(shell,0x2b4)||targetY<field(shell,0x2b0)||targetY>=field(shell,0x2b8))return false;
    const lastMode=offset===20?0:mode.field0,intersectionTable=s.field0;
    return (Number(invoke(actor,intersectionTable,0x558,fromX,saved.field0,targetX,targetY,mode,point,lastMode))&255)!==0;
   }
   if(!pass(20,10))return false;
   const distance=child(0x554,mode.field0);
   if(!pass(52,distance))return false;
   const x=point.field0,next=mode.field0,y=point.field4;s.field3cc4=x;s.field3d8c=next;s.field3cc8=y;return true;
  }finally{heap.releaseStackStorage(stack);}
 }
 return {adjust,invoke};
}
