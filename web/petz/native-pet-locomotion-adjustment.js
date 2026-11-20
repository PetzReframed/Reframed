import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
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
  if(known(table)){if(slot===0x560)return futurePoint(actor,...args);if(slot===0x554)return jumpFrames(...args);if(slot===0x558)return catchToy(actor,...args);}
  if(known(table)&&[0x97c,0x3dc].includes(slot))return createNativePetPickupApproach(world).invoke(actor,table,slot,...args);
  if(known(table)&&slot===0x18c)return actor.execution[`field${(0x3ac4+args[0]*4).toString(16)}`];
  if(known(table)&&slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
  if(known(table)&&[0x318,0x37c,0x72c,0x8b4,0x2b8,0x374].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
  return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
 }
 // 529800 GetMyLocomoteFuturePt(out, n): +3d90/+3d94 advanced n steps of their difference from +3d98/+3d9c.
 function futurePoint(actor,out,n){const s=actor.execution,x=s.field3d90,y=s.field3d94;out.field0=(Math.imul((x-s.field3d98)|0,n)+x)|0;out.field4=(Math.imul((y-s.field3d9c)|0,n)+y)|0;return out;}
 // 529150 GetNumFramesInJumpOrSkid: jump table 52918c over actions 0x31..0x3d.
 function jumpFrames(action){return action===0x31?15:action===0x33||action===0x3c?9:action===0x3b?7:action===0x3d?8:10;}
 // 5291c0 ComputeCatchToyStuff(from, to, action*, catch point*, requested action), RET 0x1c.
 // The distance is fsqrt of the int32 squared sum, rounded half up through ftol 594300.
 function catchToy(actor,fromX,fromY,toX,toY,action,catchPoint,requested){
  const s=actor.execution,v=(slot,...a)=>invoke(actor,s.field0,slot,...a),own={};v(0x318,own,actor);
  const to={field0:toX,field4:toY};let angle=v(0x37c,own,to);if(angle===0x7fff)angle=0;
  const dy=(toY-fromY)|0,dx=(toX-fromX)|0,root=Math.sqrt((Math.imul(dy,dy)+Math.imul(dx,dx))|0);let distance;
  if(Number.isNaN(root))distance=-0x80000000;else if(root>0){const t=Math.trunc(root);distance=root-t<0.5?t:t+1;}else distance=0;
  const live=s.field302c,young=v(0x72c,actor,8)<=0x19,run=young?10:9;
  if(Math.abs(angle)>0x60&&toY<fromY&&distance<400&&live===v(0x8b4,run)){
   if(requested!==0)action.field0=requested;
   else{
    if(v(0x72c,actor,8)<5&&(Number(v(0x2b8,50))&255)!==0)return false;
    if(young){const t=s.field0;if((Number(invoke(actor,t,0x2b8,invoke(actor,t,0x410,5,100,50)))&255)!==0)return false;}
    if(call('getShlGlobals').field30===0)action.field0=0x3c;
    else{const t=s.field0,hit=(Number(invoke(actor,t,0x2b8,invoke(actor,t,0x410,5,0,100)))&255)!==0;
     if(young)action.field0=0x3c+Number(hit);else if(hit)action.field0=(randomSample(()=>call('nextRandom'))>>2)%2===0?0x33:0x34;else action.field0=0x32;}
   }
  }else{
   const turn=normalizePetzAngle((v(0x374,actor)-angle)|0);if(Math.abs(turn)>=0x20)return false;
   if(live!==v(0x8b4,run))return false;
   let chosen=requested;if(chosen===0)chosen=v(0x72c,actor,8)>0x19&&call('getShlGlobals').field30!==0?0x31:0x3b;
   if(distance>=Math.imul(v(0x554,chosen),10))return false;
   action.field0=chosen;
  }
  catchPoint.field0=toX;catchPoint.field4=toY;return true;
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
 return {adjust,invoke,futurePoint,jumpFrames,catchToy};
}
