import {oddballzCreatureBallPoint} from './creature.js';
import {lookAtOddballzSprite} from './petting.js';
import {clearOddballzScript,lookAtPoint,playOddballzAction,stepOddballzScript} from './script.js';
import {groupedCatPredicate,setupOddballzTargetAction,targetPositionClass} from './states.js';

const word=n=>n<<16>>16;
const roll=w=>word(w.random.next())%101;

// Cat +c0(0,0,2500) clears the gaze without clearing the walking target.
function stopLooking(cat){
 const {sprite,body}=cat.being;
 sprite.acuteness=sprite.acutenessDefault;body.state[0x20]=0;
 lookAtPoint(sprite,body,null);sprite.lookSprite=0;
 sprite.fudgers[3].reset();sprite.fudgers[4].reset();
}

// 1178:0ef8. Both target words are written before the possible GS14 entry.
export function stepOddballzAffectionate(w,enter,leave,local,global){
 const {cat}=w;
 if(enter){
  cat.field9739=15;cat.targetType=5;cat.field94b5=5;
  if(roll(w)<20&&cat.sliders[11].value>75)global(14);
  else local(24);
 }else if(leave)stopLooking(cat);
}

// 10f0:2957..2c59, the second walking contact in global 13 or global 14
// with the Cursor as its target. The native projection uses ball 7.
export function finishOddballzAffectionWalk(w,clamped,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(!w.retail){
  if(groupedCatPredicate(w,22)&&targetPositionClass(w,8)===1&&roll(w)<75){
   play(588);play(140);play(140);play(140);local(24);return;
  }
  setupOddballzTargetAction(w,5,147,0);global(7);return;
 }
 const anchor=oddballzCreatureBallPoint(cat.being,7,{...cat.rect});
 const point=w.resolveSprite(cat.field94b5).middle;
 if(clamped){clearOddballzScript(sprite,1,body);global(5);return;}
 const dx=word(point.x-anchor.x),dy=word(point.y-anchor.y);
 if(word(Math.trunc(Math.sqrt(dx*dx+dy*dy)))<=20){
  cat.field94d3=w.resolveSprite(cat.field94b5).middle.x;
  cat.field94d5=w.resolveSprite(cat.field94b5).middle.y;cat.field93a9=129;
  clearOddballzScript(sprite,1,body);local(26);return;
 }
 if(cat.gs.state===14){cat.field94df=0;local(53);return;}
 setupOddballzTargetAction(w,5,147,0);
 if(body.state[9]>=-32&&body.state[9]<=32)play(314);
 global(7);
}

// 1178:0fbe. A cursor move of six pixels on either axis interrupts the lick.
export function stepOddballzCursorLick(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(enter){
  if(cat.sliders[7].value>=50||roll(w)<50)play(305);
  cat.field93a3=0;play(219);lookAtOddballzSprite(w,5,2500);
 }
 if(leave){stopLooking(cat);return;}
 const point=w.resolveSprite(5).middle;
 const moved=Math.abs(word(cat.field94d3-point.x))>5||Math.abs(word(cat.field94d5-point.y))>5;
 if(moved)clearOddballzScript(sprite,1,body);
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 if(roll(w)>=80||moved){
  setupOddballzTargetAction(w,7,147,0);
  if(body.state[9]>=-32&&body.state[9]<=32&&roll(w)<50)play(314);
  global(7);return;
 }
 if(!cat.field93a3&&roll(w)<80)play(219);
 else{for(let i=0;i<4;i++)play(520);cat.field93a3=1;}
 stepOddballzScript(sprite,body);w.afterScript();
}
