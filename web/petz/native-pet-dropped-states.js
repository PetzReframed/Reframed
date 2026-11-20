import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetState10} from './native-pet-state10.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetBasketHelpers} from './native-pet-basket-helpers.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';

// The two states StateDropped (State 10) hands a released pet to:
// State 49 StateDroppedOntoLedge (descriptor 5bf324, execute 5240f0..52445f)
// and State 17 StateDroppedInBasket (descriptor 5bddec, execute 4f81a0..4f8739).
// Both script the pet onto its target, keep it there while the script runs and,
// when the script completes, give it the matching goal at priority 100: goal 5
// (BeOnLedge) on the ledge, goal 45 toward the basket in the basket.
export function createNativePetDroppedStates(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native dropped states require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native dropped states require synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const dropped=createNativePetState10(world),basketHelpers=createNativePetBasketHelpers(world);
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite'));
 function invoke(a,t,slot,...args){
  if(world.invokeNativeDroppedStatesVirtual!==undefined)return call('invokeNativeDroppedStatesVirtual',a,t,slot,...args);
  if(known(t)&&slot===0xc4)return createNativeFramePointVirtuals(world).invoke(a,t,slot,...args); //SetHeadTarget, a POINT as {x, y}
  if(known(t)&&slot===0x38)return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args); //AlpoSprite::SetDrawPoint 4a80a0: State 17 raises a type 2 or 3 pet 20 above the basket
  if(known(t)&&[0x4ac,0x4b0,0x4bc].includes(slot))return basketHelpers.invoke(a,t,slot,...args);
  if(!known(t)&&[0x248,0x24c,0x220].includes(slot))return basketHelpers.invoke(a,t,slot,...args);
  return dropped.invoke(a,t,slot,...args);
 }
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 function* managerTask(a,slot,...args){
  const m=a.execution.field3d50;
  if(world.invokeNativeDroppedStatesManagerVirtual!==undefined)return call('invokeNativeDroppedStatesManagerVirtual',a,m,m.field0,slot,...args);
  if(m.field0?.address===0x5bf1ec){
   if(slot===0xc)return createNativeGoalManagerQueries(world).invoke(m,m.field0,slot,...args);
   if(slot===0x24)return createNativePettingCleanup(a,world).deleteGoal(m,...args);
  }
  return call('callNativePetManagerVirtual',m,slot,...args);
 }
 // 47e620 IsCued(n): bit n of the script's trigger word +3068.
 const cued=(s,n)=>(s.field3068&(1<<n))!==0;
 // The rectangle moved so that the point `from` lands on (x, y); +328 then +2c.
 function moveRect(a,from,x,y){const r=v(a,0x328,{},a),dx=(x-from.field0)|0,dy=(y-from.field4)|0;v(a,0x2c,{field0:(r.field0+dx)|0,field4:(r.field4+dy)|0,field8:(r.field8+dx)|0,fieldc:(r.fieldc+dy)|0});}
 // On completion: flag the manager, retire a running copy of the goal at 100
 // (+24(0, 1)), then add the goal through GoalManager +10.
 function* completeTask(a,id,first,v28){
  const m=a.execution.field3d50;m.flag20=1;
  const current=yield* managerTask(a,0xc);
  if(current.field4===id&&(yield* managerTask(a,0xc)).field38===100)yield* managerTask(a,0x24,0,1);
  yield* dropped.addGoalTask(a,id,100,first,empty(),v28,-1,-1);
 }
 function cast(input){return known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);}
 // State 49, 5240f0. Entry turns the pet by its facing, takes ball 8's x and
 // the ledge top (+4968 +10) as the landing point (+3cc4/+3cc8), queues ball 4
 // there and plays 0x7d. Each update keeps ball 4 on that point while bit 1 is
 // cued, looks 1000 below the pet, and on completion adds goal 5 at 100.
 function* ledgeTask(input,enter,exit){
  const a=cast(input),s=a.execution,status={field0:0};
  if(low(enter)){
   createNativeFudgerControls(a,world).setFudgerNow(0x1e0,v(a,0x374,a)>=0?0x40:-0x40);
   const eight=v(a,0xf8,{},v(a,0xe8,8));s.field3cc4=eight.field0;s.field3cc8=s.field4968.field10;
   v(a,0x90,0x40000004,v(a,0xe8,4),s.field3cc4,s.field3cc8,0x40000063);
   v(a,0x8b8,0x7d);
  }
  if(low(exit))return;
  if(low(v(a,0x4a0,status)))return;
  if(cued(s,1))moveRect(a,v(a,0xf8,{},v(a,0xe8,4)),s.field3cc4,s.field3cc8);
  v(a,0xdc,0,0,0,0x9c4,0);
  const below=v(a,0x318,{},a);v(a,0xc4,{x:below.field0,y:(below.field4+1000)|0},0);
  if(status.field0&1)yield* completeTask(a,5,empty(),1);
 }
 // State 17, 4f81a0. Entry pauses (+3a0(10, 666)), stops turning, takes the
 // basket type (+4ac) into +3e84 and hands the pet to the basket's Host +14
 // with the cursor. Type 1 lands ball 27 on the basket's +24c point (action
 // 0x123); types 2 and 3 set the pet's draw point 20 above the basket, take a
 // mode in +3e88 from any pet already in it and land ball 15 on the basket's
 // +248 point (0x122, then 0x120). Other types return at once.
 function* basketTask(input,enter,exit){
  const a=cast(input),s=a.execution,status={field0:0};
  if(low(enter)){
   s.flag4b6c=0;s.field4b68=0;v(a,0x3a0,10,0x29a);
   createNativeFudgerControls(a,world).setFudgerNow(0x1e0,0);v(a,0x3ac);
   s.field3e84=v(a,0x4ac,s.field4b1c);
   const host=s.field4b1c.execution.field3430;basketHelpers.host(host,host.field0,0x14,a,cursor());
   const type=s.field3e84;let ball,action;
   if(type===1){
    s.field3e88=1;const p=v(s.field4b1c,0x24c,{});s.field3cc4=p.field0;s.field3cc8=p.field4;
    createNativeFudgerControls(a,world).setFudgerNow(0x20c8,100);ball=v(a,0xe8,27);action=0x123;
   }else if(type>1&&type<=3){
    const other=v(a,0x4b0,s.field4b1c);s.field3e88=other===null||other===0?1:(other.execution.field3e88===2?3:2);
    const p=v(a,0x318,{},s.field4b1c);p.field4=(p.field4-20)|0;v(a,0x38,{},p.field0,p.field4);
    const q=v(s.field4b1c,0x248,{});s.field3cc4=q.field0;s.field3cc8=q.field4;ball=v(a,0xe8,15);action=0x122;
   }else return;
   v(a,0x90,0x40000004,ball,s.field3cc4,s.field3cc8,0x40000063);v(a,0x8b8,action);
   if(s.field3e84!==1)v(a,0x8b8,0x120);
  }
  if(low(exit)){v(a,0x4bc,0);return;}
  if(s.field3e84!==1&&s.field4b68<=1){const p=v(a,0x318,{},a),q=v(a,0x318,{},s.field4b1c);v(a,0x38,{},q.field0,p.field4);}
  s.field4b68=(s.field4b68+1)|0;v(a,0x4bc,1);
  if(low(v(a,0x4a0,status)))return;
  if(cued(s,7)){v(s.field4b1c,0x220,0,a);s.flag4b6c=1;}
  if(low(s.flag4b6c)&&s.field3e84!==1){const q=v(s.field4b1c,0x248,{});moveRect(a,v(a,0xf8,{},v(a,0xe8,15)),q.field0,q.field4);}
  if(status.field0&1)yield* completeTask(a,45,s.field4b1c,0);
 }
 return{invoke,ledgeTask,basketTask,ledge:(...args)=>runNativeSynchronousTask(ledgeTask(...args)),basket:(...args)=>runNativeSynchronousTask(basketTask(...args))};
}
