import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';

// GoalEmotional24, complete53c930..53cbd9; peer commitment57e440..57e4b5.
export function createNativeGoalEmotionalExecution(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native emotional goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native emotional goal requires synchronous ${name}.`);return r;};
 const links=createNativeReferenceLink(world),table=address=>({address});
 const registry=()=>world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');
 const empty=()=>world.getNativeCurrentPet===undefined?('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')):call('getNativeCurrentPet');
 function child(actor,captured,slot,...args){
  if(world.invokeNativeEmotionalGoalVirtual!==undefined)return call('invokeNativeEmotionalGoalVirtual',actor,captured,slot,...args);
  if(slot===0x26c||slot===0x10)return createNativeGoalTargetTypes(world).invoke(actor,captured,slot,...args);
  if(slot===0x7e4&&known(captured))return peerCommitted(args[0]);
  return call('invokeNativeEmotionalGoalVirtual',actor,captured,slot,...args);
 }
 function peerCommitted(peer){
  for(let i=0;i<10;i++){
   const goal=peer.execution.field3d50.field14[i],id=goal.field4;if(id===-1)return 0;
   const target=goal.field24,priority=goal.field38;if(nil(target))continue;
   const entries=registry(),descriptor=id>=0&&id<entries.field4?entries.field0[id]:null;
   if(low(descriptor.flag14)&&low(child(target,target.execution.field0,0x10))&&(i===0||priority>=98))return 1;
  }
  return 0;
 }
 function linkArgument(ref,target){
  if(nil(target))return;ref.fieldc=target;
  const base=target.execution.field130,offset=(base.field4+0x130)|0;
  links.link(ref,call('resolveReferenceLinkHead',target,offset));
 }
 function constructArgument(ref,target){
  ref.field8=ref;ref.field4=ref;
  try{ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;linkArgument(ref,target);}
  catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(ref,0);throw error;}
 }
 function copyArgument(ref,source){
  ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
  const target=source.fieldc;
  try{linkArgument(ref,target);}catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(ref,0);throw error;}
 }
 const retireInline=r=>{const next=r.field4;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r)links.detach(r);};
 const interaction=t=>{t.field0=table(0x5b87c8);links.destroy(t.field18,0);links.destroy(t.field8,0);};
 function destroyFull(t){
  t.field0=table(0x5b8830);const p=t.field40;p.field0=table(0x5b8824);
  p.fielde4.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(p.fielde4,0);
  retireInline(p.fieldd0);p.fieldc0.field0=table(0x5b5a3c);links.destroy(p.fieldc0,0);
  p.field0=table(0x5b87c8);p.field18.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(p.field18,0);
  p.field8.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(p.field8,0);interaction(t);
 }
 function* executeTask(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);
  const bytes=call('getNativeEmotionalGoalStackBytes',328);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==328)throw Error('Native emotional goal requires shared actor and328 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);
  let stage=-1,token=null,argsRaw=null,second=null;
  function* followup(){
   const value30=goal.field30,value2c=goal.field2c,other=empty();
   argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let n=0;n<32;n+=4)av.pointers.add(n);
   second=av.record(16,16);constructArgument(second,other);
   const first=av.record(0,16);stage=0;copyArgument(first,goal.field8);
   const priority=goal.field38,id=goal.field28;token=createNativePetGoalNotification(world).projectGoal(views,8);stage=-1;
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,priority,first,second,value2c,value30,-1);
   heap.releaseStackStorage(argsRaw);argsRaw=null;stage=1;
   const manager=actor.execution.field3d50;
   if(world.invokeNativeEmotionalGoalManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeEmotionalGoalManagerVirtual',manager,manager.field0,0x10,token));
   else yield* createNativeGoalInsertion(actor,world).addGoalTask(manager,token);
   token.field0=table(0x5b8830);stage=2;const plan=token.field40;plan.field0=table(0x5b8824);stage=3;
   plan.fielde4.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(plan.fielde4,0);
   plan.fieldd0.field0=table(0x5b5a3c);links.destroy(plan.fieldd0,0);links.destroy(plan.fieldc0,0);
   plan.field0=table(0x5b87c8);stage=4;links.destroy(plan.field18,0);stage=2;links.destroy(plan.field8,0);
   const outerSecond=token.field18,next=outerSecond.field4;token.field0=table(0x5b87c8);outerSecond.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==outerSecond)links.detach(outerSecond);token.field8.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(token.field8,0);
  }
  function* body(){
   const status=goal.field34;goal.flag139=1;
   if(status===0){
    goal.flag138=1;goal.field44=25;const target=goal.field24;
    if(target!==empty()){links.assign(goal.field40.field8,target);links.assign(goal.field8,target);}
    const first=goal.field28,second=goal.field2c,third=goal.field30;
    goal.field68=first;goal.field6c=second;goal.field70=third;goal.field28=-1;goal.field2c=-1;goal.field30=-1;return;
   }
   if(status===4){goal.field34=5;return;}if(status!==3)return;
   const next=goal.field28;goal.field34=5;if(next===-1)return;
   const target=goal.field54,captured=actor.execution.field0;
   if(low(child(actor,captured,0x26c,target))){const other=goal.field24,live=actor.execution.field0;if(low(child(actor,live,0x7e4,other)))return;}
   yield* followup();
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){
   if(Number.isInteger(error?.nativeCode)){
    if(stage===0)links.destroy(second,0);
    if(stage===1)destroyFull(token);
    if(stage===3)interaction(token.field40);
    if(stage===4)links.destroy(token.field40.field8,0);
    if(stage>=2)interaction(token);
    if(argsRaw)heap.releaseStackStorage(argsRaw);heap.releaseStackStorage(raw);
   }
   throw error;
  }
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,peerCommitted};
}
