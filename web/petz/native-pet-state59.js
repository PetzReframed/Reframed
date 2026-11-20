import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativeDeviceControl} from './native-device-control.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeCursorMove} from './native-cursor-move.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetState} from './native-pet-state.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';

// State59 tug, descriptor5bf784: complete57bb40..57c39f, entered through Pet+718
// (Plan20 defendToy) or user tugging. Pet+61c57cfc0 hands the toy to the peer
// (state58); Pet+62457d030 keeps the pet's draw rectangle on the toy and, for
// the cursor, warps the pointer to it. Force feedback rate5bf768 is 0.3f.
export function createNativePetState59(world){
 const fail=name=>{throw Error(`Native state59 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 const links=createNativeReferenceLink(world),floor=createNativePetEndFloorPlay(world);
 function* invokeTask(actor,table,slot,...args){
  if(world.invokeNativeState59Virtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeState59Virtual',actor,table,slot,...args));
  if(known(table)){
   if([0x374,0x68c,0x37c,0x8b4].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if([0x3ac,0x3a0,0x4a0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(args[0]);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x8d8)return Number([8,89,90,25].includes(args[0])); //57d700
   if(slot===0x39c)return 1; //4fa790
   if(slot===0x620)return yield* floor.invokeTask(actor,slot,...args);
   if(slot===0x61c)return yield* handOverTask(actor,...args);
   if(slot===0x624)return follow(actor,...args);
  }
  if(nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||isNativeEnchantedBoxTable(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //the toy in the pet's mouth: every ball, chew, disc, doll, Plush, EdibleSprite, Auto-Rolling Ball and Enchanted/Haunted Box imports +38 4a80a0 and +18c 4206c0 as the Family Room toys do, and +224 is 4a88b0 in every class
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x18c,0x38,0x224].includes(slot))return slot===0x18c?actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]:slot===0x38?createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args):createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //a Mouse a dog holds: MouseSprite 5b7124 keeps GetAdjValue 4206c0, SetDrawPoint 4a80a0 and AttachedToGrabbing 4a88b0
  return call('invokeUnknownNativeState59Virtual',actor,table,slot,...args);
 }
 const invoke=(...args)=>runNativeSynchronousTask(invokeTask(...args));
 const v=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* vTask(actor,slot,...args){return yield* invokeTask(actor,actor.execution.field0,slot,...args);}
 //57cfc0: +e8 cleans its one argument, so +394 receives the pre-pushed tail.
 function* handOverTask(actor,toy){
  const s=actor.execution,target=s.field4b1c;v(target,0x3a0,-1,666);
  const peer=s.field4b1c,ball=v(actor,0xe8,3);v(actor,0x394,toy,ball,1,-1,peer,1,0);
  v(actor,0x820,0x26);v(actor,0x8b8,0xd0);return yield* createNativePetState(actor,world).newStateTask(0x3a);
 }
 //57d030: the pet's draw rectangle follows the toy; the cursor is warped onto it.
 function follow(actor,toy){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x28)),views=createNativeHeapRecordViews(heap,raw);
  try{
   const s=actor.execution,own=v(actor,0xf8,views.record(0,8),v(actor,0xe8,3)),px=own.field0,py=own.field4,rect=v(actor,0x328,views.record(0x18,16),actor);
   const shift=(dx,dy)=>{rect.field0=(rect.field0+dx)|0;rect.field4=(rect.field4+dy)|0;rect.field8=(rect.field8+dx)|0;rect.fieldc=(rect.fieldc+dy)|0;};
   if(s.field4b1c===cursor()){
    if(s.field302c!==v(actor,0x8b4,0xf)){invoke(toy,toy.execution.field0,0x38,views.record(0x10,8),px,py);const point=v(actor,0x318,views.record(8,8),toy);createNativeCursorMove(world).move(world.global663238,point);}
    else{const sh=shell();shift((sh.field2f8-sh.field300)|0,(sh.field2fc-sh.field304)|0);}
   }else{
    let point;
    if(toy&&invoke(toy,toy.execution.field0,0x18c,5)===100)point=s.field3cb4>=0?invoke(toy,toy.execution.field0,0xf8,views.record(0x10,8),s.field3cb4):v(actor,0x318,views.record(8,8),toy);
    else point=v(actor,0x318,views.record(0x10,8),toy);
    const qx=point.field0,qy=point.field4,captured=s.field4b1c.execution.field4b30,action=s.field302c;
    let ox=px,oy=py;
    if(action===v(actor,0x8b4,0xf)&&captured!==0xce&&Math.abs(qx-px)<=5&&Math.abs(qy-py)<=5){ox=qx;oy=qy;}
    shift((qx-ox)|0,(qy-oy)|0);
   }
   v(actor,0x2c,rect);
  }finally{heap.releaseStackStorage(raw);}
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,device=createNativeDeviceControl(world);
  if(low(enter)){
   const manager=s.field3d50;yield* floor.managerVirtualTask(actor,manager,manager.field0,0x2c,0);
   s.flag3ea0=0;s.flag496c=1;
   if(s.field4b1c===cursor()){links.assign(s.field4aa0,s.field330c||null);device.setRate(shell().field2cc,Math.fround(0.3));s.flag4984=1;}
   else{
    let turn=v(actor,0x374,actor);if(turn<0)turn=-turn;
    if(turn>64){const target=s.field4b1c;links.assign(target.execution.field3b7c,null);target.execution.field3b8c=-1;const peer=s.field4b1c;links.assign(s.field3b7c,peer||null);s.flag3b78=1;s.field3b8c=peer?2:-1;}
    links.assign(s.field4aa0,s.field4b1c.execution.field330c||null);s.flag4984=0;
   }
   const p=v(actor,0x318,{},s.field4aac);s.field4970=p.field0;s.field4974=p.field4;s.field4978=p.field0;s.field497c=p.field4;
   s.field4980=v(actor,0x374,actor);v(actor,0x3ac);v(actor,0x68c,s.field4b1c);
   if(low(v(actor,0x8d8,s.field302c))){v(actor,0x84,2,5);v(actor,0xbc);v(actor,0x8b8,0xd8);}
   s.field4b30=0xcb;v(actor,0x8b8,0x61);v(actor,0x8b8,s.field4b30);v(actor,0x820,0x26);s.flag4b88=0;s.field4b68=0;
  }
  if(low(exit)){
   links.assign(s.field3b7c,null);s.field3b8c=-1;s.flag214=1;
   if(low(s.flag4984)){const controller=shell().field2cc;device.setRate(controller,1);device.command7(shell().field2cc);}
   const next=s.field3d08;if(next===0x38||next===0x3c||next===0x3a)return;
   return yield* vTask(actor,0x620,0);
  }
  if(roll()<25)v(actor,0x820,0x26);
  const status={field0:0};if(low(v(actor,0x4a0,status)))return;
  const p=v(actor,0x318,{},s.field4aac);s.field4970=p.field0;s.field4974=p.field4;
  const target=s.field4b1c;let held;
  if(target===cursor()){const sh=shell();held=!low(sh.flag2da)&&!low(sh.flag2db);}else held=target.execution.field3d04!==0x3a;
  let angle=v(actor,0x37c,{field0:s.field4978,field4:s.field497c},{field0:s.field4970,field4:s.field4974});if(angle===0x7fff)angle=0;
  const distance=nativeRoundedPointDistance({x:s.field4978,y:s.field497c},{x:s.field4970,y:s.field4974});
  if(held){
   if(distance<=10||s.field4b30===0xd2)return yield* vTask(actor,0x620,1);
   s.field4b30=s.field4b1c===cursor()?0xd5:0xd4;return yield* createNativePetState(actor,world).newStateTask(0x3c);
  }
  let turn=normalizePetzAngle((s.field4980-angle)|0);if(turn<0)turn=-turn;
  if((turn>90&&s.field302c===v(actor,0x8b4,0xf))||distance>30){
   if(s.field4b1c===cursor()){
    v(actor,0x3a0,-1,666);const toy=s.field4aac;invoke(toy,toy.execution.field0,0x224);
    if(low(v(actor,0x39c))){
     const chance=v(actor,0x410,1,75,25)!==0&&invoke(s.field4aac,s.field4aac.execution.field0,0x18c,5)!==100?1:0;
     if(roll()<chance){links.assign(s.field4b10,s.field4aac||null);return yield* createNativePetState(actor,world).newStateTask(0x38);}
    }
    v(actor,0x84,1,5);return yield* vTask(actor,0x620,1);
   }
  }
  if(low(s.flag4984)){
   let turned=normalizePetzAngle((s.field4980-angle)|0);if(turned<0)turned=-turned;
   if(distance>20||turned>60){
    const base=(s.field4980+0x80)|0,current=(angle+0x80)|0;s.field4980=base;
    if(current>base)s.field4980=(Math.min(current-base,2)+base)|0;else if(current<base)s.field4980=(base-Math.min(base-current,2))|0;
    s.field4980=normalizePetzAngle((s.field4980-0x80)|0);s.field4978=s.field4970;s.field497c=s.field4974;
   }
   s.flag214=0;const fudgers=createNativeFudgerControls(actor,world);fudgers.setAimRate(0x1e0,600);fudgers.setAimTarget(0x1e0,s.field4980);
  }
  if(status.field0&1){
   const chance=s.field4b1c===cursor()&&s.field4b68===0?v(actor,0x410,1,20,75):v(actor,0x410,1,5,30);
   if(roll()<chance){if(s.field4b1c===cursor()){v(actor,0x3a0,-1,666);const toy=s.field4aac;invoke(toy,toy.execution.field0,0x224);}return yield* vTask(actor,0x620,1);}
   if(low(v(actor,0x26c,s.field4b1c))&&roll()<25)return yield* vTask(actor,0x61c,s.field4aac);
   if(low(v(actor,0x26c,s.field4b1c))&&s.field4b1c.execution.field4b30!==0xce&&roll()<50)s.field4b30=0xdb+(roll()>=50?1:0);
   else{const flag=s.flag4b88;s.flag4b88=0;s.field4b30=low(flag)?0xd3:0xcb;}
   v(actor,0x8b8,s.field4b30);if(low(v(actor,0x4a0,status)))return;s.field4b68=(s.field4b68+1)|0;
  }
  v(actor,0x624,s.field4aac);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,invokeTask,follow,handOverTask};
}
