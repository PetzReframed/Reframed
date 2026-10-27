import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeScriptAttachmentCore} from './native-script-attachment-core.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativeDeviceControl,readNativeDeviceRate} from './native-device-control.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {setNativeBallShown} from './native-ballz-omission.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {randomSample} from './goal-selection.js';

const FEEDBACK=Math.fround(0.3); //5bf76c
// State61 descriptor5bf7c4 (tug a toy against the cursor): complete57c950..57cf68.
// Entered through Pet+71c (Plan106 tugOnSprite). Entry references the +4b1c toy
// at +4a90, marks it held by the pet (+3ca0/+3ca4=3), attaches it with +fc to
// ball3 for ball13, hides the toy's ball13 (456ff0), looks at the cursor, sets
// force feedback0.3 when it differs, aims (+3c8), clears layer0 (+b4), requests
// 0x209 through +8c8 and action0xcd. Exit calls +628. Updates compare the
// mouth-to-cursor distance with the toy-ball-to-mouth distance (both rounded,
// signed difference) and the toy's +31c8, then (until latched) roll the 0x2d3
// layered cue, the 0x26 alert, and release (0xd5) or yank (0xd1) the toy;
// completed scripts alternate 0xcd/0xce and 0xcb/0xd3, the latter queueing
// primary0x61 toward the cursor.
export function createNativePetState61(world){
 const fail=name=>{throw Error(`Native state61 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 const links=createNativeReferenceLink(world),device=createNativeDeviceControl(world);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState61Virtual!==undefined)return call('invokeNativeState61Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8||slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0xfc)return createNativeScriptAttachmentCore(world).invoke(actor,table,slot,...args);
   if(slot===0x6c0||slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0xb4)return createNativeLayeredActions(actor,world).resetLayeredAction(...args);
   if(slot===0xb8)return createNativeLayeredActions(actor,world).pushLayeredAction(...args);
   if(slot===0x94)return createNativeStackScheduling(actor,world).getLayeredFramesRemaining(...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
   if(slot===0x330)return createNativePetCaseZSort(world).invoke(actor,table,slot,...args);
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x3a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x18c)return actor.execution['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];
   //4b7590: aim targets +6e8/+630 at30 and +858/+7a0 at-40.
   if(slot===0x3c8){const c=createNativeFudgerControls(actor,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return;}
   //57d660: cats push the layered action (a0,-1,a1,a2,-1) through +b8.
   if(slot===0x8d0){if(child(actor,0x18c,1)===1)child(actor,0xb8,args[0],-1,args[1],args[2],-1);return;}
   if(slot===0x628)return endTug(actor);
  }
  if(slot===0x28||slot===0x34)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  return call('invokeUnknownNativeState61Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 //57d240 Pet+628: unpause unless +4b88, restore feedback 1.0 and command7 when
 //it is 0.3, release the toy (+3ca0, +3ca4 by mouth), show ball13, reset aims.
 function endTug(actor){
  const s=actor.execution;
  if(!low(s.flag4b88))child(actor,0x3a0,-1,0x29a);
  const controller=shell().field2cc;
  if(readNativeDeviceRate(controller)===FEEDBACK){device.setRate(controller,1);device.command7(shell().field2cc);}
  const toy=s.field4a90.fieldc;
  if(!nil(toy)){toy.execution.field3ca0=null;toy.execution.field3ca4=s.field330c===toy?1:0;setNativeBallShown(toy.execution.field3080,0xd,1);}
  const reset=createNativeFudgerSetup(actor,world);for(const offset of [0x578,0x630,0x6e8])reset.resetStackFudger(offset);
 }
 function toyBall(toy){
  const t=toy.execution,ball=t.field3c6c,rect=invoke(toy,t.field0,0x28),point=call('getGazeBallOffset',toy,t.field3080,0x31b8,rect,ball);
  return {x:point.x,y:point.y};
 }
 const point=p=>({x:p.field0??p.x,y:p.field4??p.y});
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){
   s.flag4b6c=0;s.flag4b88=0;links.assign(s.field4a90,nil(s.field4b1c)?null:s.field4b1c);
   const toy=s.field4a90.fieldc;toy.execution.field3ca0=actor;toy.execution.field3ca4=3;
   const held=s.field4a90.fieldc;child(actor,0xfc,held,-1,0,child(actor,0xe8,3),0xd);
   setNativeBallShown(s.field4a90.fieldc.execution.field3080,0xd,0);
   child(actor,0x6c0,cursor());s.field4b68=0;
   if(readNativeDeviceRate(shell().field2cc)!==FEEDBACK)device.setRate(shell().field2cc,FEEDBACK);
   child(actor,0x3c8);child(actor,0xb4,0);child(actor,0x8c8,0x209,1,0);s.field4b30=0xcd;child(actor,0x8b8,0xcd);
  }
  if(low(exit)){child(actor,0x628);return;}
  const toy=s.field4a90.fieldc,ball=toyBall(toy),mouth=point(child(actor,0xf8,{},child(actor,0xe8,3)));
  const target=cursor(),centre=invoke(target,target.execution.field0,0x34);
  const reach=nativeRoundedPointDistance(mouth,point(centre)),slack=nativeRoundedPointDistance(mouth,ball);
  let diff=(reach-slack)|0;const lift=s.field4a90.fieldc.execution.field31c8;
  if(!low(s.flag4b6c)){
   if(roll()<5&&child(actor,0x94,2)===0)child(actor,0x8d0,0x2d3,1,2);
   if(roll()<10)child(actor,0x820,0x26);
   if(!low(child(actor,0x330,s.field4a90.fieldc))){
    const held=s.field4a90.fieldc,peer=s.field4b1c;child(actor,0x394,held,child(actor,0xe8,3),1,-1,peer,1,0);
    s.flag4b88=1;s.field4a90.fieldc.execution.field3ca4=1;
    const action=s.field4b30;
    if(!(action===0xce||(action===0xcd&&roll()<50)))return yield* end(3);
    s.flag4b6c=1;child(actor,0x84,2,5);child(actor,0xbc);child(actor,0x8b8,0xd5);
   }
   if(diff>0x32||lift>0x1e){
    const action=s.field4b30;
    if(!(action===0xd3||(action===0xcb&&roll()<50))){child(actor,0xb4,0);child(actor,0x8c8,0x209,1,0);return yield* end(3);}
    s.flag4b6c=1;child(actor,0x84,2,5);child(actor,0xbc);child(actor,0x8b8,0xd1);child(actor,0x628);
   }
  }
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(!(status.field0&1))return;
  if(low(s.flag4b6c))return yield* end(3);
  if(diff<0&&lift===0)s.field4b30=s.field4b30===0xcd?0xce:0xcd;
  else if(diff<=0x14&&lift<=0){if(s.field4b30===0xce)s.field4b30=0xcd;else if(s.field4b30===0xd3)s.field4b30=0xcb;}
  else if(s.field4b30!==0xcb)s.field4b30=0xcb;
  else{
   s.field4b30=0xd3;createNativeFudgerControls(actor,world).setAimRate(0x1e0,100);
   const id=(cursor().execution.field3694<<16)>>16;
   child(actor,0x90,[0x40000061,id,s.field3e04,s.field3e08,3,0x40000063]);
  }
  child(actor,0x8b8,s.field4b30);
  if(s.field4b30===0xd3)child(actor,0x90,[0x40000061,0,0,0,0,0x40000063]);
  child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,endTug};
}
