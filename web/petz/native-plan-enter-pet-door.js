import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativeDoorSelection} from './native-door-selection.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeReferenceLink} from './native-reference-link.js';
//57fe10..57fec8: DWORD products/sum wrap before unsigned conversion to x87.
export function nativeEnterDoorDistance(x,y,otherX,otherY){const dx=(x-otherX)|0,dy=(y-otherY)|0;return Math.floor(Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))>>>0)+0.5);}
//Plan26 EnterPetDoor559790..559c42,48 automatic bytes, no EH owners.
export function createNativePlanEnterPetDoor(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativePlanFollowSprite(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native enter-pet-door plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native enter-pet-door plan requires synchronous ${n}.`);return r;};
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeEnterPetDoorPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeEnterPetDoorPlanVirtual',a,t,slot,...args));if(known(t)){if(slot===0x2e8||slot===0x3c4)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x944)return nativeEnterDoorDistance(...args);if(slot===0x688){owner(a,a.execution.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(13);}}return yield* fallback.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 const manager=(a,m,t,slot,...args)=>world.invokeNativeEnterPetDoorPlanManagerVirtual===undefined?fallback.managerVirtual(a,m,t,slot,...args):call('invokeNativeEnterPetDoorPlanManagerVirtual',a,m,t,slot,...args);
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeEnterPetDoorPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeEnterPetDoorPlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeEnterPetDoorPlanStackBytes',48);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native enter-pet-door plan requires shared actor and48 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,status=plan.field34,id=plan.field4,links=createNativeReferenceLink(world),point=views.record(0,8);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const o=s.field3d50;return manager(actor,o,o.field0,slot,...args);},mTask=function*(slot,...args){const o=s.field3d50;return yield* managerTask(actor,o,o.field0,slot,...args);},door=()=>world.selectNativeDoor4b79f0===undefined?createNativeDoorSelection(world).select():call('selectNativeDoor4b79f0'),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
  const half=x=>((x-(x>>31))|0)>>1;
  function center(d){const e=d.execution??d,right=e.field3c70,left=e.field3c68,top=e.field3c6c,bottom=e.field3c74;return[half((right+left)|0),half((bottom+top)|0)];}
  function move(offset,x,y){const utility=s.field4aec,table=utility.execution.field0;owner(utility,table,0x38,views.record(offset,8),x,y);}
  function mood(){if(low(plan.flag6c)&&!low(s.flag4b88)){const table=s.field0;s.field3d80=22;owner(actor,table,0x3c4);}}
  function* locomoteTask(){const utility=s.field4aec,table=s.field0;(yield* ownerTask(actor,table,0x6b8,utility));}
  function* complete(){const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);(yield* mTask(0x54));}
  function* body(){
   if(status===0){plan.field34=1;plan.flag6c=Number(v(0x2e8,6)>50);const partnerId=s.field4900&65535;if(partnerId!==65535){const count=world.global66a860;let partner=null;if(count>0){const rows=heap.pointerWords(world.global66a85c);for(let i=0;i<count;i++){const candidate=rows[i];if(((candidate.execution??candidate).field3694&65535)===partnerId){partner=heap.pointerWords(world.global66a85c)[i];break;}}}links.assign(plan.field18,partner);if(low(v(0x26c,plan.field24)))s.flag4b88=1;else links.assign(plan.field18,empty());}}
   switch(plan.field38){
    case 0:{const selected=door();if(nil(selected)){(yield* mTask(0x58));return;}v(0x740);let[x,y]=center(selected);const paired=low(s.flag4b88);point.field0=x;point.field4=y;if(paired){const table=s.field0,relative=owner(actor,table,0x318,views.record(8,8),actor),dy=relative.field4,dx=relative.field0,distance=owner(actor,table,0x944,dx,dy,x,y);if(distance>=(s.field3e04<<2))s.flag3d72=1;}const shell=call('getShlGlobals');if(shell.field274===0){y=(point.field4+150)|0;x=(x+400)|0;}else{x=point.field0;y=(y+300)|0;}move(16,x,y);mood();s.field3d6c=2;(yield* locomoteTask());break;}
    case 1:{let[x,y]=center(door());point.field0=x;if(call('getShlGlobals').field274===0){x=(x+400)|0;y=(y+150)|0;}else{x=point.field0;y=(y+300)|0;}move(24,x,y);break;}
    case 4:{const selected=door();v(0x740);s.field3d68=32;const[x,y]=center(selected);point.field4=y;move(32,x,(y+50)|0);mood();s.field3d6c=2;s.flag3d7d=1;(yield* locomoteTask());break;}
    case 5:{const[x,y]=center(door()),utility=s.field4aec,table=utility.execution.field0;point.field4=y;owner(utility,table,0x38,views.record(40,8),x,(y+50)|0);break;}
    case 8:(yield* vTask(0x688));break;
    case 11:(yield* mTask(0x68,plan,16));return;
    case 12:(yield* complete());return;
    case 16:{const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,501,0,target,target,1));break;}
    case 20:(yield* mTask(0x58));return;
   }
   if(id!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
