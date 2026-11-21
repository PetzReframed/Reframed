import {clearOddballzScript,ODDBALLZ_OPCODES as OP,playOddballzAction,playOddballzEmotionAnimation,pushOddballzScript,stepOddballzScript} from './script.js';
import {lookAtOddballzSprite,lookOddballzForward,resetOddballzCatEyelids} from './petting.js';
import {oddballzCreatureBallPoint} from './creature.js';
import {oddballzCatWantsToPlay} from './cat-periodic.js';
import {ODDBALLZ_COS,ODDBALLZ_SIN} from './ballz.js';
import {x87Chop,x87Double,x87Int,x87Mul} from './raster.js';
import {pushOddballzSprite} from './egg.js';
import {toggleOddballzLightSwitch} from './physical-owner.js';
import {prepareOddballzCatSoundRequest} from './response-sound.js';
import {groupedCatPredicate,resetNullLook,setOddballzGlobal} from './states.js';

const chaseTargets=new Set([5,9,10,11,16,17,18,19,20,21]);
const roll=w=>(w.random.next()<<16>>16)%101;
const word=n=>n<<16>>16;

// 10c0:48fd (+260), called by the Cat after running and swatting.
export function applyOddballzActivityCost(w,first,fourth){
 const sliders=w.cat.sliders;
 if(roll(w)<100-sliders[0].value)sliders[1].subtract(first);
 if(roll(w)<(fourth===1?10:30))sliders[4].subtract(fourth);
}

// 1170:223c (+480), ball 49 for the swat caller. Target and ball positions
// are both read after the interpreter update. The target point is retained.
export function oddballzTargetFacingSide(w){
 const {cat}=w,type=cat.targetType,yaw=cat.being.body.state[9];
 const holder=()=>w.resolveSprite(type).holder;
 const shelf=type===1||(type!==6&&holder()!=null&&(holder()===w.resolveSprite(1)||holder()===w.resolveSprite(3)));
 if(shelf)return yaw>=64&&yaw<=96?2:yaw>=96||yaw<=-96?1:yaw>=-96&&yaw<=-64?0:3;
 return yaw>=-96&&yaw<=-32?2:yaw>=-32&&yaw<=32?1:yaw>=32&&yaw<=96?0:3;
}
function swatGeometry(w){
 const {cat}=w,type=cat.targetType,side=oddballzTargetFacingSide(w);
 const ball=oddballzCreatureBallPoint(cat.being,49),point=w.resolveSprite(type).middle;
 cat.field93a5=point.x;cat.field93a7=point.y;
 return {side,x:word(point.x-ball.x),y:word(ball.y-point.y)};
}

function swatBand(w,{side,x,y}){
 const width=x87Int(w.cat.baseSize.width);
 const threshold=factor=>x87Chop(x87Mul(width,x87Double(factor)));
 if(y>threshold(.8))return 8;
 if(y>threshold(.45))return 7;
 if(y>threshold(.3))return 6;
 if(y>threshold(.2)){
  if(side===1&&x>0)return 4;
  if(side===1&&x< -40)return 5;
  return 3;
 }
 return y>threshold(-.2)?2:1;
}

function chooseSwatAction(w,band,local,global){
 const {cat}=w,hand=cat.field9497,high=cat.field949f===1;
 if(cat.being.model.swatType===1){
  const action=hand?0x35c:0x32d;
  if(roll(w)<75)playOddballzEmotionAnimation(cat,word(w.random.next())%2===1?43:26);
  return action;
 }
 if(cat.being.model.swatType!==0)throw Error('Swatting requires an authored action for this Swat Type.');
 let pair;
 switch(band){
  case 1:pair=[0x5c,0x5d];break;
  case 2:pair=high?[0x4c,0x50]:[0x55,0x5a];break;
  case 3:pair=high?[0x4b,0x4f]:[0x53,0x58];break;
  case 4:pair=[99,99];break;
  case 5:pair=[102,102];break;
  case 7:
   // 1170:1150..1192 compares this draw before replacing either selected pair.
   void (roll(w)<Math.trunc(cat.sliders[14].value/4));break;
  case 8:
   if(cat.field949d===8&&roll(w)<10+Math.trunc((100-cat.sliders[14].value)/2)){
    playOddballzAction(cat.being.sprite,0x139,-1,cat.being.body);redirectSwat(w,local,global);return;
   }
   pair=[0x5f,0x60];break;
 }
 if(!pair){pair=[0x54,0x59];cat.field949f=2;}
 if(roll(w)<75)playOddballzEmotionAnimation(cat,26);
 return pair[hand];
}

function redirectSwat(w,local,global){
 if(roll(w)<75)local(24);else global(15);
}

function strikingDistance(w){
 const {cat}=w,{model}=cat.being;
 if(model.swatType!==0&&model.swatType!==1)throw Error('Swat contact requires the striking ball for this Swat Type.');
 const ball=(model.swatType===1?34:22)+(cat.field9497?1:0);
 const origin=oddballzCreatureBallPoint(cat.being,ball),point=w.resolveSprite(cat.targetType).middle;
 const dx=word(origin.x-point.x),dy=word(origin.y-point.y);
 return word(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
}

// 10b8:0000 computes both answers (2 and 14), with one final draw even
// when the caller only wants the swatting decision.
export function oddballzSwatPredicate(w,selector){
 const sliders=w.cat.sliders;
 const rejected=(sliders[1].value<50||sliders[3].value>=50||roll(w)>89)&&roll(w)>9;
 const draw=word(w.random.next()),threshold=rejected?1+draw%3:3+draw%5;
 return selector===14?threshold<w.cat.field94f1:!rejected;
}

function hiddenFood(w){
 const type=w.cat.targetType;
 // Locals 54 and 55 query the inline Food state at +7f73. A Grub can
 // emerge from the jar while its secondary controller at +7fd5 stays in 1.
 return type>=9&&type<=11&&w.resolveSprite(type).sm.state===1;
}

// 1090:1daf, followed by physical +184.
export function pushOddballzSpriteAtAngle(target,angle,strength){
 const i=128+angle;
 pushOddballzSprite(target,-Math.trunc(ODDBALLZ_SIN[i]*strength/256),Math.trunc(ODDBALLZ_COS[i]*strength/256));
}

function hitShelf(w,angle,strength){
 pushOddballzSpriteAtAngle(w.resolveSprite(1),angle,strength);
 w.resolveSprite(1).field7e39=1;
 const request=prepareOddballzCatSoundRequest(w.cat);request.id=0x88;w.cat.sound.admit(request,w.shell);
}

// 1170:06cc..0f73. Return true when this cue finishes the entire state pass.
function swatContact(w,local,global){
 const {cat}=w,{sprite,body,model}=cat.being,type=cat.targetType;
 const {side}=swatGeometry(w);
 lookAtOddballzSprite(w,type,3000);
 if(side===3){redirectSwat(w,local,global);return true;}
 const reach=model.swatType===1?150:100;
 if(strikingDistance(w)>reach){
  if(cat.field949b){local(55);return true;}
  cat.field949b=1;cat.field9497=Number(cat.field9497!==1);
  if(!oddballzSwatPredicate(w,2))playOddballzAction(sprite,0xe0,-1,body);
  else if(groupedCatPredicate(w,3))playOddballzAction(sprite,0x142,-1,body);
  return false;
 }
 // The routine has no test of the target's kind: it writes +7e39 or +7e3b
 // and calls the target's +184. All 29 tables of the physical class keep
 // +184 at 1130:0b58, the creature's own (10c0:53d5, slot 5559) and the one
 // shared by the Grubs and both eyes (1108, slot 2678) among them. The type
 // byte +5a is written only by 1080:0228 (decompiled.c 37377), which is called
 // only from the three setups 10c0:0fcf, 1108:0719 and 1130:030e, and the
 // stage setup 11a0:1bbb (decompiled.c 100248 to 101240) builds every sprite
 // with one of 28 constructors: the creature's, the Food's, nine in 1140, six
 // in 1150 and eleven in 1158. With the base that is the same 29 tables, so
 // every target type takes this path. A type with no sprite resolves to the
 // left eye (1080:17dc, decompiled.c 38471).
 const held=()=>w.resolveSprite(type).holder;
 const shelved=type===1||(held()!=null&&(held()===w.resolveSprite(1)||held()===w.resolveSprite(3)));
 const blocked=shelved&&(w.resolveSprite(1).field7f73===0||(type===24&&w.shell.field43c===0));
 if(type===26&&w.retail&&w.resolveSprite(1).field7f73!==0)toggleOddballzLightSwitch(w,Number(!oddballzCatWantsToPlay(cat)));
 const spread=word(w.random.next())%50;
 let angle=word(body.state[9]+(cat.field9497?-spread:spread));
 angle=angle>128?angle-256:angle< -128?-angle-256:angle;
 if(type===5){
  // 1170:0a41..0ab3 and 1038:0f27 move the pointer read by the next
  // input sample, leaving this frame’s published sprite point intact.
  const point=w.resolveSprite(5).middle,i=128+angle;
  if(w.shell.active&&!w.shell.field64e&&!w.shell.field216)
   w.pointer.moveTo(word(point.x-Math.trunc(ODDBALLZ_SIN[i]*50/256)),word(point.y+Math.trunc(ODDBALLZ_COS[i]*50/256)));
  cat.field94bb=1;redirectSwat(w,local,global);return true;
 }
 if(shelved)angle=-angle;
 if(blocked)hitShelf(w,angle,reach);
 else{
  if(type===26)return !oddballzCatWantsToPlay(cat);
  // Only a toy on the Shelf can be knocked loose on a second roll.
  const strikeThroughShelf=shelved&&type!==1;
  // 1170:0c3e..0c68: an eye on the Shelf ends the swat in idling, before the Shelf is struck.
  if(strikeThroughShelf&&(type===12||type===13)){global(5);return true;}
  if(strikeThroughShelf)hitShelf(w,angle,25);
  if(!strikeThroughShelf||roll(w)<50){
   const target=w.resolveSprite(type);
   if(shelved)target.field7e3b=1;else target.field7e39=1;
   // 1170:0e13..0eb0. A Pop Box hit usually sets the spring speed and
   // direction directly. The other branch pushes the body through +184.
   if(type===20&&roll(w)<90){target.field7f99=50;target.field7f91=angle;}
   else pushOddballzSpriteAtAngle(target,angle,reach);
   if(shelved&&(type===24||type===25)){global(3);return true;}
  }
 }
 // 1170:0f12..0f35 consumes the Jack roll even while shelved. A loose
 // Jack can let local 54 handle this same script result after contact.
 if(type===20&&roll(w)<90&&!shelved)return false;
 cat.field94bb=1;redirectSwat(w,local,global);return true;
}

// 1170:05c0, local 54.
export function stepOddballzSwatting(w,enter,leave,local,global=id=>setOddballzGlobal(w,id)){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field9499=0;cat.field949b=0;
  const target=w.resolveSprite(cat.targetType),held=target.field5b!==0&&w.resolveSprite(cat.targetType).held!==0;
  if(roll(w)<50&&(cat.targetType===5||held))lookOddballzForward(cat);
  else lookAtOddballzSprite(w,cat.targetType,3000);
  cat.field9497=Number(roll(w)>=50);cat.field949d=0;cat.field949f=1;cat.field93e7=0;
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if((sprite.cues&32)&&swatContact(w,local,global))return;
 if(!(result&1))return;
 const band=swatBand(w,swatGeometry(w));
 const action=chooseSwatAction(w,band,local,global);
 if(action===undefined)return;
 playOddballzAction(sprite,action,-1,body);
 applyOddballzActivityCost(w,1,1);cat.field9499=1;
 if(cat.field949d!==band){cat.field949d=band;cat.field949b=0;}
 cat.field93e7=word(cat.field93e7+(band===8?2:1));
 if(roll(w)<30)cat.field9497=Number(roll(w)>=50);
 else if(roll(w)<20)cat.field949f=roll(w)<50?1:2;
 if(cat.field93e7>Math.trunc(cat.sliders[1].value/20)&&roll(w)<50){local(55);return;}
 if(hiddenFood(w))local(55);
}

// 1170:14cd, local 55. Entry and active passes compare the posed striking
// ball independently. A waiting action advances the interpreter again here.
export function stepOddballzMayEndSwatting(w,enter,leave,local,global){
 const {cat}=w,{sprite,body,model}=cat.being;
 const reach=()=>model.swatType===1?150:100;
 if(enter){cat.field93e7=0;cat.field93a3=Number(strikingDistance(w)<reach());}
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 const hidden=hiddenFood(w);
 const resume=()=>{lookAtOddballzSprite(w,cat.targetType,3000);local(54);};
 if(strikingDistance(w)<reach()&&(!cat.field93a3||roll(w)<20)&&!hidden){
  clearOddballzScript(sprite,1,body);resume();return;
 }
 if(!(result&1))return;
 cat.field93e7=word(cat.field93e7+1);
 if(cat.field93e7>Math.trunc(cat.sliders[1].value/20)){
  if(strikingDistance(w)>reach()||!oddballzSwatPredicate(w,2)||hidden){
   global(cat.targetType===24?3:5);return;
  }
  resume();return;
 }
 if(cat.field93e7>1&&groupedCatPredicate(w,3))pushOddballzScript(sprite,[OP.lookAtRandomPt],body);
 let action;
 if(cat.field949d===1)action=0x15;
 else if(cat.field949d>=2&&cat.field949d<=6){
  let first,second;
  if(cat.field949f===1){first=w.retail?0x129:0xd8;second=w.retail?300:0xd8;}
  else{first=w.retail&&roll(w)<50?0x25f:0x128;second=w.retail&&roll(w)<50?0x260:299;}
  action=cat.field9497?second:first;
 }else if(cat.field949d===7||cat.field949d===8)action=0x40;
 if(action!==undefined)playOddballzAction(sprite,action,-1,body);
 stepOddballzScript(sprite,body);w.afterScript();
}

// 1170:0043, global15. +28 returns the target's real holder. The repeated
// lookups of the live target follow the order of the native pointer compares.
export function stepOddballzGlobalPlaying(w,enter,leave,local,global){
 const {cat}=w;
 const play=id=>playOddballzAction(cat.being.sprite,id,-1,cat.being.body);
 if(enter){
  cat.field973b=15;
  const holder=()=>w.resolveSprite(cat.targetType).holder;
  if(holder()!=null&&holder()===w.resolveSprite(4)){global(5);return;}
  if(roll(w)<100-cat.sliders[7].value&&roll(w)<cat.sliders[1].value&&
     roll(w)<100-cat.sliders[3].value&&cat.targetType!==24){
   playOddballzEmotionAnimation(cat,26);play(w.retail?0xf2:0x24f);
  }
  const type=cat.targetType;
  if(chaseTargets.has(type)&&(holder()==null||(holder()!==w.resolveSprite(1)&&holder()!==w.resolveSprite(3)))){
   const draw=roll(w);
   if(draw<(type===21?5:Math.trunc(cat.sliders[1].value/3))){global(16);return;}
  }
  cat.field94b5=cat.targetType;local(24);
 }else if(leave){
  if(groupedCatPredicate(w,3))play(0x142);
  else resetOddballzCatEyelids(cat.being.sprite.fudgers);
  resetNullLook(cat.being.sprite,cat.being.body);
 }
}
