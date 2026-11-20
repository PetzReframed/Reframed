import {ODDBALLZ_OPCODES as OP,playOddballzAction,pushOddballzScript,stepOddballzScript} from './script.js';
import {groupedCatPredicate,resetNullLook,setupOddballzTargetAction,targetPositionClass} from './states.js';
import {applyOddballzActivityCost,oddballzTargetFacingSide} from './playing.js';
import {publishOddballzCreatureRect} from './creature.js';
import {moveOddballzSprite,spriteCenterHalf} from './egg.js';

const word=n=>n<<16>>16;
const draw=(w,divisor=101)=>word(w.random.next())%divisor;
const play=(cat,action)=>playOddballzAction(cat.being.sprite,action,-1,cat.being.body);
const push=(cat,words)=>pushOddballzScript(cat.being.sprite,words,cat.being.body);

// 10f0:1f7b, global 5 on the second walking contact. The approach point
// selected by local 15 is replaced with the actual climbing destination.
export function finishOddballzExploreWalk(w,local){
 const {cat,stage}=w,mode=cat.field94b7;
 if(mode===1||mode===2||mode===5){
  if(mode!==5)cat.field93a5=mode===1?0:stage.width;
  cat.field93a7=word(cat.middle.y-draw(w,100)-150);
 }else if(mode===6||mode===7){
  const r=w.resolveSprite(1).rect;
  cat.field93a5=word(r.left+Math.trunc(word(r.right-r.left)/2));cat.field93a7=r.top;
 }else if(mode===10||mode===11){
  const r=w.shell.navigationRect;
  cat.field93a5=word(mode===10?r.left+cat.baseSize.width:r.right-cat.baseSize.width);cat.field93a7=r.top;
 }else{setupOddballzTargetAction(w,5,147,0);local(23);return;}
 moveOddballzSprite(w.resolveSprite(cat.field94b5),cat.field93a5,cat.field93a7,stage);local(16);
}
function step(w){
 const {sprite,body}=w.cat.being;
 const result=stepOddballzScript(sprite,body);w.afterScript();return result;
}
function navigate(w,choose,global){
 setupOddballzTargetAction(w,5,147,choose);global(7);
}
function targetPoint(w,ball){
 // 1170:223c (+480) projects the ball before fetching the target point.
 const {cat}=w;
 oddballzTargetFacingSide(w);cat.being.body.predictionPoint(ball);
 const target=w.resolveSprite(cat.field94b5).middle;
 cat.field93a5=target.x;cat.field93a7=target.y;
}
function align(cat,ball){
 push(cat,[OP.alignBallToPtSetup,ball,cat.field93a5,cat.field93a7]);
}

// 10e8:0ac4. Response 204 is consumed on reaching the initial wall action.
function startWall(w,enter,leave,local,global){
 const {cat}=w;
 if(enter){
  if(cat.field9273===204)cat.field9273=-1;
  if(!w.retail){navigate(w,0,global);return;}
  targetPoint(w,22);push(cat,[OP.alignFudgeBallToPtSetup,0,cat.field93a9]);
  if(cat.field94b7!==5)align(cat,22);
  play(cat,draw(w)<100-cat.sliders[1].value?496:307);applyOddballzActivityCost(w,2,1);
 }
 if(!leave&&(step(w)&1))local(18);
}

// 10e8:0d0e and 113c each advance the new action once on the same tick.
function wall(w,state,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail){navigate(w,0,global);return;}
  cat.field93a3=0;
  if(state===19)align(cat,22);
  applyOddballzActivityCost(w,2,1);
  if(state===18)cat.field94cb=draw(w)<cat.sliders[1].value?470:307;
 }
 if(leave||!(step(w)&1))return;
 if(cat.field93a3){navigate(w,1,global);return;}
 if(state===18){
  const y=cat.middle.y,height=cat.baseSize.height;
  if(y>height&&y<word(height*3)&&cat.field94b7!==5){
   const inset=cat.baseSize.width*1.5;
   cat.field93a5=word(Math.trunc(cat.middle.x>Math.trunc(w.stage.width/2)?w.stage.width-inset:inset));
   cat.field93a7=0;local(19);return;
  }
 }
 if(draw(w)<20)play(cat,398);else resetNullLook(sprite,body);
 if(state===19&&draw(w)<80&&cat.middle.x>0&&cat.middle.x<w.stage.width){
  if(draw(w)<cat.sliders[1].value)play(cat,451);
  else play(cat,draw(w)<10&&cat.field94b7===1?663:473);
 }else if(state===18&&draw(w)<90&&targetPositionClass(w,8)!==3){
  let count=draw(w,4)+1;
  if(draw(w)<25){
   if(draw(w)<Math.trunc((100-cat.sliders[1].value)/2)){cat.field94cb=496;count=1;}
   else if(draw(w)<25&&groupedCatPredicate(w,3))cat.field94cb=497;
   else cat.field94cb=draw(w)<cat.sliders[1].value?470:307;
  }else if(draw(w)<25)cat.field94cb=1027+Math.max(0,draw(w,3));
  for(let i=0;i<count;i++)play(cat,cat.field94cb);
 }else{cat.field93a3=1;play(cat,216);}
 step(w);
}

// +39c (10e8:4006). During the jump, the original Cat retains its own
// previous rectangle and follows changes in the Shelf's left and top edges.
function siteRect(w){
 return w.cat.field94b7===10||w.cat.field94b7===11?w.shell.navigationRect:w.resolveSprite(1).rect;
}
function changed(cat,r){
 return cat.field94d7!==r.left||cat.field94d9!==r.top||cat.field94db!==r.right||cat.field94dd!==r.bottom;
}
function remember(cat,r){
 cat.field94d7=r.left;cat.field94d9=r.top;cat.field94db=r.right;cat.field94dd=r.bottom;
}
function shelf(w,enter,leave,global){
 const {cat}=w;
 if(enter){
  if(!w.retail){navigate(w,0,global);return;}
  targetPoint(w,49);
  const r=w.resolveSprite(1).rect;
  cat.field93a5=word(r.right-110);cat.field93a7=word(r.top+45);
  push(cat,[OP.cueCode,1,OP.alignFudgeBallToPtSetup,0,cat.field93a9]);align(cat,49);
  play(cat,289);push(cat,[OP.cueCode,4]);applyOddballzActivityCost(w,2,1);
  for(let i=0;i<draw(w,10)+3;i++)play(cat,549);
  play(cat,333);remember(cat,siteRect(w));cat.field93a3=0;
 }
 if(leave)return;
 const result=step(w),cues=cat.being.sprite.cues;
 if(cues&18){
  if(cues&16)cat.field93a3=1;
  if(changed(cat,siteRect(w))){navigate(w,0,global);return;}
 }
 if(cat.field93a3){
  const r=siteRect(w);
  if(changed(cat,r)){
   if(cat.field94b7===10||cat.field94b7===11){navigate(w,0,global);return;}
   const x=word(cat.middle.x+r.left-cat.field94d7),y=word(cat.middle.y+r.top-cat.field94d9);
   remember(cat,r);
   const old=cat.rect;
   const dx=word(x-spriteCenterHalf(old.right,old.left)),dy=word(y-spriteCenterHalf(old.bottom,old.top));
   publishOddballzCreatureRect(cat.being,{left:word(old.left+dx),top:word(old.top+dy),right:word(old.right+dx),bottom:word(old.bottom+dy)});
  }
 }
 if((result&1)||(cues&1))navigate(w,0,global);
}

export function stepOddballzExploreSite(w,state,enter,leave,local,global){
 if(state===17)startWall(w,enter,leave,local,global);
 else if(state===20)shelf(w,enter,leave,global);
 else wall(w,state,enter,leave,local,global);
}
