import {moveOddballzSprite,oddballzFilmstripIdle,oddballzFunnelX,queueOddballzFilmstrip} from './egg.js';
import {oddballzCreatureBallPoint} from './creature.js';
import {finishOddballzFearWalk} from './fear.js';
import {selectOddballzStalkingPoint} from './attacking.js';
import {finishOddballzExploreWalk} from './explore-site.js';
import {finishOddballzAffectionWalk} from './affection.js';
import {isOddballzCollectionActivity} from './gathering.js';
import {oddballzFoodTargetHeld} from './food-targets.js';
import {oddballzAngleOf} from './ballz.js';
import {applyOddballzActivityCost,oddballzTargetFacingSide} from './playing.js';
import {x87Chop,x87Double,x87Int,x87Mul,x87Round} from './raster.js';
import {lookAtOddballzSprite,lookOddballzForward,resetOddballzCatEyelids} from './petting.js';
import {clearOddballzScript,clearOddballzScriptLayer,lookAtPoint,oddballzLayerHasFrame,ODDBALLZ_OPCODES as OP,playOddballzAction,playOddballzEmotionAnimation,playOddballzLayeredAction,pushOddballzScript,stepOddballzScript,transitionOddballzScript} from './script.js';
import {groupedCatPredicate,queueOddballzEvent,resetNullLook,setupOddballzTargetAction,showNavigationEmotion,targetPositionClass} from './states.js';
import {oddballzUnits} from './units.js';

const word=n=>n<<16>>16;
const roll=w=>word(w.random.next())%101;
const allowsOffStage=global=>global===21||global===17||global===16;

// 1170:191a. The Cat's +1f8(3,15) writes the third activity counter.
export function stepOddballzJumpOnAndRide(w,enter,leave,local,global){
 if(!enter)return;
 const {cat}=w,target=()=>w.resolveSprite(cat.targetType);
 cat.field973b=15;
 if(target().holder!=null&&target().holder===w.resolveSprite(4)){global(5);return;}
 local(68);
}

const exclusiveRideType=type=>type===17||type===21;

function looseRideToy(toy){
 return toy.holder==null&&toy.shown!==0&&!toy.held&&!toy.heldRight&&!toy.field5f;
}

// A follower can keep this target. Only the jump claims its physical copy.
function canRideToy(w,toy){
 return looseRideToy(toy)&&!oddballzUnits(w).some(unit=>unit.cat!==w.cat&&unit.cat.ridingToy===toy);
}

function rideTargetShelved(w,target){
 const type=w.cat.targetType,holder=()=>(target??w.resolveSprite(type)).holder;
 return type===1||(holder()!=null&&(holder()===w.resolveSprite(1)||holder()===w.resolveSprite(3)));
}

// 1170:2040..2102. Ball and Pogo can keep a rider at rest. An ordinary
// target must still be in motion, and gets a separate five-percent exit.
function keepRiding(w,target){
 if(rideTargetShelved(w,target))return false;
 const type=w.cat.targetType;
 if(roll(w)<5&&type!==17&&type!==21)return false;
 const speed=(target??w.resolveSprite(type)).speed;
 if(speed<0||speed>0)return true;
 if(type===21)return roll(w)<98;
 return type===17&&roll(w)<95&&targetPositionClass(w,8)===1;
}

// 1170:1daa..1f28, including BigMetalBall +1f4 at 1158:34e3.
function rollBigMetalBall(w,ball){
 const {cat}=w;
 if(ball.speed<0||ball.speed>0)return;
 if(!cat.field94df){
  cat.field94df=1;
  cat.field94d3=2-word(w.random.next())%5;cat.field94d5=2-word(w.random.next())%5;
 }
 const x=word(ball.middle.x+cat.field94d3+1-word(w.random.next())%3);
 const y=word(ball.middle.y+cat.field94d5+1-word(w.random.next())%3);
 moveOddballzSprite(ball,x,y,w.stage);
 if(oddballzFilmstripIdle(ball.player))queueOddballzFilmstrip(ball.player,roll(w)<50?'PlayLoopA':'PlayLoopD');
}

// 1170:1a20. Jump/alignment, animation cues and the ride all run on the
// entry tick. Once cue zero lands, ball 66 follows the target every tick.
export function stepOddballzJumpOnSprite(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being,rotation=sprite.fudgers[0];
 if(leave){cat.ridingToy=null;cat.z=0;rotation.setDrift(0);rotation.disableAim();return;}
 if(enter){
  if(rideTargetShelved(w)){global(5);return;}
  if(exclusiveRideType(cat.targetType)){
   const toy=w.resolveSprite(cat.targetType);
   if(!canRideToy(w,toy)){global(5);return;}
   cat.ridingToy=toy;
  }
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,66,cat.field94a3,cat.field94a5],body);
  playOddballzAction(sprite,0x2be,-1,body);
  cat.field93a3=0;cat.field94df=0;cat.z=5000;cat.field94e1=0;
  rotation.enableAim();rotation.setDrift(0);
 }
 const ridden=cat.ridingToy;
 if(ridden&&(cat.targetType!==ridden.type||!looseRideToy(ridden))){global(5);return;}
 if(roll(w)<Math.trunc(cat.sliders[10].value/5)){
  if(roll(w)<40)playOddballzEmotionAnimation(cat,word(w.random.next())%2===1?18:22,w);
  else showNavigationEmotion(w);
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&1){cat.field93a3=1;lookAtOddballzSprite(w,5,3000);}
 if(cat.field93a3){
  const target=(ridden??w.resolveSprite(cat.targetType)).middle,anchor=oddballzCreatureBallPoint(cat.being,66);
  w.centreCat(word(target.x+cat.middle.x-anchor.x),word(target.y+cat.middle.y-anchor.y));
 }
 if(cat.targetType===17&&sprite.current===0x54)rollBigMetalBall(w,ridden??w.resolveSprite(17));
 if(!(result&1))return;
 if(cat.field94df)cat.field94df=Number(roll(w)<80);
 if(!keepRiding(w,ridden)){global(roll(w)<50?15:5);return;}
 if(roll(w)<10){
  // +450 first calls +c0(0,0,2500), which clears the gaze owner +26d1.
  // The walking target lives in a different field and survives this call.
  sprite.acuteness=sprite.acutenessDefault;body.state[0x20]=0;
  lookAtPoint(sprite,body,null);sprite.lookSprite=0;
  sprite.fudgers[3].reset();sprite.fudgers[4].reset();
  lookAtPoint(sprite,body,{x:word(w.random.next())%(w.shell.width||1),y:word(w.random.next())%(w.shell.height||1)});
 }else if(roll(w)<10)lookAtOddballzSprite(w,5,3000);
 playOddballzAction(sprite,0x264,-1,body);
 if(roll(w)<10)cat.field94e1=Math.min(5,cat.field94e1+1);
 else if(roll(w)<10)cat.field94e1=Math.max(-5,cat.field94e1-1);
 rotation.setDrift(cat.field94e1);
}

// 10f0:4c63. Animation cue 4 releases the rotation constraint for the skid.
// The first script completion stops its drift; the second starts navigation.
export function stepOddballzTripAndSkid(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being,rotation=sprite.fudgers[0];
 if(enter){
  if(!w.retail){global(5);return;}
  cat.field93a3=0;
  playOddballzAction(sprite,0x159,-1,body);
 }
 if(leave){rotation.setDrift(0);rotation.disableAim();return;}
 const result=stepOddballzScript(sprite,body);
 w.afterScript();
 if(sprite.cues&(1<<4)){
  playOddballzEmotionAnimation(cat,24);
  rotation.enableAim();
  rotation.setDrift(word(w.random.next())%8-4);
 }
 if(!(result&1))return;
 if(cat.field93a3===0){
  cat.field93a3=1;
  rotation.setDrift(0);rotation.disableAim();
  if(cat.sliders[0].value<50){
   playOddballzEmotionAnimation(cat,24);
   playOddballzAction(sprite,0xea,-1,body);
  }
 }else{
  setupOddballzTargetAction(w,5,0x93,0);global(7);
 }
}

// 10f0:003c, local 24. Begin movement using the stored point or a live owner.
export function stepOddballzBeginLocomotion(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(body.state[0x1f]===100&&body.state[0x1e]===100)resetOddballzCatEyelids(sprite.fudgers);
  if(cat.approach?.mode===3&&roll(w)<75&&!w.debugWord&&cat.gs.state!==13){
   cat.approach.mode=2;global(13);return;
  }
  if(cat.field94b5===0||cat.field94b1===1){
   if(!allowsOffStage(cat.gs.state)){
    cat.field93a5=Math.max(0,Math.min(w.stage.width,cat.field93a5));
    cat.field93a7=Math.max(0,Math.min(w.stage.height,cat.field93a7));
   }
   cat.field94b5=6;moveOddballzSprite(w.resolveSprite(6),cat.field93a5,cat.field93a7,w.stage);
  }
  if(roll(w)<75||cat.gs.state===1)lookAtOddballzSprite(w,cat.field94b5,3000);
  else lookOddballzForward(cat);
  if(targetPositionClass(w,8)===1&&cat.field94bb===0&&cat.field94b1===0){
   if(cat.sliders[7].value>=50)playOddballzAction(sprite,0xdd,-1,body);
   playOddballzAction(sprite,0xd8,-1,body);
  }
  cat.field94bb=0;
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(roll(w)<Math.trunc(cat.sliders[10].value/2)){
  playOddballzEmotionAnimation(cat,[16,6,19][word(w.random.next())%3]);
 }
 if(result&1){lookAtOddballzSprite(w,cat.field94b5,3000);local(25);}
}

// 10f0:0817..093e. A rectangle entirely beyond a stage edge changes the
// working target for this pass. The Cat keeps tracking the original owner.
function walkingTarget(w){
 const {cat,stage}=w,type=cat.field94b5;
 if(allowsOffStage(cat.gs.state))return type;
 const {x,y}=w.resolveSprite(type).middle,rect=w.resolveSprite(type).rect;
 const offX=rect.right<0||rect.left>stage.width,offY=rect.bottom<0||rect.top>stage.height;
 if(!offX&&!offY)return type;
 moveOddballzSprite(w.resolveSprite(6),offX?(rect.right<0?0:stage.width):x,
  offY?(rect.bottom<0?0:stage.height):y,stage);
 return 6;
}

// 10b0:2065. Equal points have the separate 129 sentinel.
function walkingHeading(from,to){
 const dx=word(from.x-to.x),dy=word(from.y-to.y);
 return dx===0&&dy===0?129:oddballzAngleOf(dy,dx);
}

function walkingDistance(a,b){
 const dx=word(a.x-b.x),dy=word(a.y-b.y);
 return word(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
}

// 10f0:0959..0bb3, only after the walking script has saved its target's point.
function checkTargetMovement(w,type){
 const {cat,stage}=w,target=w.resolveSprite(type);
 if(target.holder!=null&&target.holder===w.resolveSprite(4))return;
 if(target.field5b!==0&&target.held!==0)return;
 if(exclusiveRideType(type)&&!canRideToy(w,target))return;
 cat.field94a1=0;
 const {x,y}=target.middle,moved=target.field7e67;target.field7e67=0;
 if(!moved&&type!==17&&type!==21)return;
 const projected={x:word(x+9*(x-cat.field94a3)),y:word(y+9*(y-cat.field94a5))};
 const delta=word(walkingHeading(cat.middle,projected)-cat.being.body.state[9]);
 // 1090:20eb treats an underflow below -128 as -delta-256.
 const relative=delta>128?delta-256:delta< -128?-delta-256:delta;
 if(projected.x<0||projected.x>stage.width||projected.y<0||projected.y>stage.height||
    relative<=-90||relative>=90||walkingDistance(projected,cat.middle)>=word(2*cat.baseSize.width))return;
 cat.field94a3=projected.x;cat.field94a5=projected.y;
 clearOddballzScript(cat.being.sprite,1,cat.being.body);
 return true;
}

// 10f0:5072, gait from the authored locomotion slider. Most gait groups
// contain four consecutive slider values. 36..55 share a single action.
const gaitActions=[0x295,0xf3,0xaf,0x6a,0x14f,0x254,0,3,0x81,
 0x319,0x319,0x319,0x319,0x319,0x3bc,0x381,0x379,0x384,0x362,0x2d3,0xb7,5,10,8,0x214];
const repeatedGaits=new Set([0xb7,0x319,0x362,0x379,0x37a,0x381,0x384,0x385]);
function chooseGait(w,index){
 const {cat}=w,{sprite,body}=cat.being,value=cat.sliders[index].value;
 if(value<0)throw Error('The native rotation rate for a negative gait is uninitialized.');
 let action=gaitActions[Math.min(24,Math.trunc(value/4))];
 let rate=value<24?100:value<56?200:value<60?700:value<88?500:700;
 if(value>=64&&value<72){
  const forward=Math.abs(body.state[9])<50;rate=200;
  if(value>=68)action=(forward&&roll(w)<90)||roll(w)<10?0x385:0x384;
  else if(forward&&cat.middle.y<word(w.stage.height-word(cat.baseSize.height*3))&&roll(w)<25){
   playOddballzEmotionAnimation(cat,21);action=0x374;
  }else action=(roll(w)<90)===forward?0x37a:0x379;
 }
 sprite.fudgers[0].setRate(rate);return action;
}

function indoorWalkingAction(w,distance,local,global){
 const {cat}=w,{sprite,body}=cat.being,slider=i=>cat.sliders[i].value;
 const active=[0xa9,0xab,0x29,0x2a].includes(sprite.current);
 if(slider(6)>=50&&roll(w)<Math.trunc((slider(6)-50)/2)&&active&&slider(7)<75&&targetPositionClass(w,8)===1){
  if(slider(6)>90&&roll(w)<50){global(12);return;}
  return 0x21e;
 }
 // The action 0x22b test in 10f0:05e6 excludes global 42 after the roll.
 if(groupedCatPredicate(w,19)&&w.retail&&roll(w)<Math.trunc(slider(1)/6)&&active&&cat.gs.state!==42&&targetPositionClass(w,8)===1)return 0x22b;
 if((distance>word(cat.baseSize.width*4)||cat.gs.state===1||cat.gs.state===16)&&slider(1)>=50){
  const chance=roll(w);
  if(!Number.isInteger(cat.field9227))throw Error('Walking requires the Cat’s authored Clumsiness.');
  // 10f0:3998: a blind Cat (global 27) never trips.
  if((chance<Math.trunc(cat.field9227/20)||roll(w)<5-Math.trunc(slider(14)/20))&&active&&cat.gs.state!==27&&w.retail&&targetPositionClass(w,8)===1){
   local(27);return;
  }
  const gait=chooseGait(w,13);cat.field94bd=gait;
  // +260(1,1), 10c0:48fd. Both +18 calls subtract through the live slider setter.
  applyOddballzActivityCost(w,1,1);
  return gait;
 }
 if(cat.gs.state===15&&targetPositionClass(w,8)===1&&active&&roll(w)<Math.trunc(slider(3)/10)){
  playOddballzEmotionAnimation(cat,26);return w.retail?0xf2:0x24f;
 }
 if(slider(7)>=50&&roll(w)<15&&active&&targetPositionClass(w,8)===1){
  playOddballzEmotionAnimation(cat,26);return w.retail?0x246:0x250;
 }
 // +3f0 -> +418(3,0,-1,-1), may queue the fear expression on layer one.
 if(!oddballzLayerHasFrame(sprite,1)&&roll(w)<slider(7)&&groupedCatPredicate(w,20)){
  playOddballzLayeredAction(sprite,0x237,-1,1,1,body);
 }
 const gait=chooseGait(w,12);
 if(cat.field93e7<5||repeatedGaits.has(gait))return gait;
 sprite.fudgers[0].setRate(500);return 5;
}

// 10f0:2f2a. After reaching the initial grooming site, tighten the
// horizontal offset and select the alignment or the standing animation.
function finishGroomingWalk(w,local){
 const {cat}=w;
 if(!w.retail){local(33);return;}
 const mode=cat.field94b7,yaw=cat.being.body.state[9];
 if(mode===5){local(yaw>-10&&yaw<10?34:33);return;}
 const positive=mode===1||mode===9;
 cat.field93a9=positive?64:-64;
 const offset=x87Mul(x87Int(cat.baseSize.width),x87Double(0.55));
 const atEdge=edge=>word(x87Chop(x87Round(x87Int(edge)+(positive?offset:-offset))));
 switch(mode){
  case 1:cat.field93a5=atEdge(0);break;
  case 2:cat.field93a5=atEdge(w.stage.width);break;
  case 8:cat.field93a5=atEdge(w.resolveSprite(1).rect.left);break;
  case 9:cat.field93a5=atEdge(w.resolveSprite(1).rect.right);break;
  default:throw Error('Unknown grooming walk site.');
 }
 if((positive?yaw:-yaw)<=34||(positive?yaw:-yaw)>=94){local(33);return;}
 moveOddballzSprite(w.resolveSprite(cat.field94b5),cat.field93a5,cat.field93a7,w.stage);local(26);
}

// Local 26, 10f0:4876, uses +480 (1170:223c) to compare a projected
// body ball to the walking target and classify the Cat's orientation.
export function stepOddballzAlignWalk(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  const direction=oddballzTargetFacingSide(w);
  const ball=cat.gs.state===3?22:7,anchor=body.predictionPoint(ball),target=w.resolveSprite(cat.field94b5).middle;
  let dx=word(target.x-anchor.x),dy=word(target.y-anchor.y);
  cat.field93a5=target.x;cat.field93a7=target.y;
  if(Math.abs(dx)<=5){dx=0;cat.field93a5=anchor.x;}
  if(Math.abs(dy)<=5){dy=0;cat.field93a7=anchor.y;}
  if(dx||dy||cat.field93a9!==129){
   if(cat.field93a9!==129)pushOddballzScript(sprite,[OP.alignFudgeBallToPtSetup,0,cat.field93a9],body);
   pushOddballzScript(sprite,[OP.alignBallToPtSetup,ball,cat.field93a5,cat.field93a7],body);
   const horizontal=Math.abs(dx)>Math.abs(dy);
   let action;
   switch(direction){
    case 0:action=horizontal?(dx>0?0x23:0xf3):(dy>0?0x27:0x26);break;
    case 1:action=horizontal?(dx>0?0x27:0x26):(dy>0?0xf3:0x23);break;
    case 2:action=horizontal?(dx>0?0xf3:0x23):(dy>0?0x26:0x27);break;
    case 3:setupOddballzTargetAction(w,5,0x93,0);global(7);return;
   }
   playOddballzAction(sprite,action,-1,body);
  }
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 switch(cat.gs.state){
  case 12:local(34);return;
  case 13:local(52);return;
  case 14:cat.field94df=1;local(53);return;
  default:setupOddballzTargetAction(w,5,0x93,0);global(7);
 }
}

// 10f0:05e6, the table jump at 0f52 on the movement WORD [bp-12]: the Cat's
// global state, or zero once the walk has timed out. Every value outside the
// listed cases takes the default: the Cat's own size, divisor 4, yaw within
// 96 and the Cat inside the stage. The target type matters only for the Grub
// Jar under attack (15) and the Shelf under fear (1). Sizes are [multiplier,
// divisor] of the captured width and height. bounds names the contact test
// [bp-0e]: 'inside' is the +240 class 1 read before the table, 'notOutside'
// the case's second +240 read (not class 3), 'chase' the distance and heading
// test of global 16. Global 33 replaces the yaw limit by its site afterwards.
export function oddballzWalkApproach(movement,target,{retail,fear,site,runAcross}){
 const jar=movement===1&&target===15,fixedEscape=movement===17&&(target===1||Boolean(fear));
 const scale=(movement===1&&!jar)||[3,16,17,20,21,28,32].includes(movement)?[2,1]:movement===15?[3,2]:[1,1];
 const grooming=movement===12&&retail;
 const divisor=grooming?10:movement===16?1:movement===17&&!fixedEscape?5:jar||[13,14,15,39,40].includes(movement)?3:4;
 const limit=(movement===1&&!jar)||[16,17,21,24,28,30,31,39,40,41,42].includes(movement)||(movement===36&&site===75)?128:96;
 const bounds=movement===16?'chase':movement===36&&site===75?'never':
  [24,30,31,33,42].includes(movement)||fixedEscape||(movement===21&&runAcross===1)?'always':
  [1,3,15,17,32,41].includes(movement)?'notOutside':'inside';
 return {width:grooming?[1,2]:scale,height:scale,divisor,limit,bounds};
}

function completeWalkingScript(w,type,result,local,global){
 const {cat,stage}=w,{sprite,body}=cat.being,{width,height}=cat.baseSize;
 const clampedTarget=type!==cat.field94b5;
 cat.field93a3=1;
 const position=targetPositionClass(w,8);
 const state=cat.gs.state,grub=cat.targetType>=9&&cat.targetType<=11;
 // Arrival case 0d takes every affectionate target. At 10f0:2b2b every
 // non-hand greeting goes directly to local 53. The hand alone goes through
 // the cursor alignment test at arrival.
 const affectionate=state===13||(state===14&&cat.targetType===5);
 // 10f0:12ad selects a separate rectangle for type 15.
 const jarAttack=state===1&&cat.targetType===15;
 const gathering=isOddballzCollectionActivity(state);
 const flight=state===39||state===40;
 // The original takes its default branches for every global state and target
 // type. The state machine's table has globals 1 to 43 only.
 if(!Number.isInteger(state)||state<1||state>43)
  throw Error('Walking requires the movement selector for global '+state+' and target '+cat.targetType+'.');
 // The default timeout case exempts globals 21, 17 and 16.
 const timeout=state!==16&&state!==17&&state!==21&&cat.field93e7>(flight?200:gathering||state===36?60:20);
 if(timeout&&state!==33){
  cat.field94b5=6;moveOddballzSprite(w.resolveSprite(6),Math.trunc(stage.width/2),Math.trunc(stage.height/2),stage);
  resetNullLook(sprite,body);(cat.approach??={}).mode=1;
 }else if(!timeout)cat.field93e7=word(cat.field93e7+1);
 const rect=cat.rect;
 if(Math.max(0,rect.left)>=Math.min(stage.width,rect.right)||Math.max(0,rect.top)>=Math.min(stage.height,rect.bottom)){
  body.state[9]=walkingHeading(cat.middle,w.resolveSprite(type).middle);
 }
 // 0d50..0d5d skips both stores to [bp-12] for GS33 once the count is
 // above 20. The table jump at 0f52 uses that stack WORD even for local87,
 // whose later contact is forced. This port has no native stack image.
 if(timeout&&state===33)throw Error('Timed-out global 33 walk requires the native stack movement selector.');
 // The timeout selects the default movement case; the contact dispatch
 // below still reads the Cat's actual global state on the second contact.
 const movement=timeout?0:state;
 const onShelf=id=>{
  if(id===1)return true;
  const holder=w.resolveSprite(id).holder;
  return holder!=null&&(holder===w.resolveSprite(1)||holder===w.resolveSprite(3));
 };
 // 10f0:1958 tests the original target; the later facing test uses the working target.
 if(movement===24&&cat.targetType&&onShelf(cat.targetType)){local(69);return;}
 if((movement===30||movement===31||movement===42||movement===36)&&onShelf(cat.targetType)){global(5);return;}
 const fixedEscape=movement===17&&(cat.targetType===1||cat.field94f5);
 if(movement===17&&!fixedEscape&&cat.targetType!==0&&walkingDistance(w.resolveSprite(cat.targetType).middle,cat.middle)<word(width*2)&&targetPositionClass(w,8)===1){
  clearOddballzScript(sprite,1,body);local(56);return;
 }
 if(movement===28){ // 10f0:164b..16f1 re-reads the live funnel position after the initial stand-off.
  const shelf=w.resolveSprite(1).rect;
  cat.field93a5=oddballzFunnelX(shelf);cat.field93a7=shelf.top;
  moveOddballzSprite(w.resolveSprite(cat.field94b5),cat.field93a5,cat.field93a7,stage);
 }
 const approach=oddballzWalkApproach(movement,cat.targetType,{retail:w.retail,fear:cat.field94f5,site:cat.field94f9,runAcross:cat.field94f3});
 const scaled=(size,[multiplier,divisor])=>Math.trunc(word(size*multiplier)/divisor);
 pushOddballzScript(sprite,[OP.targetSprite,type,scaled(width,approach.width),scaled(height,approach.height),approach.divisor],body);
 let inBounds;
 if(approach.bounds==='chase'){
  const target=w.resolveSprite(cat.targetType).middle;
  const distance=walkingDistance(cat.middle,target),delta=word(walkingHeading(cat.middle,target)-body.state[9]);
  const relative=delta>128?delta-256:delta< -128?-delta-256:delta;
  inBounds=distance<200||(distance<600&&relative>=-39&&relative<=39);
 }else if(approach.bounds==='notOutside')inBounds=targetPositionClass(w,8)!==3;
 else inBounds=approach.bounds==='always'||(approach.bounds==='inside'&&position===1);
 // Case 0f, 10f0:100b..10e7: the hand, the Grubs, the detached eyes, a Robo
 // Pogo charged above 41 (1064 pushes the constant 21 to +40; its +1f4 is the
 // 1158:c8c8 read of +7f73) and the Shelf (1098) are not tracked. The point
 // and the +12c clear take the working target (10a3 and 10e7 push SI).
 if(movement===15&&sprite.current===0xa9&&cat.targetType!==5&&!grub&&cat.targetType!==12&&cat.targetType!==13&&
    !(cat.targetType===21&&w.resolveSprite(21).field7f73>41)&&cat.targetType!==1){
  const point=w.resolveSprite(type).middle;
  cat.field94a3=point.x;cat.field94a5=point.y;cat.field94a1=1;w.resolveSprite(type).field7e67=0;
 }
 // Case 15h (global 21): a screen-saver runner (+94f3 = 1) whose rectangle has left the
 // stage arrives without contact [bp-0c], and without the contact roll.
 const forced=movement===21&&cat.field94f3===1&&
  !(Math.max(0,rect.left)<Math.min(stage.width,rect.right)&&Math.max(0,rect.top)<Math.min(stage.height,rect.bottom));
 const shelved=onShelf(cat.field94b5);
 const yaw=body.state[9],limit=approach.limit;
 let facing=shelved?yaw<=-64||yaw>=64:yaw>=-limit&&yaw<=limit;
 if(movement===33){
  if(cat.field94f9===87){
   const lower=w.resolveSprite(cat.targetType).middle.y>Math.trunc(word(stage.height)/2);
   if(!shelved)facing=lower?yaw<=-96||yaw>=96:yaw>=-32&&yaw<=32;
  }else if(!shelved&&cat.field94f9===88)facing=yaw>=-128&&yaw<=128;
 }
 // 10f0: local 25 gives the ordinary idle walk a 20-percent contact roll.
 const touched=(result&2)!==0;
 if(forced||((touched||roll(w)<(movement===5||movement===7?20:0))&&facing&&inBounds)){
  if(state===16){local(4);return;}
  if(!cat.field94b9&&!timeout){
   cat.field94b9=1;
   if(!flight)transitionOddballzScript(sprite,0x85,body); // 10f0:1ead keeps the flying pose.
   return;
  }
  if(!cat.field94b9){
   if(!w.retail&&state===12&&groupedCatPredicate(w,21))local(33);else global(5);
   return;
  }
  cat.field94b9=0;
  if(state===28){local(85);return;} // 10f0:2e92.
  if(state===42){
   if(cat.field94f9===0)local(70);
   else if(cat.field94f9===70)local(71);
   return;
  }
  if(flight){local(state===39?97:98);return;} // 10f0:3291..32a8.
  if(state===20){ // 10f0:2ef4: another point, or the ordinary 332c hand approach.
   if(roll(w)<50){selectOddballzStalkingPoint(w,0);cat.field94b5=0;local(24);}
   else{setupOddballzTargetAction(w,5,147,0);global(7);}
   return;
  }
  if(state===24){
   if(cat.field94f9===69)local(70);
   else if(cat.field94f9===70)local(71);
   return;
  }
  if(state===36){
   if([75,76,77].includes(cat.field94f9))local(cat.field94f9);
   return;
  }
  if(state===7){setupOddballzTargetAction(w,5,147,0);global(7);return;}
  if(state===33){
   if(cat.field94f9===87||cat.field94f9===88)local(cat.field94f9);
   return;
  }
  // 10f0:2e8f -> 37d5. The Cat has reached the point selected while
  // snubbing. It enters global 12 even when its working target was clamped.
  if(state===5){finishOddballzExploreWalk(w,local);return;}
  if(state===2){local(9);return;}
  if(state===10){global(12);return;}
  if(state===12){finishGroomingWalk(w,local);return;}
  if(state===17){finishOddballzFearWalk(w,local,global);return;}
  if(state===41){
   if(!grub)return; // Case 29h does nothing for any other target.
   const target=cat.targetType;
   w.resolveSprite(target).field823b=100;
   queueOddballzEvent(cat,25+(target-9)*5);return;
  }
  if(affectionate){finishOddballzAffectionWalk(w,clampedTarget,local,global);return;}
  if(state===14){cat.field94df=0;local(53);return;}
  if(state===31){local(70);return;} // 10f0:3286
  if(state===30){ // 10f0:31dd..3283. Fetch returns the object to the live hand.
   if(cat.targetType!==5){
    w.resolveSprite(cat.targetType).field7e67=0;local(70);
   }else{
    local(roll(w)<cat.sliders[3].value||roll(w)<30?71:73);
   }
   return;
  }
  // Cases 1bh and 15h ignore a clamped working target.
  if(state===27){local(80);return;}
  if(state===21){if(cat.field94f3===1)local(64);return;}
  if(clampedTarget){setupOddballzTargetAction(w,5,0x93,0);global(7);return;}
  if(state===32){ // 10f0:278e..28a7: shelved and held targets abort the eating approach.
   if(shelved||oddballzFoodTargetHeld(w,cat.field94b5))global(5);else local(39);
   return;
  }
  if(state===4){local(45);return;}
  if(state===3){
   // 10f0:22c2..278b. An empty or shelved tube leads to begging.
   if(cat.field94b5===6){if(groupedCatPredicate(w,20))local(42);return;}
   if(cat.field94b5===25){
    if(shelved){w.resolveSprite(30).showTip(0x2392);local(38);}
    else global(4);
    return;
   }
   // 2441..2620 tests the working target's holder and +30 middle.
   // Only the Tube (22e2..2414) also needs positive contents.
   const target=cat.field94b5;
   if(!shelved&&(target!==24||w.resolveSprite(24).field7f73>0)){
    if(!oddballzFoodTargetHeld(w,target)){
     cat.field94d3=w.resolveSprite(target).middle.x;cat.field94d5=w.resolveSprite(target).middle.y;local(39);return;
    }
   }else{
    if(cat.targetType===24&&shelved&&(w.shell.field43c||roll(w)<25)){global(15);return;}
    w.resolveSprite(30).showTip(0x2392);
   }
   local(38);return;
  }
  if(state===1){local(jarAttack?13:cat.field94b1&&w.retail?1:2);return;}
  // Case 0f, 10f0:22b7: a Tube on the Shelf faced within 32 restarts the walk (local 24).
  if(state===15){local(yaw>=-32&&yaw<=32&&cat.field94b5===24&&shelved?24:0x36);return;}
  // The default case (10f0:334d): the hand moment, as for a clamped target.
  setupOddballzTargetAction(w,5,0x93,0);global(7);return;
 }
 cat.field94b9=0;
 // 10f0:3377 obtains both points before the +400(22) test on slider zero.
 const distance=walkingDistance(w.resolveSprite(type).middle,cat.middle);
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(cat.sliders[0].value<10&&roll(w)<Math.trunc((100-cat.sliders[1].value)/2))play(0x24c);
 if(state===33&&cat.field94f9===88){
  const lateral=Math.abs(yaw)>=32&&Math.abs(yaw)<=96;
  sprite.fudgers[0].setRate(lateral?200:500);
  cat.field94bd=lateral?0:5;play(cat.field94bd);return;
 }
 const outside=targetPositionClass(w,8)===3;
 // 10f0:35cf..364b precedes the touched-target gait (364e) and every indoor
 // roll: target type 21 in global 15 (35d2, 35f9), or global 30 (361d), sets
 // rate 500 (3622) and gait 5 (3644).
 if((state===30||(state===15&&cat.targetType===21))&&!outside){
  sprite.fudgers[0].setRate(500);cat.field94bd=5;play(5);return;
 }
 if(!flight&&(outside||state===17||touched)){
  if(!outside&&state!==17)pushOddballzScript(sprite,[OP.targetSprite,0,0,0,0],body);
  sprite.fudgers[0].setRate(700);cat.field94bd=0x214;play(cat.field94bd);return;
 }
 const action=indoorWalkingAction(w,distance,local,global);
 if(action!==undefined){cat.field94bd=action;play(action);}
}

// 10f0:05e6, local 25. All four entry bounds use signed division on WORDs.
export function stepOddballzLocomotion(w,enter,leave,local,global){
 const {cat,stage}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field94b9=0;cat.field93a3=0;cat.field93e7=0;cat.field94a1=0;
  if(cat.field94b1!==0&&(cat.targetType<1||cat.targetType>37))cat.field94b1=0;
  lookAtOddballzSprite(w,cat.field94b1?cat.targetType:cat.field94b5,3000);
  const halfWidth=Math.trunc(cat.baseSize.width/2),halfHeight=Math.trunc(cat.baseSize.height/2);
  cat.field94a7=halfWidth;cat.field94a9=halfHeight;
  cat.field94ab=word(stage.width-halfWidth);cat.field94ad=word(stage.height-2*halfHeight);
 }
 if(leave){
  // +3f4 delegates to +418(3,1,-1,-1). Only an unread layer-one frame clears that layer.
  if(oddballzLayerHasFrame(sprite,1))clearOddballzScriptLayer(sprite,1,body);
  pushOddballzScript(sprite,[OP.targetSprite,0,0,0,0],body);
  sprite.fudgers[0].reset();resetOddballzCatEyelids(sprite.fudgers);resetNullLook(sprite,body);
  cat.field94b1=0;return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 cat.field94bd=-1;
 const type=walkingTarget(w);
 if(cat.field94a1!==0&&cat.targetType===type&&checkTargetMovement(w,type)){global(23);return;}
 if(roll(w)<Math.trunc(cat.sliders[10].value/5))showNavigationEmotion(w);
 if(!(result&1))return;
 completeWalkingScript(w,type,result,local,global);
}
