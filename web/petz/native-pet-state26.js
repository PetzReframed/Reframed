import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {translateNativePoint490880} from './native-pet-locomotion-case.js';
import {randomSample} from './goal-selection.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {setNativeAlpoVelocity} from './native-toy-update-virtuals.js';

// State26 descriptor5bdfbc: complete4fd1d0..4fd2d5. Entered through Pet+710
// (Plan65 playFetch drop). Entry requests +4b30. On +3068 bit3 it pauses with
// +3a0(-1,666) and, while the mouth holds +330c, tosses it: length 80 when
// +270(held) holds, else 50; angle rand2(0x60,0x80) times 490a00(1,-1); the
// 490880 point (third argument pre-pushed before 490a00) goes to held +298.
export function createNativePetState26(world){
 const fail=name=>{throw Error(`Native state26 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;},either=(a,b)=>draw()%2===0?a:b;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState26Virtual!==undefined)return call('invokeNativeState26Virtual',actor,table,slot,...args);
  if(slot===0x298&&table===NATIVE_MOUSE_SPRITE_TABLES.root)return setNativeAlpoVelocity(actor,...args); //a carried Mouse: MouseSprite 5b7124 keeps AlpoSprite::SetVelocity 4a89e0
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0||slot===0x3a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x270)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  }else if(slot===0x298)return createNativeCasePhases(world).root(actor,table,slot,...args);
  return call('invokeUnknownNativeState26Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter))child(actor,0x8b8,s.field4b30);
  if(low(exit))return;
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if((s.field3068&8)!==0){ //47e620(3): live bit test
   const held=s.field330c;child(actor,0x3a0,-1,666);
   if(!nil(held)){
    const length=low(child(actor,0x270,held))?80:50,angle=Math.imul(rand2(0x60,0x80),either(1,-1)),point={field0:0,field4:0};
    translateNativePoint490880(point,angle,length,()=>fail('490590 table index outside -128..128'));
    invoke(held,held.execution.field0,0x298,{},point.field0,point.field4);
   }
  }
  if(status.field0&1)return yield* end(3);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
