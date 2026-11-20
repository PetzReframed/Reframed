import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetCasePosition} from './native-pet-case-position.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeToyUse} from './native-toy-use.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {isNativeAlpoSpriteTable,isNativeAlpoSharedSetUsedTable} from './native-alpo-sprite-tables.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';

// State19 BounceDock4fbb20..4fc0ad, descriptor5bdf4c; target point4fd460..4fd523.
// Pending native arguments survive8bc (RET4) and e8 (RET4) and belong to
//8f8's eight parameters. The predicted point and current target use distinct
// automatic cells. The result DWORD reuses the caller's former owner argument.
export function createNativePetStateBounceDock(world){
 const fail=n=>{throw Error(`Native bounce docking requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const child=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 const floor=(point)=>{const area=world.global66a820;return world.invokeNativeBounceDockAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,point):call('invokeNativeBounceDockAreaVirtual',area,area.field0,0xbc,point);};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeBounceDockVirtual!==undefined)return call('invokeNativeBounceDockVirtual',actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  // +274 of the 541 AlpoSprite classes that keep AlpoSprite::SetUsed 4a88f0 (pets and the Mouse, whose +2a8 is
  // the RET8 519180, keep their routes below): +220 is SetGrabbing 4a86e0 in all 612, +2a8 the class's own sound.
  if(slot===0x274&&!known(table)&&table?.address!==0x5b7124&&isNativeAlpoSharedSetUsedTable(table)){const toy=createNativeToyUpdateVirtuals(world);return createNativeToyUse(world,(a,t,s,...rest)=>s===0x220?setNativeAlpoHolder(a,world,...rest):toy(a,t,s,...rest)).use(actor,...args);}
  if(nativeFamilyRoomToyKind(table)&&[0x18c,0x274].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if((nativeAdoptionBallKind(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table)))&&slot===0x274)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //Plush module bodies 1970/1830/1810, Sprite_Chew 495aa0, otherwise SetUsed 4a88f0
  // MouseSprite 5b7124 keeps Alpo SetUsed 4a88f0, SetHolder 4a86e0 and the RET8 sound event 519180,
 // reached when State 32's exit uses a caught Mouse.
 if(table?.address===0x5b7124&&[0x274,0x220,0x2a8].includes(slot))return slot===0x274?createNativeToyUse(world,invoke).use(actor,...args):slot===0x220?setNativeAlpoHolder(actor,world,...args):undefined;
 if(isNativeEnchantedBoxTable(table)&&slot===0x274)return; //Enchanted Box 10002300 and Haunted Box 10002860 SetUsed: RET 4
 if(isNativeCaseTable(table)&&slot===0x274)return createNativeCasePhases(world).root(actor,table,slot,...args); //Case::Used 4e2de0 (the Case keeps AlpoSprite's grabbable +3667)
 // targetPoint asks a non-pet target's +f8: ScriptSprite::GetBallPoint 47f0c0 in all 612 AlpoSprite classes.
 if(slot===0xf8&&!known(table)&&isNativeAlpoSpriteTable(table)){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
 if(!known(table))return call('invokeUnknownNativeBounceDockVirtual',actor,table,slot,...args);
  // All32 Pet breed tables inherit Alpo Used4a88f0/SetHolder4a86e0;
  // their sound-event override519180 is RET8, not Alpo's sound dispatcher.
  if(slot===0x274)return createNativeToyUse(world,invoke).use(actor,...args);
  if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
  if(slot===0x2a8)return;
  if(slot===0x488)return createNativePetTrickSelection(actor,world).youngAge();
  if(slot===0x4cc)return targetPoint(actor,...args);
  if(slot===0x8f8)return predict(actor,...args);
  if(slot===0x84)return world.resetStack===undefined?createNativeStackReset(actor,world).resetStack(...args):call('resetStack',actor,...args);
  // Pet+bc is SupressNextAutoTransition480a60; ResetAllLayeredActions is +b0.
  if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
  if([0x8b4,0x31c,0x374,0x368].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
  if([0x350,0x4a0,0xdc].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
  if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
  if(slot===0x354)return createNativePetCasePosition(world).test(actor,...args);
  if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if([0x8bc,0x8b8,0xac].includes(slot))return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
  if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
  if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(args[0]);
  return call('invokeUnknownNativeBounceDockVirtual',actor,table,slot,...args);
 }
 function scratch(actor,size){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeBounceDockStackBytes',actor,size);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)fail('shared actor and exact automatic bytes');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw)};}
 function targetPoint(actor,out,target,selector){
  const {heap,raw,views}=scratch(actor,24),s=actor.execution;
  function body(){
   if(selector===-1){const point=views.record(0,8);child(actor,0x318,point,target);const ground=floor(point);let y=point.field4;
    if(ground>y){const rect=views.record(8,16);child(actor,0x328,rect,target);y=rect.fieldc>=ground?(ground+1)|0:point.field4;}
    const x=point.field0;out.field0=x;out.field4=y;return out;
   }
   if(selector===child(actor,0xe8,29))child(actor,0x318,out,s.field4aec);
   else child(target,0xf8,out,selector);
   return out;
  }
  let result;try{result=body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);return result;
 }
 function* completeTask(actor,phase){const manager=actor.execution.field3d50,table=manager.field0;
  if(world.callNativePetManagerVirtual!==undefined||table?.address!==0x5bf1ec)return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,phase));
  manager.field14[0].field74=phase;
  if(manager.field0?.address===0x5bf1ec)yield* createNativePettingCleanup(actor,world).updateGoalsTask(manager);else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14));
 }
 //57e0f0..57e24e predicts a ball position using an owned saved frame state.
 //The non-aligned path has the original100 PopScript limit; aligned requests
 //always execute exactly two PopScript calls, regardless of their status.
 function predict(actor,out,ball,first,second,angle,x,y,alignBall){
  const {heap,raw,views}=scratch(actor,16),s=actor.execution,point=views.record(0,8),anchor=views.record(8,8),snapshot=createNativePetPickupApproach(world);
  function body(){
   snapshot.save(actor,0);child(actor,0xdc,0,0,0,2500,0);
   s.field31f8=angle;s.field320c=0;s.field3210=0;s.field3214=0;
   child(actor,0x84,alignBall!==-1?2:0,5);if(alignBall!==-1)child(actor,0xbc);
   if(first!==-1)child(actor,0xac,first,-1,0);if(second!==-1)child(actor,0xac,second,-1,0);
   const pop=()=>world.popNativeBounceDockScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativeBounceDockScript',actor);
   if(alignBall!==-1){pop();pop();}else for(let count=0;count<100;count++)if(pop()&1)break;
   child(actor,0xf8,point,ball);
   if(alignBall!==-1){child(actor,0xf8,anchor,alignBall);const dx=(x-anchor.field0)|0,px=(point.field0+dx)|0,py=point.field4,dy=(y-anchor.field4)|0;point.field0=px;point.field4=(py+dy)|0;}
   snapshot.restore(actor);const px=point.field0,py=point.field4;out.field0=px;out.field4=py;return out;
  }
  let result;try{result=body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);return result;
 }
 const pointDistance=(a,b)=>nativeRoundedPointDistance({x:a.field0,y:a.field4},{x:b.field0,y:b.field4});
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('Pet RTTI4fbb3a');
  //24 local bytes, return address and three caller argument DWORDs. Two
  //arguments become scratch after their last native use (result28, distance32).
  const {heap,raw,views}=scratch(actor,40),s=actor.execution,point=views.record(0,8),rect=views.record(8,16),outPoint=views.record(8,16),result=views.record(28,4),data=new DataView(raw.buffer,raw.byteOffset,raw.length);
  heap.writePointer(raw,28,actor);data.setInt32(32,Number(enter),true);data.setInt32(36,Number(exit),true);
  const ownerRaw=heap.owner(actor),actorOffset=heap.bytes(actor).byteOffset-ownerRaw.byteOffset,dock=createNativeHeapRecordViews(heap,ownerRaw).record(actorOffset+0x3cc4,8);
  function* body(){
   if(low(enter)){
    const capturedRandom=world.nextRandom;if(typeof capturedRandom!=='function')fail('nextRandom');
    const roll=()=>((randomSample(()=>capturedRandom.call(world))>>2)%100);
    s.flag4920=0;
    if(roll()<0&&s.field302c===child(actor,0x8b4,5))s.field4b30=72;
    else{const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');s.field4b30=shell.field30!==null&&shell.field30!==0&&(low(child(actor,0x488))||roll()>=50)?69:70;}
    const p=child(actor,0x4cc,outPoint,s.field4b1c,s.field3c7c);s.field3cc4=p.field0;const offsetY=s.field3c88,y=p.field4,offsetX=s.field3c84;s.field3cc8=y;s.field3cc8=(s.field3cc8+offsetY)|0;s.field3cc4=(s.field3cc4+offsetX)|0;
    let differentShelf=false;if(low(child(actor,0x350))){const first=Number(child(actor,0x354,s.field4b1c,1))&255;differentShelf=(Number(child(actor,0x354,actor,1))&255)!==first;}
    if(!low(child(actor,0x368,dock.field0,dock.field4))&&!differentShelf){
     let angle;
     if(s.field3c80!==-999)angle=low(child(actor,0x26c,s.field4b2c))?normalizePetzAngle((child(actor,0x374,s.field4b2c)+s.field3c80)|0):s.field3c80;
     else if(((s.field3cc8-floor(dock))|0)<50){angle=child(actor,0x374,actor);if(angle>=0&&angle<96)angle=96+(randomSample(()=>call('nextRandom'))>>2)%32;else if(angle<0&&angle>-96)angle=-127+(randomSample(()=>call('nextRandom'))>>2)%32;}
     else angle=child(actor,0x31c,s.field4b1c,actor);
     angle=normalizePetzAngle(angle);
     const y=dock.field4,x=dock.field0,captured=s.field0,ball=s.field3cb0,action=invoke(actor,captured,0x8bc,s.field3c6c),foot=child(actor,0xe8,6);
     invoke(actor,captured,0x8f8,point,foot,action,-1,angle,x,y,ball);
     const py=point.field4,px=point.field0,queueTable=s.field0,queueBall=invoke(actor,queueTable,0xe8,6);
     invoke(actor,queueTable,0x90,0x40000039,0,2000,0x4000003a,0,angle,0x40000004,queueBall,px,py,0x40000063);
     const savedX=point.field0,savedY=point.field4;s.field4b70=savedX;s.field4b74=savedY;
    }else s.field4b30=1;
    child(actor,0x8b8,s.field4b30);
   }
   if(low(exit)){s.flag4920=1;return;}
   if(low(child(actor,0x4a0,result)))return;
   if(s.field3068&1){const table=s.field0,ball=invoke(actor,table,0xe8,6);invoke(actor,table,0xf8,point,ball);child(actor,0x328,rect,actor);
    const dy=(s.field4b74-point.field4)|0,dx=(s.field4b70-point.field0)|0,right=(rect.field8+dx)|0,top=(rect.field4+dy)|0,left=(rect.field0+dx)|0,bottom=(rect.fieldc+dy)|0;
    rect.field8=right;rect.field0=left;rect.field4=top;rect.fieldc=bottom;child(actor,0x2c,rect);
    if(child(s.field4b1c,0x18c,2)===22)child(s.field4b1c,0x274,actor);
   }
   if(!(result.field0&1))return;
   child(actor,0x4cc,point,s.field4b1c,s.field3c7c);point.field0=(point.field0+s.field3c84)|0;point.field4=(point.field4+s.field3c88)|0;
   const range=pointDistance(dock,point);data.setInt32(32,range,true);const near=range<=s.field3c70,table=s.field0,ball=invoke(actor,table,0xe8,6);invoke(actor,table,0xf8,outPoint,ball);
   const remaining=pointDistance({field0:s.field4b70,field4:s.field4b74},outPoint);data.setInt32(32,remaining,true);
   yield* completeTask(actor,near&&remaining<=15&&s.field4b30!==1?3:4);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,targetPoint,predict,invoke};
}
