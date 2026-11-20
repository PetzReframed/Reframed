import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLocomotePointQuery} from './native-pet-locomote-point-query.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from './native-alpo-physics-area.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
import {createNativePetLedgeActions} from './native-pet-ledge-actions.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
// Plan18 climbWall/table5beb08. Complete5572f0..5575ff; direct nine-entry table
// 557600 for phases0..8. Status0 snapshots the Shell view into +90..+9c and
// picks mode 490a30(2,1,5). Phase0 passes an unlinked ledge reference (vtable
// 5b5a3c, null target) to Pet+74c; modes1/2/5 never read it.
export function createNativePlanClimbWall(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native climbWall plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native climbWall plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,choose=(a,b,c)=>[a,b,c][draw()%3];
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(value,offset){const heap=nativeRuntimeMemoryFor(value);if(heap){const b=heap.bytes(value,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof value.field2ac==='object')return value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]|0;return value['field'+offset.toString(16)]|0;}
 // Pet+74c 4f5e80 GetLocomoteToPoint.
 // Pet+52c 524690 utility point; Pet+530 524570 wall mode at the view edge.
 function route(a,t,slot,args){if(slot===0x38&&!known(t))return{value:createNativePetStateVirtuals(world).target(a,slot,...args)};if(!known(t))return null;if(slot===0x74c)return{value:createNativePetLocomotePointQuery(world).query(a,...args)};if(slot===0x52c)return{value:createNativePetLedgeActions(world).utilityPoint(a,...args)};if(slot===0x530)return{value:wallMode(a)};return null;}
 function wallMode(a){
  const s=a.execution,v=(slot,...args)=>owner(a,s.field0,slot,...args),point=v(0x318,{},a),x=point.field0;let mode,edge;
  if(x>shellField(shell(),0x2ac)&&x<((shellField(shell(),0x2ac)+(s.field3e04<<1))|0)&&Math.abs((64-v(0x374,a))|0)<50){mode=1;edge=shellField(shell(),0x2ac);}
  else if(x<shellField(shell(),0x2b4)&&x>((shellField(shell(),0x2b4)-(s.field3e04<<1))|0)&&Math.abs((-64-v(0x374,a))|0)<50){mode=2;edge=shellField(shell(),0x2b4);}
  else{edge=x;mode=5;}
  const y=(point.field4-draw()%100-150)|0,helper=s.field4aec;owner(helper,helper.execution.field0,0x38,{},edge,y);return mode;
 }
 // Pet+6a0 4f43e0 and +6a4 4f4420 enter state43 (ledge entry) on a wall mode.
 function* climbTask(a,slot,args){
  const s=a.execution;
  if(slot===0x6a0){s.field4958=owner(a,s.field0,0x530);s.flag4b88=1;}
  else{const [mode,flag]=args,reference={field0:NATIVE_LEDGE_REFERENCE_TABLE,fieldc:null};reference.field4=reference;reference.field8=reference;owner(a,s.field0,0x52c,reference,mode);s.flag4b88=Number(flag)&255;s.field4958=mode;}
  owner(a,s.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(43);
 }
 function owner(a,t,slot,...args){if(world.invokeNativeClimbWallPlanVirtual!==undefined)return call('invokeNativeClimbWallPlanVirtual',a,t,slot,...args);if(known(t)&&(slot===0x6a0||slot===0x6a4))return runNativeSynchronousTask(climbTask(a,slot,args));const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeClimbWallPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeClimbWallPlanVirtual',a,t,slot,...args));if(known(t)&&(slot===0x6a0||slot===0x6a4))return yield* climbTask(a,slot,args);const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeClimbWallPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeClimbWallPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0){
   plan.field34=1;const view=shell();plan.field90=shellField(view,0x2ac);plan.field98=shellField(view,0x2b4);plan.field94=shellField(view,0x2b0);plan.field9c=shellField(view,0x2b8);
   if(plan.field28===1){yield* m(0x68,plan,4);return;}
   plan.fieldbc=choose(2,1,5);
  }
  const phase=plan.field38;
  switch(phase>>>0<=8?phase:-1){
   case 0:{
    const point={field0:0,field4:0},angleA={field0:0},angleB={field0:0},reference={field0:NATIVE_LEDGE_REFERENCE_TABLE,fieldc:null};reference.field4=reference;reference.field8=reference;
    plan.fieldbc=v(0x74c,plan.fieldbc,1,point,angleA,angleB,reference);
    if(plan.fieldbc===0){yield* m(0x58);return;}
    v(0x740);s.field3d60=angleA.field0;s.field3d64=angleB.field0;s.flag3d70=Number(draw()%100<50);const table=s.field0;yield* ownerTask(actor,table,0x6b4,point.field0,point.field4);break;}
   case 4:{const table=s.field0;if(plan.field28===1)yield* ownerTask(actor,table,0x6a0);else yield* ownerTask(actor,table,0x6a4,plan.fieldbc,0);break;}
   case 8:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){const view=shell();if(plan.field90!==shellField(view,0x2ac)||plan.field94!==shellField(view,0x2b0)||plan.field98!==shellField(view,0x2b4)||plan.field9c!==shellField(view,0x2b8)){yield* m(0x58);return;}return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
