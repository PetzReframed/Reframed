import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {randomSample} from './goal-selection.js';
//State51/table5be198,50adb0..50b14c. The captured CRT random function is
//retained across shell callbacks; the owner argument becomes playback status.
export function createNativePetStateCatMoment(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native cat-moment state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native cat-moment state requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(a,t,s,...args){if(world.invokeNativeCatMomentStateVirtual!==undefined)return call('invokeNativeCatMomentStateVirtual',a,t,s,...args);if(known(t)){if(s===0xc4)return createNativeFramePointVirtuals(world).invoke(a,t,s,...args);if([0x600,0x3ac].includes(s))return createNativePetAreaExit(world).invoke(a,a,t,s,...args);if([0x4a0,0x3b0].includes(s))return createNativePetStateVirtuals(world).invoke(a,t,s,...args);if(s===0x4e8)return createNativePetActionViewport(world).adjust(a);if(s===0x8b8)return createNativePetActionMapping(world).invoke(a,t,s,...args);}return call('invokeUnknownNativeCatMomentStateVirtual',a,t,s,...args);}
 function* executeTask(owner,enter,exit){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),rng=world.nextRandom,s=actor.execution,v=(slot,...args)=>child(actor,s.field0,slot,...args),shell=()=>call('getShell'),sample=()=>randomSample(()=>{if(typeof rng!=='function')throw Error('Native cat-moment state requires nextRandom.');return rng.call(world);})>>2;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatMomentStateStackBytes',4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native cat-moment state requires shared actor and4-byte owner argument.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),status=views.record(0,4);heap.writePointer(raw,0,owner);const controls=createNativeFudgerControls(actor,world),finish=()=>heap.releaseStackStorage(raw);
  const advance=function*(){const manager=s.field3d50,table=manager.field0;if(world.invokeNativeCatMomentStateManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCatMomentStateManagerVirtual',manager,table,0x5c,3));if(world.callNativePetManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,3));if(table?.address!==0x5bf1ec)return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeCatMomentStateManagerVirtual',manager,table,0x5c,3));manager.field14[0].field74=3;if(manager.field0?.address===0x5bf1ec)return yield* createNativePettingCleanup(actor,world).updateGoalsTask(manager);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeCatMomentStateManagerVirtual',manager,manager.field0,0x14));};
  try{
   if(low(enter)){
    s.field4b68=0;s.flag4b6c=0;s.flag3ea0=1;s.field3e8c=0;s.field3e90=1;s.field3e94=sample()%3+1;
    let rect=shell().field2ac,width=(rect.right-rect.left)|0;if(width===0)width=1;const x=sample();s.field4b78=(shell().field2ac.left+x%width)|0;
    rect=shell().field2ac;let height=(rect.bottom-rect.top)|0;if(height===0)height=1;const y=sample();s.field4b7c=(shell().field2ac.top+y%height)|0;
    const dx=sample(),capturedY=s.field4b7c;s.field4b80=(s.field4b78+dx%90)|0;const dy=sample();s.field4b84=(capturedY+dy%90)|0;if(s.field4b78===s.field4b80)s.field4b80=(s.field4b80+1)|0;if(capturedY===s.field4b84)s.field4b84=(s.field4b84+1)|0;
   }
   if(low(exit)){v(0x600);controls.setAimTarget(0x578,0);createNativeFudgerSetup(actor,world).resetStackFudger(0x578);v(0x3ac);finish();return;}
   if(low(v(0x4a0,status))){finish();return;}
   if(low(v(0x4e8))){yield* advance();finish();return;}
   const counter=s.field3e8c;
   if(counter===0){
    s.field4b68=(s.field4b68+1)|0;s.field3e8c=sample()%40+9;
    if(sample()%100<75){let width=(s.field4b80-s.field4b78)|0;if(width===0)width=1;const x=sample();s.field3cc4=(s.field4b78+x%width)|0;let height=(s.field4b84-s.field4b7c)|0;if(height===0)height=1;const y=sample();s.field3cc8=(s.field4b7c+y%height)|0;v(0x3ac);controls.setAimRate(0x408,2500);controls.setAimRate(0x4c0,2500);const point=createNativeHeapRecordViews(heap,heap.owner(actor)).record(heap.bytes(actor).byteOffset-heap.bytes(heap.owner(actor)).byteOffset+0x3cc4,8);Object.defineProperties(point,{x:{get:()=>point.field0,set:value=>{point.field0=value;}},y:{get:()=>point.field4,set:value=>{point.field4=value;}}});v(0xc4,point,0);}else v(0x3b0);
    if(sample()%100<70){controls.setAimRate(0x578,2000);controls.setAimTarget(0x578,sample()%20-10);}
    if(s.field4b68>5&&sample()%100<40)s.field3e90=s.field3e90===2?27:2;
   }else s.field3e8c=(counter-1)|0;
   if((status.field0&1)!==0){if(low(s.flag4b6c)){yield* advance();finish();return;}const count=s.field4b68;if(count>s.field3e94){const threshold=count<5?25:90;if(sample()%100<threshold)s.flag4b6c=1;}const flag=s.flag4b6c,table=s.field0;child(actor,table,0x8b8,flag===1?1:s.field3e90);v(0x4a0,status);}
   finish();
  }catch(e){if(Number.isInteger(e?.nativeCode))finish();throw e;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,child};
}
