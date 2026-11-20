import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from './native-alpo-physics-area.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetLocomotePointQuery} from './native-pet-locomote-point-query.js';
import {randomSample} from './goal-selection.js';
// Plan78/table5bef28, complete567440..567a7a (1594 bytes).
//5b16032a654cbf381a24fa45d1af9569785dd36b2ffa4768000d4626751613c0.
export function createNativePlanSharpenClaws(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native sharpen-claws plan requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native sharpen-claws plan requires synchronous ${name}.`);return r;},fallback=createNativePlanPickUpSprite(world),links=createNativeReferenceLink(world);
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* ownerTask(actor,table,slot,...args){
  if(world.invokeNativeSharpenClawsOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSharpenClawsOwnerVirtual',actor,table,slot,...args));
  if(known(table)){
   if(slot===0x74c)return createNativePetLocomotePointQuery(world).query(actor,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
   if(slot===0x8f8)return createNativePetStateBounceDock(world).invoke(actor,table,slot,...args);
   if(slot===0x8bc)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
  }
  if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  return yield* fallback.ownerVirtualTask(actor,table,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(actor,m,table,slot,...args){if(world.invokeNativeSharpenClawsManagerVirtual!==undefined)return call('invokeNativeSharpenClawsManagerVirtual',actor,m,table,slot,...args);return fallback.managerVirtual(actor,m,table,slot,...args);}
 function* managerTask(actor,m,table,slot,...args){if(world.invokeNativeSharpenClawsManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSharpenClawsManagerVirtual',actor,m,table,slot,...args));return yield* resolveNativeTaskResultTask(fallback.managerVirtualTask(actor,m,table,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native sharpen-claws plan requires shared actor.');
  //108 local bytes plus EH/return gap and the two overwritten caller arguments.
  const raw=heap.registerStackStorage(new Uint8Array(132)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,state=plan.field34,id=plan.field4;
  const point=views.record(4,8),angleA=views.record(124,4),angleB=views.record(128,4);heap.writePointer(raw,124,input);heap.writePointer(raw,128,plan);views.record(0,4).field0=id;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const current=s.field3d50;return manager(actor,current,current.field0,slot,...args);},mTask=function*(slot,...args){const current=s.field3d50;return yield* managerTask(actor,current,current.field0,slot,...args);},targetState=target=>target.execution??target;
  let active=null;
  const ref=offset=>{for(const n of[0,4,8,12])views.pointers.add(offset+n);return views.record(offset,16);};
  const retire=()=>{const value=active;active=null;links.destroy(value,0);};
  function ledge(target){const r=ref(28);r.field8=r;r.field4=r;r.fieldc=null;r.field0=NATIVE_LEDGE_REFERENCE_TABLE;active=r;if(!nil(target)){r.fieldc=target;links.link(r,target);}return r;}
  function* complete(){const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* mTask(0x54));}
  function* finish(){
   if(id!==plan.field4)return;
   if(plan.field38%4===1&&plan.field14!==s.field4aec){const r=ref(12);createNativePetStartupWorldReferences(world).caseReference(r);active=r;const blocked=plan.field14!==r.fieldc&&low(v(0x358,plan.field14));retire();if(blocked){(yield* mTask(0x58));return;}
    const rectangle=views.record(76,16);v(0x328,rectangle,plan.field14);if(rectangle.field0!==plan.fielda0||rectangle.field8!==plan.fielda8||rectangle.field4!==plan.fielda4){v(0x84,0,5);(yield* mTask(0x68,plan,0));return;}
   }
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
  }
  function* body(){
   if(state===0){plan.field34=1;plan.field58=0;}
   switch(plan.field38){
    case 0:{
     v(0x740);const utility=s.field4aec,target=plan.field14;
     if(target===utility){angleA.field0=100;angleB.field0=-100;const result=owner(utility,targetState(utility).field0,0x34,views.record(44,8));point.field0=result.field0;point.field4=(result.field4+50)|0;}
     else{
      const rectangle=v(0x328,views.record(92,16),target);plan.fielda0=rectangle.field0;plan.fielda8=rectangle.field8;plan.fielda4=rectangle.field4;plan.fieldac=rectangle.fieldc;
      const r=ledge(targetState(plan.field14).field3678);if(nil(r.fieldc)){(yield* mTask(0x58));retire();return;}
      const result=v(0x74c,8,0,point,angleA,angleB,r);plan.fieldbc=result;if(result===0){(yield* mTask(0x58));retire();return;}
      const bounds=views.record(60,16);v(0x328,bounds,plan.field14);point.field0=plan.fieldbc===6?(bounds.field0-s.field3e04)|0:(s.field3e04+bounds.field8)|0;point.field4=bounds.fieldc;retire();
     }
     s.field3d60=angleA.field0;s.field3d64=angleB.field0;s.flag3d70=Number((randomSample(()=>call('nextRandom'))>>2)%100<50);links.assign(s.field3dd8,plan.field14);(yield* vTask(0x6b4,point.field0,point.field4));break;
    }
    case 4:{
     let angle;const target=plan.field14;
     if(target===s.field4aec)angle=128;
     else{
      links.assign(s.field3b7c,target);s.field3b8c=nil(target)?-1:3;
      const relative=views.record(28,8);v(0x318,relative,plan.field14);const bounds=views.record(60,16);v(0x328,bounds,plan.field14);
      const live=plan.field14,type=owner(live,targetState(live).field0,0x18c,2),direction=plan.fieldbc;
      const x=type===23?(relative.field0+(direction===6?-10:10))|0:direction===6?bounds.field0:bounds.field8,y=(bounds.field4+20)|0;
      views.record(16,4).field0=y;angleA.field0=direction===6?-64:64;
      const captured=s.field0,modelBall=v(0xe8,6),pendingY=views.record(16,4).field0,pendingAngle=angleA.field0,action=v(0x8bc,75),foot=v(0xe8,4);
      owner(actor,captured,0x8f8,point,foot,action,-1,pendingAngle,x,pendingY,modelBall);
      const delta=(bounds.fieldc-point.field4-20)|0;if(delta>0)point.field4=(point.field4+delta)|0;
      const utility=s.field4aec;owner(utility,targetState(utility).field0,0x38,views.record(52,8),point.field0,point.field4);angle=angleA.field0;
     }
     v(0x744);const ball=v(0xe8,4),table=s.field0;s.field3cb0=ball;s.field3c80=angle;(yield* ownerTask(actor,table,0x654,s.field4aec,-1));break;
    }
    case 7:{const count=(plan.field58+1)|0;plan.field58=count;(yield* mTask(0x68,plan,count>2?12:4));return;}
    case 8:(yield* vTask(0x6e0,419,1,plan.field14,plan.field24,1));break;
    case 12:{const target=plan.field14;if(target!==s.field4aec){const table=s.field0,other=empty();owner(actor,table,0x790,21,target,other);}(yield* complete());return;}
   }
   (yield* finish());
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
