import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetWrestleHelpers} from './native-pet-wrestle-helpers.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalPairing} from './native-pet-goal-pairing.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePetMatePoint} from './native-pet-mate-point.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';

// Nip states (Plan 60 via Pet+6cc): State76 52e940..52ed16 (initiator) and
// State77 52edc0..52f188 (responder), with Pet+5b0 52f540 (nip choice),
// +5b4 52f4e0 (end nip) and +5b8 52f6d0 (response to the peer's +4b30).
// Each state reuses its incoming owner argument for PopPetScript's status.
export function createNativePetStateNip(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native nip state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native nip state requires synchronous ${n}.`);return r;};
 const low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const helpers=createNativePetWrestleHelpers(world),links=createNativeReferenceLink(world),draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function invoke(a,t,slot,...args){
  if(world.invokeNativeNipStateVirtual!==undefined)return call('invokeNativeNipStateVirtual',a,t,slot,...args);
  if(known(t)){
   if(slot===0x5b0)return choice(a);if(slot===0x5b4)return runNativeSynchronousTask(endTask(a,args[0]));if(slot===0x5b8)return response(args[0]);
   if(slot===0x68c||slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x920)return createNativePetGoalPairing(world).invoke(a,t,slot,...args);
   if(slot===0x924)return createNativePetVocalizationSelection(world).child(a,t,slot,...args);
   if(slot===0x8f4)return createNativePetMatePoint(world).point(a,...args);
   if(slot===0x3e0)return createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args);
   if(slot===0x90)return createNativeScriptQueue(a,world).queueStackWords(args[0]);
   if(slot===0xe8)return createNativePettingContact(a,world).getModelBall(...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(a,t,slot,...args);
  }
  return helpers.invoke(a,t,slot,...args);
 }
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 function* vTask(a,slot,...args){const t=a.execution.field0;if(world.invokeNativeNipStateVirtual===undefined&&known(t)&&slot===0x5b4)return yield* endTask(a,args[0]);return yield* resolveNativeTaskResultTask(invoke(a,t,slot,...args));}
 // A pet built in the runtime's memory owns its embedded state machine (+3d00) as stateMachine; its execution
 // record's +3d00 is the pointer slot of that machine's first word, the table, not the machine.
 function stateQuery(a,slot){const machine=a.stateMachine??a.execution.field3d00,table=machine.field0;if(world.invokeNativeNipStateMachineVirtual!==undefined)return call('invokeNativeNipStateMachineVirtual',a,machine,table,slot);if(isNativeBreedStateVtable(table)||[0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address))return slot===8?machine.field4:machine.field8;return call('invokeUnknownNativeNipStateMachineVirtual',a,machine,table,slot);}
 //52f540: facing away within 30 rolls a nip action; otherwise queue a mate-point
 //approach (+3e0 forward 25) through +90 and return action 71.
 function choice(actor){
  const s=actor.execution,toward=v(actor,0x374,s.field4b1c),heading=v(actor,0x374,actor),diff=normalizePetzAngle((-128-toward+heading)|0),roll=draw()%101;
  if(Math.abs(diff)<=30&&![0x106,0x102,0x104].includes(s.field4b30)){if(roll<10)return 0x106;if(roll<20)return 0x102;if(roll<30)return 0x104;return roll>=65?0x100:0xfe;}
  const target=s.field4b1c,mate=v(target,0x8f4,{}),angle=v(actor,0x374,target),offset=v(actor,0x3e0,{},mate.field0,mate.field4,angle,0,25,0);
  s.field3cc4=offset.field0;s.field3cc8=offset.field4;
  const lo=0x78,hi=0x88,turn=normalizePetzAngle((v(actor,0x374,s.field4b1c)+((draw()%(hi-lo+1))+lo))|0),ball=v(actor,0xe8,10);
  v(actor,0x90,[0x40000039,0,0x7d0,0x4000003a,0,turn,0x40000004,ball,s.field3cc4,s.field3cc8,0x40000063]);
  return 0x47;
 }
 //52f6d0: answer the peer's nip action once its +4b8a marks it complete.
 function response(peer){
  const p=peer.execution;if(!low(p.flag4b8a))return 1;
  switch(p.field4b30){case 0x47:return draw()%2===0?1:0xff;case 0xfe:return 0xff;case 0x100:return 0x101;case 0x102:return 0x103;case 0x104:return 0x105;case 0x106:return 0x107;case 0x108:return 0x109;default:return 0;}
 }
 //52f4e0: end the nip once; a pet held by the mouth pauses, and flag ends the goal with3.
 function* endTask(actor,flag){
  const s=actor.execution;if(!low(s.flag498c))return;s.flag498c=0;
  const held=s.field330c;if(!nil(held)&&low(invoke(held,held.execution.field0,0x10)))v(actor,0x3a0,-1,0x29a);
  if(low(flag)){v(actor,0x84,0,5);const m=s.field3d50;yield* createNativePlanCatMoment(world).managerVirtualTask(actor,m,m.field0,0x5c,3);}
 }
 function* executeTask(input,enter,exit,id){
  if(id!==76&&id!==77)throw Error('Native nip requires state76 or77.');
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status={field0:0};
  const newState=n=>world.newNativeNipState===undefined?createNativePetState(actor,world).newStateTask(n):resolveNativeTaskResultTask(call('newNativeNipState',actor,n)),chance=()=>draw()%100;
  const target=()=>s.field4b1c;
  function face(){
   s.flag3ea0=0;v(actor,0x3ac);v(actor,0x68c,target());let h=v(actor,0x374,actor);if(h<0)h=-h;
   if(h>0x40){const t=target();links.assign(t.execution.field3b7c,null);t.execution.field3b8c=-1;const own=target();links.assign(s.field3b7c,nil(own)?null:own);s.flag3b78=1;s.field3b8c=nil(own)?-1:2;}
   s.flag4b6c=1;
  }
  function lean(){const info={};v(actor,0x760,target(),info,0);if(info.field8!==0&&chance()>=50)v(actor,0x8b8,0x5d);else v(actor,0x8b8,0x61);}
  if(low(enter)){
   face();
   if(id===76){s.field4b30=v(actor,0x5b0);lean();v(actor,0x8b8,s.field4b30);s.flag4b8a=0;s.field4b8c=0;s.field4b68=0;}
   else{s.field4b30=v(actor,0x5b8,target());if(s.field4b30!==0){v(actor,0x8b8,s.field4b30);lean();}s.field4b68=0;}
  }
  if(low(exit)){
   links.assign(s.field3b7c,null);s.field3b8c=-1;const own=stateQuery(actor,0xc);
   if(own===(id===76?0x4d:0x4c)||own===0x4e)return;yield* vTask(actor,0x5b4,0);return;
  }
  const peerState=stateQuery(target(),8);
  if(id===76){
   if(!low(enter)){
    const now=stateQuery(target(),8);
    if(now===0x4c){v(actor,0x84,2,5);v(actor,0xbc);yield* newState(0x4d);return;}
    if(now!==0x4d){yield* vTask(actor,0x5b4,1);return;}
   }
   if(low(v(actor,0x4a0,status)))return;
   s.field4b8c=(s.field4b8c+1)|0;
   if(s.field4b8c===2){if(s.field4b30===0xfe||s.field4b30===0x100)s.flag4b8a=1;}
   else if(s.field4b8c===3){if([0x102,0x104,0x106,0x47].includes(s.field4b30))s.flag4b8a=1;}
  }else{
   if(s.field4b30===1&&low(target().execution.flag4b8a)){
    v(actor,0x84,2,5);v(actor,0xbc);
    if(peerState===0x4e){s.flag4b89=0;yield* newState(peerState);return;}
    s.field4b30=v(actor,0x5b8,target());v(actor,0x8b8,s.field4b30);lean();target().execution.flag4b8a=0;
   }
   if(peerState!==0x4c&&peerState!==0x4e){yield* vTask(actor,0x5b4,1);return;}
   if(low(v(actor,0x4a0,status)))return;
  }
  if(!(status.field0&1))return;
  if(chance()<5&&s.field4b68>=2&&s.field4b68<=4){yield* vTask(actor,0x5b4,1);return;}
  if(chance()<10&&s.field4b68>4){yield* vTask(actor,0x5b4,1);return;}
  if(id===76){
   s.field4b30=v(actor,0x5b0);
   if(chance()<25&&!low(v(actor,0x920,target()))&&!low(v(actor,0x924,target()))&&s.field4b68>1&&peerState!==0x4e){s.flag4b89=1;yield* newState(0x4e);return;}
   v(actor,0x8b8,s.field4b30);if(low(v(actor,0x4a0,status)))return;s.field4b8c=0;s.field4b68=(s.field4b68+1)|0;
  }else{
   s.field4b30=v(actor,0x5b8,target());
   if(chance()<25&&!low(v(actor,0x920,target()))&&!low(v(actor,0x924,target()))&&s.field4b30!==0&&peerState!==0x4e){const t=target();v(t,0x3a0,-1,0x29a);yield* newState(0x4c);return;}
   if(s.field4b30!==0){v(actor,0x8b8,s.field4b30);if(low(v(actor,0x4a0,status)))return;}
   s.field4b68=(s.field4b68+1)|0;
  }
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,choice,response,end:(a,f)=>runNativeSynchronousTask(endTask(a,f)),endTask};
}
