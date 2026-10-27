import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePetLookRandom} from './native-pet-look-random.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {randomSample} from './goal-selection.js';

// State28 ride, descriptor5bdfdc: complete4fd5d0..4fd9fd. Entered through
// Pet+6f4 (Plan72 rideOnSprite). Entry attaches +3b7c to the ridden +4b1c
// target (+3b8c 3, or -1 when absent), queues primary 04 to the +3cc4/+3cc8
// point with the pet's ball20 and requests action0x53. Exit detaches and
// clears the +1e0 drift. While bit0 of +3068 is live the pet must stay within
// 25 of that point; while +4b6c holds it follows the target's +318 point.
// Completed scripts count rides, may dismount (0x55) and sway +1e0 in -5..5.
export function createNativePetState28(world){
 const fail=name=>{throw Error(`Native state28 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState28Virtual!==undefined)return call('invokeNativeState28Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x38)return createNativePetStateVirtuals(world).target(actor,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x81c)return createNativePetVocalizationSelection(world).invoke(actor,table,slot,...args);
   if(slot===0x3a8)return createNativePetLookRandom(world).execute(actor);
   if(slot===0x3b0||slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x414)return createNativeTraitMapping(actor,world).value(args[1],args[0]);
  }
  if(slot===0x27c)return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
  return call('invokeUnknownNativeState28Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,links=createNativeReferenceLink(world),drift=value=>createNativeFudgerControls(actor,world).setDriftTarget(0x1e0,value);
  const end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  const bit=n=>((s.field3068>>>n)&1)!==0; //47e620
  if(low(enter)){
   s.flag4b6c=0;s.flag4b88=0;s.field4b68=0;s.field4b8c=0;s.flag214=0;
   drift(s.field4b8c);
   const target=s.field4b1c;links.assign(s.field3b7c,nil(target)?null:target);s.field3b8c=nil(target)?-1:3;
   const y=s.field3cc8,x=s.field3cc4,ball=child(actor,0xe8,0x14);
   child(actor,0x90,[0x40000004,ball,x,y,0x40000063]);
   child(actor,0x8b8,0x53);
  }
  if(low(exit)){links.assign(s.field3b7c,null);s.field3b8c=-1;drift(0);s.flag214=1;return;}
  if(draw()%100<10)child(actor,0x81c,0);
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(bit(0)){
   const point=child(actor,0x318,{},s.field4b1c);
   if(nativeRoundedPointDistance({x:s.field3cc4,y:s.field3cc8},{x:point.field0,y:point.field4})>25)return yield* end(4);
   s.flag4b6c=1;child(actor,0x3b0);
  }
  if(bit(3))s.flag4b6c=0;
  if(low(s.flag4b6c)){
   const center=child(actor,0x34,{}),target=child(actor,0x318,{},s.field4b1c),ball=child(actor,0xf8,{},child(actor,0xe8,0x14));
   const x=(((target.field0-ball.field0)|0)+center.field0)|0,y=(((target.field4-ball.field4)|0)+center.field4)|0;
   child(actor,0x38,{},x,y);
  }
  if(!(status.field0&1))return;
  if(low(s.flag4b88))return yield* end(3);
  s.field4b68=(s.field4b68+1)|0;
  const target=s.field4b1c,speed=invoke(target,target.execution.field0,0x27c);
  let dismount=speed<5;
  if(!dismount&&s.field4b68>3&&child(actor,0x410,5,0x32,5)!==0)dismount=true;
  if(dismount){
   if(child(actor,0x414,actor,5)<=0x32)return yield* end(3);
   if(draw()%100>=0x4b)return yield* end(3);
   s.flag4b88=1;child(actor,0x8b8,0x55);
  }
  if(draw()%100<10)child(actor,0x3a8);
  else if(draw()%100<10)child(actor,0x3b0);
  if(!low(s.flag4b88))child(actor,0x8b8,0x54);
  if(draw()%100<10){s.field4b8c=(s.field4b8c+1)|0;if(s.field4b8c>5)s.field4b8c=5;}
  else if(draw()%100<10){s.field4b8c=(s.field4b8c-1)|0;if(s.field4b8c<-5)s.field4b8c=-5;}
  drift(s.field4b8c);
  child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
