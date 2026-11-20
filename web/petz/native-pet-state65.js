import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {translateNativePoint490880} from './native-pet-locomotion-case.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample,map0To100ToRange} from './goal-selection.js';

// State65 descriptor5bf624 (thrown by the cursor): complete576070..576b28,
// entered through Pet+750. Entry stores the own heading in +4b90, clears the
// flight latches and requests +4b30 with a 5b1/412 cue. While +4b88 is clear the
// pet only stays inside the view and above the floor; the first completed script
// sets +4b88. Then a press on the pet makes the cursor its holder (+220), and a
// release while held throws it: speed is half the rounded cursor drag distance,
// heading is +37c(previous, current mouse). Each update moves the draw point
// along +4b90 by +4b8c through 490880, reflects off the view edges and the floor
// with sound 0x5b9, decays the speed, posts event 0x26 to a pet hit by ball15
// every third frame, and sways the +1e0/+350 drift by sin/cos of the heading.
// The 0x58-byte automatic frame comes from getNativeState65StackBytes; the
// ground path reads its floor point at frame+0x18 without writing it, as the
// original does, so that query sees whatever the provider supplied.
const PI_SCALE=Math.PI*0.0078125,HALF_PI=Math.PI/2; //statics66b5c0/66b5b0 copy5bf5d0/5bf5d8; 5ab4f0=1/128
export function createNativePetState65(world){
 const fail=name=>{throw Error(`Native state65 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,signed=value=>Number(value)|0;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeCurrentPet');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,either=(a,b)=>draw()%2===0?a:b;
 const ftol=value=>!Number.isFinite(value)||value< -(2**63)||value>=2**63?0:Math.trunc(value)|0;
 const links=createNativeReferenceLink(world);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState65Virtual!==undefined)return call('invokeNativeState65Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8||slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   //57d620: dogs (+18c(1)==0) push the layered action (a0,-1,a1,a2,-1) through +b8.
   if(slot===0x8cc){if(child(actor,0x18c,1)===0)child(actor,0xb8,args[0],-1,args[1],args[2],-1);return;}
   if(slot===0x18c)return actor.execution['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];
   if(slot===0xb8)return createNativeLayeredActions(actor,world).pushLayeredAction(...args);
   if(slot===0x94)return createNativeStackScheduling(actor,world).getLayeredFramesRemaining(...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x3bc)return createNativePetActionViewport(world).invoke(actor,table,slot,...args);
   if(slot===0x41c)return; //4b8d20 RET12
   if(slot===0x28)return createNativeFramePointVirtuals(world).invoke(actor,table,slot);
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(args[0]);
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x340)return createNativeSpriteHolderQuery(world).invoke(actor,table,slot,...args);
   if(slot===0x21c)return actor.execution.field3c38; //420960
   if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
   if(slot===0x37c||slot===0x374||slot===0x54c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x424)return createNativeScriptSpriteSelection(world).invoke(actor,table,slot,...args);
   if(slot===0x924)return createNativePetVocalizationSelection(world).child(actor,table,slot,...args);
   if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  }
  return call('invokeUnknownNativeState65Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function floor(point){const area=world.global66a820;return world.invokeNativeState65AreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,point):call('invokeNativeState65AreaVirtual',area,area.field0,0xbc,point);}
 function* completeTask(actor,phase){
  const manager=actor.execution.field3d50,table=manager.field0;
  if(world.callNativePetManagerVirtual!==undefined||table?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,phase)));
  manager.field14[0].field74=phase;
  (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));
 }
 const rect=actor=>{const r=child(actor,0x28);return{left:signed(r.left),top:signed(r.top),right:signed(r.right),bottom:signed(r.bottom)};};
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');
  const bytes=call('getNativeState65StackBytes',actor,0x58);if(!(bytes instanceof Uint8Array)||bytes.length!==0x58)fail('0x58 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),framePoint=views.record(0x18,8);
  function* body(){
   let stopped=false;
   if(low(enter)){
    s.field4b90=child(actor,0x374,actor);s.flag4b88=0;s.flag4b89=0;s.flag4b8a=0;s.flag214=0;s.flag384=0;
    child(actor,0x3bc);
    child(actor,0x8cc,either(0x5b1,0x412),1,0);
    child(actor,0x8b8,s.field4b30);
    child(actor,0x41c,actor,3,0x3c);
   }
   if(low(exit)){
    s.flag214=1;const fudgers=createNativeFudgerControls(actor,world);
    fudgers.setDriftTarget(0x1e0,0);fudgers.setDriftTarget(0x350,0);fudgers.setAimTarget(0x350,0);
    child(actor,0x220,null,0);return;
   }
   const status={field0:0};if(low(child(actor,0x4a0,status)))return;
   if(!low(s.flag4b88)){
    // 576958: keep the current rectangle inside the view and above the floor.
    const r=rect(actor),sh=shell();let left=r.left,top=r.top,right=r.right,bottom=r.bottom;
    if(left<signed(sh.field2ac.left)){const d=(signed(sh.field2ac.left)-left)|0;s.field4b8c=0;left=(left+d)|0;right=(right+d)|0;}
    if(right>signed(sh.field2b4)){const d=(signed(sh.field2b4)-right)|0;left=(left+d)|0;right=(right+d)|0;s.field4b8c=0;}
    if(top<floor(framePoint)){const d=(floor(framePoint)-top)|0;s.field4b8c=0;top=(top+d)|0;bottom=(bottom+d)|0;}
    if(bottom>signed(sh.field2b8)){const d=(signed(sh.field2b8)-bottom)|0;top=(top+d)|0;bottom=(bottom+d)|0;s.field4b8c=0;}
    child(actor,0x2c,{field0:left,field4:top,field8:right,fieldc:bottom});
   }else{
    let sh=shell();
    // 5761a7: a fresh press on the pet makes the cursor its holder.
    const press=(low(sh.flag2da)&&!low(sh.flag2db))||(low(sh.flag2d0)&&!low(sh.flag2d1));
    if(press&&signed(child(actor,0x340,cursor()))===0){
     const at=child(actor,0x318,{},cursor()),x=signed(at.field0),y=signed(at.field4),r=rect(actor);
     if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom){
      child(actor,0x220,cursor(),0);s.field4b8c=0;child(actor,0x84,2,5);child(actor,0xbc);child(actor,0x8b8,0x1e4);
      child(actor,0x8cc,0x583,1,2);child(actor,0x8cc,0x414,1,0);
     }
    }
    const start=rect(actor);framePoint.field0=start.left;framePoint.field4=start.top;let top=start.top;
    sh=shell();
    if(child(actor,0x21c)===cursor()&&!low(sh.flag2da)&&!low(sh.flag2d0)){
     // 5762f8: released while held: throw along the cursor's last drag.
     child(actor,0x220,null,0);
     const current={x:signed(sh.field2f8),y:signed(sh.field2fc)},previous={x:signed(sh.field300),y:signed(sh.field304)};
     s.field4b8c=Math.trunc(Math.abs(nativeRoundedPointDistance(current,previous))/2)|0;
     let angle=signed(child(actor,0x37c,{field0:previous.x,field4:previous.y},{field0:current.x,field4:current.y}));
     s.field4b90=angle===0x7fff?0:angle;
     if(top<floor(framePoint)){
      s.flag4b8a=1;if(s.field4b8c<50)s.field4b8c=50;
      const sign=s.field4b90<0?-1:1,remainder=Math.abs(s.field4b90%100);
      s.field4b90=Math.imul(map0To100ToRange(remainder,0,30),sign);
     }
     child(actor,0x84,2,5);child(actor,0xbc);child(actor,0x8cc,0x414,1,0);child(actor,0x8cc,0x583,1,2);child(actor,0x8b8,0x1e4);
    }
    // 5764d0: move along +4b90 by +4b8c, then reflect off the view and floor.
    const own=child(actor,0x318,{},actor),point={field0:signed(own.field0),field4:signed(own.field4)},r=rect(actor);
    top=r.top;
    translateNativePoint490880(point,s.field4b90,s.field4b8c,()=>fail('490590 table index outside -128..128'));
    child(actor,0x38,{},point.field0,point.field4);
    let bounced=false;sh=shell();
    if(r.left<signed(sh.field2ac.left)){
     point.field0=(point.field0+Math.imul((signed(sh.field2ac.left)-r.left)|0,2))|0;s.field4b90=Math.imul(s.field4b90<=0?1:-1,s.field4b90);
     if(s.field4b8c<=0)stopped=true;bounced=true;
    }else if(r.right>signed(sh.field2b4)){
     point.field0=(point.field0+Math.imul((signed(sh.field2b4)-r.right)|0,2))|0;s.field4b90=Math.imul(s.field4b90>=0?1:-1,s.field4b90);
     if(s.field4b8c<=0)stopped=true;bounced=true;
    }else if(top<floor(framePoint)&&!low(s.flag4b8a)&&signed(child(actor,0x21c))===0){
     point.field4=(point.field4+Math.imul((floor(framePoint)-top)|0,2))|0;
     if(s.field4b90>0x40||s.field4b90< -0x40){s.field4b90=normalizePetzAngle((0x80-s.field4b90)|0);bounced=true;}
     if(s.field4b8c<=0)stopped=true;
    }else if(r.bottom>signed(sh.field2b8)){
     if(s.field4b90<0x40&&s.field4b90> -0x40){s.field4b90=normalizePetzAngle((0x80-s.field4b90)|0);bounced=true;}
     if(s.field4b8c<=0)stopped=true;
    }
    if(low(s.flag4b8a)&&top>floor(framePoint))s.flag4b8a=0;
    if(bounced){
     const speed=s.field4b8c;if(speed>0)s.field4b8c=(speed-Math.abs(Math.trunc(((50-speed)|0)/3)))|0;
     child(actor,0x8cc,0x5b9,1,2);
     if(signed(child(actor,0x94,0))===0&&draw()%100<40)child(actor,0x8cc,either(0x5b0,0x412),1,0);
    }
    child(actor,0x38,{},point.field0,point.field4);
    if(s.field4b8c>0){if(s.field4b8c<0x23)s.field4b8c=(s.field4b8c-3)|0;s.field4b8c=(s.field4b8c-1)|0;if(stopped)s.field4b8c=1;}
    if(signed(s.field3e1c)%3===0&&child(actor,0x21c)!==cursor()&&s.field4b8c>0){
     // 5767ed: every third frame, post event0x26 to a pet hit by model ball15.
     child(actor,0x54c);
     const tempRaw=heap.registerStackStorage(new Uint8Array(16)),temp=createNativeHeapRecordViews(heap,tempRaw);for(const n of[0,4,8,12])temp.pointers.add(n);
     const ref=temp.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
     try{
      if(low(child(actor,0x424,ref,-1))){
       const other=ref.fieldc,ball=child(actor,0xf8,{},child(actor,0xe8,15)),bx=signed(ball.field0),by=signed(ball.field4),o=rect(other);
       if(!low(child(actor,0x924,other))&&bx>=o.left&&bx<o.right&&by>=o.top&&by<o.bottom)invoke(other,other.execution.field0,0x790,0x26,empty(),actor);
      }
     }finally{ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(ref.field4!==ref)links.detach(ref);heap.releaseStackStorage(tempRaw);}
    }
    // 5768cc: sway the drift fudgers by the heading.
    const a=PI_SCALE*s.field4b90+HALF_PI,c=-Math.cos(a),sn=Math.sin(a);let magnitude=s.field4b8c;
    if(!(magnitude>=0x4b)&&magnitude>0x14)magnitude=0x4b;
    const fudgers=createNativeFudgerControls(actor,world);
    fudgers.setDriftTarget(0x1e0,ftol(magnitude*c*0.5));fudgers.setDriftTarget(0x350,ftol(magnitude*sn*0.5));
   }
   if(!(status.field0&1))return;
   if(draw()%100<3){(yield* resolveNativeTaskResultTask(completeTask(actor,3)));return;}
   s.flag4b88=1;
   if(s.field4b8c>0){child(actor,0x8cc,0x583,1,2);child(actor,0x8b8,0x1e4);}else{s.field4b8c=0;child(actor,0x8b8,0x1e3);}
   child(actor,0x4a0,status);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
