import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
import {createNativePetState} from './native-pet-state.js';
// Plan74 runAround/table5beee8. Complete565cf0..5660ba; byte map5660dc routes
// phases0..14 into the seven-entry table5660bc. +28==36 runs around the Shell
// view (utility sprite parked below it); otherwise Area+b0(4) supplies the
// rectangle. 490a00 picks one of two values, 490bc0 is rand2(lo,hi).
export function createNativePlanRunAround(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runAround plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runAround plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;},either=(a,b)=>draw()%2===0?a:b;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(value,offset){const heap=nativeRuntimeMemoryFor(value);if(heap){const b=heap.bytes(value,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof value.field2ac==='object')return value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]|0;return value['field'+offset.toString(16)]|0;}
 // Pet+6c0 4f4a30 look; utility sprite+38 is the Alpo draw point.
 function route(a,t,slot,args){if(slot===0x38&&!known(t))return{value:createNativePetStateVirtuals(world).target(a,slot,...args)};if(!known(t))return null;if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};return null;}
 // Pet+6d4 4f4ce0 and +6d8 4f4dc0 differ only in the cat/dog action selector (+8c0/+8c4).
 // Store flag +4b88, reset +84(0,5), clear +4b30, retarget +4b10/+4b20, select action, enter state1.
 function* actionTask(a,slot,action,flag,first,second){
  const s=a.execution,links=createNativeReferenceLink(world);s.flag4b88=Number(flag)&255;owner(a,s.field0,0x84,0,5);s.field4b30=0;
  links.assign(s.field4b10,first===0?null:first);links.assign(s.field4b20,second===0?null:second);
  createNativePetStateLedgeEntry(world).invoke(a,s.field0,slot===0x6d4?0x8c0:0x8c4,action);return yield* createNativePetState(a,world).newStateTask(1);
 }
 function owner(a,t,slot,...args){if(world.invokeNativeRunAroundPlanVirtual!==undefined)return call('invokeNativeRunAroundPlanVirtual',a,t,slot,...args);if(known(t)&&(slot===0x6d4||slot===0x6d8))return runNativeSynchronousTask(actionTask(a,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeRunAroundPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRunAroundPlanVirtual',a,t,slot,...args));if(known(t)&&(slot===0x6d4||slot===0x6d8))return yield* actionTask(a,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function region(index){const area=world.global66a820,table=area.field0;return world.invokeNativeRunAroundWorldVirtual===undefined?createNativeAreaPermissions(world).invoke(area,table,0xb0,index):call('invokeNativeRunAroundWorldVirtual',area,table,0xb0,index);}
 function count(r){const modifier=r.field2c;return nil(modifier)?r.field4:createNativeAreaPermissions(world).modifier(modifier,modifier.field0,8,r.field30);}
 function rectangle(r,index){
  const modifier=r.field2c;if(!nil(modifier))return createNativeAreaPermissions(world).modifier(modifier,modifier.field0,0x10,r.field30);
  const storage=r.field0,heap=nativeRuntimeMemoryFor(storage);if(!heap)throw Error('Native runAround plan requires actual Region rectangle backing.');
  const b=heap.bytes(storage,Math.imul(index,16),16),d=new DataView(b.buffer,b.byteOffset,16);return{field0:d.getInt32(0,true),field4:d.getInt32(4,true),field8:d.getInt32(8,true),fieldc:d.getInt32(12,true)};
 }
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeRunAroundPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeRunAroundPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  switch(phase>>>0<=14?phase:-1){
   case 0:{
    if(plan.field28===36){
     const view=shell();s.field4b78=shellField(view,0x2ac);s.field4b80=shellField(view,0x2b4);s.field4b7c=shellField(view,0x2b0);s.field4b84=shellField(view,0x2b8);
     const left=shellField(view,0x2ac),middle=(Math.trunc(((shellField(view,0x2b4)-left)|0)/2)+left)|0,helper=s.field4aec;
     owner(helper,helper.execution.field0,0x38,{},middle,(s.field4b84+1000)|0);
     const right=(s.field4b80-50)|0,leftInset=(s.field4b78+50)|0;s.field4b80=right;const bottom=s.field4b84;s.field4b78=leftInset;s.field4b7c=(bottom-50)|0;s.field4b84=(bottom-25)|0;
    }else{
     const r=region(4);if(count(r)<=0){yield* m(0x58);return;}
     const n=count(r),index=draw()%n,rect=rectangle(r,index);s.field4b78=rect.field0;s.field4b80=rect.field8;s.field4b7c=rect.field4;s.field4b84=rect.fieldc;
    }
    plan.field70=either(s.field4b78,s.field4b80);yield* m(0x68,plan,4);return;}
   case 4:{plan.field4c=0;v(0x740);s.flag3d72=1;s.field3d5c=(s.field3e04<<1)|0;s.field3d6c=2;plan.field70=plan.field70===s.field4b78?s.field4b80:s.field4b78;plan.field74=either(s.field4b7c,s.field4b84);
    const table=s.field0;yield* ownerTask(actor,table,0x6b4,plan.field70,plan.field74);break;}
   case 5:if(plan.field28===36)v(0x6c0,s.field4aec);break;
   case 6:
    if(plan.field28===36){if(plan.field3c<rand2(4,7)){yield* m(0x68,plan,4);return;}if(v(0x18c,1)===1&&draw()%100<50){yield* m(0x68,plan,12);return;}}
    else if(plan.field3c<15||draw()%100<50){yield* m(0x68,plan,4);return;}
    break;
   case 8:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   case 12:{const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6d8,125,1,first,second);break;}
   case 14:yield* m(0x68,plan,8);return;
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
