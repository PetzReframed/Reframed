import {detachOddballzCatTarget} from './cat-attachment.js';
import {markOddballzGatheringTargetVisited} from './gathering.js';
import {pushOddballzSprite} from './egg.js';
import {playOddballzAction,stepOddballzScript} from './script.js';
import {oddballzCatSpitVelocity,resetNullLook,setupOddballzTargetAction} from './states.js';

const draw=w=>w.random.next()<<16>>16;

// Local 71 (+504), 1128:18a0. Record the object's actual position after release.
export function stepOddballzGatheringReturn(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){cat.returnedAtomicBall=null;playOddballzAction(sprite,703,-1,body);}
 if(leave){if(cat.sm.next!==72)cat.returnedAtomicBall=null;return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&(1<<2)){
  if(cat.gs.state===30&&cat.attachedType===19)cat.returnedAtomicBall=cat.attachedSprite??w.resolveSprite(19);
  detachOddballzCatTarget(w);
 }
 if(!(result&1))return;
 if(cat.gs.state===30){
  const point=(cat.returnedAtomicBall??w.resolveSprite(cat.field9503)).middle;
  cat.field93a5=point.x;cat.field93a7=point.y;local(72);return;
 }
 if(cat.gs.state===42){global(draw(w)%101<50?42:5);return;}
 const slot=cat.field9505.indexOf(0);
 if(slot>=0){
  cat.field9505[slot]=cat.field9503;
  const point=w.resolveSprite(cat.field9503).middle;
  cat.field9551[slot*2]=point.x;cat.field9551[slot*2+1]=point.y;cat.field9503=0;
 }
 playOddballzAction(sprite,362,-1,body);local(69);
}

// Local 74 (+510), 1128:2138. Each release cue re-reads the attachment.
export function stepOddballzGatheringFling(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!cat.attachedType){global(5);return;}
  resetNullLook(sprite,body);
  playOddballzAction(sprite,779,w.retail?-1:draw(w)%2,body);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 for(let cue=4;cue<=6;cue++){
  if(!(sprite.cues&(1<<cue)))continue;
  const type=cat.attachedType;
  const ball=type===19?w.resolveSprite(19):null;
  detachOddballzCatTarget(w);
  if(type){
   const degrees=cue===4?-90:cue===5?90:0;
   const velocity=oddballzCatSpitVelocity(body,100,degrees);
   pushOddballzSprite(ball??w.resolveSprite(type),velocity.x,velocity.y);
  }
 }
 if(!(result&1))return;
 if(cat.gs.state===31){
  markOddballzGatheringTargetVisited(cat);
  local(69);return;
 }
 setupOddballzTargetAction(w,5,147,1);global(7);
}
