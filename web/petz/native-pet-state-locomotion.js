import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePetCaseKick} from './native-pet-case-kick.js';
import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_LAIR_TABLES,isNativeLairTable} from './native-family-room-lair.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetLocomotionChoice} from './native-pet-locomotion-choice.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativePettingCleanup,createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {normalizePetzAngle} from './motion.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from './native-pet-utility-sprites.js';
import {randomSample} from './goal-selection.js';
import {createNativePetHandleCatnipped} from './native-pet-handle-catnipped.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativePetState} from './native-pet-state.js';

// State4 table5bf170 ->524f70. Entry and ordinary admission-mode progression
// and the reached completed-action prefixes are recovered here. Remaining decisions and
// distinct shelf/offset/moving-target branches retain their exact boundaries.
export function createNativePetStateLocomotion(world){
 const fail=at=>{throw Error(`Native pet locomotion requires source branch ${at}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n==='invokeUnknownNativePetLocomotionVirtual'?`${n} (slot0x${a[2]?.toString(16)}, table ${a[1]?.module?.container??'EXE'}:${a[1]?.rva!==undefined?'rva0x'+a[1].rva.toString(16):'0x'+Number(a[1]?.address).toString(16)})`:n);const v=world[n].call(world,...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const low=v=>(Number(v)&255)!==0,nil=v=>v===null||v===0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const shell=()=>call('getShell');
 function invoke(actor,table,slot,...args){
  // GetDrawRect 420c10 is shared by every verified AlpoSprite, including a swat target's furniture (State62).
  if(slot===0x28&&(table===NATIVE_CASE_TABLES.root||isNativeAlpoSpriteTable(table)))return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
  if(slot===0x38&&isNativeUtilitySpriteTable(table))return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x18c)return known(table)&&world.invokeNativePetLocomotionVirtual!==undefined?call('invokeNativePetLocomotionVirtual',actor,table,slot,...args):createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(!known(table)&&!(slot===0x27c&&([NATIVE_MOUSE_SPRITE_TABLES.root,NATIVE_DOOR_TABLES.root,NATIVE_CASE_TABLES.root,NATIVE_LAIR_TABLES.root,NATIVE_CURSOR_TABLES.root,NATIVE_UTILITY_SPRITE_VTABLES.root].includes(table)||nativeFamilyRoomBackgroundKind(table)||nativeFamilyRoomToyKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativePictureFrameTable(table)||isNativeEnchantedBoxTable(table)||isNativeLairTable(table)||nativeKitchenPropKind(table)!==null||isNativeKitchenCabinetTable(table))))return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
  if(slot===0x950)return createNativePetCaseKick(world).executeTask(actor);
  if(slot===0x81c)return createNativePetVocalizationSelection(world).invoke(actor,table,slot,...args);
  if(slot===0x924)return createNativePetVocalizationSelection(world).child(actor,table,slot,...args);
  if(slot===0xf8)return createNativePetCaseZSort(world).invoke(actor,table,slot,...args);
  if(slot===0x330&&known(table))return createNativePetCaseZSort(world).invoke(actor,table,slot,...args);
  if((slot===0x97c||slot===0x3dc)&&known(table))return createNativePetPickupApproach(world).invoke(actor,table,slot,...args);
  if(slot===0x28)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
  if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args);
  if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
  if([0x8b8,0x8bc,0x8c8,0x8dc].includes(slot))return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
  if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
  if(slot===0xd8)return createNativeReferenceLink(world).assign(actor.execution.field3368,args[0]===0?null:args[0]);
  if(slot===0x424)return createNativeScriptSpriteSelection(world).invoke(actor,table,slot,...args);
  if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
  if(slot===0x610)return createNativePetBiorhythmUpdate(world).invoke(actor,table,slot,...args);
  if(slot===0x94)return createNativeStackScheduling(actor,world).getLayeredFramesRemaining(...args);
  if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args);
  if(slot===0x908){const manager=actor.execution.field3d50,token=manager.field0?.address===0x5bf1ec?manager.field14[0]:call('callNativePetManagerVirtual',manager,0xc),index=token.field4;if(index<0)return null;const registry=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');return index>=registry.field4?null:registry.field0[index];}
  if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
  if(slot===0x3e0&&known(table))return createNativePetSleepTogetherGeometry(world).invoke(actor,table,slot,...args);
  if(slot===0x55c)return createNativePetPickupApproach(world).approach(actor);
  if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
  if(slot===0x370&&known(table))return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args); //AmIOverlappingWithSprite1 4b5fd0
  if(slot===0x27c){//AlpoSprite::GetSpeed 420b50 (fld [ecx+3bd0]): every breed, every scene module's Alpo class (lairs, props, cabinets)
   const own=nativeFamilyRoomToyKind(table);if(own==='bfly'||own==='bubble')return 1;if(own==='redcar')return 10; //own module GetSpeed, fld [k]; ret: Flowers Sprite_BFly 100012b0 (1.0 at 100058a0), Surprise Sprite_Bubl 10001230 (1.0 at 100048a0), Red Toy Car 100012a0 (10.0 at 10005808)
   const bytes=nativeRuntimeMemoryFor(actor).bytes(actor,0x3bd0,8);return new DataView(bytes.buffer,bytes.byteOffset,8).getFloat64(0,true);}
  if([0x53c,0x56c,0x37c,0x8b4,0x414,0x480,0x72c,0x550,0x540,0x18c,0x31c,0x374,0x564,0x568,0x570,0x54c].includes(slot))return world.invokeNativePetLocomotionVirtual===undefined?createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args):call('invokeNativePetLocomotionVirtual',actor,table,slot,...args);
  if(slot===0x26c){const target=args[0];if(nil(target))return 0;const captured=target.execution.field0;if(known(captured))return 1;if(isNativeUtilitySpriteTable(captured))return 0;return call('invokeUnknownNativePetLocomotionVirtual',target,captured,0x10);}
  if([0x310,0xe8,0x348,0x350,0x4a0,0xdc,0x2e8,0x3c4,0x3bc].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x8c4&&known(table))return createNativePetStateLedgeJump(world).invoke(actor,table,slot,...args); //PushDogAction 57d530
  return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
 }
 const virtual=(actor,slot,...args)=>world.invokeNativePetLocomotionStateVirtual===undefined?invoke(actor,actor.execution.field0,slot,...args):call('invokeNativePetLocomotionStateVirtual',actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('Pet RTTI524fa6');
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared heap actor');
  const raw=heap.registerStackStorage(call('getNativePetLocomotionStackBytes',0x1f0)),views=createNativeHeapRecordViews(heap,raw);
  // Native unions: ESP+34 floor-limit/POINT; ESP+84 Utility POINT/Character reference.
  // Record views cache by offset, so establish the widest live spans before use.
  views.record(0x24,8);views.record(0x2c,8);views.record(0x34,16);views.record(0x74,16);
  const local=offset=>views.record(offset-0x10,8),s=actor.execution;
  const current=()=>{const manager=s.field3d50;return manager.field0?.address===0x5bf1ec?manager.field14[0]:call('callNativePetManagerVirtual',manager,0xc);};
  try{
   const viewport=virtual(actor,0x53c,actor);views.record(0x2c,4).field0=viewport;raw[3]=0;
   const plan=current().field44,phase=current().field78;
   const jumping=plan===97&&(phase===36||phase===37),climbing=plan===97&&[44,48,45,49].includes(phase),special=plan===97&&(phase===52||phase===53);
   raw[0xb]=Number(jumping);raw[9]=Number(climbing);raw[0xa]=Number(special);
   if(low(enter)){
    s.field3e20=0;s.flag3c60=0;s.field3c64=10000;s.field3c68=10000;s.field4b68=0;s.flag3da0=Number(s.field3d84!==1);s.flag4b6c=0;
    s.flag3ea0=Number(s.flag3d71!==0&&nil(s.field3ef4)&&!low(virtual(actor,0x310)));
    virtual(actor,0x56c,0);
   }
   if(low(exit)){virtual(actor,0x600);virtual(actor,0x568);virtual(actor,0xd8,0);createNativeFudgerSetup(actor,world).resetStackFudger(0x1e0);heap.releaseStackStorage(raw);return;}
   const targetPoint=local(0x98),selfPoint=local(0x7c);
   virtual(actor,0x318,targetPoint,s.field3dd4);virtual(actor,0x318,selfPoint,actor);
   s.field3d98=s.field3d90;s.field3d9c=s.field3d94;s.field3d90=selfPoint.field0;s.field3d94=selfPoint.field4;
   raw[2]=0;local(0x74).field0=targetPoint.field0;local(0x74).field4=targetPoint.field4;
   views.pointers.add(4);
   let adjusted=false;
   if((shell()===null||shell().flag2b===0)&&!climbing&&!special){
    //525193..525289/525621..525637. Capture target bounds before the
    //separate live viewport reads; use a real utility actor for clipped goals.
    const rect=virtual(actor,0x328,views.record(0x14,16),s.field3dd4),top=rect.field4,left=rect.field0,right=rect.field8,bottom=rect.fieldc,point=local(0x74);
    views.record(0x38,4).field0=top;
    const readEdge=(owner,offset)=>{const memory=nativeRuntimeMemoryFor(owner);if(memory){const b=memory.bytes(owner,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const box=owner.field2ac;return box&&typeof box==='object'?box[({0x2ac:'left',0x2b0:'top',0x2b4:'right',0x2b8:'bottom'})[offset]]:owner['field'+offset.toString(16)];};const edge=offset=>readEdge(shell(),offset);
    if(right<edge(0x2ac)){point.field0=edge(0x2ac);raw[2]=1;}
    else if(left>edge(0x2b4)){point.field0=edge(0x2b4);raw[2]=1;}
    if(bottom<edge(0x2b0)){point.field4=edge(0x2b0);raw[2]=1;}
    else {const owner=shell(),savedTop=views.record(0x38,4).field0,bottomEdge=readEdge(owner,0x2b8);if(savedTop>bottomEdge){point.field4=edge(0x2b8);raw[2]=1;}}
    const area=world.global66a820,table=area.field0,floor=world.invokeNativePetLocomotionAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,table,point):call('invokeNativePetLocomotionAreaVirtual',area,table,0xbc,point);
    if(floor>bottom){point.field4=floor;raw[3]=Number(s.flag3d7d===0);adjusted=true;}
    else adjusted=raw[2]!==0;
    if(adjusted){const y=point.field4,helper=s.field4adc,x=point.field0,table=helper.execution.field0;views.record(4,4).field0=helper;(world.invokeNativePetLocomotionStateVirtual===undefined?invoke:(...args)=>call('invokeNativePetLocomotionStateVirtual',...args))(helper,table,0x38,local(0xa0),x,y);}
   }
   if(!adjusted)views.record(4,4).field0=s.field3dd4;
   if((s.field3da8!==0||s.field3dac!==0)&&low(virtual(actor,0x26c,s.field3dd4))){
    //5252b6..525328: +374 cleans one argument, so +3e0 receives the pre-pushed
    //(+3da8,+3dac,1) after the +318 point and angle: offset from the target.
    const target=s.field3dd4,helper=s.field4adc;views.record(4,4).field0=helper;
    const angle=virtual(actor,0x374,target),near=virtual(actor,0x318,local(0xa0),target),offset=virtual(actor,0x3e0,local(0xb0),near.field0,near.field4,angle,s.field3da8,s.field3dac,1);
    (world.invokeNativePetLocomotionStateVirtual===undefined?invoke:(...args)=>call('invokeNativePetLocomotionStateVirtual',...args))(helper,helper.execution.field0,0x38,local(0xa0),offset.field0,offset.field4);
   }
   const modelBall=virtual(actor,0xe8,0);
   if(s.field3db0!==modelBall&&low(virtual(actor,0x26c,s.field3dd4))){
    //525354..5253b2: utility target at the target's model ball, then gaze at it.
    const ball=s.field3db0,target=s.field3dd4,helper=s.field4adc;views.record(4,4).field0=helper;
    const point=virtual(target,0xf8,local(0xa0),ball),x=point.field0,y=point.field4;
    (world.invokeNativePetLocomotionStateVirtual===undefined?invoke:(...args)=>call('invokeNativePetLocomotionStateVirtual',...args))(helper,helper.execution.field0,0x38,local(0x30),x,y);
    virtual(actor,0xdc,1,s.field4adc,1,2500,0);
   }
   if(s.field3d84===3){
    //5253c0..52569f moving-target lead: when the current action is the mode-5
    //walk and the selected target moves at least 5.0, two temporary references
    //(5b57ec) take its last two +97c history points; +97c cleans three arguments,
    //so +3dc(out, 10|12, x2, y2, x1, y1) receives the first point pre-pushed.
    const captured=s.field302c;
    if(captured===virtual(actor,0x8b4,5)&&!low(virtual(actor,0x330,views.record(4,4).field0))){
     const selected=views.record(4,4).field0;
     if(virtual(selected,0x27c)>=5){
      const links=createNativeReferenceLink(world),offsets=[0x14,0x18,0x1c,0x20,0x34,0x38,0x3c,0x40],active=[];for(const o of offsets)views.pointers.add(o);
      const temporary=at=>{const r=constructNativeSpriteReference(views.record(at,16));active.push(r);links.assign(r,selected);return r;};
      const retire=r=>{r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(r.field4!==r)links.detach(r);active.splice(active.indexOf(r),1);};
      let first,second;
      try{
       first=temporary(0x34);const firstTarget=first.fieldc;second=temporary(0x14);views.record(0x24,4).field0=second.fieldc;
       const cat=virtual(actor,0x18c,1)===1,table=s.field0;
       const viaTable=(t,slot,...a)=>world.invokeNativePetLocomotionStateVirtual===undefined?invoke(actor,t,slot,...a):call('invokeNativePetLocomotionStateVirtual',actor,t,slot,...a);const older=viaTable(table,0x97c,local(0x1f8),firstTarget,1),x1=older.field0,y1=older.field4;
       const newer=viaTable(s.field0,0x97c,local(0x84),views.record(0x24,4).field0,0),x2=newer.field0,y2=newer.field4;
       viaTable(table,0x3dc,local(0x1c),cat?10:12,x2,y2,x1,y1);
      }catch(error){if(Number.isInteger(error?.nativeCode)){for(const r of active.slice().reverse())links.destroy(r,0);for(const o of offsets)views.pointers.delete(o);}throw error;}
      retire(second);retire(first);for(const o of offsets)views.pointers.delete(o);
      const lead=local(0x1c),self=local(0x7c);let heading=virtual(actor,0x37c,self,lead);if(heading===0x7fff)heading=0;
      const turn=Math.abs(normalizePetzAngle((heading-virtual(actor,0x374,actor))|0)),x=lead.field0,y=lead.field4,view=shell();
      const edgeOf=o=>{const m=nativeRuntimeMemoryFor(view);if(m){const b=m.bytes(view,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return typeof view.field2ac==='object'?view.field2ac[['left','top','right','bottom'][(o-0x2ac)/4]]:view['field'+o.toString(16)];};if(x>=edgeOf(0x2ac)&&x<edgeOf(0x2b4)&&y>=edgeOf(0x2b0)&&y<edgeOf(0x2b8)&&turn<90&&nativeRoundedPointDistance({x,y},{x:self.field0,y:self.field4})<Math.imul(s.field3e04,2)){
       s.field3cc4=x;s.field3d8c=83;s.field3cc8=y;
      }
     }
    }
   }
   let caseOverlap=false;
   if(low(virtual(actor,0x348,s.field3dd4))&&low(virtual(actor,0x350))){
    //5256cc..52576e: strict overlap plus a wrapped bottom gap greater than10.
    const self=virtual(actor,0x28),left=self.field0;views.record(0x18,4).field0=self.field4;views.record(0x1c,4).field0=self.field8;const bottom=self.fieldc;
    const offsets=[0x34,0x38,0x3c,0x40];for(const o of offsets)views.pointers.add(o);
    const reference=createNativePetStartupWorldReferences(world).caseReference(views.record(0x34,16)),links=createNativeReferenceLink(world);let rect,caseLeft;
    try{rect=virtual(reference.fieldc,0x28);caseLeft=rect.field0;}
    catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(reference,0);throw error;}
    //EH state is cleared after the left load, before the remaining edge loads.
    views.record(0x54,4).field0=caseLeft;views.record(0x58,4).field0=rect.field4;views.record(0x5c,4).field0=rect.field8;const caseBottom=rect.fieldc,next=reference.field4;
    reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==reference)links.detach(reference);for(const o of offsets)views.pointers.delete(o);
    caseOverlap=left<views.record(0x5c,4).field0&&views.record(0x18,4).field0<caseBottom&&views.record(0x1c,4).field0>views.record(0x54,4).field0&&bottom>views.record(0x58,4).field0&&((caseBottom-bottom)|0)>10;
   }
   const avoidanceFlag=s.flag3dc4,avoidanceRandom=world.nextRandom;
   const avoidanceRoll=()=>{if(typeof avoidanceRandom!=='function')fail('nextRandom');return(randomSample(()=>avoidanceRandom.call(world))>>2)%100;};
   if(avoidanceFlag===0&&(caseOverlap||s.field4924!==0&&(!low(virtual(actor,0x348,s.field3dd4))||s.field4924!==1))){
    //5257b8..5258dc: real Case reference in the existing automatic frame.
    //Equal free margins choose the right side. Only side1 offsets Y by60.
    s.flag3dc4=1;
    const links=createNativeReferenceLink(world),offsets=[0x34,0x38,0x3c,0x40];for(const offset of offsets)views.pointers.add(offset);
    const reference=createNativePetStartupWorldReferences(world).caseReference(views.record(0x34,16));
    try{virtual(actor,0x328,views.record(0x14,16),reference.fieldc);}
    catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(reference,0);throw error;}
    reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(reference);for(const offset of offsets)views.pointers.delete(offset);
    const sh=shell(),memory=nativeRuntimeMemoryFor(sh),edge=offset=>{if(memory){const b=memory.bytes(sh,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return typeof sh.field2ac==='object'?sh.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]:sh['field'+offset.toString(16)];};
    const rect=views.record(0x14,16),left=rect.field0,leftSpace=(left-edge(0x2ac))|0;
    views.record(0x58,4).field0=edge(0x2b0);const rightEdge=edge(0x2b4);views.record(0x60,4).field0=edge(0x2b8);
    const right=rect.field8,point=views.record(12,8);point.field0=leftSpace>((rightEdge-right)|0)?(left-100)|0:(right+100)|0;
    point.field4=(rect.fieldc-(s.field4924===1?60:0))|0;
    const area=world.global66a820,table=area.field0,floor=world.invokeNativePetLocomotionAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,table,point):call('invokeNativePetLocomotionAreaVirtual',area,table,0xbc,point),currentY=point.field4,limit=(floor+25)|0;
    views.record(0x24,4).field0=limit;point.field4=currentY>limit?currentY:limit;
    const helper=s.field4afc,y=point.field4,x=point.field0,helperTable=helper.execution.field0;
    (world.invokeNativePetLocomotionStateVirtual===undefined?invoke:(...args)=>call('invokeNativePetLocomotionStateVirtual',...args))(helper,helperTable,0x38,views.record(0x74,8),x,y);
    const petTable=s.field0,action=avoidanceRoll()<50?7:9;
    (world.invokeNativePetLocomotionStateVirtual===undefined?invoke:(...args)=>call('invokeNativePetLocomotionStateVirtual',...args))(actor,petTable,0x820,action);
   }
   views.pointers.add(12);views.record(12,4).field0=s.flag3dc4!==0?s.field4afc:views.record(4,4).field0;
   const result=local(0x94);
   if(low(virtual(actor,0x4a0,result))){heap.releaseStackStorage(raw);return;}
   if(s.flag3da0===0&&s.flag3dc4===0&&low(virtual(actor,0x55c))){heap.releaseStackStorage(raw);return;}
   if(s.field3d80!==0){if(avoidanceRoll()<10||s.field3d80===33)virtual(actor,0x820,s.field3d80);}
   else if(avoidanceRoll()<3){
    //525988..5259e5 captures the current goal once, then reloads its first
    //target before each adjective query and its second target for the fallback.
    const goal=current();let specialVoice=false;
    if(goal.field4===102){const first=goal.field14;if(!nil(first)&&virtual(first,0x18c,11)>=75&&virtual(goal.field14,0x18c,12)>0)specialVoice=true;}
    if(specialVoice)virtual(actor,0x8c8,523,1,0);
    else virtual(actor,0x81c,goal.field24);
   }
   if(result.field0&1){
    if([19,20,21,53].includes(s.field3dc0)){
     //525a11..525b23. This Character reference aliases the native scratch,
     //and its ordinary dead retirement deliberately leaves its own cells.
     for(const offset of [0x74,0x78,0x7c,0x80])views.pointers.add(offset);
     const reference=views.record(0x74,16),links=createNativeReferenceLink(world);
     reference.field8=reference;reference.field4=reference;reference.fieldc=null;reference.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
     try{
      if(low(virtual(actor,0x424,reference,-1))){
       const table=s.field0,captured=(slot,...args)=>world.invokeNativePetLocomotionStateVirtual===undefined?invoke(actor,table,slot,...args):call('invokeNativePetLocomotionStateVirtual',actor,table,slot,...args);
       const ball=captured(0xe8,15),point=views.record(0x24,8);captured(0xf8,point,ball);
       const rectangle=virtual(reference.fieldc,0x28),left=rectangle.field0,top=rectangle.field4,right=rectangle.field8,bottom=rectangle.fieldc;
       if(!low(virtual(actor,0x924,reference.fieldc))&&point.field0>=left&&point.field0<right&&point.field4>=top&&point.field4<bottom){
        const peer=reference.fieldc,peerTable=peer.execution.field0;
        const currentPet=world.global66acf8;if(currentPet===undefined)fail('global66acf8 current pet accessor4eace0');
        if(world.invokeNativePetLocomotionStateVirtual===undefined)invoke(peer,peerTable,0x790,38,currentPet,actor);
        else call('invokeNativePetLocomotionStateVirtual',peer,peerTable,0x790,38,currentPet,actor);
       }
      }
     }catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(reference,0);throw error;}
     const next=reference.field4;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;}
    }
    raw[2]=s.flag3d75!==0?Number(virtual(actor,0x370,s.field3dd4))&255:1;
    const speed=virtual(s.field3dd4,0x27c);let near=s.field3d78>=speed;
    // Capture the shell rectangle address before the rectangle virtual, then
    // reload its cells after that callback (4783f0 ->328 -> intersection).
    const screen=shell(),screenHeap=nativeRuntimeMemoryFor(screen);
    const screenCell=i=>{if(screenHeap){const b=screenHeap.bytes(screen,0x2ac+i*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return screen.field2ac[['left','top','right','bottom'][i]];};
    const rect=virtual(actor,0x328,views.record(0x34,16),actor);
    const overlap=rect.field0<screenCell(2)&&rect.field4<screenCell(3)&&rect.field8>screenCell(0)&&rect.fieldc>screenCell(1);
    if(overlap||climbing||special){
     if(s.flag3dc4===0&&low(virtual(actor,0x550))){heap.releaseStackStorage(raw);return;}
     if(s.flag3da0!==0||s.field3e20===0||s.flag3dc4!==0){
      if(low(virtual(actor,0x540,views.record(12,4).field0))){
       const storedViewport=views.record(0x2c,4).field0;
       if((storedViewport===s.field3d6c||storedViewport===1||s.field3d6c===0||s.flag3dc4!==0)&&!(s.flag3d74!==0&&s.field4b68===0)){
        if(raw[3]!==0&&!low(virtual(actor,0x348,s.field3dd4))){(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(8)));heap.releaseStackStorage(raw);return;}
        if(s.flag3dc4!==0)s.flag3dc4=0;
        else if(raw[2]!==0&&near){
         const manager=s.field3d50;
         if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec){
          manager.field14[0].field74=3; //51bb30, then capture the live +14 table.
          if(manager.field0?.address===0x5bf1ec)(yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));
          else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14)));
         }else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,3)));
         heap.releaseStackStorage(raw);return;
        }
       }
      }
     }
    }else{
     let direction=virtual(actor,0x37c,selfPoint,targetPoint);if(direction===32767)direction=0;s.field31f8=direction;
    }
    const oldAction=s.field302c;s.field3dc0=0;views.record(0x24,4).field0=oldAction;raw[3]=0;
    raw[2]=virtual(actor,0x414,actor,5)===0||low(virtual(actor,0x480))?1:0;
    const distance=nativeRoundedPointDistance({x:targetPoint.field0,y:targetPoint.field4},{x:selfPoint.field0,y:selfPoint.field4});
    // The DWORD overwrites a former pointer local; use raw bytes so the
    // pointer projection cannot reinterpret the new integer as a heap token.
    new DataView(raw.buffer,raw.byteOffset,raw.byteLength).setInt32(4,distance,true);
    near=distance<500&&virtual(actor,0x414,actor,3)<=20;
    let turning=false;
    if(oldAction===virtual(actor,0x8b4,11)&&shell().field30!==0){
     const targetHeading=virtual(actor,0x31c,views.record(12,4).field0,actor);
     const delta=normalizePetzAngle((virtual(actor,0x374,actor)-targetHeading)|0);
     if(Math.abs(delta)>64){s.field3dc0=53;turning=true;}
    }
    if(!turning){
    const trait=nativePetzInfoTraits(s.field4b64.field9b0.field0)[4],traitTable=trait.field0;
    const traitValue=traitTable?.address===0x5a95bc?trait.field4:call('invokeNativePetLocomotionTrait',trait,traitTable,0xc);
    if((randomSample(()=>call('nextRandom'))>>2)%100<Math.trunc(traitValue/4)&&views.record(0x2c,4).field0===1)yield* createNativePetHandleCatnipped(world).locomoteTask(actor); //525eac, then 52665f
    else if(s.flag3d72===0)createNativePetLocomotionChoice(world).choose(actor,raw,views,oldAction,near,virtual);
    else{
     createNativeFudgerControls(actor,world).setAimRate(0x1e0,800);
     const energy=virtual(actor,0x72c,actor,8);
     s.field3dc0=energy>30&&raw[2]===0?19:20;
    }
    }
    const currentAction=s.field302c,mapped=virtual(actor,0x8b4,1);
    if(currentAction===mapped&&s.field3dc0===12&&s.flag4b88!==0){
     const heading=virtual(actor,0x31c,views.record(12,4).field0,actor),delta=normalizePetzAngle((virtual(actor,0x374,actor)-heading)|0);
     if(Math.abs(delta)>20&&new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getInt32(4,true)<(s.field3e04<<1)){
      s.field4b90=heading;s.field4b94=delta;(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(6)));heap.releaseStackStorage(raw);return;
     }
    }
    s.flag4b88=1;
    const goalSuppresses=()=>!nil(virtual(actor,0x908))&&virtual(actor,0x908).flag17!==0;
    if(!goalSuppresses()){
     const threshold=(raw[2]!==0?25:10)-Math.trunc(virtual(actor,0x72c,actor,8)/12);
     if((randomSample(()=>call('nextRandom'))>>2)%100<threshold){
      if([5,8,9,10].some(id=>oldAction===virtual(actor,0x8b4,id))){
       if((virtual(actor,0x18c,1)!==0||shell().field30!==0)&&views.record(0x2c,4).field0===1){
        if(s.field3dc0===20&&virtual(actor,0x72c,actor,8)<25)s.field3dc0=[0x17,0x18,0x18][(randomSample(()=>call('nextRandom'))>>2)%3]; //5267e6..5267f4 PickFrom3(0x17,0x18,0x18) 490a30, then on to 5267fa
        else if(s.field3dc0===19){(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(7)));heap.releaseStackStorage(raw);return;}
       }
      }
     }
    }
    if(!goalSuppresses()&&low(virtual(actor,0x350))&&raw[2]!==0&&[20,19].includes(s.field3dc0)){
     const links=createNativeReferenceLink(world);for(const o of[0x14,0x18,0x1c,0x20])views.pointers.add(o);
     const reference=views.record(0x14,16);let owned=false,rect,left;
     try{const r=createNativePetStartupWorldReferences(world).caseReference(reference);owned=true;rect=virtual(r.fieldc,0x28);left=rect.field0;owned=false;}
     catch(e){if(Number.isInteger(e?.nativeCode)&&owned)links.destroy(reference,0);throw e;}
     const top=rect.field4,right=rect.field8,bottom=rect.fieldc;
     //526897 inline unlink deliberately does not reset the retired automatic link.
     if(reference.field4!==reference){reference.field4.field8=reference.field8;reference.field8.field4=reference.field4;}
     for(const o of[0x14,0x18,0x1c,0x20])views.pointers.delete(o);
     views.record(0x38,4).field0=top;views.record(0x40,4).field0=bottom;
     views.record(0x44,4).field0=(bottom-20)|0;views.record(0x3c,4).field0=(top+20)|0;
     const captured=s.field0,dispatch=(slot,...args)=>world.invokeNativePetLocomotionStateVirtual===undefined?invoke(actor,captured,slot,...args):call('invokeNativePetLocomotionStateVirtual',actor,captured,slot,...args),point=views.record(0x2c,8);
     const ball=dispatch(0xe8,10);dispatch(0xf8,point,ball);
     if(point.field0>=((left+20)|0)&&point.field0<((right-20)|0)&&point.field4>=views.record(0x38,4).field0&&point.field4<views.record(0x40,4).field0){
      let angle=virtual(actor,0x374,actor);if(angle<0)angle=(-angle)|0;
      if(angle>75){const first=virtual(actor,0x8b4,5),saved=views.record(0x24,4).field0;
       if((saved===first||[8,9,10].some(id=>saved===virtual(actor,0x8b4,id)))&&(virtual(actor,0x18c,1)!==0||!nil(shell().field30))&&(randomSample(()=>call('nextRandom'))>>2)%100<25){
        const table=s.field0;s.field3dc0=62;yield* resolveNativeTaskResultTask(world.invokeNativePetLocomotionStateVirtual===undefined?invoke(actor,table,0x950):call('invokeNativePetLocomotionStateVirtual',actor,table,0x950));raw[3]=1;
       }
      }
     }
    }
    if(!goalSuppresses()&&low(virtual(actor,0x350))&&raw[2]!==0&&virtual(actor,0x18c,1)===1&&[20,19].includes(s.field3dc0)){
     //5256e6/5257b8/526a2d reuse the same ESP+44 reference (raw+34).
     //Its self-pointer must resolve to the earlier view, not a second projection.
     const links=createNativeReferenceLink(world),references=createNativePetStartupWorldReferences(world),offsets=[0x34,0x38,0x3c,0x40];
     for(const o of offsets)views.pointers.add(o);const reference=views.record(0x34,16);let owned=false,rect,left;
     try{const r=references.caseReference(reference);owned=true;rect=virtual(r.fieldc,0x28);left=rect.field0;owned=false;}
     catch(e){if(Number.isInteger(e?.nativeCode)&&owned)links.destroy(reference,0);throw e;}
     const top=rect.field4,right=rect.field8,bottom=rect.fieldc;
     if(reference.field4!==reference){reference.field4.field8=reference.field8;reference.field8.field4=reference.field4;}
     for(const o of offsets)views.pointers.delete(o);
     //526aa7 passes ball10 directly; unlike the preceding kick there is no +e8 mapping.
     const point=views.record(0x98,8);views.record(0x20,4).field0=(bottom-20)|0;virtual(actor,0xf8,point,10);
     if(point.field0>=((left+20)|0)&&point.field0<((right-20)|0)&&point.field4>=((top+20)|0)&&point.field4<views.record(0x20,4).field0){
      let angle=virtual(actor,0x374,actor);if(angle<0)angle=(-angle)|0;
      if(angle>75){const firstMapped=virtual(actor,0x8b4,5),saved=views.record(0x24,4).field0;
       if((saved===firstMapped||[8,9,10].some(id=>saved===virtual(actor,0x8b4,id)))&&(virtual(actor,0x18c,1)!==0||!nil(shell().field30))&&(randomSample(()=>call('nextRandom'))>>2)%100<60){
        s.field3dc0=62;
        const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
        const argsRaw=heap.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(heap,argsRaw);for(let n=0;n<32;n+=4)av.pointers.add(n);
        let first=null,second=null,caseRef=null,goal=null,argsOwned=true;
        const gv=createNativeHeapRecordViews(heap,raw),notifications=createNativePetGoalNotification(world);
        try{
         second=constructNativeSpriteReference(av.record(16,16));links.assign(second,nil(empty)?null:empty);
         for(const o of[0x54,0x58,0x5c,0x60])gv.pointers.add(o);caseRef=references.caseReference(gv.record(0x54,16));
         first=constructNativeSpriteReference(av.record(0,16));links.assign(first,caseRef.fieldc);
         const token=notifications.projectGoal(gv,0xa8),firstArg=first,secondArg=second;first=null;second=null;
         createNativeGoalTokens(actor,world).constructParameterizedGoal(token,57,99,firstArg,secondArg,464,0,0);goal=token;argsOwned=false;heap.releaseStackStorage(argsRaw);
         const manager=s.field3d50;
         if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec)yield* createNativeGoalInsertion(actor,world).addGoalTask(manager,token);
         else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x10,token));
         goal=null;notifications.destroyGoal(token);const retired=caseRef;caseRef=null;links.destroy(retired,0);raw[3]=1;
        }catch(e){if(Number.isInteger(e?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(first)links.destroy(first,0);if(caseRef)links.destroy(caseRef,0);if(second)links.destroy(second,0);if(argsOwned)heap.releaseStackStorage(argsRaw);}throw e;}
       }
      }
     }
    }
    let selectionRandom=null;
    const selectionRoll=()=>{if(typeof selectionRandom!=='function')fail('nextRandom');return(randomSample(()=>selectionRandom.call(world))>>2)%100;};
    if(!goalSuppresses()&&raw[2]===0&&s.field3dc0===20){
     if(virtual(actor,0x72c,actor,8)>=12&&shell().field30!==0&&virtual(actor,0x18c,1)===1){
      const probability=virtual(actor,0x410,5,0,10);
      selectionRandom=world.nextRandom;
      if(selectionRoll()<probability)s.field3dc0=25;
     }
    }
    if(selectionRandom===null)selectionRandom=world.nextRandom;
    const queuedHeight=s.field3e08,queuedWidth=s.field3e04,queueTarget=views.record(12,4).field0;
    virtual(actor,0x90,0x40000061,(queueTarget.execution.field3694<<16)>>16,queuedWidth,queuedHeight,3,0x40000063);
    if(s.field3dc0!==0){
     if(raw[3]!==0&&s.flag3db4!==0&&!nil(shell().field30)){
      const requested=s.field3db8;
      if(requested!==0)virtual(actor,0x564,requested);
      else{const captured=s.field0,dispatch=(slot,...args)=>world.invokeNativePetLocomotionStateVirtual===undefined?invoke(actor,captured,slot,...args):call('invokeNativePetLocomotionStateVirtual',actor,captured,slot,...args);dispatch(0x564,dispatch(0x570));}
     }else virtual(actor,0x568);
     if(s.field3dbc!==0&&virtual(actor,0x94,1)===0)virtual(actor,0x8c8,s.field3dbc,1,1);
     let selected;
     if(raw[2]!==0&&virtual(actor,0x18c,1)===1){
      // 526f9b..526fd0: asleep (+310 AreWeAsleep 57e4c0), +3bc then +8c4 action 0xbc within twice
      // +3e04 of the local at +4, else 0x54a; no +8b8 selection.
      if(low(virtual(actor,0x310))){virtual(actor,0x3bc);const distance=new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getInt32(4,true);virtual(actor,0x8c4,distance<((s.field3e04<<1)|0)?0xbc:0x54a);selected=null;}
      else if(s.field3dc0===4&&selectionRoll()<60){s.field3dc0=0;selected=5;}
      else if(s.field3dc0===12&&selectionRoll()<60){s.field3dc0=0;selected=13;}
      else selected=s.field3dc0;
     }else selected=s.field3dc0;
     if(selected!==null)virtual(actor,0x8b8,selected);s.field4b68=(s.field4b68+1)|0;
    }
    if(s.field3dc0===19||s.field3dc0===20||selectionRoll()<20)virtual(actor,0x8dc,1,1);
    virtual(actor,0x54c);
    if(low(virtual(actor,0x4a0,result))){heap.releaseStackStorage(raw);return;}
    virtual(actor,0x56c,new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getInt32(4,true));
   }
   s.field3e20=(s.field3e20+1)|0;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return {execute,executeTask,invoke};
}
