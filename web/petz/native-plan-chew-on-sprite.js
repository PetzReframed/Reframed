import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan16 chewOnSprite/table5beb28. Complete556850..556e70; ten targets556e74
// and byte map556ea0 for phases0..22. The first local holds the saved plan ID;
// the next two receive the +318 point. 490bc0 is rand2(lo,hi): no draw when
// hi<=lo, otherwise (rand>>2)%(hi-lo+1)+lo.
export function createNativePlanChewOnSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native chewOnSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native chewOnSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function shellField(owner,offset){
  const heap=nativeRuntimeMemoryFor(owner);
  if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(owner['field'+offset.toString(16)])|0;
 }
 // Pet+410 trait mapping; every other Pet slot reaches followSprite's chain.
 function owner(a,t,slot,...args){if(world.invokeNativeChewOnSpritePlanVirtual!==undefined)return call('invokeNativeChewOnSpritePlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x410)return createNativeTraitMapping(a,world).map(...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeChewOnSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeChewOnSpritePlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x410)return createNativeTraitMapping(a,world).map(...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 const phases=new Map([[0,0],[2,1],[4,2],[7,3],[8,4],[12,5],[16,6],[18,7],[20,8],[22,9]]);
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeChewOnSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeChewOnSpritePlanManagerVirtual',receiver,t,slot,...args));};
  // 556dc0/556e25: release the current goal's target to Empty, then complete.
  function* release(){const goal=yield* m(0xc),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){plan.field34=1;plan.fieldb4=0;plan.field58=0;}
  const phase=plan.field38;
  switch(phase>>>0<=22?phases.get(phase):undefined){
   case 0:{v(0x740);s.flag3d70=Number(draw()%100<25);const table=s.field0,y=rand2(shellField(shell(),0x2b0),shellField(shell(),0x2b8)),x=rand2(shellField(shell(),0x2ac),shellField(shell(),0x2b4));yield* ownerTask(actor,table,0x6b4,x,y);break;}
   case 1:{
    plan.field3c=0;const point=v(0x318,{},actor),px=point.field0,py=point.field4;
    const centre=(lo,hi)=>(Math.trunc(((shellField(shell(),hi)-shellField(shell(),lo))|0)/2)+shellField(shell(),lo))|0,cx=()=>centre(0x2ac,0x2b4),cy=()=>centre(0x2b0,0x2b8);
    if(px<=cx()&&py<=cy())plan.field50=-32;else if(px>=cx()&&py<=cy())plan.field50=32;else if(px<=cx()&&py>=cy())plan.field50=-64;else plan.field50=64;
    const heading=plan.field50;let delta=(v(0x374,actor)-heading)|0;if(delta<0)delta=(-delta)|0;
    if(delta<32){yield* m(0x68,plan,8);return;}
    plan.field50=rand2((heading-32)|0,(heading+32)|0);break;
   }
   case 2:{v(0x3ac);const heading=plan.field50,table=s.field0;yield* ownerTask(actor,table,0x65c,heading);break;}
   case 3:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,4);return;
   case 4:{
    if(plan.fieldb4!==0&&draw()%100>=10){yield* m(0x68,plan,16);return;}
    if(shell().field30!==0&&v(0x18c,1)===1){const chance=v(0x410,0,10,50);if(draw()%100<chance){plan.fieldb4=0xa0;plan.field5c=v(0xe8,3);if(s.field3310===plan.field5c){yield* m(0x68,plan,16);return;}plan.fieldb0=0x5a;break;}}
    if(shell().field30===0)plan.fieldb4=0x25c;
    else{const target=plan.field14,kind=owner(target,target.execution.field0,0x18c,7),limit=kind!==12?50:90;plan.fieldb4=0xa1+Number(draw()%100<limit);}
    plan.field5c=v(0xe8,20);if(s.field3310===plan.field5c){yield* m(0x68,plan,16);return;}plan.fieldb0=0x5c;break;
   }
   case 5:{plan.field4c=0;v(0x748);s.field3cc0=plan.field5c;const action=plan.fieldb0,target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6d0,target,action,0,0);break;}
   case 6:{plan.field4c=0;const second=plan.field24,first=plan.field14,table=s.field0,action=plan.fieldb4;yield* ownerTask(actor,table,0x6e0,action,0,first,second,0);break;}
   case 7:{
    if(plan.field3c<45){yield* m(0x68,plan,8);return;}
    const chance=v(0x410,0,75,25);if(draw()%100<chance){yield* m(0x68,plan,8);return;}
    const held=s.field3310;if(held!==v(0xe8,3))break;
    yield* release();return;
   }
   case 8:{v(0x748);const table=s.field0;s.field3cc0=v(0xe8,3);const target=plan.field14;yield* ownerTask(actor,table,0x6d0,target,0x5a,0,0);break;}
   case 9:yield* release();return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){const target=plan.field14;if(low(v(0x358,target))||!low(v(0x36c,plan.field14))){yield* m(0x58);return;}}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
