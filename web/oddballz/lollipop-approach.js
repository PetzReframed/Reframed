import {clearOddballzScript,ODDBALLZ_OPCODES as OP,playOddballzAction,pushOddballzScript,stepOddballzScript} from './script.js';
import {lookAtOddballzSprite} from './petting.js';
import {oddballzCreatureBallPoint} from './creature.js';
import {oddballzLollipopDistance,oddballzLollipopInReach} from './lollipop-geometry.js';

const word=n=>n<<16>>16;

// 1190:053f, local 46. Capture the tip before the first action; alignment
// continues toward those saved coordinates even when the Lollipop moves.
export function stepOddballzLollipopAlignment(w,enter,leave,changeLocal){
 const {sprite,body}=w.cat.being;
 if(enter){
  const toy=w.resolveSprite(25),tip=oddballzCreatureBallPoint(toy,7,{...toy.rect});
  playOddballzAction(sprite,292,-1,body);
  sprite.targetSprite=0;
  const yaw=body.state[9],angle=(yaw>0?1:-1)*Math.max(49,Math.min(79,Math.abs(yaw)));
  pushOddballzScript(sprite,[OP.enableFudgeAim,0,OP.alignFudgeBallToPtSetup,0,angle],body);
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,55,tip.x,tip.y],body);
  playOddballzAction(sprite,404,-1,body);playOddballzAction(sprite,294,-1,body);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1)changeLocal(44);
}

// 1190:0260, local 45. Only the centre-to-centre walk check waits for the
// script to finish. The contact and flavor checks run on each active tick.
export function stepOddballzLollipopApproach(w,enter,leave,local,global,ageResistance){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter)pushOddballzScript(sprite,[OP.targetSprite,25,200,200,4,OP.lookAtSprite,25],body);
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){
  const target=w.resolveSprite(25).middle;
  const dx=word(target.x-cat.middle.x),dy=word(target.y-cat.middle.y);
  if(word(Math.trunc(Math.sqrt(dx*dx+dy*dy)))>word(2*cat.baseSize.width)){local(24);return;}
  playOddballzAction(sprite,3,-1,body);
 }
 if(!oddballzLollipopInReach(w))return;
 if(w.resolveSprite(25).field7f71===cat.field9225){
  lookAtOddballzSprite(w,25,2500);
  const roll=word(w.random.next())%101;
  playOddballzAction(sprite,935,roll<ageResistance(cat)?0:-1,body);
  global(5);return;
 }
 if(oddballzLollipopDistance(w)>=100)return;
 const holder=w.resolveSprite(25).holder;
 if(holder!==null&&(holder===w.resolveSprite(1)||holder===w.resolveSprite(3)))return;
 clearOddballzScript(sprite,1,body);local(43);
}
