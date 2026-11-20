import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetState} from './native-pet-state.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
// Plan94 suckleSprite/table5bf028. Complete56b710..56bb4d; byte map56bb80 sends
// phases0..22 to eleven handlers at56bb50. A character reference temporary
// (5b63b4) is constructed on every entry and retired on every exit.
export function createNativePlanSuckleSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native suckleSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native suckleSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // Pet+304 56dd20 sprintf(66b488,"%d",n) returns the static buffer address;
 // +708 4f5570 retargets +4b10, resets with +84(0,5) and enters state67.
 // The target is the Milk Bottle (suckle filter: adjective 2 = 18): its +304 is
 // EdibleSprite GetToyDistFromPetMouth 4ed570, the bottle ball 3c68 to the pet's drink ball.
 function* route(a,t,slot,args){
  if(slot===0x304&&nativeStarterToyKind(t)==='milk')return{value:createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world)).distance(a,...args)};
  if(!known(t))return null;
  if(slot===0x304)return{value:0x66b488};
  if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};
  if(slot===0x424)return{value:createNativeScriptSpriteSelection(world).invoke(a,t,slot,...args)};
  if(slot===0x47c)return{value:createNativePetGoalPause(world).child(a,t,slot,...args)};
  if(slot===0x708){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,args[0]===0?null:args[0]);owner(a,s.field0,0x84,0,5);yield* createNativePetState(a,world).newStateTask(67);return{value:undefined};}
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeSuckleSpritePlanVirtual!==undefined)return call('invokeNativeSuckleSpritePlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(route(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSuckleSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSuckleSpritePlanVirtual',a,t,slot,...args));const r=yield* route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);
  if(!heap)throw Error('Native suckleSprite plan requires shared actor.');
  const s=actor.execution,saved=plan.field4,raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);
  for(const n of[0,4,8,12])views.pointers.add(n);
  const ref=views.record(0,16);ref.field4=ref;ref.field8=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
  const retire=()=>{ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(ref.field4!==ref)links.detach(ref);};
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSuckleSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSuckleSpritePlanManagerVirtual',receiver,t,slot,...args));};
  const jump=phase=>m(0x68,plan,phase);
  // 56b8c2/56ba13: the target's own +304(actor) below20, then a selected
  // script target whose +728 is 0x43/0x44, keeps the phase; otherwise jump8.
  function* close(){
   const target=plan.field14,count=owner(target,target.execution.field0,0x304,actor);if(count>=20)return true;
   if(low(v(0x424,ref,-1))){const kind=v(0x728,ref.fieldc);if(kind===0x43||kind===0x44)return true;}
   yield* jump(8);return false;
  }
  function* body(){
   if(plan.field34===0){if(low(v(0x47c))){yield* jump(20);return;}plan.field34=1;}
   switch(plan.field38){
    case 0:{v(0x3a0,-1,666);v(0x740);s.field3d60=-64;s.field3d68=64;s.field3d64=64;s.flag3d70=Number(((randomSample(()=>call('nextRandom'))>>2)%100)<50);const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6b8,target);break;}
    case 4:v(0x720,plan.field14,1,0);break;
    case 5:{
     if(!low(v(0x330,plan.field14))){yield* m(0x58);return;}
     if((Number(v(0x540,plan.field14))&255)!==1){yield* jump(0);return;}
     if(!(yield* close()))return;break;
    }
    case 6:yield* jump(4);return;
    case 8:{plan.field4c=0;const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x708,target);break;}
    case 10:if(v(0x72c,actor,1)<95||low(v(0x47c))){yield* jump(16);return;}break;
    case 12:{const second=plan.field24,target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,404,0,target,second,1);break;}
    case 16:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
    case 20:v(0x720,plan.field14,429,0);break;
    case 21:{if(!low(v(0x330,plan.field14))){yield* m(0x58);return;}if(!(yield* close()))return;break;}
    case 22:yield* jump(20);return;
   }
   if(saved!==plan.field4)return;
   if(plan.field38%4===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
   const remainder=plan.field38%4;
   if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){retire();heap.releaseStackStorage(raw);}throw error;}
  retire();heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
