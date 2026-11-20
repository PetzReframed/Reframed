import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState59} from './native-pet-state59.js';
import {createNativePetStateSnagHanging} from './native-pet-state-snag-hanging.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';

// States leaving State59 tug. The next state is the machine's +c (48fe80),
// i.e. +3d08; a partner's current state is its machine +8, i.e. +3d04.
// State56 keep-toy  5bf7a4: 57c5a0..57c64d, then state34 snag-hanging (+4a4 4f7920).
// State58 hand-over 5bf774: 57b700..57ba97, entered through +61c 57cfc0.
// State60 pull      5bf794: 57c440..57c4fb, stops its own sounds (48c930).
export function createNativePetTugEndStates(world){
 const fail=name=>{throw Error(`Native tug end states require ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=x=>x===null||x===0;
 const toyTable=table=>nativeFamilyRoomToyKind(table)||isNativeEnchantedBoxTable(table)||isNativePictureFrameTable(table);
 const roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 const links=createNativeReferenceLink(world),tug=createNativePetState59(world),snag=createNativePetStateSnagHanging(world);
 function* invokeTask(actor,table,slot,...args){
  if(world.invokeNativeTugEndStateVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeTugEndStateVirtual',actor,table,slot,...args));
  if(known(table)){
   if(slot===0x4a4)return snag.position(actor);
   if(slot===0xb4)return createNativeLayeredActions(actor,world).resetLayeredAction(...args);
  }else if(toyTable(table)){
   if(slot===0x110)return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
   if(slot===0x18c)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  }
  return yield* tug.invokeTask(actor,table,slot,...args);
 }
 const invoke=(...args)=>runNativeSynchronousTask(invokeTask(...args));
 const v=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* vTask(actor,slot,...args){return yield* invokeTask(actor,actor.execution.field0,slot,...args);}
 const newState=(actor,id)=>createNativePetState(actor,world).newStateTask(id);
 function verify(actor){if(!known(actor?.execution?.field0))fail('verified Pet receiver');return actor.execution;}
 function* execute56Task(actor,enter,exit){
  const s=verify(actor);
  if(low(enter)){v(actor,0x84,2,5);v(actor,0xbc);v(actor,0x8b8,0xcc);}
  if(low(exit)){if(s.field3d08===0x22)return;return yield* vTask(actor,0x620,0);}
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(v(actor,0x4a0,status)))return;
  if(status.field0&1)return yield* newState(actor,0x22);
  v(actor,0x4a4);
 }
 function* execute58Task(actor,enter,exit){
  const s=verify(actor);
  if(low(enter)){
   const manager=s.field3d50;yield* resolveNativeTaskResultTask(createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x2c,0));
   s.flag3ea0=0;s.flag496c=1;v(actor,0x3ac);v(actor,0x68c,s.field4b1c);
   let angle=v(actor,0x374,actor)|0;if(angle<0)angle=-angle;
   if(angle>64){
    const owner=s.field4b1c;links.assign(owner.execution.field3b7c,null);owner.execution.field3b8c=-1;
    const target=s.field4b1c;links.assign(s.field3b7c,nil(target)?null:target);s.field3b8c=nil(target)?-1:2;s.flag3b78=1;
   }
   v(actor,0x8b8,0x61);s.field4b30=0xcd;v(actor,0x8b8,0xcd);v(actor,0x820,0x26);
  }
  if(low(exit)){
   links.assign(s.field3b7c,null);s.field3b8c=-1;
   const next=s.field3d08;if(next===0x3b||next===0x3c)return;
   return yield* vTask(actor,0x620,0);
  }
  if(roll()<25)v(actor,0x820,0x26);
  const held=s.field330c;
  if(!nil(held)&&invoke(held,held.execution.field0,0x18c,5)===100){
   // +374 cleans only its own argument: the toy's +110 receives (666,angle,666,1).
   const angle=normalizePetzAngle(((v(actor,0x374,actor)|0)+(s.field3cb8|0)+(s.field320c|0))|0);
   invoke(held,held.execution.field0,0x110,0x29a,angle,0x29a,1);
  }
  const status={field0:0};if(low(v(actor,0x4a0,status)))return;
  if(!low(enter)){
   const partner=s.field4b1c.execution.field3d04;
   if(partner===0x3a){v(actor,0x84,2,5);v(actor,0xbc);s.field4b30=0xcf;v(actor,0x8b8,0xcf);return yield* newState(actor,0x3b);}
   if(partner!==0x3b){s.field4b30=roll()>=50?1:0xd5;return yield* newState(actor,0x3c);}
  }
  const pull=s.field4b1c.execution.field4b30;
  if((pull===0xdb&&s.field4b30!==0xd9)||(pull===0xdc&&s.field4b30!==0xda)){v(actor,0x84,2,5);v(actor,0xbc);}
  if(!(status.field0&1))return;
  s.field4b30=pull===0xdb?0xd9:pull===0xdc?0xda:roll()<50?0xce:0xcd;
  v(actor,0x8b8,s.field4b30);v(actor,0x4a0,status);
 }
 function* execute60Task(actor,enter,exit){
  const s=verify(actor);
  if(low(enter)){
   s.flag4b6c=0;v(actor,0x84,2,5);v(actor,0xbc);v(actor,0xb4,0);
   createNativeEnchantedBoxDestruction(world).stopMine(actor); //48c930: stop this sprite's own cached sounds
   v(actor,0x8b8,s.field4b30);
  }
  if(low(exit)){if(!low(s.flag4b6c))return yield* vTask(actor,0x620,0);return;}
  const status={field0:0};if(low(v(actor,0x4a0,status)))return;
  if(status.field0&1){s.flag4b6c=1;return yield* vTask(actor,0x620,1);}
 }
 const sync=task=>(...args)=>runNativeSynchronousTask(task(...args));
 return{execute56:sync(execute56Task),execute56Task,execute58:sync(execute58Task),execute58Task,execute60:sync(execute60Task),execute60Task,invoke,invokeTask};
}
