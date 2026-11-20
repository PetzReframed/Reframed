import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
// State2/table5be108: StateMaltoscript504e10..50514a.
export function createNativePetStateMaltoScript(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native malto-script state requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native malto-script state requires synchronous ${name}.`);return r;};
 const low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(actor,table,slot,...args){if(world.invokeNativeMaltoScriptStateVirtual!==undefined)return call('invokeNativeMaltoScriptStateVirtual',actor,table,slot,...args);if(known(table)&&slot===0x388)return actor.execution.field1d8;if(slot===0x4e8)return createNativePetActionViewport(world).adjust(actor);if(slot===0x3b0||slot===0x410)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);return createNativePetState13(world).invoke(actor,table,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMaltoScriptStateStackBytes',actor,20);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native malto-script state requires shared actor and20 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);heap.writePointer(raw,16,input);for(const at of[0,4,8,12])views.pointers.add(at);const ref=views.record(0,16),result=views.record(16,4),links=createNativeReferenceLink(world),s=actor.execution,v=(slot,...args)=>child(actor,s.field0,slot,...args);let retained=false;
  const manager=status=>{const m=s.field3d50;return createNativePlanCatMoment(world).managerVirtualTask(actor,m,m.field0,0x5c,status);},retire=()=>{const next=ref.field4;retained=false;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref)links.detach(ref);};
  function* body(){
   if(low(enter)){s.flag3ea0=s.flag4b88;s.flag4b6c=0;s.flag490d=0;s.field4b68=0;ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;retained=true;links.assign(ref,s.field4b2c);links.assign(s.field3cd0,ref.fieldc);retire();const first=s.field3e78;s.field4b30=s.field4b2c.execution.field4b30===first?s.field3e7c:first;const action=s.field4b30;if(action!==0)v(0x8b8,action);}
   if(low(exit)){v(0x600);if(!nil(s.field3cdc)){const r=s.field3cd0;if(r.field4!==r)links.detach(r);r.fieldc=null;}createNativeFudgerControls(actor,world).setDriftTarget(0x1e0,0);return;}
   v(0x4e8);const peer=s.field4b2c,other=child(peer,peer.execution.field0,0x388);
   if(!low(s.flag4b6c)){const own=v(0x388);s.flag4b6c=Number(own===1&&other===2||own===2&&other===1);if(!low(s.flag4b6c)){s.field4b68=(s.field4b68+1)|0;if(s.field4b68>140){(yield* resolveNativeTaskResultTask(manager(4)));return;}}}
   if(low(s.flag4b6c)&&!low(s.flag490d)&&other!==1&&other!==2){(yield* resolveNativeTaskResultTask(manager(4)));return;}
   if(low(v(0x4a0,result)))return;
   if(s.field3068&(1<<5)){const current=world.global66a338;if(s.field4b2c===current)v(0x3b0);else{let angle=v(0x374,actor);if(angle<0)angle=(-angle)|0;v(0xdc,1,s.field4b2c,Number(angle>96),2500,0);}}
   if(s.field3068&(1<<17)){for(const[index,first,last]of[[1,3,6],[2,1,4]]){const amount=v(0x410,15,first,last),trait=nativePetzInfoTraits(s.field4b64.field9b0.field0)[index];createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x14,amount);}const stamp=call('nextUnixTime',null);s.field4b64.field38=stamp;}
   if(result.field0&1){const peer=s.field4b2c,machine=peer.stateMachine,table=machine.field0,state=isNativeBreedStateVtable(table)||[0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address)?machine.field4:call('invokeNativeStateMachineVirtual',peer,machine,8);if(state===2)s.field4b2c.execution.flag490d=1;(yield* resolveNativeTaskResultTask(manager(3)));}
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,child};
}
