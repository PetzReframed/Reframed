import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetState21} from './native-pet-state21.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';

// State5 descriptor5bf160 (inline constructor at5270ef, registered between
// locomotion5bf170 and turn5bf150): complete527150..52775d. Entered through
// Pet+674 (Plan62 nurse). The pet keeps its heading inside the window spanned
// by the +3dd4 target's balls 6 and 8 as seen from ball 16 (narrowed by 20, or
// widened when the +4b2c partner's +4b8c is -5), turning with action 0x21/0x22,
// and steps 3 away whenever +3d8 reports it within 5 of the target's ball.
export function createNativePetState5(world){
 const fail=name=>{throw Error(`Native state5 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState5Virtual!==undefined)return call('invokeNativeState5Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x37c||slot===0x374||slot===0x54c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x3d8)return createNativePetState21(world).invoke(actor,table,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x38)return createNativePetStateVirtuals(world).target(actor,slot,...args);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xd8)return createNativeReferenceLink(world).assign(actor.execution.field3368,args[0]===0?null:args[0]); //420cb0
  }
  return call('invokeUnknownNativeState5Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const sign=value=>value===0?0:value<0?-1:1;
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  const targetPoint=ball=>{const target=s.field3dd4;return child(target,0xf8,{},ball);};
  // Step 3 away from the target point whenever +3d8 reports them within 5.
  function separate(own,other){
   if(!low(child(actor,0x3d8,own.field0,own.field4,other.field0,other.field4,5)))return false;
   const x=(own.field0-Math.imul(3,sign((own.field0-other.field0)|0)))|0,y=(own.field4-Math.imul(3,sign((own.field4-other.field4)|0)))|0;
   child(actor,0x38,{},x,y);return true;
  }
  function chooseTurn(heading,narrow){
   const partnerWide=s.field4b2c.execution.field4b8c===-5;
   if(narrow){
    if(partnerWide){s.field4b8c=(s.field4b8c-20)|0;s.field4b90=(s.field4b90+20)|0;}
    else{const upper=(s.field4b90-20)|0,lower=(s.field4b8c+20)|0;s.field4b8c=lower;s.field4b90=upper;}
   }
   const [first,second]=partnerWide?[s.field4b8c,s.field4b90]:[s.field4b90,s.field4b8c];
   if(heading>first){s.field3dc0=0x22;s.field4b94=-2;}
   else if(heading<second){s.field3dc0=0x21;s.field4b94=2;}
  }
  const randomTurn=()=>{if(s.field3dc0===0)s.field3dc0=(0x21+Number(draw()%100>=50))|0;};
  if(low(enter)){
   s.field3dc0=0;s.flag4b8a=0;s.field4b94=0;s.field3e20=0;
   const from=targetPoint(child(actor,0xe8,0x10));from.field4=(from.field4+10)|0;
   const left=targetPoint(child(actor,0xe8,6)),right=targetPoint(child(actor,0xe8,8));
   s.field4b8c=normalizePetzAngle((child(actor,0x37c,left,from)+0x80)|0);
   s.field4b90=normalizePetzAngle((child(actor,0x37c,right,from)+0x80)|0);
   chooseTurn(child(actor,0x374,actor),true);
   separate(child(actor,0x318,{},actor),from);
   randomTurn();child(actor,0x8b8,s.field3dc0);
  }
  if(low(exit)){child(actor,0xd8,0);return;}
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(status.field0&1){
   if(low(s.flag4b8a))return yield* end(3);
   chooseTurn(child(actor,0x374,actor),false);
   const point=targetPoint(0x10);point.field4=(point.field4+10)|0;
   separate(child(actor,0x318,{},actor),point);
   randomTurn();child(actor,0x8b8,s.field3dc0);child(actor,0x54c);
  }
  if(s.field4b94!==0){
   s.flag4b8a=0;
   if(s.field3e20%4===0&&draw()%100<70){
    const angle=normalizePetzAngle((child(actor,0x374,actor)+s.field4b94)|0);
    createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,angle);s.flag4b8a=0;
    const [upper,lower]=s.field4b2c.execution.field4b8c===-5?[s.field4b8c,s.field4b90]:[s.field4b90,s.field4b8c];
    if(angle<upper&&angle>lower){s.field4b94=0;s.flag4b8a=1;}
   }
  }else s.flag4b8a=1;
  const from=targetPoint(child(actor,0xe8,0x10));from.field4=(from.field4+10)|0;
  const own=child(actor,0x318,{},actor);
  if(low(child(actor,0x3d8,own.field0,own.field4,from.field0,from.field4,5))){
   s.flag4b8a=0;
   if(s.field3e20%4===0&&draw()%100<60){
    const x=(own.field0-Math.imul(3,sign((own.field0-from.field0)|0)))|0,y=(own.field4-Math.imul(3,sign((own.field4-from.field4)|0)))|0;
    child(actor,0x38,{},x,y);s.flag4b8a=0;
   }
  }else s.flag4b8a=1;
  s.field3e20=(s.field3e20+1)|0;
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
