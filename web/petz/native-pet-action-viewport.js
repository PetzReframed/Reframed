import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
//841bytes SHA256 e33d49baa61ab890ad641f0f6b93b35f1016b673c8864bff45ed4781c5a2d44b.
//50b6b0..50b9f9. Shared scratch and shell reads follow source order.
export function createNativePetActionViewport(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native action viewport requires ${n}.`);const v=world[n](...a);if(v?.then)throw Error(`Native action viewport requires synchronous ${n}.`);return v;};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePetActionViewportVirtual!==undefined)return call('invokeNativePetActionViewportVirtual',actor,table,slot,...args);
  if(!isNativeBreedVtable(table)&&![0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
  if(slot===0x488)return createNativePetTrickSelection(actor,world).youngAge();
  if(slot===0x3bc){const controls=createNativeFudgerControls(actor,world);controls.setAimTarget(0x6e8,100);controls.setAimTarget(0x630,100);return;}
  if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0xac)return createNativeStoredActions(actor,world).pushStoredAction(...args);
  if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
  if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
  return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
 }
 function adjust(actor){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native action viewport requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(0x30)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,rect=views.record(0x20,16),point=views.record(0x10,8),target=views.record(8,8),hold=views.record(0,8);
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args);
  const screen=()=>call('getShell');
  const cell=(owner,i)=>{const memory=nativeRuntimeMemoryFor(owner);if(memory){const b=memory.bytes(owner,0x2ac+i*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return typeof owner.field2ac==='object'?owner.field2ac[['left','top','right','bottom'][i]]:owner[`field${(0x2ac+i*4).toString(16)}`];};
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  try{
  v(0x328,rect,actor);
  if(((rect.field8-rect.field0)|0)>20){rect.field0=(rect.field0+10)|0;rect.field8=(rect.field8-10)|0;}
  if(((rect.fieldc-rect.field4)|0)>20){rect.field4=(rect.field4+10)|0;rect.fieldc=(rect.fieldc-10)|0;}
  const window=screen();
  if(rect.field0<cell(window,2)&&rect.field4<cell(window,3)&&rect.field8>cell(window,0)&&rect.fieldc>cell(window,1))return finish(false);
  if(s.flag4b6c!==0)return finish(false);
  const table=s.field0;s.flag4b6c=1;invoke(actor,table,0x318,point,actor);target.field0=point.field0;target.field4=point.field4;
  let shell=screen();
  if(rect.field8<cell(shell,0))target.field0=(cell(screen(),0)+s.field3e04)|0;
  else{shell=screen();if(rect.field0>cell(shell,2))target.field0=(cell(screen(),2)-s.field3e04)|0;}
  shell=screen();
  if(rect.fieldc<cell(shell,1))target.field4=(cell(screen(),1)+s.field3e04)|0;
  else{shell=screen();if(rect.field4>cell(shell,3))target.field4=(cell(screen(),3)-s.field3e04)|0;}
  let angle=v(0x37c,point,target);if(angle===32767)angle=0;s.field31f8=angle;
  v(0x84,2,5);v(0xbc);
  if(v(0x18c,1)===1&&(Number(v(0x310))&255)){
   v(0x34,hold);v(0x3bc);
   const half=n=>((n-(n>>31))|0)>>1;
   shell=screen();
   if(((rect.field8-10)|0)<cell(shell,0))hold.field0=(hold.field0-half(s.field3e04))|0;
   else{shell=screen();if(((rect.field0+10)|0)>cell(shell,2)){const amount=half(s.field3e04);hold.field0=(hold.field0+amount)|0;hold.field4=(hold.field4+amount)|0;}}
   shell=screen();
   if(((rect.fieldc-10)|0)<cell(shell,1)){const amount=half(s.field3e08);hold.field0=(hold.field0-amount)|0;hold.field4=(hold.field4-amount)|0;}
   else{shell=screen();if(((rect.field4+10)|0)>cell(shell,3)){const amount=half(s.field3e08);hold.field0=(hold.field0+amount)|0;hold.field4=(hold.field4+amount)|0;}}
   const y=hold.field4,x=hold.field0,result=v(0x38,views.record(0x18,8),x,y);point.field0=result.field0;const actionTable=s.field0;point.field4=result.field4;invoke(actor,actionTable,0xac,188,-1,0);
  }else{const table=s.field0,choice=(Number(invoke(actor,table,0x488))&255)?19:20;invoke(actor,table,0x8b8,choice);}
  return finish(true);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{adjust,invoke};
}
