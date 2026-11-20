import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {normalizePetzAngle} from './motion.js';
import {createNativeScriptSpriteClone} from './native-script-sprite-clone.js';
import {NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES} from './native-script-sprite-construction.js';

// Complete Pet+55c5294a0..5297fe, target history581690..5816e6 and
// projection4b77c0..4b77f6. Prediction saves/restores the native frame state
// through the original ScriptSprite clone and owned deletion.
export function createNativePetPickupApproach(world){
 const fail=name=>{throw Error(`Native pickup approach requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const nil=value=>value===null||value===0;
 function history(out,target,index){
  const s=target.execution;
  if(s.field3ba4>index){
   const bytes=nativeRuntimeMemoryFor(target).bytes(s.field3ba0,(index<<4),16),d=new DataView(bytes.buffer,bytes.byteOffset,16);
   const x=(d.getInt32(8,true)+d.getInt32(0,true))|0,top=d.getInt32(4,true),y=(d.getInt32(12,true)+top)|0;
   out.field0=((x-(x>>31))|0)>>1;out.field4=((y-(y>>31))|0)>>1;
  }else{
   const p=createNativeFramePointVirtuals(world).invoke(target,s.field0,0x34);
   out.field0=p.x;out.field4=p.y;
  }
  return out;
 }
 function project(out,distance,x,y,previousX,previousY){
  const px=(x+Math.imul((x-previousX)|0,distance))|0,py=(y+Math.imul((y-previousY)|0,distance))|0;
  out.field0=px;out.field4=py;return out;
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePetPickupApproachVirtual!==undefined)return call('invokeNativePetPickupApproachVirtual',actor,table,slot,...args);
  if(!known(table))return call('invokeUnknownNativePetPickupApproachVirtual',actor,table,slot,...args);
  if(slot===0x55c)return approach(actor);
  if(slot===0x97c)return history(...args);
  if(slot===0x3dc)return project(...args);
  if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
  if([0x8b4,0x37c,0x374].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x84)return world.resetStack===undefined?createNativeStackReset(actor,world).resetStack(...args):call('resetStack',actor,...args);
  if(slot===0xf8){const p=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=p.x;args[0].field4=p.y;return args[0];}
  if(slot===0x7c)return world.captureFrameRequestState===undefined?createNativeScriptSpriteClone(world).clone(actor,...args):call('captureFrameRequestState',actor,...args);
  if(slot===0x80)return world.restoreFrameRequestState===undefined?createNativeScriptSpriteClone(world).restore(actor,...args):call('restoreFrameRequestState',actor,...args);
  return call('invokeUnknownNativePetPickupApproachVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 //47c970..47c993 and47c9a0..47c9d2 retain the live replacement after restore.
 function save(actor,flag){if(nil(actor.execution.field32ec))actor.execution.field32ec=child(actor,0x7c,flag);}
 function restore(actor){
  const s=actor.execution;if(nil(s.field32ec))return;child(actor,0x80,s.field32ec);
  const current=s.field32ec;if(nil(current))return;
  if(world.releaseFrameRequestState!==undefined)call('releaseFrameRequestState',actor,current,1);
  else{const table=current.execution?.field0??current.field0;
   if(table===NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.root)createNativeScriptSpriteClone(world).destroy(current,1);
   else call('invokeUnknownNativePickupSnapshotDestructor',current,table,0,1);
  }
  s.field32ec=null;
 }
 function shellField(shell,index){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,0x2ac+index*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return typeof shell.field2ac==='object'?shell.field2ac[['left','top','right','bottom'][index]]:shell[`field${(0x2ac+index*4).toString(16)}`];}
 const distance=(a,b)=>nativeRoundedPointDistance({x:a.field0,y:a.field4},{x:b.field0,y:b.field4});
 function approach(actor){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetPickupApproachStackBytes',actor,44);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==44)fail('shared actor and44 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution;
  function body(){
   if(s.field3d84<=0||s.field3d84>2){s.flag3da0=1;return false;}
   const frame=s.field302c;
   for(const id of [9,10,1])if(frame===child(actor,0x8b4,id))return false;
   const lead=frame===child(actor,0x8b4,5)?4:15,target=s.field3dd4,table=s.field0;
   let p=invoke(actor,table,0x97c,views.record(28,8),target,1);
   const oldY=p.field4,oldX=p.field0,nextTable=s.field0;
   p=invoke(actor,nextTable,0x97c,views.record(36,8),target,0);
   const nextY=p.field4,nextX=p.field0,projected=views.record(4,8),self=views.record(12,8),ball=views.record(20,8);
   invoke(actor,table,0x3dc,projected,lead,nextX,nextY,oldX,oldY);
   child(actor,0x318,self,actor);
   let angle=child(actor,0x37c,self,projected);if(angle===0x7fff)angle=0;
   const range=distance(projected,self);
   if(range<75){if(range<=s.field3c64){s.field3c64=range;s.flag3c60=1;}else if(s.flag3c60!==0){s.flag3da0=1;return false;}}
   const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals'),x=projected.field0;
   if(x>=shellField(shell,0)&&x<shellField(shell,2)&&projected.field4>=shellField(shell,1)&&projected.field4<shellField(shell,3)){
    const delta=Math.abs(normalizePetzAngle((child(actor,0x374,actor)-angle)|0));
    if(delta<32&&range<75){
     s.flag4b6c=1;save(actor,0);child(actor,0x84,1,5);
     const action=child(actor,0x8b4,1);
     if(world.pushNativePickupApproachTransition===undefined)createNativeActionTransitions(actor,world).pushTransitionToAction(action);else call('pushNativePickupApproachTransition',actor,action);
     const pop=()=>world.popNativePickupApproachScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativePickupApproachScript',actor);
     while(!(pop()&1)){}
     child(actor,0xf8,ball,s.field3cb0);
     const remaining=distance(ball,projected);restore(actor);
     if(remaining<30){const px=projected.field0,py=projected.field4;s.field3cc4=px;s.flag3d88=1;s.field3cc8=py;return true;}
     if(remaining<=s.field3c68){s.field3c68=remaining;return false;}
     s.flag3da0=1;return false;
    }
   }
   if(s.flag4b6c!==0)s.flag3da0=1;
   return false;
  }
  let result;try{result=body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);return result;
 }
 return{approach,history,project,save,restore,invoke};
}
