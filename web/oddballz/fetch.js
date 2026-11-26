import {selectOddballzStalkingPoint} from './attacking.js';
import {detachOddballzCatTarget} from './cat-attachment.js';
import {lookAtOddballzSprite} from './petting.js';
import {clearOddballzScript,playOddballzAction,playOddballzEmotionAnimation,stepOddballzScript} from './script.js';
import {setupOddballzTargetAction} from './states.js';
import {oddballzMindToy} from './toy-copies.js';

const word=value=>value<<16>>16;
const roll=w=>word(w.random.next())%101;

// 1128:1ab0. A hand-sourced request chooses among the available toys in
// original type order. A request from a specific toy already has its target.
export function stepOddballzFetch(w,enter,leave,local,global){
 const {cat}=w;
 if(!enter){if(leave)detachOddballzCatTarget(w);return;}
 if(cat.targetType===5){
  const candidates=[];
  for(let type=16;type<=26;type++){
   const holder=w.resolveSprite(type).holder;
   if(holder==null||(holder!==w.resolveSprite(1)&&holder!==w.resolveSprite(3)&&holder!==w.resolveSprite(4)))
    candidates.push(type);
  }
  if(!candidates.length){global(5);return;}
  const index=word(w.random.next())%candidates.length;
  if(index<0)throw Error('Fetch selection precedes the native candidate array.');
  cat.targetType=candidates[index];
 }
 cat.field94b5=cat.field9503=cat.targetType;
 cat.field94bb=1;local(24);
}

// 1128:1cd5 and 1f4c. Both start by looking at the hand. Local 72 waits
// for the fetched toy to move; local 73 still has it and watches for contact.
export function stepOddballzFetchReturn(w,state,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(enter){lookAtOddballzSprite(w,5,3000);play(777);cat.field93a3=0;}
 if(leave){if(state===72)cat.returnedAtomicBall=null;return;}
 const flags=stepOddballzScript(sprite,body);w.afterScript();
 if(!cat.field93a3){
  if(state===72){
   const point=(cat.returnedAtomicBall??w.resolveSprite(cat.field9503)).middle;
   if((point.x!==cat.field93a5||point.y!==cat.field93a7)&&roll(w)<10){
    cat.field93a3=1;play(224);
    const choice=word(w.random.next())%5;
    playOddballzEmotionAnimation(cat,[39,1,1,6,38][Math.max(0,choice)],w);
    if(roll(w)<Math.min(75,cat.sliders[1].value)){
     if(cat.returnedAtomicBall)oddballzMindToy(cat,cat.returnedAtomicBall);
     cat.field94b5=cat.targetType=cat.field9503;cat.field94bb=0;local(24);return;
    }
    clearOddballzScript(sprite,1,body);play(147);
   }
  }else{
   const {x,y}=w.resolveSprite(5).middle,r=cat.rect;
   if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom){
    cat.field93a3=1;clearOddballzScript(sprite,1,body);
    if(roll(w)<50){local(74);return;}
    play(778);
   }
  }
 }
 if(!(flags&1))return;
 if(state===72&&roll(w)<cat.sliders[1].value){global(30);return;}
 if(state===73&&cat.field93a3){
  cat.field94b5=cat.targetType=0;selectOddballzStalkingPoint(w,5);
  cat.field94bb=1;local(24);return;
 }
 setupOddballzTargetAction(w,5,147,1);global(7);
}
