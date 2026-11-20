import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAlpoPhysics,spurtNativeAlpoFromShelf} from './native-alpo-physics.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeCircusWagonTable} from './native-circus-wagon-shelves.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {createNativeCursorMove} from './native-cursor-move.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetCaseOpen} from './native-pet-case-open.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
import {createNativePetSwattingSelection} from './native-pet-swatting-selection.js';
// StateSwatting62,578bb0..579923, descriptor5bf6f4. The 288-byte frame
// retains original reference/point unions and five native exception scopes.
export function createNativePetState62(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native state62 requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native state62 requires synchronous ${n}.`);return r;},fallback=createNativePetState13(world);
 function invoke(a,t,slot,...args){
  if(world.invokeNativeState62Virtual!==undefined)return call('invokeNativeState62Virtual',a,t,slot,...args);
  //The swat target, its container and a held toy receive their own toy bodies (the Gold Hoop is a ball root).
  if([0x298,0x274,0x2a8].includes(slot)&&toy(t))return createNativeToyUpdateVirtuals(world)(a,t,slot,...args);
  if(slot===0x1f0&&toy(t))return spurt(a,...args);
  //A toy's Circus Wagon (Circus.env 6650) or Kitchen cabinet (EXE 5ba224, Kitchen.env 61c0) imports SetVelocity4a89e0
  //(ordinal 6307) and SetUsed4a88f0 (ordinal 6290); the cabinet's SetUsed reaches its own +2a8 4e0530 (ordinal 5669).
  if(slot===0x298&&container(t))return setNativeAlpoVelocity(a,...args);
  if(slot===0x274&&container(t))return createNativeToyUpdateVirtuals(world)(a,t,slot,...args);
  if(slot===0x260||slot===0x270)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);
  if(known(t)){
   if(slot===0x330)return createNativePetTargetMotion(world).invoke(a,t,slot,...args);
   if(slot===0x3d4||slot===0x8c0||slot===0x8c4)return createNativePetStateLedgeJump(world).invoke(a,t,slot,...args);
   if(slot===0x614||slot===0x618)return createNativePetSwattingSelection(world).invoke(a,t,slot,...args);
   if(slot===0x34c)return createNativePetCaseOpen(world).invoke(a,t,slot,...args);
   if(slot===0x358)return createNativePetAreaExit(world).restricted(a,...args);
   if(slot===0x3b0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
  }
  return fallback.invoke(a,t,slot,...args);
 }
 const toy=t=>nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||isNativeEnchantedBoxTable(t),container=t=>isNativeCircusWagonTable(t)||isNativeKitchenCabinetTable(t);
 //AlpoSprite::SpurtFromShelf4a9950, +1f0 of every Family Room, starter, ball and Enchanted/Haunted Box root.
 function spurt(a,speed,angle){spurtNativeAlpoFromShelf(a,speed,angle,(x,captured,slot,arg)=>{if(world.invokeNativeState62Physics===undefined)createNativeAlpoPhysics(world).invoke(x,captured,slot,arg);else call('invokeNativeState62Physics',x,captured,slot,arg);});}
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeState62StackBytes',288);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==288)throw Error('Native state62 requires shared actor and288 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),translate=createNativePetLocomotionCase(world).translate;let active=null;
  const local=(at,size=4)=>views.record(at-16,size),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),target=(slot,...args)=>{const a=s.field4b1c;return invoke(a,a.execution.field0,slot,...args);};
  const sample=(fn=world.nextRandom)=>randomSample(()=>{if(typeof fn!=='function')throw Error('Native state62 requires captured RNG.');return fn.call(world);})>>2,percent=fn=>sample(fn)%100,shell=()=>call('getShlGlobals'),cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
  const m=function*(slot,...args){const r=s.field3d50;if(world.invokeNativeState62ManagerVirtual!==undefined)return (yield* resolveNativeTaskResultTask(call('invokeNativeState62ManagerVirtual',r,r.field0,slot,...args)));if(slot===0xc&&r.field0?.address===0x5bf1ec)return r.field14[0];return (yield* resolveNativeTaskResultTask(createNativePetStateEnterDoor(world).managerVirtualTask(r,slot,...args)));};
  const newState=id=>world.newNativeState62===undefined?createNativePetState(actor,world).newStateTask(id):call('newNativeState62',actor,id);
  const trait=index=>{const row=nativePetzInfoTraits(s.field4b64.field9b0.field0)[index],t=row.field0;return t?.address===0x5a95bc?row.field4:call('invokeNativeState62TraitVirtual',row,t,0xc);};
  const rectangle=r=>[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom];
  function ref(at){for(const n of[0,4,8,12])views.pointers.add(at-16+n);return refs.caseReference(local(at,16));}
  function retire(r){const next=r.field4;active=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r)links.detach(r);}
  function caseAction(at,out,point){const r=ref(at),a=r.fieldc,y=point.field4,x=point.field0,t=a.execution.field0;active=r;invoke(a,t,0x298,local(out,16),x,y);retire(r);}
  function furniture(host){return nil(host)?null:world.castNativeState62Furniture===undefined?call('castNativeHost',actor,host,'AlpoSprite'):call('castNativeState62Furniture',host,0,0x63bf30,0x63bfb0,0);}
  function* finishContactTask(){if(low(s.flag4b6c)&&percent()<75){(yield* resolveNativeTaskResultTask(m(0x5c,3)));return;}(yield* resolveNativeTaskResultTask(newState(62)));}
  function* contactTask(){
   const contactTable=s.field0;s.flag4b6c=1;const held=low(invoke(actor,contactTable,0x348,s.field4b1c)),caseOpen=held&&low(v(0x34c));let overlap=false,container=null;
   if(held&&low(v(0x350))){const own=rectangle(v(0x28)),r=ref(0x48);active=r;const rect=invoke(r.fieldc,r.fieldc.execution.field0,0x28),left=rect.field0??rect.left;active=null;const other=[left,rect.field4??rect.top,rect.field8??rect.right,rect.fieldc??rect.bottom];retire(r);overlap=own[0]<other[2]&&own[1]<other[3]&&own[2]>other[0]&&own[3]>other[1]&&((other[3]-own[3])|0)>10;}
   const onFurniture=!held&&low(v(0x358,s.field4b1c))&&!low(target(0x260));if(onFurniture)container=furniture(s.field4b1c.execution.field3b64);
   const directionMode=s.field4940,roll=sample(),angle=v(0x374,actor);let direction=normalizePetzAngle(directionMode===0?(angle+roll%50)|0:(angle-roll%50)|0);
   const point=local(0x14,8);
   if(cursor()===s.field4b1c&&cursor().execution.field3cbc<8400){const p=v(0x318,local(0xa8,8),s.field4b1c);point.field0=p.field0;point.field4=p.field4;translate(point,direction,50);(world.moveNativeState62Cursor45f250===undefined?createNativeCursorMove(world).move(world.global663238,point):call('moveNativeState62Cursor45f250',world.global663238,point));(yield* resolveNativeTaskResultTask(finishContactTask()));return;}
   if(held)direction=(-direction)|0;point.field4=0;point.field0=0;
   if(caseOpen||overlap){translate(point,direction,25);caseAction(0x98,0xd8,point);const r=ref(0x68),a=r.fieldc,t=a.execution.field0;active=r;const sound=5+sample()%7;invoke(a,t,0x2a4,local(0x11c,20),sound,0,100,0,0);retire(r);(yield* resolveNativeTaskResultTask(finishContactTask()));return;}
   let differentCase=false;if(held){const r=ref(0x88);differentCase=s.field4b1c!==r.fieldc;retire(r);}
   if(differentCase||onFurniture){const move=local(0x30,8);move.field0=0;move.field4=0;translate(move,direction,10);
    if(held){caseAction(0x58,0xe8,move);const r=ref(0x78),a=r.fieldc,t=a.execution.field0;active=r;const sound=5+sample()%7;invoke(a,t,0x2a4,local(0x108,20),sound,0,100,0,0);retire(r);}
    else if(onFurniture){const t=container.execution.field0;invoke(container,t,0x298,local(0xc8,16),move.field0,move.field4);invoke(container,container.execution.field0,0x274,actor);}
    const id=(yield* resolveNativeTaskResultTask(m(0xc))).field4;if(![102,41,61].includes(id)&&percent()>=50){(yield* resolveNativeTaskResultTask(finishContactTask()));return;}
   }
   if(target(0x18c,0)!==6){(yield* resolveNativeTaskResultTask(finishContactTask()));return;}
   let distance;if(!held&&!onFurniture)distance=(100-Math.trunc(target(0x18c,8)/2))|0;else{createNativeSceneMembership(world).addToCurrent(world.global66a810,s.field4b1c,-1);distance=10;}
   translate(point,direction,distance);const pinned=low(target(0x260));
   if(!pinned&&!held)target(0x298,local(0xf8,16),point.field0,point.field4);
   else if(held){const a=s.field4b1c,t=a.execution.field0,random=sample()%256-128;invoke(a,t,0x1f0,30,random);}
   target(0x274,actor);if(target(0x18c,2)===32)target(0x2a8,1,-1);
   //4098f0 is RET, but the debug call's argument-side owner angle read is real.
   const identity=s.field4b1c.execution.field3694;void identity;v(0x374,actor);
   if(held){(yield* resolveNativeTaskResultTask(m(0x5c,3)));return;}(yield* resolveNativeTaskResultTask(finishContactTask()));
  }
  function* selectTask(){
   if(!(local(0x40).field0&1))return;
   const t=s.field0,peer=s.field4b1c,ball=invoke(actor,t,0xe8,4);let category=invoke(actor,t,0x618,peer,ball),first=-1,second=-1;const originalCategory=category;
   if(v(0x18c,1)===0){
    if(nil(shell().field30)&&(category===8||category===6))category=7;
    switch(category){
     case 1:first=91;second=92;break;
     case 2:first=s.field494c===1?75:84;second=s.field494c===1?79:89;break;
     case 3:first=s.field494c===1?74:82;second=s.field494c===1?78:87;break;
     case 4:first=second=98;break;
     case 5:first=second=101;break;
     case 6:first=83;second=88;s.field494c=2;break;
     case 7:{const threshold=Math.trunc(trait(8)/4);if(percent()<threshold)first=second=549;else{first=243;second=244;}break;}
     case 8:first=94;second=95;if(s.field4948===8){const threshold=(10+Math.trunc(Math.imul(50,(100-trait(8))|0)/100))|0;if(percent()<threshold){v(0x8c0,309);if(percent()<75)(yield* resolveNativeTaskResultTask(m(0x5c,4)));else (yield* resolveNativeTaskResultTask(newState(62)));return;}category=originalCategory;}break;
    }
   }else{if(nil(shell().field30))category=3;if(category>=1&&category<=8){if(category<=2){first=311;second=312;}else{first=569;second=572;}}}
   let action=s.field4940===0?first:second;const random=world.nextRandom;if(percent(random)<75)v(0x820,31);if(v(0x18c,1)===0)v(0x8c0,action);else v(0x8c4,action);v(0x8dc,1,1);
   if(category!==s.field4948){s.field4948=category;s.flag4944=0;}s.field4b68=(s.field4b68+(s.field4948===8?2:1))|0;
   if(percent(random)<30&&!nil(shell().field30))s.field4940=Number(percent(random)>=50);else if(percent(random)<20&&!nil(shell().field30))s.field494c=1+Number(percent(random)>=50);
   const limit=Math.trunc(trait(0)/20);if(s.field4b68>limit&&percent(random)<50){(yield* resolveNativeTaskResultTask(newState(63)));return;}
   if(low(v(0x270,s.field4b1c))){const a=s.field4b1c,ah=nativeRuntimeMemoryFor(a),av=ah?createNativeHeapRecordViews(ah,ah.owner(a)):null;if(av)av.pointers.add(0x3d00);const machine=a.stateMachine??(av?av.record(0x3d00,16):a.execution.field3d00);if((world.invokeNativeState62TargetStateVirtual===undefined&&(machine.field0===NATIVE_MOUSE_SPRITE_TABLES.state||isNativeBreedStateVtable(machine.field0)||[0x5ab4b4,0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270].includes(machine.field0?.address))?machine.field4:call('invokeNativeState62TargetStateVirtual',a,machine,machine.field0,8))===1){(yield* resolveNativeTaskResultTask(newState(63)));return;}}
   v(0x4a0,local(0x40));
  }
  function* bodyTask(){const random=world.nextRandom;
   if(low(enter)){const table=s.field0;s.flag4944=0;s.flag4b6c=0;const moving=low(invoke(actor,table,0x330,s.field4b1c));if(percent(random)<50&&(cursor()===s.field4b1c||moving))v(0x3b0);else v(0xdc,1,s.field4b1c,0,2500,0);const roll=sample(random);s.field4948=0;s.field494c=1;s.field4b68=0;s.field4940=Number(roll%100>=50);}
   if(low(exit)||low(v(0x4a0,local(0x40))))return;
   if(s.field3068&(1<<7)){
    const peer=s.field4b1c,t=s.field0,ball=invoke(actor,t,0xe8,4);invoke(actor,t,0x3d4,ball,local(0xb0,8),peer,local(0xb8,8),local(0x44),local(0xc0,8));v(0xdc,1,s.field4b1c,0,2500,0);
    if(local(0x44).field0>=0&&local(0x44).field0<=3){let outside;
     if(low(v(0x358,s.field4b1c))){const container=furniture(s.field4b1c.execution.field3b64);if(nil(container))outside=true;else{const ball=v(0xe8,s.field4940===0?6:7);v(0xf8,local(0x20,8),ball);const r=rectangle(invoke(container,container.execution.field0,0x28)),p=local(0x20,8);outside=!(p.field0>=r[0]&&p.field0<r[2]&&p.field4>=r[1]&&p.field4<r[3]);}}
     else outside=v(0x614)>50;
     if(!outside){(yield* resolveNativeTaskResultTask(contactTask()));return;}
     if(low(s.flag4944)){(yield* resolveNativeTaskResultTask(newState(63)));return;}const old=s.field4940;s.flag4944=1;s.field4940=Number(old!==1);
     if(percent(random)<25)v(0x8b8,97);else if(percent(random)<25)v(0x8b8,98);
    }
   }
   (yield* resolveNativeTaskResultTask(selectTask()));
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
