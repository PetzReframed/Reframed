// The creature's state machines and the states milestone 6 runs (ODDBALLZ.WAD; addresses are Ghidra selector:offset):
// the program's creature (CatSprite, PETZ\CATSPRT.CPP) has a global state machine (-0x736b, GlobalCatStateMachine,
// vtable 10c0:5360) and a state machine of its own (+0x7f73, state at +0x7fad), both XSTATE.CPP's StateMachine
// (segment 1088). 10c0:0158 selects each global state's creature virtual, and each local state has its own
// table's (10c0:3c0b); each is called with (enter, leave): (1, 0) once on entering, (0, 1) once on leaving, (0, 0)
// on every update. Ported here: the egg global state (0x1c, 10d8:0000) with the creature's states in its egg (inEgg
// 0x54, 10d8:0386), returning (enterEgg 0x52, 10d8:01a8) and hatching (exitEgg 0x53, 10d8:0626).
// The playpen dispatches subsequent states to the corresponding behavior below.
import {lookAtPoint,playOddballzAction,stepOddballzScript,clearOddballzScript,transitionOddballzScript,pushOddballzScript,clearOddballzScriptLayer,playOddballzLayeredAction,playOddballzEmotionAnimation,ODDBALLZ_OPCODES as OP} from './script.js';
import {ODDBALLZ_PASS_THE_TIME,oddballzCreaturePickupRect,oddballzCreaturePickupDiameter,alignOddballzCreaturePickup,publishOddballzCreatureRect} from './creature.js';
import {createOddballzSprite,updateOddballzSprite,moveOddballzSprite,pushOddballzSprite,wobbleOddballzEgg,openOddballzEgg,formOddballzEgg,putOddballzSpriteAway,keepOddballzSpriteInside,oddballzNearFunnel,oddballzShelfRect,openOddballzFunnel,returnOddballzEgg} from './egg.js';
import {applyOddballzStartupHunger,updateOddballzCatSliderBank,maintainOddballzCatAge} from './cat-sliders.js';
import {x87Double,x87Int,x87Mul,x87Div,x87Chop,x87Store,x87Round} from './raster.js';
import {oddballzWrapAngle,paintOddballzBall,paintOddballzBodyArea} from './ballz.js';
import {setOddballzPhysicalHolder,showOddballzPhysicalOwner,hideOddballzPhysicalOwner,dirtyOddballzPhysicalOwner,playOddballzPhysicalSound,prepareOddballzPhysicalSound} from './physical-owner.js';
import {playOddballzResponseSound,playOddballzTransformedSound} from './response-sound.js';
import {oddballzPattern} from './playpen.js';
import {interruptOddballzFrozen,tryOddballzIdlePetting,updateOddballzPettingCoat,updateOddballzCursorMotion} from './cat-petting-input.js';
import {updateOddballzPeriodicCat,updateOddballzPeriodicLayer} from './cat-periodic.js';
import {tickOddballzTrayVoices} from './cat-sound.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {enterOddballzSwallowedMagnet,tickOddballzSwallowedMagnetField} from './swallowed-magnet.js';
import {stepOddballzSwallowedMagnetLocal} from './magnet-reaction.js';
import {learnedTrickAction,stepOddballzTrick} from './tricks.js';
import {pollOddballzFoodTargets} from './food-targets.js';
import {ejectOddballzEye} from './food.js';
import {stepOddballzLookAtObjects} from './look-objects.js';
import {stepOddballzExplore,stepOddballzIdle,stepOddballzPassTheTime,stepOddballzPreExplore} from './idle.js';
import {stepOddballzExploreSite} from './explore-site.js';
import {stepOddballzCurious,stepOddballzCuriousCircle} from './curious.js';
import {enterOddballzScary,stepOddballzScary} from './scary.js';
import {createOddballzGatheringMemory,stepOddballzTransformerGathering,stepOddballzGathering,stepOddballzGatheringDecide,stepOddballzMakeAMessOrEatEverything} from './gathering.js';
import {stepOddballzEatingObject} from './eating-object.js';
import {stepOddballzGatheringPickup} from './gathering-pickup.js';
import {stepOddballzFetch,stepOddballzFetchReturn} from './fetch.js';
import {detachOddballzCatTarget} from './cat-attachment.js';
import {oddballzFunnelX} from './egg.js';
import {stepOddballzGatheringReturn,stepOddballzGatheringFling} from './gathering-return.js';
import {stepOddballzCuriousAction} from './curious-actions.js';
import {stepOddballzAffectionate,stepOddballzCursorLick} from './affection.js';
import {stepOddballzGlobalSinging,stepOddballzSingASong} from './singing.js';
import {stepOddballzSprayReaction} from './sprayed.js';
import {enterOddballzFlying,stepOddballzFlying,stepOddballzDrifting} from './flying.js';
import {stepOddballzAlignToEat,stepOddballzBegForTube,stepOddballzBlind,stepOddballzEating,stepOddballzEatFromBowl,stepOddballzFavoriteGrub,stepOddballzGlobalFoodReaction,stepOddballzHideToEat,stepOddballzLollipopEating,stepOddballzReleasedTube,stepOddballzStartSnubbing} from './food-reaction-globals.js';
import {stepOddballzBehindShelf,stepOddballzCeilingJump,stepOddballzCornered,stepOddballzCrossStage,stepOddballzFear,stepOddballzStartFleeing} from './fear.js';
import {selectOddballzStalkingPoint,stepOddballzCarrying,stepOddballzCarryToPoint,stepOddballzCatchMagnet,stepOddballzChasing,stepOddballzGlobalAttacking,stepOddballzEatingTarget,stepOddballzGrubJarInteraction,stepOddballzHangFromTarget,stepOddballzHoldFood,stepOddballzPouncing,stepOddballzReturnEye,stepOddballzSnagPounce,stepOddballzStalking,stepOddballzStalkingPrelude,stepOddballzThrowHeldTarget,stepOddballzWrestleMagnet} from './attacking.js';
import {lookAtOddballzSprite,lookOddballzForward,resetOddballzCatEyelids,stepOddballzGlobalPetting,stepOddballzBeginPetting,stepOddballzActivePetting,stepOddballzMayEndPetting,stepOddballzAfterPetting,stepOddballzUpsetPetting} from './petting.js';
import {stepOddballzGlobalGrooming,stepOddballzGlobalLazy,stepOddballzGlobalResting,stepOddballzGroomingLocal,stepOddballzLazyWatch,stepOddballzRestingLocal} from './resting.js';
import {stepOddballzGlobalPlaying,stepOddballzSwatting,stepOddballzMayEndSwatting} from './playing.js';
import {stepOddballzAlignWalk,stepOddballzBeginLocomotion,stepOddballzJumpOnAndRide,stepOddballzJumpOnSprite,stepOddballzLocomotion,stepOddballzTripAndSkid} from './locomotion.js';
import {stepOddballzLollipopAlignment,stepOddballzLollipopApproach} from './lollipop-approach.js';
import {stepOddballzSucklingUser,stepOddballzSucklingSelf} from './suckling.js';
import {applyOddballzSpecialResponse} from './cat-events.js';
import {oddballzOddLove,oddballzOwnEggOut,oddballzUnitBusy} from './units.js';
import {oddballzCopiesOf,oddballzToyInUseByAnotherCat} from './toy-copies.js';
const fail=message=>{throw Error(message);};
const s16=value=>(value<<16)>>16;
export const ODDBALLZ_GLOBAL=Object.freeze({idling:5,petting:6,resting:8,lazy:9,emotional:0x1a,egg:0x1c});
export const ODDBALLZ_STATE=Object.freeze({passTheTime:0x15,dangling:0x23,postDangling:0x24,suckedIntoFunnel:0x25,enterEgg:0x52,exitEgg:0x53,inEgg:0x54,jumpInFunnel:0x55});
// 1088:05dc / 07ec: a state machine: its state (+0x3a), the one it is going to (+0x3c), the last ten (+0x3e), and the
// flags of a change under way (+0x5e entering, +0x60 leaving).
export const createOddballzStateMachine=()=>({state:0,next:0,history:new Int16Array(10),entering:0,leaving:0});
// 1088:07ec: leave the state (handler(0, 1)), then enter next (handler(1, 0)). Asked for while a state is being entered
// (that state's enter asks for another), the state just entered is left again first.
export function setOddballzState(m,next,handler){
 if(m.entering===0){m.leaving=1;m.next=next;handler(m.state,0,1);m.leaving=0;m.history.copyWithin(1,0,9);m.history[0]=next;m.state=next;m.entering=1;}
 else{m.entering=0;m.leaving=1;m.next=next;handler(m.state,0,1);m.leaving=0;m.entering=1;m.history.copyWithin(1,0,9);m.history[0]=next;m.state=next;}
 handler(m.state,m.entering,m.leaving);m.entering=0;
}
// 1088:09e9: an update of the state (handler(entering, leaving), both 0 outside a change).
export const tickOddballzState=(m,handler)=>handler(m.state,m.entering,m.leaving);

// The creature (the parts milestone 6 runs). Made at start-up by 10c0:4a16: hidden, held by the egg sprite, in its egg
// (-0x6e61), global state egg. being: the hidden body created from the common resources at startup;1408(0) reloads
// its model and scripts in place when an egg hatches. Shelf-only bundles leave it null. sprite: made once (1068:10d0: the
// table of 150 random numbers), so a creature loaded later does not draw them again.
export function createOddballzCat({retainTrace=true}={}){
 //005c initializes IDs only. JS storage starts unused timer words at0;
 //the two original-unwritten cooldowns use explicit deterministic port defaults.
 const timedEmotions=new Int16Array(20);for(let i=0;i<20;i+=2)timedEmotions[i]=-1;
 const responsePacket=new Array(7);let responseCount;
 const cat=Object.assign(createOddballzSprite(8),createOddballzGatheringMemory(),{field94f7:0,field94f9:0,timedEmotions,responsePacket,emotionCooldown:0,learningCooldown:0,gs:createOddballzStateMachine(),sm:createOddballzStateMachine(),inEgg:1,request:0,out:0,ticks:0,justHatched:0,age:0,fear:0,
  //07fa initializes the known983b request header, not its trailing bytes.
  responseSoundRequest:{loop:0,pan:0,pitch:100,volume:100,id:0,filenameFlag:0},
  //07fa:092b..0959 overrides the inherited1130 physics. DS2416 is
  //.85 DOUBLE; DS241e is.5 FLOAT. Keep+7f45 neutral until its use is ported.
  takeable:0,friction:.85,spread:0,field7f45:.5,field9635:0,field9637:0,field9639:0,field9729:0,field972b:0,field972d:0,
  field963b:0,field963d:0,magneticToyPoints:Array.from({length:38},()=>({x:-1,y:-1})),
  magneticToyTypes:new Int16Array(38),
  attachedType:0,attachedBall:-1,trackAttachment:0,attachmentBounds:{left:0,top:0,right:0,bottom:0},ridingToy:null,
  lickingLocopop:null,presentedLocopop:null,feedingTube:null,returnedAtomicBall:null,
  //+24c3/+24c5: the attachment asked for through +d4 (1068:4b28).
  attachRequest:0,attachRequestBall:0,
  tray:-1,slot:-1,code:null,shown:0,holder:'egg',z:0,being:null,events:new Int16Array(10).fill(-1),heard:retainTrace?[]:null,active:0,dangling:0,trace:null});
 //25eb's left-input claim and1429's held-follow latch are the SAME+7e53
 //WORD. Keep the source-address API on the actual inherited storage.
 Object.defineProperty(cat,'field7e53',{enumerable:true,get(){return this.hold.started;},set(value){this.hold.started=s16(value);}});
 //1a22:21e1/23f5, not07fa, initialize this counter and the primary WORD of
 //packet926f. Other packet words remain unknown until an actual request copy.
 Object.defineProperties(cat,{
  emotionCooldown:{enumerable:true,configurable:true,get(){return this.responsePacket[6]??0;},set(value){this.responsePacket[6]=s16(value);}},
  learningCooldown:{enumerable:true,configurable:true,get(){return this.learningPacket?.[6]??0;},set(value){(this.learningPacket??=new Array(7))[6]=s16(value);}},
  field9295:{enumerable:true,configurable:true,get(){return this.learningPacket?.[2];},set(value){(this.learningPacket??=new Array(7))[2]=s16(value);}},
  field94b3:{enumerable:true,configurable:true,get(){return this.targetType;},set(value){this.targetType=s16(value);}},
  field946d:{enumerable:true,configurable:true,get(){return responseCount;},set(value){responseCount=s16(value);}},
  field9273:{enumerable:true,configurable:true,get(){const value=this.responsePacket[2];return value===undefined?undefined:s16(value);},set(value){this.responsePacket[2]=s16(value);}}
 });
 Object.defineProperty(cat,'shaken',{get(){return this.field94df;},set(value){this.field94df=s16(value);}});
 return cat;
}
// 10e0:2a94: an event for the brain (ten places; full: MessageBeep and "### WARNING: Too many events in one frame").
export function queueOddballzEvent(cat,event,toy){
 const at=cat.events.indexOf(-1);if(at<0){cat.heard?.push(['warning','too many events',event]);return;}
 if(toy)(cat.eventToys??=[])[at]=toy;
 else if(cat.eventToys)cat.eventToys[at]=undefined;
 cat.events[at]=event;cat.heard?.push(['event',event]);
}
const note=(cat,...what)=>{if(cat.trace)cat.trace.push(what);};
const animateEmotion=(cat,id,world)=>{note(cat,'emotion',id);playOddballzEmotionAnimation(cat,id,world);};
// 10d8:10d5 (virtual +0x24c): the creature is not out while it is in or entering its egg, or hatching and not yet out.
export const oddballzCatOut=cat=>!(cat.sm.state===0x52||cat.sm.state===0x54||cat.sm.state===0x55||(cat.sm.state===0x53&&cat.out===0));
// Port addition (read by Sound Options' "Mute intro" and "Mute Oddballz in their eggs" alone: app.js): the creature is
// in its egg, the local state inEgg. An egg in the crate, in the hand or wobbling is that state; hatching (exitEgg),
// going back in (enterEgg) and the funnel are not, so the hatch and the return are still heard. A state's leaving
// handler runs before the state word changes (setOddballzState), so what the return itself sounds is not yet "in its egg".
export const oddballzCatInEgg=cat=>cat.sm.state===ODDBALLZ_STATE.inEgg;

//1a22 calls1110:0000 after script loading. Its default-target column is
//separate from the static percentage column;005c resets only timed IDs.
export function resetOddballzEmotionRecords(w){
 const defaults=w.shapeDefaults??fail('The shared emotion defaults are not ported.');
 for(let i=0;i<179;i++)defaults[i]=i<87?0:-1;
 const rows=timedEmotions(w.cat);for(let i=0;i<20;i+=2)rows[i]=-1;
}
//1110:007e/010d/0345: expiration of base shape effects0..86. The ten
//ID/timer pairs differ from the per-frame event queue above. Base responses
//share dispatch with expiry; nonbase tool/brain effects remain explicit boundaries.
const timedEmotions=cat=>cat.timedEmotions??fail('The timed emotion records are not ported.');
function removeTimedEmotion(cat,id){
 const rows=timedEmotions(cat);
 for(let i=0;i<10;i++)if(rows[2*i]===id){
  for(let j=i;j<9;j++){rows[2*j]=rows[2*j+2];rows[2*j+1]=rows[2*j+3];}
  rows[18]=-1;return; //026f leaves the final timer word historical.
 }
}
//1110:0164/+598. The caller supplies actual+56c response dispatch, not expiry
//(which also removes a record). No public consumer is implied by this boundary.
export function insertOddballzTimedEmotion(cat,id,random,dispatchResponse){
 id=s16(id);removeTimedEmotion(cat,id);
 const rows=timedEmotions(cat);
 if(rows[18]!==-1){
  if(typeof dispatchResponse!=='function')fail('Timed emotion insertion requires a response dispatcher.');
  //Unlike1138's packet,0164 initializes the seventh word as well.
  const result=dispatchResponse(cat,[5,-1,rows[18],-100,-1,-1,0]);
  if(result?.then)fail('Timed emotion insertion requires synchronous response dispatch.');
 }
 //Callbacks may have changed these live records. Do not snapshot before them.
 for(let i=9;i>0;i--){rows[2*i]=rows[2*i-2];rows[2*i+1]=rows[2*i-1];}
 rows[0]=id;
 const draw=random.next();
 if(!Number.isInteger(draw))fail('Timed emotion insertion requires a synchronous integer RNG.');
 const value=s16(draw),quotient=Math.trunc(value/35)|0;
 rows[1]=s16((value%35+10)*14);
 return quotient; //AX after IDIV; the timer expression only changes DX.
}
//1688/170e: read type12 and its state, then type13 and its state, even
//when only one is preferred. Missing real owners cannot become guessed states.
function remapBaseEmotion(w,id){
 if(id!==10&&id!==11&&(id<70||id>73)&&(id<87||id>90))return id;
 const state=type=>w.resolveSprite?.(type)?.sm?.state??fail(`Emotion requires tool owner ${type}.`);
 const left=state(12)!==1,right=state(13)!==1;
 if(left&&right)return -1;
 if(id>=87)return left?88:right?87:id; // 1110:17b9/17d0/17e7: use the remaining attached eye.
 if(id===10)return left?72:right?70:id;
 if(id===11)return left?73:right?71:id;
 if(id===70||id===71)return left?id+2:id;
 return right?id-2:id;
}
const EMOTION_SHAPE_BANKS=[34,31,32,36,37,33,30];
const EMOTION_GROUP_BANKS=[[21,22],[23,24],[25,26],[27,28]];
function baseEmotionBanks(id){
 if(id<6)return[14+Math.trunc(id/2)];
 if(id<10)return[18-Math.trunc((id-6)/2)];
 if(id<12)return[19,20];
 if(id<26)return[EMOTION_SHAPE_BANKS[(id-12)%7]];
 if(id<62)return[id+13];
 if(id<68)return[id-62];
 if(id<70)return[id-58];
 if(id<74)return[id<72?20:19];
 if(id<82)return EMOTION_GROUP_BANKS[Math.trunc((id-74)/2)];
 if(id<84)return[29];
 return id<86?[21,22,23,24]:[25,26,27,28];
}
//Immutable algorithm coefficients: DS11d8:24ce+12*ID, WORD maxima0..86.
//Retained source:oddballz-static-emotion-endpoints/output.log; divisor2d32
//is FLOAT100. Mutable percentages remain the existing per-world owner.
const BASE_EMOTION_MAXIMA=Object.freeze([200,-150,200,-150,50,-150,150,-75,150,-75,-30,25,150,100,100,100,100,50,100,-100,-50,-50,-50,-50,-50,-50,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,0,100,100,0,128,128,0,0,-30,25,-30,25,-8,20,-8,20,-8,20,-8,20,-8,20,-8,20,50]);
//1110:12e5 (+560), complete defined selector domain0..86. This is direct
//shape application, not0345's CatOut/remap/timer/learning/sound dispatch.
export function applyOddballzBaseEffect(sprite,model,localState,percentages,id,strength,rate,damping,lookahead,scaleBounds){
 id=s16(id);if(id<0||id>86)fail(`Base effect ${id} is outside the native defined bank selectors.`);
 if(!percentages)fail('Base effect requires shared shape percentages.');
 percentages[id]=s16(strength);
 if(s16(percentages[id])>100)percentages[id]=100;
 if(s16(percentages[id])<0)percentages[id]=0;
 //18f9 FLOAT-copies signed WORDs;1976's base is0 throughout this domain.
 //These integers (and divisor100) are exactly representable as FLOAT. Keep
 //the x87 multiply/divide before ftol and low-WORD capture.
 let target=s16(x87Chop(x87Div(x87Mul(x87Int(BASE_EMOTION_MAXIMA[id]),x87Int(s16(percentages[id]))),x87Int(100))));
 if(id>=6&&id<10){
  const kind=id<8?'model':'ball';
  target=scaleBounds===undefined?modelScaleTarget(model,kind,localState,target)
   :clampScaleTarget(scaleBounds?.[kind],model?.[kind==='ball'?'ballScale':'scale'],localState,target);
 }
 for(const index of baseEmotionBanks(id)){
  const bank=sprite.fudgers?.[index]??fail(`Base effect requires fudger ${index}.`);
  if(s16(rate)===-1)bank.setNow(target);
  else{bank.configure(s16(rate),1,s16(damping),s16(lookahead));bank.setTarget(target);}
 }
}
//1110:02fc (+57c) calls +560 directly for every base effect, not the expiry
//processor. No CatOut/remap/age/RNG gates. Timed IDs reset only after all calls.
export function resetOddballzBaseEffects(sprite,model,localState,percentages,timedRows){
 if(!percentages)fail('Base reset requires shared shape percentages.');
 for(let effect=0;effect<87;effect++)applyOddballzBaseEffect(sprite,model,localState,percentages,effect,0,2000,90,0);
 if(!timedRows||timedRows.length<20)fail('Base reset requires the timed emotion records.');
 for(let i=0;i<10;i++)timedRows[2*i]=-1;
}
//10d8:0f3c (+5b4): the two +560 requests use strength100/rate-1. DS table
//endpoints for7/9 are-75 (base0), so18f9 returns-75 before species clamping.
//Both requests finish before the two final unbounded-100 one-shot overrides.
export function resetOddballzEggScaleFudgers(sprite,model,localState,percentages){
 if(!percentages)fail('Egg scale reset requires shared shape percentages.');
 applyOddballzBaseEffect(sprite,model,localState,percentages,9,100,-1,90,0);
 applyOddballzBaseEffect(sprite,model,localState,percentages,7,100,-1,90,0);
 danglingFudger(sprite,17).setNow(-100);danglingFudger(sprite,18).setNow(-100);
}
const responseWord=(value,name)=>Number.isInteger(value)?s16(value):fail(`Base response requires initialized ${name}.`);
function baseAgeResistance(cat){
 const slider=cat.sliders?.[14]??fail('Base response requires actual age slider14.');
 const age=responseWord(slider.value,'age slider14');
 //283a: signedWORD division by6, WORD subtraction, x87 multiply/divide,
 //ftol lowWORD, then signed0..100 clamp. Diagnostics are disabled by default.
 return Math.max(0,Math.min(100,s16(x87Chop(x87Div(x87Mul(x87Int(s16(3-Math.trunc(age/6))),x87Int(100)),x87Int(3))))));
}
const unchangedCoatBalls=new Set([14,15,27,28,37,65,66]);
// 1110:0345, cases 9c..aa. These replace the third animation layer.
const baseLayerActions=[0x31c,0x339,0x237,0x2db,0x34f,0x1a4,0x402,0x401,0x2bd,0x3ec,0x34e,0x3ae,0x19f,0x334,0x333];
// 1110:0345, cases ad..b2: two +560 selectors in call order, rate, then +564 selector.
const pairedShapeResponses=[
 [13,14,1000,176], [9,7,1000,174], [9,7,100,174],
 [8,6,1000,176], [8,6,100,176], [1,5,1000,178],
];
//1110:0345 base shapes and response 96 share timer insertion and the
//secondary response tail. Each effect owns its model or controller writes.
export function applyOddballzBaseResponse(w,input){
 if(!Array.isArray(input)||input.length!==7)fail('Base response requires its seven-word packet.');
 const p=input.slice(0,7),cat=w.cat;
 let id=responseWord(p[2],'primary response');p[2]=id;
 if(id===181)return;
 if(!oddballzCatOut(cat)&&id!==101)return;
 const priority=responseWord(p[5],'priority');
 if(priority!==-1){
  cat.field946d=s16(responseWord(cat.field946d,'counter946d')+1);
  if(responseWord(cat.field946d,'counter946d')>5){queueOddballzEvent(cat,19);cat.field946d=0;}
 }
 id=remapBaseEmotion(w,id);p[2]=id;if(id===-1)return;
 const reason=()=>responseWord(cat.field9273,'stored request9273');
 if((reason()===91||reason()===92||reason()===95)&&cat.gs.state===26&&responseWord(p[3],'strength')>0)return;
 if(id>=87&&id<=90){
  const eject=type=>ejectOddballzEye(w.resolveSprite(type),w,type===12?14:15);
  const shape=selector=>applyOddballzBaseEffect(cat.being.sprite,cat.being.model,cat.sm.state,w.shapePercentages,selector,100,-1,90,0,cat.scaleBounds);
  // 1110:04xx..058a ejects both physical owners before either shape for 89.
  // 058d..070f snapshots both eye states again for 90, applying each shape inline.
  let reacted=true;
  if(id===90){
   const left=w.resolveSprite(12).sm.state===1,right=w.resolveSprite(13).sm.state===1;
   reacted=false;
   if(left){eject(12);shape(70);reacted=true;}
   if(right&&(!left||s16(w.random.next())%101<50)){eject(13);shape(72);reacted=true;}
  }else{
   if(id!==88)eject(12);
   if(id!==87)eject(13);
   if(id!==88)shape(70);
   if(id!==87)shape(72);
  }
  if(reacted)playOddballzEmotionAnimation(cat,[41,32,38,30,24][Math.max(0,s16(w.random.next())%5)],w);
  finishBaseResponse(w,p,id);return;
 }
 if(id===94){setOddballzGlobal(w,43);return;}
 if(id===91||id===92||id===93||id===95||id===97||id===98){
  if(id===97&&cat.field920d!==-1)return; // 1110:0345 case 61: only the original creature form.
  if(id===91||id===92){
   if(p[0]===17)reinforceOddballzCat(cat,2,w);
   const fuzz=p.slice();fuzz[2]=96;fuzz[3]=100;fuzz[4]=-1;fuzz[5]=100;
   applyOddballzBaseResponse(w,fuzz);
  }
  for(let i=0;i<7;i++)cat.responsePacket[i]=p[i];
  cat.responsePacket[6]=112;
  clearOddballzScript(cat.being.sprite,2,cat.being.body);
  setOddballzGlobal(w,26);
  return;
 }
 if(id===99||id===100){
  // 1110:0830..088c. Only 99 requests the walking approach to the funnel.
  cat.transformationPacket=p;
  clearOddballzScript(cat.being.sprite,id===99?0:1,cat.being.body);
  if(id===99)cat.request=1;
  setOddballzGlobal(w,ODDBALLZ_GLOBAL.egg);
  return;
 }
 if(id===101){
  // The browser crate includes filmstrip-only eggs. Apply the same asset
  // availability check used by inEgg before either hatch entry mutates state.
  // Port addition (units.js): with several units, only a creature whose own egg is out of the crate. The original
  // gives this answer to the egg being let go (event 0x28), when its one egg is out.
  if(cat.sm.state===ODDBALLZ_STATE.inEgg&&w.canHatch(w.egg.code)&&(!(w.allUnits?.length>1)||oddballzUnitBusy(w))){
   cat.transformationPacket=p; // The same +9261 packet used by the transformation responses.
   clearOddballzScript(cat.being.sprite,1,cat.being.body);
   setLocalStateAndAlign(w,ODDBALLZ_STATE.exitEgg);
  }
  return;
 }
 if(id>=102&&id<=155){
  // The dispatch table enters 0980 for fixed forms and 153, 098a for
  // 154, and 09a7 for 155. Only the last entry removes the first ray timer.
  if(id<=153&&!w.retail)return;
  if(id!==155&&priority!==-1)insertOddballzTimedEmotion(cat,id,w.random,(_owner,eviction)=>applyOddballzBaseResponse(w,eviction));
  if(id===155)removeTimedEmotion(cat,154);
  // 1110:0345 copies the 14-byte packet to +9261, distinct from +926f.
  cat.transformationPacket=p;
  clearOddballzScript(cat.being.sprite,1,cat.being.body);
  setOddballzGlobal(w,35);
  return;
 }
 const layerAction=baseLayerActions[id-156];
 const pair=pairedShapeResponses[id-173],shrinking=id===174||id===175;
 if((id<0||id>86)&&id!==96&&id!==171&&id!==172&&layerAction===undefined&&!pair)fail(`Response ${id} is outside the ported base response graph.`);
 if(id>=27&&id<=61&&(id<36||id>38)){
  if(priority!==-1)for(let effect=27;effect<62;effect++)if(effect<36||effect>38)expireOddballzBaseEmotion(w,effect);
  const draw=responseWord(w.random.next(),'synchronous RNG')%101;
  if(draw<baseAgeResistance(cat))return;
 }
 if(layerAction===undefined&&priority!==-1&&!(shrinking&&p[0]===18))insertOddballzTimedEmotion(cat,id,w.random,(_owner,eviction)=>applyOddballzBaseResponse(w,eviction));
 if(pair){
  const {sprite,model}=cat.being,[first,second,rate,sound]=pair;
  const effect=selector=>applyOddballzBaseEffect(sprite,model,cat.sm.state,w.shapePercentages,selector,p[3],rate,90,0,cat.scaleBounds??null);
  effect(first);effect(second);
  playOddballzResponseSound(cat,sound,w); // Also runs on the negative expiry packet.
 }else if(layerAction!==undefined){
  const {sprite,body}=cat.being;
  clearOddballzScriptLayer(sprite,2,body);
  const count=s16(w.random.next())%5+(id===162||id===163?5:7);
  playOddballzLayeredAction(sprite,layerAction,-1,count,2,body);
 }else if(id===96){
  // 07d7..084c reloads the active model before each extra-fuzz WORD store.
  const fuzz=responseWord(p[3],'strength')>=50?5:0;
  for(let i=0;i<67;i++)if(!unchangedCoatBalls.has(i))cat.being.model.extraFuzz[i]=fuzz;
 }else if(id===171){
  // 1110:0345 case ab guards Ballz +8/+c with the same +9211
  // used during suckling. Re-admission refreshes the timer first.
  if(p[3]>=50){
   if(!cat.field9211){cat.field9211=1;w.saveCatPaint();}
  }else if(cat.field9211){w.restoreCatPaint();cat.field9211=0;}
 }else if(id===172){
  // 1110:0345 case ac: +1c8(13,0) precedes Ballz +14, including expiry.
  if(cat.sound)playOddballzPhysicalSound(cat,13,w.shell);
  const {ballz}=cat.being;
  if(p[3]<50)ballz.textureOverride=null;
  else{
   // SpriteMgr +3a -> XSaveBuf +42 is the indexed, tiled playpen pattern
   // prepared by 1060:0d48. Both the circle and line pens copy it with add=0.
   const pattern=oddballzPattern(w.scene.tile);
   ballz.textureOverride={pixels:pattern.pixels,stride:pattern.width,left:0,top:0,right:pattern.width,bottom:pattern.height,add:0};
   if(w.resolveSprite(30)?.field7f73)w.resolveSprite(30).showTip?.(9107);
  }
 }else{
  const percentages=w.shapePercentages??fail('Base response requires shared shape percentages.');
  applyOddballzBaseEffect(cat.being.sprite,cat.being.model,cat.sm.state,percentages,id,responseWord(p[3],'strength'),1000,90,0,cat.scaleBounds??null);
  if(priority!==-1&&priority!==-2)playOddballzResponseSound(cat,id,w);
 }
 finishBaseResponse(w,p,id);
}
function finishBaseResponse(w,p,id){
 let secondary=responseWord(p[4],'secondary response');
 if(secondary!==-1){
  if(secondary===id)secondary=-1;
  const next=p.slice();next[2]=secondary;next[4]=-1;
  if(secondary>=0&&secondary<=178)applyOddballzBaseResponse(w,next);
  // 1110:10e2 (decompiled.c 68296 to 68301): a secondary from 181 to 301 goes to +588 in the same copied packet.
  else if(secondary>=181&&secondary<302)applyOddballzSpecialResponse(w,next);
 }
}
//1110:010d: negative dispatch completes before removal of the original ID.
export function expireOddballzBaseEmotion(w,originalId){
 const id=s16(originalId);
 if((id<0||id>86)&&id!==96&&id!==171&&id!==172&&(id<102||id>155)&&!pairedShapeResponses[id-173])fail(`Emotion ${id} is outside the ported base expiry effects.`);
 applyOddballzBaseResponse(w,[5,-1,id,-100,-1,-1,0]);
 removeTimedEmotion(w.cat,id);
}

// 10f8:02f4..04cd. Zero reloads the selected egg. A plain expiry still
// consumes the random choice for response 153 before discarding it.
export function selectOddballzTransformation(cat,id,strength,random){
 let form=0;
 if(id>=102&&id<=152)form=9200+id-102;
 else if(id===153){
  form=9200+s16(random.next())%51;
  if(form===cat.field920d)form=form===9250?9200:form+1;
 }else if((id===154||id===155)&&strength!==-100){
  for(let attempt=0;attempt<10;attempt++){
   const slot=s16(random.next())%5;
   form=s16(9199+cat.farminatorSwitches[slot]);
   if(form!==cat.field920d)break;
  }
  if(form<9200||form>9250)form=0;
 }
 return strength===-100?0:form;
}

// 10f8:00af..01fb. TextTips is consulted before the failure roll. The
// seven-word stack packet has no native assignment for its event or last word.
export function tryOddballzRayMisfire(w){
 const {cat,random}=w,packet=cat.transformationPacket;
 if((packet[2]!==154&&packet[2]!==155)||packet[3]!==100)return false;
 const tips=w.resolveSprite(30);
 if(tips?.field7f73)tips.showTip?.(9101);
 if(s16(random.next())%101>=10)return false;
 const {sprite,body}=cat.being;
 sprite.fudgers[17].setNow(0);sprite.fudgers[18].setNow(0);
 resetNullLook(sprite,body);
 const id=w.retail&&s16(random.next())%2===1?93:91;
 applyOddballzBaseResponse(w,[5,undefined,id,100,-1,100,undefined]);
 return true;
}
// Global 35 (10f8:0000) enters local 92 and advances the new script on entry.
function stepOddballzTransformation(w,enter,leave){
 const {cat,random}=w,{sprite,body}=cat.being;
 if(leave)return; // 10f8: exit only logs when no frame ran.
 const packet=cat.transformationPacket;
 if(!packet||packet[2]<102||packet[2]>155)fail('Local 92 requires a transformation response.');
 const shape=(id,strength,rate,damping,lookahead)=>applyOddballzBaseEffect(sprite,cat.being.model,cat.sm.state,
  w.shapePercentages,id,strength,rate,damping,lookahead,cat.scaleBounds);
 if(enter){
  cat.field93e7=0;
  if((packet[2]===154||packet[2]===155)&&packet[3]===100&&tryOddballzRayMisfire(w))return;
  cat.field94df=1;
  shape(8,100,-1,90,0);shape(6,50,-1,90,0);
  clearOddballzScript(sprite,2,body);
  for(let layer=0;layer<3;layer++)clearOddballzScriptLayer(sprite,layer,body);
  playOddballzAction(sprite,147,-1,body);
  const form=selectOddballzTransformation(cat,packet[2],packet[3],random);
  w.applySelectedCatTransformation(form);
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!cat.field94df||cat.field93e7!==1){
  cat.field93e7=s16(cat.field93e7+1);
  if(result&1)playOddballzAction(sprite,216,-1,body);
  return;
 }
 shape(8,-100,3000,99,50);shape(6,-100,2000,99,50);
 playOddballzResponseSound(cat,8,{random,readShell:()=>w.shell});
 if(cat.field920d===-1){
  const rows=timedEmotions(cat);
  for(let i=0;i<rows.length;i+=2)rows[i]=-1;
 }else{
  playOddballzLayeredAction(sprite,396,-1,1,0,body);
  playOddballzTransformedSound(cat,w);
 }
 if(packet[2]===122){
  if(cat.targetType===0)cat.targetType=5;
  cat.field9273=s16(random.next())%2===1?184:182;cat.field9295=-1;
  clearOddballzScript(sprite,1,body);
  setOddballzGlobal(w,26);return;
 }
 if(s16(random.next())%101<10){setOddballzGlobal(w,5);return;}
 const choice=s16(random.next())%4;
 cat.field9273=[191,192,188,210][choice<0?0:choice];cat.field9295=-1;
 setOddballzGlobal(w,26);
}

// 1110:2b10 local 79. Ray misfires select 91/93. The original restoration
// tail at 10f8:08a3 can select 191, 192, 188 or 210.
// These shipped cases share the +588 tail at 1110:1f6e. Their local79
// entries pass only an action and variant -1 to Cat +94.
const actionOnlyResponses=new Map([
 [190,709],[206,932],[208,930],[210,346],[229,864],[232,885],[233,701],[234,570],[235,545],[240,1018],[242,941],[247,943],[248,1035],[249,1039],
 [245,1006],[246,910],[301,1003], // 1110:2b10 cases f5, f6 and 12d (decompiled.c 70023, 70027, 70169).
 [282,984],[283,985],[284,986],[285,987],[286,988],[287,989],[288,990],[289,991],[290,992],
 [291,993],[292,994],[293,995],[294,996],[295,997],[296,998],[297,999],[298,1000],[299,1001],[300,1002],
]);
export function isOddballzActionOnlyResponse(id){return actionOnlyResponses.has(id);}
const restoredActions=new Map([...actionOnlyResponses,[91,0x2cc],[92,0x3fb],[93,0x3f8],[95,0x3ff],[97,0x3f6],[98,0x2de],[182,0x2c0],[183,0x3fd],[184,0x2c1],[185,0x2c2],[186,0x2c3],[191,0x2c6],[192,0x2c7],[193,0x3ef],[188,0x35e],[189,0x2c4],[203,0x22a],[205,0x3a3],[207,0x3a5],[230,0x3fe],[231,0x3ab],[239,0x3ed],[241,0x3f9],[250,0x3c2]]);
// 1180:17f2/189b chooses one Cat-held item in type order, then ejects it
// from ball 7. Missing type numbers resolve to the original type-12 fallback.
// Port addition (toy-copies.js): among copies of a toy, the creature's own lookup, which answers the one it holds.
const resolveHeldItem=(w,type)=>oddballzCopiesOf(w,type)?w.resolveSprite(type):w.list.find(s=>s.type===type)??w.secondarySprites.find(s=>s.type===type)??w.resolveSprite(12);
function selectCatHeldItem(w){
 const {cat}=w;
 let held=0;
 for(let type=1;type<=37;type++){
  const owner=resolveHeldItem(w,type);
  if(!owner&&w.scene&&!w.scene.stageContents)continue; // Older bundles omit the type-12 fallback.
  const holder=owner.holder;
  if(holder!==cat&&holder!=='cat')continue;
  if(type===7||(type>=9&&type<=14))continue;
  if(held===0||s16(w.random.next())%101<25)held=type;
 }
 return held;
}
function throwCatHeldItem(w){
 // Among copies the item is looked up once: let go, it would no longer be the one the creature's lookup answers.
 const {cat}=w,held=selectCatHeldItem(w),copy=oddballzCopiesOf(w,held)?resolveHeldItem(w,held):null,resolve=type=>copy??resolveHeldItem(w,type);
 if(!held)return;
 const {body}=cat.being,point=body.predictionPoint(7);
 setOddballzPhysicalHolder(resolve(held),null,w);
 moveOddballzSprite(resolve(held),point.x,point.y,w.stage);
 const velocity=oddballzCatSpitVelocity(body);
 pushOddballzSprite(resolve(held),velocity.x,velocity.y);
 showOddballzPhysicalOwner(resolve(held));
}
// Cat +4f8, 1180:19ee. The ordinary spit uses speed 40 and zero angular offset.
export function oddballzCatSpitVelocity(body,speed=40,degrees=0){
 const turn=x87Double(6.28318530717959);
 const offset=x87Store(-x87Mul(x87Div(x87Int(s16(90+degrees)),x87Int(360)),turn));
 const angle=x87Store(x87Mul(x87Div(x87Int(body.state[9]),x87Int(-128)),turn)+x87Double(offset));
 const vx=x87Chop(x87Mul(x87Int(speed),x87Double(Math.cos(angle))));
 const vy=x87Chop(-x87Mul(x87Int(speed),x87Double(Math.sin(angle))));
 return {x:vx,y:vy};
}
// 1180:13b8..1780. The first fifteen updates paint the creature, and
// subsequent updates hold the pose until the original thaw deadline.
function stepFrozenStill(w,enter,leave){
 const {cat}=w,{sprite,model,body,ballz}=cat.being;
 const roll=()=>s16(w.random.next());
 if(enter){
  clearOddballzScript(sprite,2,body);
  playOddballzAction(sprite,roll()%101<50?291:264,-1,body);
  cat.field93e7=0;playOddballzEmotionAnimation(cat,15,w);
  ballz.textureOverride=null;
  sprite.fudgers[7].setNow(30);sprite.fudgers[6].setNow(40);
  sprite.fudgers[9].setNow(30);sprite.fudgers[8].setNow(40);
  cat.field94df=0;cat.field94e1=(roll()%12+12)*14;
  w.saveCatPaint();
 }
 if(leave){
  if(!cat.field94df){playOddballzPhysicalSound(w.resolveSprite(22),295,w.shell);w.restoreCatPaint();}
  clearOddballzScriptLayer(sprite,2,body);
  playOddballzLayeredAction(sprite,567,-1,roll()%2+2,2,body);
  return;
 }
 const tick=cat.field93e7=s16(cat.field93e7+1);
 if(tick===5&&cat.sound)playOddballzPhysicalSound(cat,295,w.shell);
 if(tick<16){
  for(let i=0;i<67;i++)if(roll()%101<10||tick===14)paintOddballzBall(cat.being,i,0,w);
  if(tick===14)for(let i=0;i<model.added.length;i++)if(model.added[i].group===0)paintOddballzBall(cat.being,67+i,0,w);
  stepOddballzScript(sprite,body);w.afterScript();
 }else if(tick===cat.field94e1){
  if(cat.sound)playOddballzPhysicalSound(cat,295,w.shell);
  playOddballzAction(sprite,1015,-1,body);
  cat.field94df=1;w.restoreCatPaint();
 }else if(tick>cat.field94e1){
  const result=stepOddballzScript(sprite,body);w.afterScript();
  if(result&1)setOddballzGlobal(w,5);
 }
}

// 1110:2b10 cases f3/f4 use one roll and call the Tip Box only after +94.
export function playOddballzMissingPartnerAction(w,action=1024){
 const {cat}=w;
 if(s16(w.random.next())%101<baseAgeResistance(cat))return;
 playOddballzAction(cat.being.sprite,action,-1,cat.being.body);
 w.resolveSprite(30)?.showTip?.(9115);
}

function stepRestoredEmotion(w,enter,leave){
 const {cat}=w,{sprite,body,model}=cat.being;
 if(leave){model.field7881=0;cat.singingBox=null;return;}
 if(enter){
  clearOddballzScript(sprite,0,body);
  const id=cat.field9273;
  // 1110:2b10's switch has a default (decompiled.c 69716): a reason without a case plays nothing and looks nowhere.
  const known=restoredActions.has(id)||id===243||id===244||learnedTrickAction(id)!==undefined;
  if(!known);
  else if(id===91||id===93||id===95){
   const choice=s16(w.random.next())%3;
   playOddballzEmotionAnimation(cat,choice===1?32:choice===2?30:41,w);
   throwCatHeldItem(w);
  }else if(id===92){
   // Local 79 (1110:2b10) captures both eye states before either roll.
   const left=w.resolveSprite(12).sm.state,right=w.resolveSprite(13).sm.state;
   let ejected=false;
   for(const [state,type,ball,effect] of [[left,12,14,70],[right,13,15,72]]){
    if(state!==1||s16(w.random.next())%101>=50)continue;
    ejectOddballzEye(w.resolveSprite(type),w,ball);
    applyOddballzBaseEffect(sprite,model,cat.sm.state,w.shapePercentages,effect,100,-1,90,0,cat.scaleBounds);
    ejected=true;
   }
   if(ejected){
    const index=Math.max(0,s16(w.random.next())%5);
    playOddballzEmotionAnimation(cat,[41,32,38,30,24][index],w);
   }
   throwCatHeldItem(w);
  }else if(!isOddballzActionOnlyResponse(id)&&![97,98,183,186,203,207,230,241,243,244].includes(id)&&learnedTrickAction(id)===undefined){
   // 1110:2b10 case fa shows the singing tip before looking toward the source.
   if(id===250&&w.resolveSprite(30)?.field7f73)w.resolveSprite(30).showTip?.(9100);
   // A first transformation can expire before any special response writes
   // +926f. With no recorded source, use 1080:17dc's missing-sprite fallback.
   const type=cat.responsePacket[0];
   lookAtOddballzSprite(w,type,2500,n=>id===250&&cat.songResponseBox?cat.songResponseBox:oddballzCopiesOf(w,n)?w.resolveSprite(n):w.list.find(owner=>owner.type===n)??
    w.secondarySprites.find(owner=>owner.type===n)??w.resolveSprite(12));
   if(id===250&&sprite.lookSprite?.type===20)cat.singingBox=sprite.lookSprite;
   if(id===231)cat.sliders[1].setValue(10); // 1110:2b10 case e7, after +c0 and before +94.
  }
  const variant=(id===185||id===188||id===189||id===205||id===207||id===208||id===241)&&s16(w.random.next())%101<baseAgeResistance(cat)?0:-1;
  if(id===243||id===244){
   playOddballzMissingPartnerAction(w,id===243?944:1024);
  }else if(id===203){
   // 1110:2b10 case cb counts remaining licks only for Lollipop event 97.
   const count=cat.responsePacket[1]===97?s16(10-cat.field94e3):1;
   if(count>0&&count<=10){
    for(let i=0;i<count;i++)playOddballzAction(sprite,restoredActions.get(id),-1,body);
    playOddballzPhysicalSound(cat,64,w.shell);
   }
  }else if(known){
   let action=restoredActions.get(id)??learnedTrickAction(id);
   if(!w.retail&&id===193)action=0x24f;
   if(!w.retail&&id===230)action=0x412;
   playOddballzAction(sprite,action,variant,body);
   if(id===185){
    // 1110:2b10 case b9 repeats the energy setter after the authored action.
    if(cat.sliders[11].value>25)cat.sliders[11].setValue(25);
    cat.sliders[1].setValue(80);
   }
   if(id===182||id===184)cat.sliders[7].setValue(id===182?100:80); // 1110:2bca, after the source look and action 704 or 705.
  }
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&(1<<19)){
  if(s16(w.random.next())%101<baseAgeResistance(cat))clearOddballzScript(sprite,1,body);
 }
 if(sprite.cues&(1<<17))model.field7881=1;
 else if(sprite.cues&(1<<16))model.field7881=0;
 if(result&1){setupOddballzTargetAction(w,5,147,0);setOddballzGlobal(w,7);}
}
export function tickOddballzEmotionTimers(w){
 const {cat}=w,rows=timedEmotions(cat);
 for(let i=0;i<10;i++)if(rows[2*i]!==-1){
  rows[2*i+1]=s16(rows[2*i+1]-1);
  if(rows[2*i+1]<=0)expireOddballzBaseEmotion(w,rows[2*i]);
 }
 //Native priority/recent-learning record fields; initialization remains an
 //explicit caller dependency until their world owner is connected.
 if(cat.emotionCooldown===undefined||cat.learningCooldown===undefined)fail('The emotion cooldown fields are not ported.');
 if(cat.emotionCooldown>0)cat.emotionCooldown=s16(cat.emotionCooldown-1);
 if(cat.learningCooldown>0)cat.learningCooldown=s16(cat.learningCooldown-1);
}
// The world these take: {cat, egg, crate, shell, stage, random, cursor(base, reset), loadCreature(code) (10c0:1408: the
// egg's creature made into cat.being, at the egg's middle), screenSaver: false, retail: true, note(...)}.
// 10c0:3b0e is the only caller of the local machine's +14 (decompiled.c
// 48092; the handlers' other uses of Cat +7f73 are the getters +8 and +c).
// Every handler's local change, at all 125 call sites, therefore takes the
// alignment below, not only the ones wired to setLocalStateAndAlign by name.
function setState(w,next){setLocalStateAndAlign(w,next);}
// 1158:3ee2/418b call 10c0:3b0e. The state change, including the first
// script tick, precedes both BallState reads and the five-frame alignments.
export function enterOddballzMagnetContact(w){
 setLocalStateAndAlign(w,96);
}
export function setLocalStateAndAlign(w,next){
 setOddballzState(w.cat.sm,next,(state,enter,leave)=>stateHandler(w,state,enter,leave));
 // 10c0:3b0e tests the requested state after it enters. These four
 // handlers retain their own swing and angle controls on return.
 if(next===35||next===36||next===37||next===11)return;
 // Filmstrip-only startup has no Cat body. Bounds-only stand-ins have no
 // sprite and script-only ones no controller bank. A present bank still has
 // to supply each used axis.
 if(!w.cat.being?.sprite?.fudgers)return;
 const {sprite,body}=w.cat.being;
 if(body.state[10]||body.state[11]){
  sprite.swing=0;
  if(body.state[10]){sprite.fudgers[2].saveAlignment(0);sprite.fudgers[2].startAlignment(5);}
  if(body.state[11]){sprite.fudgers[1].saveAlignment(0);sprite.fudgers[1].startAlignment(5);}
 }
}
// 10d8:1788, Cat +5dc. The physical angle is in radians. The roll
// controller receives the signed BallState angle converted at 1b51.
const magnetAngleUnits=-40.74366543152525,magnetPi=3.14159265358979,magnetTurn=6.28318530717959;
const addMagnetAngle=(angle,delta)=>x87Store(x87Round(x87Double(angle)+x87Double(delta)));
export function stepOddballzMagnetReaction(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being,[rotation,roll,tilt]=sprite.fudgers;
 const draw=n=>s16(w.random.next())%n;
 if(enter){
  if(!w.retail){global(5);return;}
  cat.friction=1;cat.speed=50;
  cat.angle=x87Store(x87Div(x87Int(draw(256)-128),x87Double(magnetAngleUnits)));
  cat.fraction.x=0;
  rotation.setDrift(64);rotation.disableAim();rotation.setNow(64);
  tilt.setDrift(0);tilt.disableAim();tilt.setNow(0);
  cat.field94e5=0;clearOddballzScript(sprite,2,body);playOddballzAction(sprite,959,-1,body);
  const cue=95+Math.max(0,draw(3));
  if(cat.sound){playOddballzPhysicalSound(cat,cue,w.shell);playOddballzPhysicalSound(cat,296,w.shell);}
  cat.field93e7=0;roll.min=-128;roll.max=128;
 }
 if(leave){cat.friction=.85;roll.min=-70;roll.max=70;return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(draw(101)<Math.trunc(cat.sliders[10].value/5)){
  const id=[15,15,15,41,32,30][Math.max(0,draw(6))];
  playOddballzEmotionAnimation(cat,id,w);
 }
 const spin=draw(4);
 if(spin===0||spin===2)cat.field94e5=addMagnetAngle(cat.field94e5,-.1);
 if(spin===1||spin===3)cat.field94e5=addMagnetAngle(cat.field94e5,.2);
 const limit=.39269908169872375;
 cat.field94e5=Math.min(limit,Math.max(-limit,cat.field94e5));
 cat.angle=addMagnetAngle(cat.angle,cat.field94e5);
 while(cat.angle>magnetPi)cat.angle=addMagnetAngle(cat.angle,-magnetTurn);
 while(cat.angle< -magnetPi)cat.angle=addMagnetAngle(cat.angle,magnetTurn);
 roll.setNow(s16(x87Chop(x87Mul(x87Double(cat.angle),x87Double(magnetAngleUnits)))));
 if(!(result&1))return;
 if(draw(101)<90&&cat.field93e7<10){
  cat.field93e7=s16(cat.field93e7+1);playOddballzAction(sprite,959,-1,body);
  if(cat.sound){cat.sound.clear();cat.sound.enqueueIndexed(prepareOddballzPhysicalSound(cat,296));}
  return;
 }
 if(cat.sound){cat.sound.stop();cat.sound.clear();}else w.random.next();
 cat.friction=.85;global(5);
}
export function startOddballzGrubTrick(w){setState(w,99);}
//10c0:0000 reads the last interpreter-published Sprite bounds before leaving a
//different global state. A later pose query or translated rectangle is not that
//snapshot. The body-absent early return retains the port's compatibility boundary.
function captureCatBaseSize(cat){
 if(!cat.being)return;
 const b=cat.being.scriptBounds??fail('The creature published script bounds are not ported.');
 const size=cat.baseSize??(cat.baseSize={});
 size.width=s16(b.right-b.left);
 size.height=s16(b.bottom-b.top);
}
export function setOddballzGlobal(w,next){
 if(w.cat.gs.state!==next){
  w.cat.field917f=0;
  captureCatBaseSize(w.cat);
  //10c0:0000 calls 10b8:14d0 with selectors 0,2,3,5, each with value zero.
  if(next!==17&&next!==18){
   w.cat.field9737=0;
   w.cat.field9739=0;
   w.cat.field973b=0;
   w.cat.field973d=0;
  }
 }
 setOddballzState(w.cat.gs,next,(state,enter,leave)=>globalHandler(w,state,enter,leave));
}
// The global machine constructed at 10c0:5360 overrides +1c with
// 10c0:0000. Its +14 runs the common leave/enter machinery afterward.
export {setOddballzGlobal as changeOddballzGlobalMachine};
function globalHandler(w,state,enter,leave){
 if(state===20){
  if(!enter)return;
  // 10e8:1b00. The comparison uses signed WORD products and permits equality.
  const {cat,stage}=w,{baseSize}=cat,{sprite,body}=cat.being;
  cat.field9737=cat.field9739=cat.field973b=15;
  if(s16(3*baseSize.width)>s16(stage.width)||s16(3*baseSize.height)>s16(stage.height)){
   animateEmotion(cat,31,w);playOddballzAction(sprite,221,-1,body);
  }else if(s16(w.random.next())%101<75){
   animateEmotion(cat,[6,20,26][Math.max(0,s16(w.random.next())%3)],w);
  }
  if(s16(w.random.next())%101<cat.sliders[1].value){
   selectOddballzStalkingPoint(w,0);cat.field94b5=0;setLocalStateAndAlign(w,24);
  }else setLocalStateAndAlign(w,22);
  return;
 }
 if(state===38){
  if(enter){if(w.retail)setLocalStateAndAlign(w,95);else setOddballzGlobal(w,5);}
  return;
 }
 if(state===42)return stepOddballzTransformerGathering(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 if(state===43){if(enter){w.cat.field94df=0;setLocalStateAndAlign(w,101);}return;}
 if(state===39||state===40){
  if(enter)enterOddballzFlying(w,state,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
  return;
 }
 // 10c0:0158 selects each global handler by the state alone; no target type is tested there.
 // 10c8:0043 redirects a chase of the Shelf itself to playing on entry. Every other target goes through
 // 1080:17dc and its holder, whatever its type.
 if(state===16)
  return stepOddballzChasing(w,enter,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 // 1198:0596 reads the target type only through +23c (10e0:7412: the three Grubs) on leaving.
 if(state===2)
  return stepOddballzCarrying(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 // Global 22, failSafe (10a8:0000): entering goes to local 65 through 10c0:3b0e; nothing on update or leave.
 // The program enters it at one place, 11a0:5451: the Starter Kit shell's handler for error 7 (a BDT file
 // that could not be loaded, set only at 1030:45a5), which tries this change up to ten times.
 if(state===22){if(enter)setLocalStateAndAlign(w,65);return;}
 if(state===18){if(enter){if(w.retail)setState(w,61);else setOddballzGlobal(w,5);}return;}
 if(state===24)return stepOddballzGathering(w,enter,leave,next=>setState(w,next));
 if(state===30)return stepOddballzFetch(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===31||state===32)return stepOddballzMakeAMessOrEatEverything(w,enter,leave,next=>setState(w,next));
 if(state===36)return stepOddballzCurious(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next),baseAgeResistance,resetCatBodyControllers);
 if(state===37){if(enter)enterOddballzScary(w,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));return;}
 if(state===13)return stepOddballzAffectionate(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===23)return stepOddballzJumpOnAndRide(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 // 10e8:0000 directs reaction 204 straight to exploration. Only the
 // ordinary chooser requires the food and toy owners of a complete stage.
 if(state===ODDBALLZ_GLOBAL.idling&&w.processCatEvents&&(w.foodOwners||(w.legacyCreatureStage&&w.cat.field9273===204)))return stepOddballzIdle(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 if(state===29)return stepOddballzGlobalSinging(w,enter,next=>setState(w,next));
 if(state===3)return stepOddballzEating(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===4)return stepOddballzLollipopEating(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===1)return stepOddballzGlobalAttacking(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===17)return stepOddballzFear(w,enter,leave,next=>setState(w,next));
 if(state===10||state===14||state===27||state===41)return stepOddballzGlobalFoodReaction(w,state,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next),resetCatBodyControllers);
 if(state===11){
  // 1178:18d4 enters inspection once, then checks for an offstage Cat.
  if(enter)setState(w,67);
  else if(!leave)redirectOddballzOutsideStage(w,()=>w.debugWord,next=>setOddballzGlobal(w,next));
  return;
 }
 if(state===25){if(enter)setState(w,78);return;}
 if(state===19){
  if(enter)setState(w,62);
  else if(leave)resetCatBodyControllers(w.cat.being.sprite.fudgers);
  return;
 }
 if(state===33){
  if(enter)enterOddballzSwallowedMagnet(w,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
  else if(!leave&&w.shell.leftDouble[0]){setupOddballzTargetAction(w,5,147,1);setOddballzGlobal(w,7);}
  return;
 }
 if(state===34){
  if(enter){if(w.retail)setState(w,91);else setOddballzGlobal(w,5);}
  else if(!leave&&w.shell.leftDouble[0]){setupOddballzTargetAction(w,5,147,1);setOddballzGlobal(w,7);}
  return;
 }
 if(state===0)return;
 if(state===ODDBALLZ_GLOBAL.egg)return globalEgg(w,enter,leave);
 if(state===ODDBALLZ_GLOBAL.petting)return stepOddballzGlobalPetting(w,enter,leave,next=>setLocalStateAndAlign(w,next));
 if(state===7)return stepOddballzGlobalNavigation(w,enter,leave);
 if(state===ODDBALLZ_GLOBAL.resting)return stepOddballzGlobalResting(w,enter,leave,next=>setState(w,next));
 // 1a22 supplies the age timer and slider read by lazyWatch at entry.
 if(state===ODDBALLZ_GLOBAL.lazy&&w.cat.ageTicks!==undefined)return stepOddballzGlobalLazy(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 if(state===15)return stepOddballzGlobalPlaying(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===12)return stepOddballzGlobalGrooming(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===35){if(enter)setState(w,0x5c);return;}
 // Global 26, emotional (1110:29c4, decompiled.c 69578): entering goes to local 79 whatever the stored reason;
 // leaving runs +254 and resets seven controllers; an update is the outside-stage check +3fc.
 if(state===26){
  if(enter)setLocalStateAndAlign(w,0x4f);
  else if(leave){
   const banks=w.cat.being.sprite.fudgers;
   resetCatBodyControllers(banks);
   for(const i of [30,31,32,33,34,36,37])banks[i].reset();
  }else redirectOddballzOutsideStage(w,()=>w.debugWord,next=>setOddballzGlobal(w,next));
  return;
 }
 if(state===ODDBALLZ_GLOBAL.idling&&leave&&w.cat.being?.sprite?.fudgers)leaveOddballzIdle(w);
 // What is left: the screen saver's global 21 (1188:0000, out of scope), and idling (5) and lazy (9) in a world built
 // without their owners. These take the passTheTime stand-in.
 if(enter)setState(w,ODDBALLZ_STATE.passTheTime);
}
function stateHandler(w,state,enter,leave){
 if(state===22){
  // 10e8:1c63. The first completed action always looks at a new stage point.
  const {cat}=w,{sprite,body}=cat.being;
  if(enter){cat.field93a3=0;return;}
  if(leave)return;
  const result=stepOddballzScript(sprite,body);w.afterScript();
  if(!(result&1))return;
  if(cat.field93a3&&s16(w.random.next())%101<50){setOddballzGlobal(w,5);return;}
  cat.field93a3=1;selectOddballzStalkingPoint(w,0);cat.field94b5=6;
  moveOddballzSprite(w.resolveSprite(6),cat.field93a5,cat.field93a7,w.stage);
  lookAtOddballzSprite(w,6,2500);playOddballzAction(sprite,216,-1,body);
  return;
 }
 if(state===97||state===98)return stepOddballzFlying(w,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 if(state===93||state===94)return stepOddballzScary(w,state,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 // 10c0:3c0b selects each local handler by the state alone. The handlers below read the target themselves:
 // its sprite through 1080:17dc, +58c (1110:16e2: Grubs and eyes), +23c (10e0:7412: Grubs) and the target's
 // own +120, which only the ten toy classes 16 to 25 override (every other class has the diagnostic 10c0:5af8).
 // 10c8:02db tests the live target's held flag on exit, then detaches
 // the actual paw attachment unless the next local inherits it.
 if(state===4)
  return stepOddballzCatchMagnet(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 if(state>=87&&state<=90)return stepOddballzSwallowedMagnetLocal(w,state,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 // 1198:06f8 leaves without reading the target or advancing the carry script.
 if(state===9)
  return stepOddballzCarryToPoint(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 // 10c8:1561 releases the saved wrestling partner before checking the live target.
 if(state===6)return stepOddballzWrestleMagnet(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===8)return stepOddballzThrowHeldTarget(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===95)return stepOddballzDrifting(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next),showNavigationEmotion);
 if(state===96)return stepOddballzMagnetReaction(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===61)return stepOddballzSprayReaction(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===52)return stepOddballzCursorLick(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===21&&w.processCatEvents&&w.foodOwners)return stepOddballzPassTheTime(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===68)return stepOddballzJumpOnSprite(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===15)return stepOddballzPreExplore(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===16)return stepOddballzExplore(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state>=17&&state<=20)return stepOddballzExploreSite(w,state,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===86)return stepOddballzSingASong(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===14)return stepOddballzLookAtObjects(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===80)return stepOddballzReturnEye(w,enter,leave,next=>setOddballzGlobal(w,next));
 // 10c8:0bcf throws the saved actor on exit even if a new response has
 // already replaced the live target before changing the local state.
 if(state===5)return stepOddballzHoldFood(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 // 10b0:1480 restores the swing controllers on every leave, even when
 // the incoming response has already replaced the toy as the live target.
 if(state===11)return stepOddballzHangFromTarget(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 // 10b0:19b5 returns immediately on leave. The target may already be
 // the whistle's cursor while the released Slime Tube remains attached.
 if(state===12)return stepOddballzReleasedTube(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===13)return stepOddballzGrubJarInteraction(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===33||state===34)return stepOddballzGroomingLocal(w,state,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===26)return stepOddballzAlignWalk(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===10)return stepOddballzSnagPounce(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 // 10d0:0546 exits on the leave flag before consulting the current target.
 // The idle chooser can already have selected the cursor as the next target.
 if(state===38)return stepOddballzBegForTube(w,enter,leave,next=>setOddballzGlobal(w,next),next=>setState(w,next));
 if(state===39)return stepOddballzAlignToEat(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===40)return stepOddballzEatingObject(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===41)return stepOddballzEatFromBowl(w,enter,leave,next=>setOddballzGlobal(w,next),baseAgeResistance);
 if(state===45)return stepOddballzLollipopApproach(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next),baseAgeResistance);
 if(state===46)return stepOddballzLollipopAlignment(w,enter,leave,next=>setState(w,next));
 if(state===42)return stepOddballzHideToEat(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===43)return stepOddballzSucklingUser(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===44)return stepOddballzSucklingSelf(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===7)return stepOddballzEatingTarget(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===3)return stepOddballzPouncing(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===32)return stepOddballzLazyWatch(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===1)return stepOddballzStalkingPrelude(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
 if(state===2)return stepOddballzStalking(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===53)return stepOddballzFavoriteGrub(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next),baseAgeResistance);
 if(state===56)return stepOddballzStartFleeing(w,enter,leave,next=>setState(w,next));
 if(state===57)return stepOddballzCornered(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===58)return stepOddballzBehindShelf(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===59)return stepOddballzCrossStage(w,enter,leave,next=>setState(w,next));
 if(state===60)return stepOddballzCeilingJump(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===66)return stepOddballzStartSnubbing(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===81)return stepOddballzBlind(w,enter,leave,next=>setOddballzGlobal(w,next));
 if(state===99)return stepOddballzTrick(w,enter,leave,{
  changeLocal:next=>setState(w,next),changeGlobal:next=>setOddballzGlobal(w,next),
  ageResistance:baseAgeResistance,resetControllers:resetCatBodyControllers,positionClass:targetPositionClass,queueEvent:queueOddballzEvent
 });
 if(state===67)return stepOddballzInspectToy(w,enter,leave);
 if(state===69)return stepOddballzGatheringDecide(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===70)return stepOddballzGatheringPickup(w,enter,leave,next=>w.cat.gs.state===42?setLocalStateAndAlign(w,next):setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===71)return stepOddballzGatheringReturn(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===72||state===73)return stepOddballzFetchReturn(w,state,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===74)return stepOddballzGatheringFling(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===75)return stepOddballzCuriousCircle(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===76||state===77)return stepOddballzCuriousAction(w,state,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
 if(state===78){
  const {cat}=w,{sprite,body}=cat.being;
  if(enter){clearOddballzScript(sprite,2,body);playOddballzAction(sprite,0x35d,-1,body);}
  if(leave)return;
  const result=stepOddballzScript(sprite,body);w.afterScript();
  if(sprite.cues&1)applyOddballzBaseResponse(w,cat.field9283);
  else if(result&1){setupOddballzTargetAction(w,5,147,0);setOddballzGlobal(w,7);}
  return;
 }
 if(state===65){
  // 10a8:002f, failSafeState. Entering: +70(2), +9c for layers 0, 1 and 2, then action 373. The same call goes on to
  // the script; when the action is done the creature idles. No random number is drawn.
  const {sprite,body}=w.cat.being;
  if(enter){
   clearOddballzScript(sprite,2,body);
   for(const layer of [0,1,2])clearOddballzScriptLayer(sprite,layer,body);
   playOddballzAction(sprite,373,-1,body);
  }
  if(leave)return;
  const result=stepOddballzScript(sprite,body);w.afterScript();
  if(result&1)setOddballzGlobal(w,5);
  return;
 }
 if(state===100){
  // 1198:1389, shootGrubs. The Starter Kit idles on entry; the retail handler only advances the script and never
  // changes state. No instruction in the program asks for local 100 (see oddballz/milestones-and-limits.md, "The state table").
  if(enter&&!w.retail){setOddballzGlobal(w,5);return;}
  if(leave)return;
  const {sprite,body}=w.cat.being;
  stepOddballzScript(sprite,body);w.afterScript();
  return;
 }
 if(state===62)return stepOddballzThrowItemReaction(w,enter,leave);
 if(state===91)return stepOddballzPushedReaction(w,enter,leave);
 if(state>=28&&state<=31)return stepOddballzRestingLocal(w,state,enter,leave,next=>setState(w,next));
 if(state>=0x2f&&state<=0x33)return pettingStates[state-0x2f](w,enter,leave,next=>setLocalStateAndAlign(w,next));
 switch(state){
  case 0:return;
  case 23:return stepOddballzNavigationSearch(w,enter,leave);
  case 24:return stepOddballzBeginLocomotion(w,enter,leave,next=>setLocalStateAndAlign(w,next),next=>setOddballzGlobal(w,next));
  case 25:return stepOddballzLocomotion(w,enter,leave,next=>{
   if(next===27||(w.cat.gs.state===42&&(next===70||next===71))||(w.cat.gs.state===16&&next===4)||(w.cat.gs.state===20&&next===24)||(w.cat.gs.state===28&&next===85))setLocalStateAndAlign(w,next);else setState(w,next);
  },next=>setOddballzGlobal(w,next));
  case 54:return stepOddballzSwatting(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
  case 55:return stepOddballzMayEndSwatting(w,enter,leave,next=>setState(w,next),next=>setOddballzGlobal(w,next));
  case 0x5c:return stepOddballzTransformation(w,enter,leave);
  case 0x4f:return stepRestoredEmotion(w,enter,leave);
  case 101:return stepFrozenStill(w,enter,leave);
  case 27:return stepOddballzTripAndSkid(w,enter,leave,next=>setOddballzGlobal(w,next));
  case ODDBALLZ_STATE.inEgg:return inEgg(w,enter,leave);
  case ODDBALLZ_STATE.dangling:return stepOddballzDangling(w,enter,leave);
  case ODDBALLZ_STATE.postDangling:return stepOddballzPostDangling(w,enter,leave);
  case ODDBALLZ_STATE.suckedIntoFunnel:return stepOddballzSuckedIntoFunnel(w,enter,leave);
  case ODDBALLZ_STATE.jumpInFunnel:return stepOddballzJumpInFunnel(w,enter,leave);
  case ODDBALLZ_STATE.enterEgg:return enterEgg(w,enter,leave);
  case ODDBALLZ_STATE.exitEgg:return exitEgg(w,enter,leave);
  case ODDBALLZ_STATE.passTheTime:return passTheTime(w,enter,leave);
  // 10c0:3c0b has cases 0 to 101 and does nothing for any other value. All are dispatched above except the
  // screen saver's two, 63 ssPokeHeadsOut (1188:012b) and 64 ssRunAcross (1188:03d7), which are out of scope.
  default:fail(state===63||state===64?`The creature's screen saver state ${state} is out of scope.`:`The creature's state ${state} is outside the original table (0 to 101).`);
 }
}
const pettingStates=[stepOddballzBeginPetting,stepOddballzActivePetting,stepOddballzMayEndPetting,stepOddballzAfterPetting,stepOddballzUpsetPetting];
// Cat+204,10e0:5b93: this is the pickup check, not the complete pointer
// dispatcher10c0:25eb. Its emotion prehandler and separate left-held ownership
// path remain outside this component. Geometry uses posed ball36, then the
// shelf rectangle and Cat's stored point in that order, even when z differs.
export function checkOddballzCreaturePickup(w){
 const {cat,shell}=w;
 if(shell.right[0]===0||shell.right[1]!==0||w.held!==0)return;
 if(cat.sm.state===0x65)return interruptOddballzFrozen(w,setOddballzGlobal);
 if(!oddballzCreaturePickupReaches(w,shell.x[0],shell.y[0]))return;
 const being=cat.being;
 // Cat+104,10c0:5a6f changes the global flag only on a local change.
 if(cat.held!==1)w.held=1;cat.held=1;
 clearOddballzScript(being.sprite,2,being.body);setLocalStateAndAlign(w,ODDBALLZ_STATE.dangling);
}
// The place tests of 10e0:5b93, in its order: the pickup square, the shelf rectangle, the Cat's stored point. Apart so
// that the page's touch hold (pointer.js oddballzTouchHoldLifts) asks the same question the right press is asked.
export function oddballzCreaturePickupReaches(w,x,y){
 const cat=w.cat,being=cat.being,r=oddballzCreaturePickupRect(being);
 if(x<r.left||x>r.right||y<r.top||y>r.bottom)return false;
 const shelf=w.resolveSprite?.(1)?.rect??fail('Pickup requires the shelf rectangle.');
 const point=being.middle??fail('Pickup requires the creature stored point.');
 if(cat.z===-20000&&point.x>=shelf.left&&point.x<=shelf.right&&point.y>=shelf.top&&point.y<=shelf.bottom)return false;
 return w.canPickUpCreature?.()!==false;
}
// Cat1a22 tail: loaded model head limits are applied after script/default resets.
// Keep this distinct from0fcf startup-only scale overrides and configuration.
export function applyOddballzCatHeadLimits(sprite,model){
 const limits=model?.headLimits??fail('Cat model head limits are not ported.');
 for(const [i,kind] of [[3,'rotation'],[4,'tilt']]){
  const pair=limits[kind];if(!pair||!Number.isInteger(pair[0])||!Number.isInteger(pair[1]))fail(`Cat model head ${kind} limits are not ported.`);
  danglingFudger(sprite,i).setLimits(s16(pair[0]),s16(pair[1]));
 }
}
//0fcf:1234..1351 controller portion, supplied with the actual startup model.
// This does not allocate the76 banks, choose startup resources, run the broader
// Cat setup, or attach controllers to the public world. Reload uses limits only.
export function initializeOddballzCatFudgers(sprite,model){
 applyOddballzCatHeadLimits(sprite,model);
 if(!Number.isInteger(model.scale)||!Number.isInteger(model.ballScale))fail('Cat model scales are not ported.');
 danglingFudger(sprite,18).setNow(s16(model.scale));danglingFudger(sprite,17).setNow(s16(model.ballScale));
 danglingFudger(sprite,1).configure(2000,2,90,4);danglingFudger(sprite,2).configure(2000,2,90,4);
 danglingFudger(sprite,3).configure(2000,2,90,0);danglingFudger(sprite,4).configure(2000,2,90,0);
}
// Held creature, 10e0:5e5d. Right pickup enters this local with the live
// Food owners, body and controllers. Release selects drop or funnel below.
const danglingFudger=(sprite,i)=>sprite.fudgers?.[i]??fail(`Dangling fudger ${i} is not ported.`);
function danglingFood(w,type){
 const owner=w.list.find(s=>s.type===type);
 if(!owner&&(!w.scene||w.scene.stageContents))fail(`Dangling food ${type} is not ported.`);
 return owner;
}
function heldTrait(cat,index){
 const slider=cat.sliders?.[index];
 // Earlier component callers supply signed words. The world owns XSliders.
 const value=typeof slider==='number'?slider:slider?.value;
 if(!Number.isInteger(value))fail(`Held creature requires slider ${index}.`);
 return s16(value);
}
// 1150:22a0 checks the dangling Cat's published point. With several units a
// different owner can keep the same funnel open while this Cat is held away.
function heldCatAtOpenFunnel(w){
 if(!w.crate.funnel)return false;
 if(!(w.units?.length>1))return true;
 const point=w.cat.being.middle;
 return oddballzNearFunnel(w.shelf.rect,point.x,point.y);
}
export function stepOddballzDangling(w,enter=0,leave=0){
 const {cat,shell,random}=w,{sprite,body}=cat.being;
 // Native +90 happens before entry/leave handling and before the interpreter.
 const diameter=oddballzCreaturePickupDiameter(cat.being);
 if(enter){
  const rotation=danglingFudger(sprite,0),foods=[9,10,11].map(type=>danglingFood(w,type));
  clearOddballzScript(sprite,2,body);sprite.targetSprite=0;w.cursor(1,1);sprite.quiet=1;
  clearOddballzScriptLayer(sprite,0,body);
  // Sound-player+1c=1018:1f02 stops a sample and ALWAYS draws rand at its tail.
  note(cat,'sound stop');
  if(cat.sound)cat.sound.stop();else random.next();
  animateEmotion(cat,0x19);
  playOddballzAction(sprite,0x2a,-1,body);
  //5f91..6034 clears the food's own WORD selector, not Sprite's holder.
  for(const food of foods){
   if(!food)continue;
   if(food.field8235===undefined)fail(`Dangling food ${food.type} selector field8235 is not ported.`);
   if(food.field8235===8&&!oddballzToyInUseByAnotherCat(w,food))food.field8235=0;
  }
  pushOddballzScript(sprite,[OP.enableSwing,5],body);
  rotation.enableAim();const positive=random.next()%101<50;
  rotation.setDrift(positive?random.next()%2+1:random.next()%2-3);
  resetNullLook(sprite,body);note(cat,'target sprite',0,0,2500);
  cat.ticks=0;cat.z=5000;cat.shaken=0;cat.shakeTicks=0;
  // Text sprite30,+1f8=1140:2f6d: resource notice, with no RNG or physics.
  w.textTips?.showTip(0x2389);
  note(cat,'sprite message',30,0x2389);
 }
 if(leave){
  // +338=10b0:20c8 always resets the four eyelid banks, in native order.
  const eyes=[6,7,8,9].map(i=>danglingFudger(sprite,i));
  w.cursorGo(0);
  if(cat.sm.next!==0x24&&cat.sm.next!==0x25){
   const rotation=danglingFudger(sprite,0);rotation.setDrift(0);rotation.disableAim();
   danglingFudger(sprite,2).reset();danglingFudger(sprite,1).reset();
  }
  // Cat+104=10c0:5a6f updates global held only when the local flag changes.
  if(cat.held!==0)w.held=0;cat.held=0;sprite.swing=0;
  for(const eye of eyes)eye.reset();eyes[1].setTarget(20);eyes[0].setTarget(20);eyes[3].setTarget(0);eyes[2].setTarget(0);
  cat.z=0;return;
 }
 if(shell.right[0]===0&&shell.right[1]===0){
  clearOddballzScript(sprite,2,body);
  setLocalStateAndAlign(w,heldCatAtOpenFunnel(w)?0x25:0x24);return;
 }
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(cat.shaken&&cat.shakeTicks===0){
  queueOddballzEvent(cat,0x12);
  if(selectCatHeldItem(w)){
   cat.shakeTicks=1;
   clearOddballzScriptLayer(sprite,0,body);
   if(w.retail)animateEmotion(cat,2,w);
  }
 }
 cat.shaken=0;
 if(cat.shakeTicks>0){
  cat.shakeTicks=s16(cat.shakeTicks+1);
  if(cat.shakeTicks===20){
   // +4f4 selects again from the items the creature holds on this update.
   throwCatHeldItem(w);cat.shakeTicks=0;
  }
 }
 if(answer&1){
  // +400(11),10b8:0000: fear>49. Slider2 is native-0x72b3.
  const fearful=cat.fear>49&&random.next()%101<90;
  const restless=heldTrait(cat,2)>=50&&random.next()%101<90;
  const play=action=>playOddballzAction(sprite,action,-1,body),emotion=value=>animateEmotion(cat,value);
  const atFunnel=heldCatAtOpenFunnel(w);
  if(atFunnel&&cat.ticks>=5){
   if(cat.fear<50){play(0xe0);emotion([0x1e,0x26,1,1][random.next()%4]);}
   else{play(0xdd);emotion([0x29,0x26,0xf,0xf][random.next()%4]);}
   play(0x89);
  }else if(!fearful&&(!restless||cat.ticks<11)&&!atFunnel&&
   [9,10,11].every(type=>danglingFood(w,type)?.sm.state!==6)){
   if(restless||cat.ticks>10){if(random.next()%101<30)emotion(0x25);play(0xe0);play(0x88);}else play(0x2b);
  }else{
   if(random.next()%101<50)emotion(0x25);
   else if(atFunnel&&random.next()%101<cat.fear)emotion([0x29,0x26,0xf,0xf][random.next()%4]);
   play(0xdd);play(0x89);
  }
  cat.ticks=(cat.ticks+1)<<16>>16;
 }
 alignOddballzCreaturePickup(cat.being,{x:shell.x[0],y:shell.y[0]},diameter);
}
// Release after being held,10e0:6852. baseSize is the saved native-6d83/-6d81
// pose size, captured on a global-state change or exitEgg leave, not this frame's
// rectangle. physicalPointer is the independent shell+290 coordinate history.
// The real throw adapter prepares bank2/1 alignment and12/13 translation; actual
// per-frame bank application and wall prediction belong to the real body.
const catCentre=cat=>{const r=cat.being.rect;return{x:Math.trunc(s16(r.left+r.right)/2),y:Math.trunc(s16(r.top+r.bottom)/2)};};
// 1138:13c8 local 91. The two action runs each draw their length once.
function stepOddballzPushedReaction(w,enter,leave){
 const {cat,random}=w,{sprite,body}=cat.being;
 cat.field9635=0;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(enter){
  cat.targetType=18;
  const first=4+s16(random.next())%4;
  for(let i=0;i<first;i++)play(cat.sliders[7].value<50?0x410:0x3a8);
  const second=7+s16(random.next())%7;
  for(let i=0;i<second;i++)play(cat.sliders[7].value<50?0x411:0x3a9);
 }
 if(leave)return;
 const target=w.resolveSprite(18).middle,point=postDanglingPoint(cat);
 const dx=s16(target.x-point.x),dy=s16(target.y-point.y);
 const radians=x87Double(dx===0&&dy===0?0:Math.atan2(dy,dx));
 const heading=x87Chop(x87Mul(x87Div(radians,x87Double(3.14159265358979)),x87Int(128))+x87Int(64));
 const rotation=sprite.fudgers[0];
 rotation.saveAlignment(oddballzWrapAngle(s16(heading)));rotation.startAlignment(5);
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(cat.field972d&&!(result&1))return;
 if(cat.field972d&&s16(random.next())%101<25){setOddballzGlobal(w,19);return;}
 for(let i=0;i<3;i++)play(0x214);
 setOddballzGlobal(w,17);
}
// 1178:1917 starts the look action on entry. Only an ordinary update
// advances the animation, handles cue 4 and restores the preceding state.
function stepOddballzInspectToy(w,enter,leave){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field9739=15;
  lookAtOddballzSprite(w,cat.field94c1,2500);
  playOddballzAction(sprite,698,-1,body);
  return;
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if((sprite.cues&16)&&s16(w.random.next())%101<50)playOddballzEmotionAnimation(cat,8,w);
 if(result&1){
  if(cat.field94c5===0)cat.field94c5=5;
  setOddballzGlobal(w,cat.field94c5);
 }
}
// 1180:10a1 local 62 checks the held item on entry and again at cue 3.
function stepOddballzThrowItemReaction(w,enter,leave){
 if(leave)return;
 const {cat,random}=w,{sprite,body}=cat.being,slider6=cat.sliders[6],slider8=cat.sliders[8];
 const play=id=>playOddballzAction(sprite,id,-1,body),roll=()=>s16(random.next())%101;
 if(enter){
  const elevated=slider8.value>=50;
  cat.field93a3=Number(slider6.value>=50);
  slider6.setCenter(0);slider6.setValue(0);
  clearOddballzScript(sprite,2,body);playOddballzEmotionAnimation(cat,8,w);play(0x97);
  lookAtOddballzSprite(w,cat.targetType,3000);slider8.add(25);
  const held=selectCatHeldItem(w);
  if(elevated||held)play(0x23e);
  else{play(0x220);if(roll()<50&&cat.targetType===23)play(0x15a);}
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&8)throwCatHeldItem(w);
 if(!(result&1))return;
 if(slider8.value>=50){setOddballzGlobal(w,17);return;}
 if(roll()<50){setOddballzGlobal(w,12);return;}
 if(!cat.field93a3&&w.retail){
  const next=groupedCatPredicate(w,21)?1:10;
  cat.targetType=5;
  setOddballzGlobal(w,next);return;
 }
 setupOddballzTargetAction(w,5,147,0);setOddballzGlobal(w,7);
}
// +30/+34 return the last Sprite+4 published point. Copy both WORDs before
// later callbacks can publish a different position.
function postDanglingPoint(cat){
 const {x,y}=cat.being.middle??fail('Post-dangling published point is not ported.');
 if(!Number.isInteger(x)||!Number.isInteger(y))fail('Post-dangling published point is not ported.');
 return{x:s16(x),y:s16(y)};
}
// Cat+25c (10c0:480b) queues two actions and reports whether it turned.
// Its callers decide separately whether to advance the interpreter.
export function turnOddballzCatTowardStage(w,point){
 const {cat}=w,{sprite,body,state}=cat.being;
 const left=point.x<Math.trunc(s16(w.stage.width)/2);
 if(state[9]>=-96&&state[9]<=96)return false;
 const action=!w.retail?0x80:heldTrait(cat,1)>=50?(left?0x11c:0x80):(left?0x87:0x86);
 playOddballzAction(sprite,action,-1,body);playOddballzAction(sprite,0x14e,-1,body);
 return true;
}
const targetWord=(value,name)=>Number.isInteger(value)?s16(value):fail(`Target setup requires ${name}.`);

// 10b8:0000 computes the whole group for each request, including the RNG
// draws and repeated live slider reads for answers other than the returned one.
export function groupedCatPredicate(w,selector){
 const {cat}=w;
 const slider=i=>targetWord(cat.sliders?.[i]?.value,`actual slider${i}`);
 // Selector 22 is a separate switch arm before the grouped predicates.
 if(selector===22)return Number(slider(0)<10);
 const answer=[];
 const roll=()=>targetWord(w.random.next(),'synchronous RNG')%101;
 answer[19]=slider(0)>=50&&slider(7)<50;
 answer[20]=slider(7)>=50;
 answer[17]=(slider(2)<50||slider(3)<50)&&!answer[19]&&!answer[20];
 answer[18]=(slider(2)>=50||slider(3)>=50)&&!answer[19]&&!answer[20];
 answer[21]=slider(5)>=50;
 if(answer[18])answer[12]=targetWord(cat.field93e5,'Cat field93e5')===0&&slider(4)<95&&cat.gs.state!==12&&cat.gs.state!==8;
 else if(answer[20])answer[12]=slider(4)<80&&cat.gs.state!==17&&cat.sm.state!==30;
 else if(answer[19])answer[12]=roll()<50;
 else answer[12]=slider(4)<80&&cat.sm.state!==30;
 answer[3]=(answer[17]&&roll()<s16(100-slider(7))&&roll()<slider(1))||roll()<10;
 if(roll()<s16(100-slider(7))){
  if(answer[3])answer[9]=true;
  else{
   const threshold=s16(100-slider(14))<30?30:s16(100-slider(14));
   answer[9]=roll()<threshold;
  }
 }else answer[9]=false;
 return Number(answer[selector]);
}

// 10f0:3f7d..4114, the local-23 entry prefix. Its caller still owes the
// same-frame interpreter and navigation decisions beginning at 4177.
export function initializeOddballzNavigationSearch(w){
 const {cat,stage}=w;
 cat.field93a3=0;cat.field93e7=0;cat.field93e9=1;
 cat.field94df=groupedCatPredicate(w,18);
 turnOddballzCatTowardStage(w,postDanglingPoint(cat));
 if(cat.field94df===0){
  playOddballzAction(cat.being.sprite,0x2dc,-1,cat.being.body);
  cat.field93f9=1;return;
 }
 cat.field93f9=0;cat.field93e9=0;
 const draw=()=>targetWord(w.random.next(),'synchronous RNG');
 const sample=divisor=>{
  const value=draw();
  if(divisor===0)fail('Navigation coordinate divisor is zero.');
  return value%divisor;
 };
 cat.field93f1=s16(sample(s16(stage.width)||1));cat.field93f3=s16(sample(s16(stage.height)||1));
 const spread=s16(targetWord(cat.sliders[7].value,'actual slider7')*2+50);
 cat.field93f5=s16(sample(spread)+cat.field93f1);cat.field93f7=s16(sample(spread)+cat.field93f3);
 if(cat.field93f1===cat.field93f5)cat.field93f5=s16(cat.field93f5+1);
 if(cat.field93f3===cat.field93f7)cat.field93f7=s16(cat.field93f7+1);
 if(cat.approach.mode===1&&draw()%101<20)cat.approach.mode=2;
}
// Cat+40c, 10b8:0a28. +414 can reject a new animation on an occupied
// layer. The eyelid targets are still set after that call returns.
export function showNavigationEmotion(w){
 const {cat}=w,slider=i=>targetWord(cat.sliders?.[i]?.value,`actual slider${i}`);
 const draw=()=>targetWord(w.random.next(),'synchronous RNG'),roll=()=>draw()%101;
 const fear=slider(7),mood=slider(11);
 let emotion,tilt;
 if(targetWord(cat.field920d,'Cat field920d')!==-1&&roll()<75)emotion=44;
 else if(slider(7)>=50&&roll()<s16(fear-20)){emotion=15;tilt=40;}
 else if(mood<=10&&roll()<s16(80-mood)){
  const high=slider(1)>=50,pick=draw()%3;
  emotion=high?(pick===2?30:1):(pick===2?36:31);tilt=-40;
 }else if(mood>10&&mood<=30&&roll()<s16(80-mood)){
  emotion=slider(1)>=50?1:31;tilt=-30;
 }else if(mood>=70&&roll()<s16(mood-20)){emotion=draw()%3===2?22:16;tilt=20;}
 else emotion=20;
 animateEmotion(cat,emotion,w);
 if(tilt!==undefined){
  const {sprite}=cat.being;
  danglingFudger(sprite,8).reset();danglingFudger(sprite,9).reset();
  danglingFudger(sprite,9).setTarget(tilt);danglingFudger(sprite,8).setTarget(tilt);
 }
}

export function stepOddballzNavigationSearch(w,enter=0,leave=0,local=next=>setLocalStateAndAlign(w,next),global=next=>setOddballzGlobal(w,next)){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter)initializeOddballzNavigationSearch(w);
 if(leave){
  (cat.approach??={}).target=0;
  danglingFudger(sprite,5).setTarget(0);danglingFudger(sprite,5).reset();
  return resetNullLook(sprite,body);
 }
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(targetPositionClass(w)===3){
  cat.field93a5=Math.trunc(s16(w.stage.width)/2);cat.field93a7=Math.trunc(s16(w.stage.height)/2);
  cat.field94b5=0;local(24);return;
 }
 const draw=()=>targetWord(w.random.next(),'synchronous RNG'),roll=()=>draw()%101;
 const slider=i=>targetWord(cat.sliders?.[i]?.value,`actual slider${i}`);
 if(w.shell.leftDouble[0]!==0&&cat.field93a3!==0&&targetPositionClass(w)!==3){
  // 10f0:4241..43ba. Each accepted choice leaves the search on this
  // frame, before the ordinary timer and emotion rolls below.
  cat.approach.mode=3;cat.field93e9=0;cat.field93e7=cat.approach.repeats;
  if(roll()<slider(7)&&roll()<50){
   clearOddballzScript(sprite,1,body);
   // +4ec, 1180:1781. Walk to the precomputed point away from the hand.
   playOddballzAction(sprite,w.retail?0x246:0x250,-1,body);
   cat.approach.mode=1;cat.field94b5=0;cat.field94b1=1;cat.targetType=5;
   selectOddballzStalkingPoint(w,5);local(24);return;
  }
  if(roll()<slider(3)&&roll()<slider(0)){
   clearOddballzScript(sprite,1,body);cat.targetType=5;global(1);return;
  }
  clearOddballzScript(sprite,1,body);
  if(roll()<50||cat.field94df){cat.field94b5=5;local(24);}
  else global(13);
  return;
 }
 if(cat.field94df){
  if(cat.field93e9)cat.field93e9=s16(cat.field93e9-1);
  else{
   cat.field93e7=s16(cat.field93e7+1);
   const mode=cat.approach.mode,interval=mode===3?5:Math.max(1,Math.trunc(s16(100-slider(7))/2));
   cat.field93e9=s16(draw()%interval+9);
   if(mode===2||mode===3)lookAtOddballzSprite(w,5,3000);
   else if(roll()<75){
    cat.field93a5=s16(cat.field93f1+draw()%(s16(cat.field93f5-cat.field93f1)||1));
    cat.field93a7=s16(cat.field93f3+draw()%(s16(cat.field93f7-cat.field93f3)||1));
    resetNullLook(sprite,body);sprite.fudgers[3].setRate(2500);sprite.fudgers[4].setRate(2500);
    lookAtPoint(sprite,body,{x:cat.field93a5,y:cat.field93a7});
   }else lookOddballzForward(cat);
   if(roll()<70){sprite.fudgers[5].setRate(2000);sprite.fudgers[5].setTarget(draw()%20-10);}
   if(cat.field93e7>5&&roll()<40)cat.approach.action=cat.approach.action===147?12:147;
  }
 }
 if(roll()<Math.trunc(slider(10)/5))showNavigationEmotion(w);
 if(!(answer&1))return;
 cat.field93a3=1;
 if(cat.field93f9===0){
  if(cat.field93e7>cat.approach.repeats){
   const chance=cat.field93e7>=5?90:Math.min(25,s16(100-slider(1)));
   if(roll()<chance||cat.approach.mode===3)cat.field93f9=1;
  }
  playOddballzAction(sprite,cat.field93f9===1?152:cat.approach.action,-1,body);
  if(cat.field93f9!==1){stepOddballzScript(sprite,body);w.afterScript();}
  return;
 }
 const threshold=slider(7)<50?50:Number(roll()<s16(100-slider(7)));
 if(roll()<threshold){
  if(cat.approach.mode===2||cat.approach.mode===3){
   cat.approach.mode=3;cat.field94b5=5;local(24);return;
  }
  if(cat.field94df){cat.field94b5=0;local(24);return;}
 }
 global(ODDBALLZ_GLOBAL.idling);
}
// 10f0:536b (+3fc). readDebug supplies 1090:0f63, and changeGlobal
// dispatches the destination through the embedded global machine's +1c.
export function redirectOddballzOutsideStage(w,readDebug,changeGlobal){
 const {cat,stage}=w,rect=cat.rect;
 const left=s16(rect.left),top=s16(rect.top),right=s16(rect.right),bottom=s16(rect.bottom);
 const maxX=s16(stage.width-25),maxY=s16(stage.height-25);
 if(left<=maxX&&right>=25&&top<=maxY&&bottom>=25)return 0;
 const {x,y}=cat.middle;
 cat.field93a7=s16(y);cat.field93a5=s16(x);
 if(left>maxX)cat.field93a5=s16(maxX-targetWord(cat.baseSize.width,'captured width'));
 if(right<25)cat.field93a5=s16(25+targetWord(cat.baseSize.width,'captured width'));
 if(top>maxY)cat.field93a7=s16(maxY-targetWord(cat.baseSize.height,'captured height'));
 if(bottom<25)cat.field93a7=s16(25+targetWord(cat.baseSize.height,'captured height'));
 cat.field94b5=0;cat.field94b1=0;cat.field94bb=1;
 const approach=cat.approach??(cat.approach={});approach.mode=4;
 clearOddballzScript(cat.being.sprite,1,cat.being.body);
 changeGlobal(targetWord(readDebug(),'debug word')===0?7:21,w.shell);
 return 1;
}
// Cat+250 (10c0:4d38) visits these two runs in increasing address order.
function resetNavigationFudgers(bank){
 for(let i=40;i<=48;i++)bank(i).reset();
 for(let i=52;i<=74;i++)bank(i).reset();
}
// 10f0:3d98. A redirect can reenter the global machine synchronously.
export function stepOddballzGlobalNavigation(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w;
 if(enter){
  cat.field9737=15;cat.field9739=15;cat.field973b=15;
  const local=changeLocal??(next=>setState(w,next)),global=changeGlobal??(next=>setOddballzGlobal(w,next));
  const approach=cat.approach??fail('Global state 7 requires an approach.');
  if(approach.mode===4){approach.mode=1;local(24,w.shell);return;}
  if(redirectOddballzOutsideStage(w,()=>w.debugWord,global))return;
  const rect=w.shell?.navigationRect??fail('Global state 7 requires the shell navigation rectangle.');
  if((rect.left||rect.top||rect.right||rect.bottom)&&targetWord(w.random.next(),'synchronous RNG')%101<75&&targetPositionClass(w)!==3){
   global(5,w.shell);return;
  }
  if(approach.action===21)danglingFudger(cat.being.sprite,4).min=0;
  local(23,w.shell);return;
 }
 if(leave){
  const {being}=cat;
  resetNavigationFudgers(i=>danglingFudger(being.sprite,i));
  const tilt=targetWord(being.model?.headLimits?.tilt?.[0],'model head tilt minimum');
  danglingFudger(being.sprite,4).min=tilt;
 }
}
//10e8:3b96, +240(8): capture the resolved owner's published point before
//outer stage bounds, then separately read each saved dimension twice. The
//unprefixed99 is CWD in this16-bit segment, despite the decoder's CDQ label.
export function targetPositionClass(w,type=8,context=w){
 const owner=context.resolveSprite?.(type)??fail(`Target setup requires actual type${type} owner.`),point=owner.middle??fail('Target setup requires the published point.');
 const x=targetWord(point.x,'published x'),y=targetWord(point.y,'published y');
 const stage=context.stage??fail('Target setup requires stage bounds.'),left=0,right=targetWord(stage.width,'stage width'),top=0,bottom=targetWord(stage.height,'stage height');
 const size=w.cat.baseSize??fail('Target setup requires captured size.');
 const half=value=>s16(s16(value)-(s16(value)<0?-1:0))>>1;
 const innerLeft=s16(left+half(targetWord(size.width,'captured width'))),innerRight=s16(right-half(targetWord(size.width,'captured width')));
 const innerTop=s16(top+half(targetWord(size.height,'captured height'))),innerBottom=s16(bottom-half(targetWord(size.height,'captured height')));
 if(y<=innerBottom&&y>=innerTop&&x<=innerRight&&x>=innerLeft)return 1;
 return y>bottom||y<top||x>right||x<left?3:2;
}
//10f0:4e6e sets actual approach fields; it does not enter global7. Both
//overrides are independent and use the live sliders after prior script/RNG work.
export function setupOddballzTargetAction(w,target,action,choose){
 const {cat,random}=w,{sprite,body}=cat.being;
 target=s16(target);action=s16(action);choose=s16(choose);
 const draw=()=>targetWord(random.next(),'synchronous RNG');
 const slider=index=>targetWord(cat.sliders?.[index]?.value,`actual slider${index}`);
 clearOddballzScript(sprite,1,body);
 const approach=cat.approach??(cat.approach={});
 approach.target=target;approach.action=action;approach.repeats=s16(draw()%3+1);
 if(choose===0||targetPositionClass(w)===3){approach.mode=1;return;}
 approach.mode=3;
 if(slider(7)>=50&&w.retail&&draw()%101<80){
  clearOddballzScript(sprite,2,body);playOddballzAction(sprite,150,-1,body);
  approach.action=131;approach.repeats=s16(draw()%3+2);
 }
 if(slider(0)>=50&&slider(2)>=50&&slider(3)>=50&&draw()%101<80){
  clearOddballzScript(sprite,2,body);playOddballzAction(sprite,151,-1,body);
  approach.action=21;approach.repeats=s16(draw()%2+2);
 }
}
export function stepOddballzPostDangling(w,enter=0,leave=0){
 if(leave)return;
 const {cat,random,stage,physicalPointer}=w,{sprite,body,state}=cat.being;
 if(!body.throwMotion)fail('Post-dangling throw motion is not ported.');
 const size=cat.baseSize??fail('Post-dangling captured size is not ported.');
 if(!(physicalPointer?.x?.length>=3&&physicalPointer?.y?.length>=3))fail('Post-dangling physical pointer history is not ported.');
 const slider=i=>heldTrait(cat,i);
 const play=action=>playOddballzAction(sprite,action,-1,body);
 const run=()=>{const answer=stepOddballzScript(sprite,body);w.afterScript();return answer;};
 const nearFloor=s16(stage.height-postDanglingPoint(cat).y)<s16(size.height*4);
 if(enter){
  const rotation=danglingFudger(sprite,0),roll=danglingFudger(sprite,1);
  rotation.setDrift(0);rotation.disableAim();let showEmotion=false;
  if(!w.retail)play(0x2c);
  else{
   const dx=s16(physicalPointer.x[0]-physicalPointer.x[1]),dy=s16(physicalPointer.y[0]-physicalPointer.y[1]);
   // Integer squares fit exactly; truncating their square root has the native
   // result. Keep its signed WORD store and the projected-point WORD arithmetic.
   const speed=s16(Math.trunc(Math.sqrt(dx*dx+dy*dy))),projected=s16(postDanglingPoint(cat).x+s16(dx*3)),pan=state[9];
   // The original45..83-degree gate is overwritten with1 at6939.
   const wall=speed>20&&((pan>0&&Math.abs(s16(projected))<s16(size.width*2))||
    (pan<0&&Math.abs(s16(projected-stage.width))<s16(size.width*2)));
   if(!wall)pushOddballzScript(sprite,[OP.throwMe],body);
   //6ace draws before testing !wall. A wall release still consumes this
   //chance, then continues through its own setup and the ordinary choices.
   if(roll.difference()>14&&!nearFloor&&random.next()%101<75&&!wall){play(0x211);showEmotion=true;}
   else{
    if(wall){
     showEmotion=true;sprite.swing=0;
     danglingFudger(sprite,12).reset();danglingFudger(sprite,13).reset();
     //6b61: direct interpreter call before the fresh pan and published-point
     //queries; this is not another state pass/afterScript adapter callback.
     stepOddballzScript(sprite,body);
     const x=s16(state[9]>0?4:stage.width-4),y=s16(postDanglingPoint(cat).y+size.height);
     pushOddballzScript(sprite,[OP.alignFudgeBallToPtSetup,0,state[9]>0?64:-64,
      OP.alignFudgeBallToPtSetup,1,0,OP.alignFudgeBallToPtSetup,2,0,
      OP.alignBallToPtSetup,49,x,y],body);
     play(0x212);play(0x134);
    }
    if(slider(0)<10&&random.next()%101<20&&!nearFloor)play(0x21a);
    else if(state[11]!==0&&roll.difference()!==0&&!nearFloor){play(random.next()%101<50?0x1ea:0x185);showEmotion=true;}
    else{transitionOddballzScript(sprite,0x85,body);showEmotion=random.next()%101<50;}
   }
  }
  if(showEmotion)animateEmotion(cat,[0x18,0x25,1][random.next()%3]);
 }
 if(!(run()&1))return;
 // +25c=10c0:480b turns a creature whose pan is outside[-96,96], choosing
 // by its side of the stage and slider1; then it steps the new scripts once more.
 const middle=postDanglingPoint(cat);
 if(turnOddballzCatTowardStage(w,middle)){run();return;}
 if(cat.fear>49&&random.next()%101<80){
  cat.targetType=5;clearOddballzScript(sprite,1,body);
  setOddballzGlobal(w,17);return;
 }
 // +240(8),10e8:3b96 returns3 only outside the outer stage rectangle;
 // its inner size margins distinguish1/2, which this branch treats alike.
 if(random.next()%101<25&&middle.x>=0&&middle.x<=stage.width&&middle.y>=0&&middle.y<=stage.height&&slider(0)>=10&&w.retail){
  play(0x227);setOddballzGlobal(w,ODDBALLZ_GLOBAL.idling);return;
 }
 if(random.next()%101<Math.trunc(slider(2)/5)){setOddballzGlobal(w,ODDBALLZ_GLOBAL.idling);return;}
 setupOddballzTargetAction(w,5,0x93,0);
 if(!w.shell?.navigationRect)fail('Post-dangling global state 7 requires a native shell navigation rectangle; this shell is not ported.');
 setOddballzGlobal(w,7);
}
// SuckedIntoFunnel25,10e0:6ecd. Native LNZ data words2435/2437 and2439/243b
// provide absolute ball/model scale bounds; world.loadCreature retains those
// parsed model bounds on Cat. No guessed bounds or body-bank application is
// supplied here. Audio remains traced; +414 queues real layered animations.
function clampScaleTarget(bounds,base,localState,value){
 if(!bounds||!Number.isInteger(bounds[0])||!Number.isInteger(bounds[1]))fail('Native model scale bounds are not ported.');
 if(!Number.isInteger(base))fail('Native model scale is not ported.');
 const low=s16(bounds[0]-base),high=s16(bounds[1]-base);
 // +244/+248,10c0:518a/51f5: lower first; state5c bypasses only upper.
 return value<low?low:value>high&&s16(localState)!==0x5c?high:value;
}
function modelScaleTarget(model,kind,localState,value){
 return clampScaleTarget(model?.scaleBounds?.[kind],model?.[kind==='ball'?'ballScale':'scale'],localState,value);
}
export function clampOddballzCatScale(cat,kind,value){
 const bounds=cat.scaleBounds?.[kind]??fail('Cat scale bounds are not ported.');
 return clampScaleTarget(bounds,cat.being.model[kind==='ball'?'ballScale':'scale'],cat.sm.state,value);
}
export function stepOddballzSuckedIntoFunnel(w,enter=0,leave=0){
 const {cat,crate,shell,random,stage}=w,{sprite,body}=cat.being;
 if(enter){
  // 10e0:6ecd calls Cat +dc before selecting the tray and claiming the funnel.
  detachOddballzCatTarget(w);
  crate.tray=shell.eggTray;crate.funnelBusy=1;
  animateEmotion(cat,[0x29,0x16,0x1a,0x12,0x26,0xf][random.next()%6]);
  const rotation=danglingFudger(sprite,0);
  rotation.enableAim();const positive=random.next()%101<50,spin=random.next()%10+10;rotation.setDrift(positive?spin:-spin);
  for(let i=0;i<5;i++)playOddballzAction(sprite,0x89,-1,body);
  cat.z=-10400;cat.funnelFall=1;cat.out=0;
  const ball=danglingFudger(sprite,17),model=danglingFudger(sprite,18);
  ball.setRate(1000);ball.setTarget(clampOddballzCatScale(cat,'ball',-200));
  model.setRate(1000);model.setTarget(clampOddballzCatScale(cat,'model',-200));
 }
 if(leave){
  openOddballzFunnel(w,0,cat);const rotation=danglingFudger(sprite,0);rotation.setDrift(0);rotation.disableAim();cat.z=0;return;
 }
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(cat.out===0){
  // DS2486=1.25f,248a=3.0f. Multiplication by1.25 adds at most three
  // significand bits before the double store; __ftol results retain low WORDs.
  cat.funnelFall*=1.25;const down=s16(Math.trunc(cat.funnelFall)),across=s16(x87Chop(x87Mul(x87Double(cat.funnelFall),x87Int(3))));
  const shelf=w.shelf?.rect??oddballzShelfRect(crate,w.place);
  // +30 supplies the steering point. +08 translates the current rectangle,
  // which may already have different bounds from the pose that published +30.
  const rectCentre=catCentre(cat),middle=cat.being.middle??rectCentre;
  const delta=s16(oddballzFunnelX(shelf)-middle.x);
  let x=middle.x;if(delta!==0)x=s16(x+(delta>across?across:delta<s16(-across)?s16(-across):delta));
  const y=s16(middle.y+down),dx=s16(x-rectCentre.x),dy=s16(y-rectCentre.y),r=cat.being.rect;
  //1130:0373: signed-word centre, translation and edge stores, without clamping.
  r.left=s16(r.left+dx);r.right=s16(r.right+dx);r.top=s16(r.top+dy);r.bottom=s16(r.bottom+dy);
  publishOddballzCreatureRect(cat.being);cat.being.offStage=!(Math.max(r.left,0)<Math.min(r.right,stage.width)&&Math.max(r.top,0)<Math.min(r.bottom,stage.height))?1:0;
  if(s16(shelf.top+50)<r.top){
   clearOddballzScript(sprite,2,body);hideOddballzPhysicalOwner(cat);cat.inEgg=1;
   returnOddballzEgg(crate,shell.eggTray,shell.eggSlot,w);
   setOddballzGlobal(w,ODDBALLZ_GLOBAL.egg);return;
  }
  if(!crate.funnel){
   const percentages=w.shapePercentages??fail('Funnel shape percentages are not ported.');
   cat.out=1;clearOddballzScript(sprite,1,body);playOddballzAction(sprite,0x2c,-1,body);
   //10e0:73bf/73de: preserve each raw request, clamp and captured target
   //before configuring its bank, using Cat's actual scale-bounds owner.
   applyOddballzBaseEffect(sprite,cat.being.model,cat.sm.state,percentages,9,-75,1000,90,0,cat.scaleBounds??null);
   applyOddballzBaseEffect(sprite,cat.being.model,cat.sm.state,percentages,7,-75,1000,90,0,cat.scaleBounds??null);
   cat.z=0;
  }
 }
 // This tests the answer from BEFORE recovery44 was queued, as does73ef.
 if((answer&1)&&cat.out!==0)setOddballzGlobal(w,ODDBALLZ_GLOBAL.idling);
}
//10e8:0097 global-idle leave, with its actual controller calls when
//a controller bank is supplied. Global5 leave invokes it after bounds capture;
//the no-bank M5 stand-in stays explicit. No script step or RNG occurs.
export function leaveOddballzIdle(w){
 const {sprite,body}=w.cat.being;
 resetCatBodyControllers(sprite.fudgers);
 resetNullLook(sprite,body);
}
function resetCatBodyControllers(banks){
 const bank=i=>banks?.[i]??fail(`Cat fudger ${i} is not ported.`);
 //+254=10c0:505f, then+250=4d38 and+338=10b0:20c8.
 bank(0).setDrift(0);bank(13).setDrift(0);
 for(const i of [30,31,32,33,34,36,37])bank(i).setTarget(0);
 resetNavigationFudgers(bank);
 for(const i of [6,7,8,9])bank(i).reset();
 bank(7).setTarget(20);bank(6).setTarget(20);bank(9).setTarget(0);bank(8).setTarget(0);
}
//+c0(0,0,2500)=1068:845d:3c62 look reset,7230(NULL) targets,
//target pointer cleared, then head-bank resets. Null branch ignores2500 rate.
export function resetNullLook(sprite,body){
 const bank=i=>sprite.fudgers?.[i]??fail(`Null look fudger ${i} is not ported.`);
 sprite.acuteness=sprite.acutenessDefault;body.state[0x2f]=1;body.state[0x20]=0;
 for(const i of [3,4,10,11])bank(i).setTarget(0);
 // +26d1 is the gaze owner. A pending targetSprite4 still owns movement (+26cd).
 sprite.lookSprite=0;bank(3).reset();bank(4).reset();
}
// The egg global state (10d8:0000). Entering it consumes the request (-0x6e69) and detaches the carried sprite (+dc).
// On request 0 with the creature in its egg, an egg out of every holder is moved to the stage's
// middle, then inEgg; out of its egg: enterEgg. Request 1 walks toward the funnel.
function globalEgg(w,enter,leave){
 const {cat,egg,stage}=w;
 if(!enter)return;
 const request=cat.request;cat.request=0;detachOddballzCatTarget(w);
 if(request===1){
  const shelf=w.resolveSprite(1).rect;
  cat.targetType=1;cat.field94b5=0;
  cat.field93a5=oddballzFunnelX(shelf);cat.field93a7=s16(shelf.top-200);
  cat.field94bb=1;cat.field94b1=1;
  setLocalStateAndAlign(w,24);return;
 }
 if(request!==0)return;
 if(!cat.inEgg){setLocalStateAndAlign(w,ODDBALLZ_STATE.enterEgg);return;}
 if(egg.holder===null)w.moveEgg(Math.trunc((stage.width-0)/2)+0,Math.trunc((stage.height-0)/2)+0);
 setLocalStateAndAlign(w,ODDBALLZ_STATE.inEgg);
}

// 10d8:0bd3..0f3c, local 85. Retry the approach if the player moved the Shelf.
export function stepOddballzJumpInFunnel(w,enter,leave){
 const {cat,crate,shell}=w,{sprite,body,model}=cat.being;
 if(enter){
  const shelf=w.resolveSprite(1).rect;
  crate.tray=shell.eggTray;
  if(cat.field93a5!==oddballzFunnelX(shelf)||cat.field93a7!==shelf.top){
   cat.request=1;setOddballzGlobal(w,ODDBALLZ_GLOBAL.egg);return;
  }
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,6,cat.field93a5,cat.field93a7],body);
  playOddballzAction(sprite,790,-1,body);cat.out=0;
  if(cat.sound)playOddballzPhysicalSound(cat,43,shell);
 }
 if(leave){cat.z=0;if(cat.sound)playOddballzPhysicalSound(cat,38,shell);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&4){
  cat.z=-10400;
  for(const [index,kind] of [[17,'ball'],[18,'model']]){
   const bank=sprite.fudgers[index];bank.setRate(1000);bank.setTarget(clampOddballzCatScale(cat,kind,-200));
  }
  cat.out=1;
 }
 if(cat.out&&cat.rect.top>w.resolveSprite(1).rect.top){
  clearOddballzScript(sprite,2,body);hideOddballzPhysicalOwner(cat);cat.inEgg=1;
  returnOddballzEgg(crate,shell.eggTray,shell.eggSlot,w);
  // 10d8:0bd3 resolves the Shelf again after returning the egg, then calls +14(null,1)
  // so its occupied slot is redrawn before the Cat enters local 84.
  dirtyOddballzPhysicalOwner(w.resolveSprite(1));
  setLocalStateAndAlign(w,ODDBALLZ_STATE.inEgg);
 }else if(result&1){
  for(const id of [1,5])applyOddballzBaseEffect(sprite,model,cat.sm.state,w.shapePercentages,id,-100,1000,90,0,cat.scaleBounds);
  setOddballzGlobal(w,ODDBALLZ_GLOBAL.idling);
 }
}
// enterEgg (10d8:01a8): clear the running script in mode 1, choose 721/1009 with
// one rand()%2, and prevent pickup. Cue 0 forms the egg at the creature's middle;
// subsequent updates follow the egg. Completion releases carried contents before
// entering inEgg; every leave keeps the egg inside and restores pickup. Target
// interpolation and emotion use the loaded creature's controllers. The script
// engine preserves an uninterruptible action through its mode-0 continuation.
function enterEgg(w,enter,leave){
 const {cat,egg,random}=w,{sprite,body}=cat.being;
 if(enter){
  cat.out=0;if(sprite.fudgers)resetNullLook(sprite,body);else sprite.lookSprite=0;
  clearOddballzScript(sprite,1,body);
  playOddballzAction(sprite,random.next()%2===1?0x3f1:0x2d1,-1,body);
  if(cat.being.model)animateEmotion(cat,13,w);
  egg.takeable=0;
 }
 if(leave){keepOddballzSpriteInside(egg,w.stage);egg.takeable=1;return;}
 if(sprite.cues&1){
  // 10d8:01a8 takes the Cat's published +30 point before forming IntoEggA.
  const point=cat.being.middle??catCentre(cat);cat.out=1;cat.inEgg=1;
  formOddballzEgg(egg,point,w.stage);
  putOddballzSpriteAway(egg,0);
 }
 if(cat.out)w.centreCat(egg.middle.x,egg.middle.y);
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(answer&1){w.releaseCatContents();setLocalStateAndAlign(w,ODDBALLZ_STATE.inEgg);}
}
// inEgg (10d8:0386). Entering: hidden, held by the egg, the egg's tray and slot kept (-0x6e5f, -0x6e5d). Each update:
// the interpreter once; then, with probability 2 in 101 (rand() % 101 <= 1), while an egg is out: the creature's
// emotion 12 (recorded), the egg wobbles, and when the egg is not falling into the funnel and the creature is not too
// fearful (its Fear slider below 50, or the Starter Kit) and nobody holds the egg (10c0:4cd4), it hatches (exitEgg).
function inEgg(w,enter,leave){
 const {cat,egg,shell,random}=w;
 if(enter){
  const returnPaint=w.captureEggReturnPaint?.();
  hideOddballzPhysicalOwner(cat);cat.holder='egg';
  const being=cat.being,controlled=!!being?.sprite?.fudgers;
  if(controlled){
   resetOddballzBaseEffects(being.sprite,being.model,cat.sm.state,w.shapePercentages,cat.timedEmotions);
   resetOddballzEggScaleFudgers(being.sprite,being.model,cat.sm.state,w.shapePercentages);
   (w.releaseCatContents??fail('In-egg contents release is not ported.'))();
  }
  // 0386 saves the selected creature (1913) before copying its slot to the Cat.
  w.saveSelectedCreature?.(returnPaint);
  cat.tray=shell.eggTray;cat.slot=shell.eggSlot;
  cat.previousBreedName=being?.model?.breedName??'';
  if(controlled)resetNullLook(being.sprite,being.body);
  note(cat,'in egg');
 }
 if(leave)return;
 if(cat.being)stepOddballzScript(cat.being.sprite,cat.being.body);
 // Both overrides in 10d8:0386 call 1090:0f63, which reads DS:210a.
 if(1<random.next()%101&&!w.debugWord)return;
 if(!oddballzOwnEggOut(w))return;
 note(cat,'emotion',0xc);
 if(cat.being)playOddballzEmotionAnimation(cat,0xc,w);
 wobbleOddballzEgg(egg,random);note(cat,'fear slider +0x18',1);
 // 10d8:0386 calls XSlider +18(1) at Cat+8ee7 even while falling.
 // Older callers without a slider bank supply the existing scalar fear value.
 if(cat.sliders!==undefined)cat.sliders[7].subtract(1);
 if(egg.falling)return;
 const c=random.next()%101<(w.retail?1:0)?5:20;
 const fear=cat.sliders===undefined?cat.fear:s16(cat.sliders[7].value);
 // (Port's limit: an egg whose creature the port cannot draw yet stays shut; w.canHatch.)
 // 10d8:05eb checks type 14 through 10c0:4cd4: physical +5b, then +100 (held).
 if(c!==0&&(fear<50||!w.retail||w.debugWord)&&!(egg.field5b&&egg.held)&&w.canHatch(egg.code)){
  // 10d8:0386 enters local 83 through 10c0:3b0e, which aligns the
  // published pose after the first emergence script update.
  setLocalStateAndAlign(w,ODDBALLZ_STATE.exitEgg);
 }
}
// exitEgg (10d8:0626). Entering: the egg's creature is loaded (10c0:1408), held by nothing, z 0, its middle on the egg's,
// action 152 (0x98) played, its STB introduction shown by the text sprite, the egg may not be taken and opens ("DroppedA"),
// "just hatched" (-0x6d7f). Leaving: the egg may be taken again. Each update (the first right after entering): on the
// second, what it is playing is dropped (1068:3c8d mode 2) for its first moment, played without transitions (+0xa4):
// action 0x3fc for a creature of age 0 (0x3f0 in the Starter Kit; else 720 (0x2d0) one time in three, or 0x3f0 or
// 0x3f2, 1090:1f6d) and, one time in five (retail), action 347 (0x15b); on the third it is shown; on the fourth two fudgers move
// (applied with supplied banks; otherwise recorded); while its egg still holds it, its middle is the egg's;
// at cue 0 it is out: the egg is put away, and a creature of age 0 becomes age 1 and goes to the global state lazy (9);
// when its scripts are done, global state idling (5) with event 0x2b (or a remembered event's emotional state).
function exitEgg(w,enter,leave){
 const {cat,egg,random}=w;
 if(enter){
  cat.out=0;w.loadCreature(egg.code);
  // 10d8:0626 consults the original selected slot before materialization.
  if(w.retail&&w.crate.eggs?.find(row=>row.tray===w.shell.eggTray&&row.slot===w.shell.eggSlot+1)?.demoEggOnly)
   w.shell.field4=19;
  cat.lastAge=-1;cat.holder=null;cat.z=0;w.centreCat(egg.middle.x,egg.middle.y);
  playOddballzAction(cat.being.sprite,0x98,-1,cat.being.body);
  if(w.textTips&&(w.scene.eggTipTables||w.scene.tipStrings?.size||w.scene.stageContents?.tipStrings?.size))w.textTips.beginEggTutorial(w);
  cat.ticks=0;egg.takeable=0;openOddballzEgg(egg);cat.justHatched=1;
 }
 if(leave){captureCatBaseSize(cat);egg.takeable=1;return;}
 // (Entering goes on to an update at once, as the handler does.)
 const sprite=cat.being.sprite,body=cat.being.body;
 if(cat.ticks===1){
  // +0xa4 (1068:714e) sets +0x26bb: the next action is played without transitions.
  note(cat,'scale fudgers',-100);
  if(sprite.fudgers){danglingFudger(sprite,17).setNow(-100);danglingFudger(sprite,18).setNow(-100);}
  clearOddballzScript(sprite,2,body);sprite.quiet=1;
  if(!w.retail)playOddballzAction(sprite,0x3f0,-1,body);
  else if(cat.age===0)playOddballzAction(sprite,0x3fc,-1,body);
  else{const a=random.next()%101<0x21?0x2d0:(random.next()%2===1?0x3f2:0x3f0);playOddballzAction(sprite,a,-1,body);}
  if(random.next()%101<0x14&&w.retail)playOddballzAction(sprite,0x15b,-1,body);
 }else if(cat.ticks===2){
  showOddballzPhysicalOwner(cat);note(cat,'after showing (+0x5b4)');
  if(sprite.fudgers)resetOddballzEggScaleFudgers(sprite,cat.being.model,cat.sm.state,w.shapePercentages);
 }
 else if(cat.ticks===3){
  note(cat,'fudgers',9,-100,1500,90,7);
  if(sprite.fudgers){
   const percentages=w.shapePercentages??fail('Shared shape percentages are not ported.');
   //10d8:0999/09b8: both complete before the tick/cue/script continuation.
   applyOddballzBaseEffect(sprite,cat.being.model,cat.sm.state,percentages,9,-100,1500,90,0,cat.scaleBounds??null);
   applyOddballzBaseEffect(sprite,cat.being.model,cat.sm.state,percentages,7,-100,1500,90,0,cat.scaleBounds??null);
  }
 }
 cat.ticks++;
 if(sprite.cues&1){
  cat.out=1;cat.inEgg=0;putOddballzSpriteAway(egg,1,w.shelf);
  if(cat.age<1){cat.age=1;cat.targetType=5;cat.field94c7=0;setOddballzGlobal(w,ODDBALLZ_GLOBAL.lazy);return;}
 }
 if(cat.out===0)w.centreCat(egg.middle.x,egg.middle.y);
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(!(answer&1))return;
 // 0626 compares the new model's OddLove name to the outgoing breed name.
 // Port addition (units.js oddballzOddLove): with several out, the love may also be a creature out beside this one,
 // and a creature whose love this one is has the same event. With one creature neither changes anything.
 const love=oddballzOddLove(w);
 for(const unit of love.lovers)unit.event(0xab);
 if((cat.being.model.oddLoveBreedName===cat.previousBreedName||love.beside)&&cat.age>17){
  queueOddballzEvent(cat,0xab);
 }else if(random.next()%101<75){
  const response=w.brain?.selectHatchResponse()??-1;
  if(response!==-1){
   cat.field9273=response;cat.field9295=-1;
   setOddballzGlobal(w,ODDBALLZ_GLOBAL.emotional);return;
  }
 }
 queueOddballzEvent(cat,0x2b);setOddballzGlobal(w,ODDBALLZ_GLOBAL.idling);
}
// passTheTime as milestone 5's stand-in (10e8:1925's last choice): when nothing is left, 941 if rand() % 101 < 10, else 940.
function passTheTime(w,enter,leave){
 const {cat,random}=w;
 if(enter||leave)return;
 // 10e8:1925 asks the Cat to return inside the stage before advancing
 // its idle script. The compact playpen can navigate to that point too.
 if(w.legacyCreatureStage&&w.processCatEvents)redirectOddballzOutsideStage(w,()=>w.debugWord,next=>setOddballzGlobal(w,next));
 const answer=stepOddballzScript(cat.being.sprite,cat.being.body);w.afterScript();
 if(answer&1){const p=ODDBALLZ_PASS_THE_TIME;playOddballzAction(cat.being.sprite,random.next()%101<p.percent?p.rare:p.usual,-1,cat.being.body);}
}
// Cat +210, 10e0:0983. Cat +1a22 resets the countdown and closed flag
// for both the hidden startup body and the creature subsequently loaded.
export function updateOddballzCatBlink(w){
 const {cat,random}=w,{state}=cat.being;
 if(cat.field9465>0){cat.field9465--;return;}
 if(cat.field9467){
  state[0x1f]=cat.field9469;state[0x1e]=cat.field9469;
  if(cat.gs.state===4){
   if(cat.field94e3<1)cat.field94e3=30;
   cat.field9465=cat.field94e3;
   if(s16(random.next())%101<95&&cat.field94e3>1)cat.field94e3--;
  }else cat.field9465=s16(random.next())%100+30;
  cat.field9467=0;
  return;
 }
 cat.field9469=state[0x1f];state[0x1f]=100;state[0x1e]=100;
 cat.field9465=s16(random.next())%2+2;cat.field9467=1;
 if(cat.field946d>0)cat.field946d--;
 if(!cat.field9211)return;
 // Shell +402 is the sixteen solid colors. The six entries in the
 // native jump table at 10e0:0bcd all skip the Ballz +7c call.
 const colour=s16(random.next())%16;
 for(let i=0;i<67;i++){
  if(i===14||i===15||i===27||i===28||i===65||i===66)continue;
  paintOddballzBodyArea(cat.being,i,colour,w);
 }
 if(cat.gs.state===4){
  if(cat.sound)playOddballzPhysicalSound(cat,95,w.shell);
 }else{
  if(cat.sound)playOddballzPhysicalSound(cat,24,w.shell);
  const flavor=colour+1;
  queueOddballzEvent(cat,flavor===cat.field9223?159:flavor===cat.field9225?160:158);
 }
}

// 10c0:28a9 advances the global and local states after its prehandlers.
// Port addition (units.js): four things this update does are the shell's and happen once a frame, at their places in
// the first creature's update, so one creature's draws keep their order: the double click's call with the hand's
// reset, the grab wait, the crate's tray voices and the resting hand. called is undefined for the frame's first
// creature (or the only one), which answers whether the double click called; each next creature is handed that.
export function tickOddballzCat(w,called){
 const {cat,shell}=w,first=called===undefined;
 // The full 1a22 setup publishes +93e1. Component-only Cats may expose a
 // slider or a body without having initialized this timer and its model owners.
 if(cat.ageTicks!==undefined){
  // 28a9 reads the active push before 1429 can consume it. Both counter
  // arithmetic and the post-increment comparison use a signed WORD.
  const count=s16(cat.field9635);
  cat.field9635=cat.push.active!==0?s16(count+1):Math.max(0,count-1);
  if(cat.field9635>40){
   cat.field9635=0;
   if(s16(w.random.next())%101<50&&cat.gs.state!==3)queueOddballzEvent(cat,0x54);
  }
  cat.field972d=cat.push.active;
  updateOddballzSprite(cat,shell,w.stage,w.random);
  updateOddballzCatSliderBank(cat.sliders);
  maintainOddballzCatAge(cat,cat.sliders,w.refreshCatAgeModel);
 }
 if(first)called=shell.leftDouble[0]!==0&&w.grabWait===0;
 if(called){
  if(first){
   const cue=w.random.next()%2===1?0x8c:0x8b;
   if(cat.sound)playOddballzPhysicalSound(cat,cue,shell);
   note(cat,'sound',cue);w.cursorReset(0);w.cursorRun(0,1);w.cursorGo(0);
  }
  // 10c0:28a9 suppresses the event only on the Fetch leg targeting the hand.
  if(cat.gs.state!==30||cat.field94b5!==5){
   queueOddballzEvent(cat,15);w.brain?.recordEvent(15,-1);
  }
 }
 if(first&&0<w.grabWait)w.grabWait--;
 // 10c0:28a9 restores normal depth after leaving fear once the Cat's
 // physical rectangle no longer overlaps the Shelf's +2c rectangle.
 if(cat.z===-20000&&cat.gs.state!==17){
  const r=cat.rect,s=w.resolveSprite(1).rect;
  if(Math.max(r.left,s.left)>=Math.min(r.right,s.right)||Math.max(r.top,s.top)>=Math.min(r.bottom,s.bottom))cat.z=0;
 }
 if(first&&w.crate?.trayVoicesAvailable)tickOddballzTrayVoices(w);
 if(cat.field9467!==undefined)updateOddballzCatBlink(w);
 // 10c0:2d18..2d87 consumes Brain events, applies the swallowed field,
 // lets a released hand rest, then polls the live Grubs and eyes.
 if(w.processCatEvents)w.processCatEvents();
 tickOddballzSwallowedMagnetField(w);
 if(first&&shell.left[0]===0&&shell.right[0]===0)w.cursorGo(0);
 if(cat.active&&w.foodOwners&&w.processCatEvents)pollOddballzFoodTargets(w,next=>setOddballzGlobal(w,next));
 if(cat.active&&!w.debugWord&&!w.screenSaver&&cat.gs.state!==0x1b&&
  (w.foodOwners||w.legacyCreatureStage)){
  // 10c0:2ddc tests the three Grubs only when the current target is a Grub.
  // +7f73 is the primary machine, including a visible Grub presenting
  // from the Jar before its separate +7fd5 machine leaves state 1.
  const grubTarget=cat.targetType>=9&&cat.targetType<=11;
  if(!grubTarget||cat.sm.state===0x63||(w.foodOwners&&[9,10,11].every(id=>w.resolveSprite(id).sm.state===1))){
   updateOddballzCursorMotion(w,queueOddballzEvent,expireOddballzBaseEmotion);
   if(cat.gs.state===6||cat.field9455)updateOddballzPettingCoat(cat,shell);
   else if(shell.left[0])tryOddballzIdlePetting(w,setOddballzGlobal,enterOddballzMagnetContact);
  }
 }
 if(cat.active&&!w.debugWord&&cat.field920f!==undefined)updateOddballzPeriodicCat(w);
 // 10c0:2e99..2f56. The counter follows +214 even when hand input was skipped.
 if(cat.active&&!w.debugWord&&cat.hasOddLovePartner===false){
  cat.oddLoveTicks=s16(cat.oddLoveTicks+1);
  if(cat.oddLoveTicks%0xd20===0){
   cat.oddLoveTicks=0;queueOddballzEvent(cat,172);
  }
 }
 // 10c0:2f55 runs the active Cat's layer timer before either state ticks.
 if(cat.active&&cat.field946b!==undefined)updateOddballzPeriodicLayer(w);
 if(!w.processCatEvents)cat.events.fill(-1);
 tickOddballzState(cat.gs,(state,enter,leave)=>globalHandler(w,state,enter,leave));
 tickOddballzState(cat.sm,(state,enter,leave)=>stateHandler(w,state,enter,leave));
 // 10c0:2fa1..3007 reads the layer cue DWORD after both state ticks.
 if(cat.being?.sprite?.layerCues&(1<<18)){
  const {sprite,body,model}=cat.being;
  switch(model.vocalType){
   case 0:playOddballzLayeredAction(sprite,841,-1,1,0,body);break;
   case 1:playOddballzLayeredAction(sprite,818,-1,3,0,body);break;
   case 2:playOddballzLayeredAction(sprite,857,-1,1,0,body);break;
  }
 }
 return called;
}
// Start-up (10c0:4a16 at a first start, then the global state set by 11a0:1bbb): hidden, held by the egg, in its egg,
// global state egg (which enters inEgg).
export function startOddballzCat(w){
 const {cat}=w;
 if(cat.being){
  resetOddballzCatEyelids(cat.being.sprite.fudgers);
  const global=applyOddballzStartupHunger(cat,()=>w.resolveSprite(1),w.retail,w.random);
  if(global!==ODDBALLZ_GLOBAL.egg){setOddballzGlobal(w,global);return;}
 }
 cat.inEgg=1;cat.shown=0;cat.holder='egg';setOddballzGlobal(w,ODDBALLZ_GLOBAL.egg);
}
