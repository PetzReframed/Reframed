import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {nativeSignedRound} from './color-state.js';
import {normalizePetzAngle} from './motion.js';
import {createNativeLocomotionReached} from './native-locomotion-reached.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetLocomotionAdjustment} from './native-pet-locomotion-adjustment.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';

// 57d6a0 selects by the full DWORD returned by virtual18c(1).
const actions0=Object.freeze([-1,130,116,116,67,146,-1,-1,148,40,40,130,24,129,122,170,172,174,175,176,177,12,61,118,1,5,-1,163,166]);
const actions1=Object.freeze([-1,61,47,49,25,67,105,95,74,17,18,37,-1,60,57,70,0,81,82,91,92,6,53,52,125,150,66,-1,-1]);

// Pet/Cat/Dog +53c:528b20..528c29, +56c:5299e0..529aff.
// The caller's table is captured, while each nested virtual reloads its table.
export function createNativePetLocomotionVirtuals(world) {
 const fail=n=>{throw Error(`Native pet locomotion virtuals require ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n].call(world,...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const types=createNativeGoalTargetTypes(Object.assign(Object.create(world),{invokeUnknownNativeGoalTargetTypes:(...args)=>call('invokeUnknownNativePetLocomotionVirtual',...args)}));
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const nil=v=>{if(v===undefined)fail('explicit pointer or null');return v===null||v===0;};
 const low=v=>(Number(v)&255)!==0;
 const signed=v=>{if(!Number.isInteger(v)||v<-0x80000000||v>0x7fffffff)fail('signed DWORD');return v;};
 function shellField(shell,offset){
  const heap=nativeRuntimeMemoryFor(shell);
  if(heap){const raw=heap.bytes(shell,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(offset>=0x2ac&&offset<=0x2b8&&typeof shell.field2ac==='object')return signed(shell.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]);
  return signed(shell[`field${offset.toString(16)}`]);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function direction(first,second){
  const firstY=signed(first.field4),secondY=signed(second.field4),firstX=signed(first.field0);
  const y=(firstY-secondY)|0,x=(firstX-signed(second.field0))|0;
  if(x===0&&y===0)return 0x7fff;
  // Static initializer4b4f50 copies the double5b63a8. Like other native
  // geometry helpers, JS atan2 uses binary64, not x87 extended precision.
  const tau=world.global66a2a0===undefined?6.283185307179586:world.global66a2a0;
  return normalizePetzAngle((nativeSignedRound(Math.atan2(y,x)*256/tau)+64)|0);
 }
 function classify(actor,target){
  const point=child(actor,0x318,{},target),x=signed(point.field0),y=signed(point.field4),s=actor.execution;
  let shell=call('getShell'),half=Math.trunc(signed(s.field3e04)/2);
  const left=(shellField(shell,0x2ac)+half)|0;
  shell=call('getShell');half=Math.trunc(signed(s.field3e04)/2);
  const right=(shellField(shell,0x2b4)-half)|0;
  shell=call('getShell');half=Math.trunc(signed(s.field3e08)/2);
  const top=(shellField(shell,0x2b0)+half)|0;
  shell=call('getShell');half=Math.trunc(signed(s.field3e08)/2);
  const bottom=(shellField(shell,0x2b8)-half)|0;
  if(y<=bottom&&y>=top&&x<=right&&x>=left)return 1;
  if(y>shellField(call('getShell'),0x2b8))return 3;
  if(y<shellField(call('getShell'),0x2b0))return 3;
  if(x>shellField(call('getShell'),0x2b4))return 3;
  return x>=shellField(call('getShell'),0x2ac)?2:3;
 }
 function gaze(actor,duration){
  const trait=child(actor,0x414,actor,9),s=actor.execution,target=s.field3de4;
  function look(field,selected){const asleep=low(child(actor,0x348,selected)),mode=asleep?1:s.field3da4,table=s.field0;return invoke(actor,table,0xdc,1,s[field],mode,2500,0);}
  if(!nil(target))return look('field3de4',target);
  if(trait>50&&duration>300)return child(actor,0x758);
  if(!nil(s.field3ef4))return child(actor,0x68c,null); //529a3f: +68c(0), a NULL target
  if(s.field3d84===4)return child(actor,0x3ac);
  const nullSprite=call('getNativeNullSprite');
  if(s.field3dd4!==nullSprite){
   if(duration>300&&low(child(actor,0x2b8,50)))return child(actor,0x3b0);
   return look('field3dd4',s.field3dd4);
  }
  return child(actor,0x3b0);
 }
 function traitValue(target,index){
  const trait=nativePetzInfoTraits(target.execution.field4b64.field9b0.field0)[index],table=trait.field0;
  if((table?.address??table)===0x5a95bc)return signed(trait.field4);
  return call('invokeNativeBiorhythmTraitVirtual',trait,table,0xc);
 }
 function reached(actor,target){
  if(nil(target))return false;
  const adapter={
   getSpriteLocation(_owner,target){const p=child(actor,0x318,{},target);return{x:p.field0,y:p.field4};},
   getSpriteDrawRect(_owner,target){const r=child(actor,0x328,{},target);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};},
   getSpriteRotation(_owner,target){return child(actor,0x374,target);},
   isSpriteInShelf(_owner,target){return low(child(actor,0x348,target));},
   isSpriteAboveHorizon(_owner,target){return low(child(actor,0x364,target));},
   getSmartReferenceTarget(){return actor.execution.field3dd4;},
   ptToPtAngle(_owner,a,b){return child(actor,0x37c,{field0:a.x,field4:a.y},{field0:b.x,field4:b.y});},
  };
  return createNativeLocomotionReached(actor,adapter).isLocomotionTargetReached(target);
 }
 function invoke(actor,table,slot,...args){
  if(slot===0x10||slot===0x1c)return types.invoke(actor,table,slot,...args);
  if(!known(table)&&!(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x318,0x364,0x368].includes(slot)))return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
  if(slot===0x53c)return classify(actor,...args);
  if(slot===0x2b8)return createNativePetGoalPause(world).child(actor,table,slot,...args);
  if(slot===0x56c)return gaze(actor,...args);
  //4f4270 Pet+68c: look at a sprite through +dc(1,target,0,2500,1).
  if(slot===0x68c)return child(actor,0xdc,1,args[0],0,2500,1);
  //4f6480 Pet+758: look at +3de4, set three aim targets, then +3d0 (4b7610).
  if(slot===0x758){const f=createNativeFudgerControls(actor,world);child(actor,0x68c,actor.execution.field3de4);f.setAimTarget(0x408,0);f.setAimTarget(0x4c0,0x2a);f.setAimTarget(0x578,0);child(actor,0x3d0);return;}
  if(slot===0x3d0)return createNativePetSleepTogetherGeometry(world).invoke(actor,table,slot,...args);
  //528820 Pet+544: if the +328 rectangle leaves the 50-pixel inset view and +47c
  // is false, publish the +318 point clamped onscreen. 4098f0's trace is a RET.
  if(slot===0x544){const s=actor.execution,rect={};child(actor,0x328,rect,actor);const right=(shellField(call('getShell'),0x2b4)-50)|0,left=(shellField(call('getShell'),0x2ac)+50)|0,bottom=(shellField(call('getShell'),0x2b8)-50)|0,top=(shellField(call('getShell'),0x2b0)+50)|0;
   const pastRight=signed(rect.field0)>right,pastLeft=signed(rect.field8)<left,pastBottom=signed(rect.field4)>bottom,pastTop=signed(rect.fieldc)<top;
   if(!pastRight&&!pastLeft&&!pastBottom&&!pastTop||low(child(actor,0x47c)))return 0;
   const p=child(actor,0x318,{},actor),out=args[0];out.field0=p.field0;out.field4=p.field4;if(pastRight)out.field0=(right-signed(s.field3e04))|0;if(pastLeft)out.field0=(signed(s.field3e04)+left)|0;if(pastBottom)out.field4=(bottom-signed(s.field3e08))|0;if(pastTop)out.field4=(signed(s.field3e08)+top)|0;return 1;}
  if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);
  //529840 retains the requested action through layered playback. Concrete
  //+570 overrides are constant getters; their complete bodies are source-pinned.
  if(slot===0x564){const s=actor.execution;if(s.field3dbc!==0)return;if(nil(call('getShell').field30))return;const requested=args[0];if(requested===0)return;const opening=({103:102,106:105,109:108,112:111})[requested];if(opening!==undefined)child(actor,0x8c8,opening,1,1);s.field3dbc=requested;return;}
  if(slot===0x570){const name=getNativeBreedVtableEvidence(table)?.name;if(['B+W Shorthair.cat','Bunny.cat','Bulldog.dog','German Shepherd.dog','Papillon.dog','Pug.dog'].includes(name))return 103;if(['Siamese.cat','Poodle.dog'].includes(name))return 106;return 0;}
  if(slot===0x568){const s=actor.execution;if(s.field3dbc===0)return;if(nil(call('getShell').field30))return;const next=({103:104,106:107,109:110,112:113})[s.field3dbc];if(next!==undefined)child(actor,0x8c8,next,1,1);s.field3dbc=0;return;}
  if(slot===0x37c)return direction(...args);
  if(slot===0x8b4){const subtype=child(actor,0x18c,1),index=signed(args[0]),table=subtype===0?actions0:actions1;if(index<0||index>=table.length)return call('readNativeLocomotionActionOutsideTable',subtype===0?0x653ebc:0x653f30,index);return table[index];}
  if(slot===0x18c)return signed(actor.execution[`field${(0x3ac4+Math.imul(signed(args[0]),4)).toString(16)}`]);
  if([0x8b8,0x8bc,0x8c8].includes(slot))return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
  if(slot===0x540)return reached(actor,args[0]);
  if(slot===0x550)return createNativePetLocomotionAdjustment(world).invoke(actor,table,slot,...args);
  if(slot===0x54c)return createNativePetLocomotionCase(world).invoke(actor,table,slot,...args);
  if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
  if(slot===0x26c||slot===0x270){const target=args[0];return nil(target)?0:child(target,slot===0x26c?0x10:0x1c);}
  if(slot===0x374){const target=args[0];if(low(child(actor,0x26c,target)))return target.execution.field32dc;if(low(child(actor,0x270,target)))return target.execution.field31f8;return 0;}
  if(slot===0x364){if(nil(args[0]))return 0;const p={};child(actor,0x318,p,args[0]);return child(actor,0x368,p.field0,p.field4);}
  if(slot===0x368){const manager=world.global66a820;if(!manager)fail('global66a820');const point={field0:args[0],field4:args[1]},captured=manager.field0,horizon=[NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib].includes(captured)?0:world.invokeNativeLocomotionWorldVirtual===undefined?createNativePetRestoredAdmission(world).floor(manager,captured,point):call('invokeNativeLocomotionWorldVirtual',manager,captured,0xbc,point);return horizon>point.field4;}
  if(slot===0x480){const age=traitValue(actor,8);return age>=6&&age<12;}
  if(slot===0x72c){const target=args[0];return low(child(target,0x10))?traitValue(target,args[1]):50;}
  if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
  if(slot===0x31c){const first={},second={};child(actor,0x318,first,args[0]);child(actor,0x318,second,args[1]);const angle=child(actor,0x37c,second,first);return angle===0x7fff?0:angle;}
  if(slot===0x414)return createNativeTraitMapping(actor,world).value(args[1],args[0]);
  if([0x348,0xdc,0x3b0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x3ac)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
  return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
 }
 return {invoke,hostServices:{invokeNativePetLocomotionVirtual:invoke}};
}
