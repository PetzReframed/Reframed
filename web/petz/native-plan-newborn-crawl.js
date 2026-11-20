import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// Plan59 newbornCrawl/table5bedf8. Complete5614a0..56190b; byte map561930
// routes phases0..20 into the nine-entry table56190c. Status0 resets the +1e0
// fudger, aims +4b8c at the mother (+4902 matched against pet+3694 WORDs in
// 66a85c) and rolls phase8/4. Crawls use actions 0x22/0x21/0x20 through +6e0.
export function createNativePlanNewbornCrawl(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native newbornCrawl plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native newbornCrawl plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(value,offset){const heap=nativeRuntimeMemoryFor(value);if(heap){const b=heap.bytes(value,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof value.field2ac==='object')return value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]|0;return value['field'+offset.toString(16)]|0;}
 function mother(actor){
  const count=world.global66a860;if(!Number.isInteger(count))throw Error('Native newbornCrawl plan requires pet registry count66a860.');
  const id=actor.execution.field4902&65535,storage=world.global66a85c,rows=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage;
  for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===id)return rows[i];
  return null;
 }
 function floor(point){const area=world.global66a820,table=area.field0;return world.invokeNativeNewbornCrawlAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,table,point):call('invokeNativeNewbornCrawlAreaVirtual',area,table,0xbc,point);}
 function owner(a,t,slot,...args){if(world.invokeNativeNewbornCrawlPlanVirtual!==undefined)return call('invokeNativeNewbornCrawlPlanVirtual',a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeNewbornCrawlPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNewbornCrawlPlanVirtual',a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,fudgers=createNativeFudgerControls(actor,world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeNewbornCrawlPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeNewbornCrawlPlanManagerVirtual',receiver,t,slot,...args));};
  function* crawl(action){plan.field58=(plan.field58+1)|0;yield* ownerTask(actor,s.field0,0x6e0,action,0,plan.field14,plan.field24,1);}
  if(plan.field34===0){
   s.flag214=0;fudgers.setAimRate(0x1e0,1);plan.field34=1;plan.field58=0;
   s.field4b8c=normalizePetzAngle(v(0x31c,actor,mother(actor)));
   if(roll()<40){yield* m(0x68,plan,8);return;}
   if(roll()<50){yield* m(0x68,plan,4);return;}
  }
  const phase=plan.field38,handler=phase>>>0<=20?({0:0,2:1,4:2,6:3,8:4,10:5,16:6,20:7})[phase]??8:8;
  switch(handler){
   case 0:v(0x374,actor);fudgers.setFudgerNow(0x1e0,normalizePetzAngle((v(0x374,actor)+2)|0));yield* crawl(0x22);break;
   case 1:if(roll()<75&&plan.field58<=10){yield* m(0x68,plan,0);return;}yield* m(0x68,plan,16);return;
   case 2:v(0x374,actor);fudgers.setFudgerNow(0x1e0,normalizePetzAngle((v(0x374,actor)-2)|0));yield* crawl(0x21);break;
   case 3:if(roll()<75&&plan.field58<=10){yield* m(0x68,plan,4);return;}yield* m(0x68,plan,16);return;
   case 4:{
    const angle=v(0x374,actor),point=v(0x318,{},actor),x=point.field0,y=point.field4,width=Math.imul(s.field3e04,2);let room;
    if(angle>=-32&&angle<32)room=y<((shellField(shell(),0x2b8)-width)|0);
    else if(angle>=32&&angle<96)room=x>((shellField(shell(),0x2ac)+width)|0);
    else if(angle>=-96&&angle<-32)room=x<((shellField(shell(),0x2b4)-width)|0);
    else{const view=shell();room=y<((floor({field0:shellField(view,0x2ac),field4:shellField(view,0x2b0)})+Math.imul(s.field3e04,2))|0);}
    if(!room){yield* m(0x68,plan,20);return;}
    yield* crawl(0x20);break;
   }
   case 5:if(roll()<75&&plan.field58<=4){yield* m(0x68,plan,8);return;}yield* m(0x68,plan,20);return;
   case 6:{fudgers.setDriftTarget(0x1e0,0);s.flag214=1;const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   case 7:fudgers.setDriftTarget(0x1e0,0);s.flag214=1;yield* m(0x58);return;
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
