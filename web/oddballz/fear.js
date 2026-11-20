import {selectOddballzStalkingPoint} from './attacking.js';
import {lookAtOddballzSprite} from './petting.js';
import {clearOddballzScript,ODDBALLZ_OPCODES as OP,playOddballzAction,playOddballzEmotionAnimation,pushOddballzScript,stepOddballzScript,transitionOddballzScript} from './script.js';
import {resetNullLook,setupOddballzTargetAction} from './states.js';

const s16=n=>n<<16>>16;
const roll=w=>s16(w.random.next())%101;
const isGrub=type=>type>=9&&type<=11;
const intersects=(a,b)=>Math.max(a.left,b.left)<Math.min(a.right,b.right)&&Math.max(a.top,b.top)<Math.min(a.bottom,b.bottom);

// 1180:0000. The two rolls preceding the shelf choice are still made for a
// Grub, even though the target itself rules out both other flight paths.
export function stepOddballzFear(w,enter,leave,changeLocal){
 const {cat}=w;
 if(!enter){if(leave)cat.field94f5=0;return;}
 const {sprite,body,model}=cat.being;
 clearOddballzScript(sprite,0,body);
 if(cat.sliders[7].value>=50&&model.jumpToCeiling&&roll(w)<25&&w.retail){changeLocal(60);return;}
 playOddballzEmotionAnimation(cat,15,w);
 if(roll(w)<10&&!isGrub(cat.targetType)){
  cat.field94f5=1;cat.field93a5=s16(w.stage.width+200);cat.field93a7=Math.trunc(s16(w.stage.height)/2);
  cat.field94b5=0;cat.field94bb=1;cat.field94b1=1;cat.field94b7=2;
  playOddballzAction(sprite,0xdd,-1,body);
 }else if((roll(w)>=10&&(w.retail||cat.sliders[7].value>=75))||isGrub(cat.targetType)){
  if(roll(w)<50&&w.retail){
   const r={...cat.rect},s=w.resolveSprite(1).rect;
   if(!intersects(r,s)){
    cat.targetType=1;cat.field94b5=1;cat.field94bb=1;cat.z=-20000;changeLocal(24);return;
   }
  }
  changeLocal(56);return;
 }else{
  cat.field94f5=2;cat.field94b5=0;cat.targetType=0;
  selectOddballzStalkingPoint(w,0);playOddballzAction(sprite,0xdd,-1,body);cat.field94bb=1;
 }
 changeLocal(24);
}

// 1180:0491. Recheck distance even on an unfinished frame. The random
// exit is first eligible on the fourth completed waiting action.
export function stepOddballzCornered(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field93e7=0;lookAtOddballzSprite(w,cat.targetType,2000);
  playOddballzAction(sprite,0xdd,-1,body);playOddballzEmotionAnimation(cat,15,w);
 }
 if(leave){resetNullLook(sprite,body);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 const {x,y}=w.resolveSprite(cat.targetType).middle,p=cat.middle,dx=s16(x-p.x),dy=s16(y-p.y);
 if(s16(Math.trunc(Math.sqrt(dx*dx+dy*dy)))<s16(cat.baseSize.width*2)){
  clearOddballzScript(sprite,1,body);local(56);return;
 }
 if(result&1){
  cat.field93e7=s16(cat.field93e7+1);
  if(cat.field93e7>3&&roll(w)<20){setupOddballzTargetAction(w,5,0x93,0);global(7);return;}
  playOddballzAction(sprite,12,-1,body);stepOddballzScript(sprite,body);w.afterScript();
 }
}

// 1180:06c8. Check the rectangles after advancing the script, including
// while the Cat is still behind the shelf and the action has frames left.
export function stepOddballzBehindShelf(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail){global(5);return;}
  lookAtOddballzSprite(w,cat.targetType,2000);
  for(const id of [0x93,0x93,0x93,0x214])playOddballzAction(sprite,id,-1,body);
 }
 if(leave){resetNullLook(sprite,body);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 const rect={...cat.rect};if(!intersects(rect,w.resolveSprite(1).rect))cat.z=0;
 if(result&1){setupOddballzTargetAction(w,5,0x93,0);global(7);}
}

// 10f0:2c7e. The ordinary Grub poll leaves +94f5 zero. The other
// methods of entering global 17 use it to track successive escape goals.
export function finishOddballzFearWalk(w,local,global){
 const {cat,stage}=w;
 switch(cat.field94f5){
 case 3:setupOddballzTargetAction(w,5,0x93,0);global(7);return;
 case 1:
  if(roll(w)>=25){cat.field94b7=cat.field94b7===1?2:1;local(59);return;}
  cat.field94f5=3;
  if(roll(w)<cat.sliders[7].value){
   cat.field93a5=roll(w)<50?10:s16(stage.width-10);cat.field93a7=Math.trunc(s16(stage.height)/2);cat.field94b5=0;
  }else cat.field94b5=5;
  break;
 case 2:
  if(roll(w)<50){
   cat.field94f5=3;
   if(roll(w)<cat.sliders[7].value){
    cat.field93a5=Math.trunc(s16(stage.width)/2);cat.field93a7=Math.trunc(s16(stage.height)/2);cat.field94b5=0;
   }else cat.field94b5=5;
  }else{
   cat.field94b5=0;cat.targetType=0;selectOddballzStalkingPoint(w,0);
  }
  break;
 default:local(cat.targetType===1?58:57);return;
 }
 local(24);
}

// 1180:08ef, local 59, reached when flight mode 1 changes stage edge.
export function stepOddballzCrossStage(w,enter,leave,local){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field93a7=cat.middle.y;
  const left=cat.field94b7===1;
  cat.field93a5=left?-200:s16(w.stage.width+200);body.state[9]=left?64:-64;
  cat.field94b5=0;cat.field94bb=1;local(24);return;
 }
 if(!leave){stepOddballzScript(sprite,body);w.afterScript();}
}

// 1180:09b1. Action 471 follows two queued alignments to the body pan
// and the point on the ceiling directly above the Cat's published middle.
export function stepOddballzCeilingJump(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field93e7=0;clearOddballzScript(sprite,1,body);lookAtOddballzSprite(w,cat.targetType,2000);
  playOddballzAction(sprite,0xdd,-1,body);playOddballzEmotionAnimation(cat,24,w);
  transitionOddballzScript(sprite,0x85,body);
  cat.field93a9=body.state[9]>0?64:-64;
  pushOddballzScript(sprite,[OP.alignFudgeBallToPtSetup,0,cat.field93a9],body);
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,22,cat.middle.x,0],body);
  playOddballzAction(sprite,0x1d7,-1,body);
 }
 if(leave){sprite.reverseTrack=0;resetNullLook(sprite,body);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 cat.field93e7=s16(cat.field93e7+1);
 if(cat.field93e7>3&&roll(w)<20){setupOddballzTargetAction(w,5,0x93,0);global(7);return;}
 if(roll(w)<30)playOddballzEmotionAnimation(cat,15,w);
 const id=w.retail?(body.state[9]===64&&roll(w)<20?0x297:0x2b9):0x1d9;
 playOddballzAction(sprite,id,-1,body);stepOddballzScript(sprite,body);w.afterScript();
}

// 1180:034d. The entry actions are followed by the ordinary script tick.
export function stepOddballzStartFleeing(w,enter,leave,changeLocal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  lookAtOddballzSprite(w,cat.targetType,3000);
  playOddballzAction(sprite,0xdd,-1,body);playOddballzEmotionAnimation(cat,15,w);
  if(roll(w)<30)playOddballzAction(sprite,w.retail?0x246:0x250,-1,body);
  playOddballzAction(sprite,0x214,-1,body);
 }
 if(leave){resetNullLook(sprite,body);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){
  selectOddballzStalkingPoint(w,cat.targetType);
  cat.field94b5=0;cat.field94b1=1;cat.field94bb=1;changeLocal(24);
 }
}
