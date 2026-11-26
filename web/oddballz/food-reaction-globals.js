import {clearOddballzScript,ODDBALLZ_OPCODES as OP,playOddballzAction,playOddballzEmotionAnimation,playOddballzLayeredAction,pushOddballzScript,stepOddballzScript} from './script.js';
import {lookAtOddballzSprite,lookOddballzForward} from './petting.js';
import {selectOddballzStalkingPoint} from './attacking.js';
import {oddballzSwatPredicate} from './playing.js';
import {groupedCatPredicate,queueOddballzEvent,redirectOddballzOutsideStage,resetNullLook,setupOddballzTargetAction} from './states.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {detachOddballzCatTarget} from './cat-attachment.js';
import {oddballzHungerThreshold,oddballzLollipopPredicate} from './food-targets.js';
import {oddballzLollipopDistance,oddballzLollipopInReach} from './lollipop-geometry.js';
import {presentOddballzLocopop} from './suckling.js';
import {oddballzToyInUseByAnotherCat} from './toy-copies.js';
import {x87Chop,x87Div,x87Double,x87Int,x87Mul,x87Round,x87Store} from './raster.js';

const eatingRoll=w=>(w.random.next()<<16>>16)%101;

// 10b0:19b5, local 12. Local 11 has already queued the release transition.
export function stepOddballzReleasedTube(w,enter,leave,changeGlobal){
 if(enter&&!w.retail){changeGlobal(5);return;}
 if(leave)return;
 const {cat}=w,{sprite,body}=cat.being;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 detachOddballzCatTarget(w);
 if(cat.targetType===24){cat.field94ed=1;changeGlobal(3);}
}

// Local 38, 10d0:0546. A Lollipop can become reachable between action frames.
export function stepOddballzBegForTube(w,enter,leave,changeGlobal,changeLocal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){cat.field93a3=0;lookAtOddballzSprite(w,cat.targetType,2500);}
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&64){
  if(eatingRoll(w)<50)playOddballzEmotionAnimation(cat,17,w);
  if(eatingRoll(w)<80)lookAtOddballzSprite(w,cat.targetType,2500);else lookOddballzForward(cat);
 }
 if(cat.targetType===25){
  const target=w.resolveSprite(25);
  const available=()=>target.holder===null||(target.holder!==w.resolveSprite(1)&&target.holder!==w.resolveSprite(3));
  let next;
  if(!target.held&&available())next=46;
  else if(!oddballzLollipopInReach(w))next=45;
  else if(oddballzLollipopDistance(w)<100&&available())next=43;
  if(next!==undefined){clearOddballzScript(sprite,1,body);changeLocal(next);return;}
 }
 if(!(result&1))return;
 if(cat.targetType===25&&cat.sliders[4].value>oddballzHungerThreshold(cat)&&eatingRoll(w)<10&&cat.field93a3){
  changeGlobal(5);return;
 }
 if(eatingRoll(w)<30&&cat.field93a3){
  changeGlobal(cat.sliders[4].value<oddballzHungerThreshold(cat)?3:5);return;
 }
 let action=593;
 if(w.retail){
  const s=cat.sliders;
  const special=s[0].value<50&&s[2].value>=50&&s[3].value>=50&&s[7].value<50&&eatingRoll(w)<90;
  action=special?405:s[1].value<15?324:323;
 }
 playOddballzAction(sprite,action,-1,body);stepOddballzScript(sprite,body);w.afterScript();cat.field93a3=1;
}

// Local 42, 10d0:19aa. The animation runs on entry and returns to eating.
export function stepOddballzHideToEat(w,enter,leave,changeGlobal){
 const {sprite,body}=w.cat.being;
 if(enter){if(!w.retail){changeGlobal(5);return;}playOddballzAction(sprite,462,-1,body);}
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1)changeGlobal(3);
}

// Cat +49c, 10d0:1be3. This bite runs for the captured Grub and the tube.
export function applyOddballzBite(w,food=null){
 const {cat}=w,sliders=cat.sliders;
 if(sliders[9].value<10)reinforceOddballzCat(cat,5,w);
 sliders[4].add(5);
 if((food??w.resolveSprite(cat.targetType)).field7f71===cat.field9223)sliders[11].add(5);
 const before=sliders[9].value;
 if(sliders[9].value<50||(cat.targetType>=9&&cat.targetType<=11))sliders[9].add(7);
 else if(eatingRoll(w)<20)sliders[9].add(2);
 if(sliders[9].value>=75&&before<75)queueOddballzEvent(cat,173);
}

// 10d0:0a7c, with the active LNZ offsets applied by +498 (10d0:1a42).
export function stepOddballzAlignToEat(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body,model}=cat.being;
 if(enter){
  if(!w.retail){changeGlobal(5);return;}
  lookAtOddballzSprite(w,cat.field94b5,3000);sprite.fudgers[5].reset();
  const yaw=body.state[9];
  const angle=yaw< -40?-40:yaw>40?40:yaw>=-31&&yaw<0?-32:yaw>=0&&yaw<=34?35:yaw;
  cat.field93a9=angle;
  const [horizontal,vertical]=model.alignToFoodOffset,divisor=x87Int(100);
  const scale=x87Store(x87Round(x87Int(1)+x87Mul(x87Div(x87Int(cat.sliders[14].value),divisor),x87Div(x87Int(horizontal),divisor))));
  const height=x87Chop(x87Div(x87Mul(x87Int(cat.baseSize.height),x87Int(vertical)),divisor));
  const delta=(angle>0?1:-1)*(64-Math.abs(Math.abs(angle)-64));
  cat.field93a5=x87Chop(x87Round(x87Int(w.resolveSprite(cat.targetType).middle.x)+x87Mul(x87Int(delta),x87Double(scale))))<<16>>16;
  cat.field93a7=(w.resolveSprite(cat.targetType).middle.y-height)<<16>>16;
  playOddballzAction(sprite,292,-1,body);
  if(yaw!==angle)pushOddballzScript(sprite,[OP.alignFudgeBallToPtSetup,0,angle],body);
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,6,cat.field93a5,cat.field93a7],body);
  playOddballzAction(sprite,404,-1,body);playOddballzAction(sprite,294,-1,body);
  const target=w.resolveSprite(cat.field94b5).middle;cat.field93a5=target.x;cat.field93a7=target.y;
  w.resolveSprite(cat.field94b5).field7e67=0;
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){
  if(cat.gs.state!==32&&cat.field94b5===24)changeLocal(41);
  else{resetNullLook(sprite,body);changeLocal(40);}
 }
}

function tubeOnShelf(w,tube){
 const {holder}=tube;
 return holder!=null&&(holder===w.resolveSprite(1)||holder===w.resolveSprite(3));
}

// Local 41, cue 5. Keep the first post-decrement read for the zero check,
// even if the stored amount is subsequently clamped or the shelf is closed.
function consumeSlime(w,tube){
 const {cat}=w,{sprite,body}=cat.being;
 applyOddballzBite(w,tube);
 const previous=tube.field7f73,setAmount=n=>{tube.field7f73=n;tube.field7f75=1;};
 setAmount((previous-5)<<16>>16);
 let amount=tube.field7f73;
 if(amount<0)setAmount(0);
 if(tubeOnShelf(w,tube)){amount=0;clearOddballzScript(sprite,0,body);}
 let event=-1;
 if(previous>0&&amount===0)event=55;
 else if(cat.field94e1===0){event=53;w.resolveSprite(30).showTip(0x2396);}
 else if(cat.field94e1%10===0)event=54;
 cat.field94e1=(cat.field94e1+1)<<16>>16;
 if(event!==-1){queueOddballzEvent(cat,event);w.brain.recordEvent(event,tube.field7f71);}
}

// 10d0:1234. An eating action is stepped again on the tick that queued it.
export function stepOddballzEatFromBowl(w,enter,leave,changeGlobal,ageResistance){
 const {cat}=w,{sprite,body}=cat.being,play=(id,variation=-1)=>playOddballzAction(sprite,id,variation,body);
 if(leave){
  cat.feedingTube=null;cat.z=0;
  if(cat.sliders[4].value>=96&&eatingRoll(w)<25)playOddballzLayeredAction(sprite,701,-1,1,0,body);
  return;
 }
 if(enter&&!w.retail){changeGlobal(5);return;}
 const tube=cat.feedingTube??w.resolveSprite(24);
 if(enter){
  if(oddballzToyInUseByAnotherCat(w,tube)){changeGlobal(3);return;}
  cat.field93a3=0;cat.z=5000;cat.field94e1=0;
  const owner=w.resolveSprite(cat.field94b5),moved=owner.field7e67;owner.field7e67=0;
  if(moved||(w.resolveSprite(cat.field94b5).field5b&&w.resolveSprite(cat.field94b5).held)){changeGlobal(3);return;}
  if(tube.field7f71===cat.field9225){
   play(224);for(let i=0;i<(w.random.next()<<16>>16)%3;i++)play(401);
   const roll=eatingRoll(w);play(1017,roll<ageResistance(cat)?0:-1);changeGlobal(5);return;
  }
  cat.feedingTube=tube;
  if(tube.field7f71===cat.field9223&&eatingRoll(w)<50)play(928);
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&32)consumeSlime(w,tube);
 if(!(result&1))return;
 cat.field94f1=0;
 const action=tube.field7f71===cat.field9223?934:400;
 if((cat.field93a3&&(eatingRoll(w)<1||cat.sliders[4].value>=100))||tubeOnShelf(w,tube)){
  setupOddballzTargetAction(w,5,147,0);play(587);changeGlobal(7);return;
 }
 play(action);cat.field93a3=1;stepOddballzScript(sprite,body);w.afterScript();
}

// 10d0:1dcb, Cat +4a4. The young Cat first tries the Lollipop. The
// second choice uses +400(10), which also evaluates answer 13.
function chooseEatingTarget(w){
 const sliders=w.cat.sliders,age=()=>sliders[14].value;
 const shelved=type=>{
  const holder=()=>w.resolveSprite(type).holder;
  return holder()!=null&&(holder()===w.resolveSprite(1)||holder()===w.resolveSprite(3));
 };
 if(age()<50&&eatingRoll(w)<100-age()&&!shelved(25))return 25;
 return oddballzLollipopPredicate(w,10)&&shelved(24)?25:24;
}

// 10d0:00d8. The original performs all work on entry, including the
// emotion predicate before checking the fasting flag or the pending command.
export function stepOddballzEating(w,enter,leave,changeLocal,changeGlobal){
 if(!enter)return;
 if(!w.retail){changeGlobal(5);return;}
 const {cat}=w,{sprite,body}=cat.being;
 cat.field9737=15;cat.field9739=15;cat.field973b=15;
 if(oddballzSwatPredicate(w,14)&&eatingRoll(w)<50){
  playOddballzEmotionAnimation(cat,1,w);playOddballzAction(sprite,224,-1,body);
 }
 if(cat.field93e5){changeGlobal(5);return;}
 const command=cat.field94ed;
 cat.field94ed=0;sprite.reverseTrack=0;
 const holder=()=>w.resolveSprite(cat.targetType).holder;
 if(command===0){
  if(cat.targetType===0)cat.targetType=chooseEatingTarget(w);
  if(cat.targetType===5||cat.targetType===1){changeGlobal(1);return;}
  if(holder()!=null&&holder()===w.resolveSprite(4)){changeGlobal(5);return;}
  if(holder()!=null&&(holder()===w.resolveSprite(1)||holder()===w.resolveSprite(3))&&
     eatingRoll(w)<cat.sliders[2].value){changeGlobal(15);return;}
  if(groupedCatPredicate(w,9)&&eatingRoll(w)<Math.trunc(cat.sliders[4].value/3)){changeGlobal(15);return;}
  cat.field94b5=cat.targetType;
 }else{
  if(command!==1&&command!==3)return;
  cat.field94b5=24;cat.targetType=24;
  if(command===1){if(holder()!=null&&holder()===w.resolveSprite(4))changeGlobal(5);else changeLocal(41);return;}
 }
 cat.field94b1=0;changeLocal(24);
}

// 1190:0052. The Lollipop stays in front until this global exits.
export function stepOddballzLollipopEating(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w;
 if(enter){
  cat.field9737=15;cat.field9739=15;cat.field973b=15;
  cat.field94b5=25;cat.targetType=25;
  if(!w.retail){changeGlobal(5);return;}
  presentOddballzLocopop(w,w.resolveSprite(25));cat.field94e1=0;changeLocal(45);
 }else if(leave&&w.retail){
  cat.being.ballz.field14ea=1;
  presentOddballzLocopop(w,null);
 }
}

// 1178:16e2, 1178:128f, 1110:37b7 and 1198:0000.
export function stepOddballzGlobalFoodReaction(w,state,enter,leave,changeLocal,changeGlobal,resetControllers){
 const {cat}=w;
 if(state===10){
  if(enter){if(w.retail)changeLocal(66);else changeGlobal(5);}
  else if(leave)cat.being.sprite.reverseTrack=0;
  return;
 }
 if(state===14){
  if(enter){
   cat.field9739=15; // +1f8(2,15)
   cat.field94b5=cat.targetType;
   changeLocal(24);
  }else if(leave){
   const {sprite,body}=cat.being;
   resetControllers(sprite.fudgers);
   resetNullLook(sprite,body);
  }
  return;
 }
 if(state!==27&&state!==41)throw Error('Unknown Oddballz food reaction global '+state+'.');
 if(enter){
  if(state===27){changeLocal(81);return;}
  clearOddballzScript(cat.being.sprite,1,cat.being.body);
  cat.field94b5=cat.targetType;
  cat.field94bb=1;
  changeLocal(24);
 }else if(!leave)redirectOddballzOutsideStage(w,()=>w.debugWord,changeGlobal);
}

// 1178:17aa. The entry returns before stepping action 457.
export function stepOddballzStartSnubbing(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail){changeGlobal(5);return;}
  cat.field9739=15;
  lookAtOddballzSprite(w,cat.targetType,2000);
  playOddballzAction(sprite,457,-1,body);
  return;
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 selectOddballzStalkingPoint(w,cat.targetType);
 cat.field94b5=0;cat.field94bb=1;cat.field94b1=1;sprite.reverseTrack=1;
 changeLocal(24);
}

// Cat +3c0, 1178:1314. Primary state 1 (+7f73) skips the greeting
// action and finishes the script already on the Cat's stack.
export function stepOddballzFavoriteGrub(w,enter,leave,changeLocal,changeGlobal,ageResistance){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  const type=cat.targetType;
  if(type<9||type>11||w.resolveSprite(type).sm.state!==1){
   if(type===5&&!cat.field94df)lookOddballzForward(cat);
   else lookAtOddballzSprite(w,type,2500);
   const roll=(w.random.next()<<16>>16)%101;
   playOddballzAction(sprite,925,Number(roll>=ageResistance(cat)),body);
  }
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){if(cat.field94df)changeLocal(52);else changeGlobal(15);}
}

// 1110:37fa reads each eye's primary machine at +7f73.
function remainingEye(w){
 const left=w.resolveSprite(12).sm.state,right=w.resolveSprite(13).sm.state;
 if(left===1)return 13;
 return right===1?12:0;
}

export function stepOddballzBlind(w,enter,leave,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 const roll=()=>(w.random.next()<<16>>16)%101;
 if(enter){
  const eye=remainingEye(w);
  if(roll()<30)playOddballzAction(sprite,eye?713:712,-1,body);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&1){
  const eye=remainingEye(w);
  if(eye)lookAtOddballzSprite(w,eye,2500);
 }
 if(!(result&1))return;
 const eye=remainingEye(w);
 if(!eye){playOddballzAction(sprite,712,-1,body);return;}
 cat.field94b5=eye;cat.targetType=eye;
 changeGlobal(cat.sliders[3].value>=50&&roll()<75?1:16);
}
