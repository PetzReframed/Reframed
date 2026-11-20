import {selectOddballzStalkingPoint} from './attacking.js';
import {playOddballzAction,stepOddballzScript} from './script.js';
import {pushOddballzSpriteAtAngle} from './playing.js';

const draw=(w,n)=>(w.random.next()<<16>>16)%n;

// Cat +5e8, 10d8:1c5a. Each axis receives an independent signed drift.
export function pushOddballzDriftingCat(w,strength){
 const {cat}=w,banks=cat.being.sprite.fudgers,half=Math.trunc(strength/2);
 cat.friction=1;
 pushOddballzSpriteAtAngle(cat,draw(w,256)-128,strength);
 for(const i of [0,2,1]){
  banks[i].enableAim();
  banks[i].setDrift(draw(w,101)<50?half:-half);
 }
}

// Local 95, 10d8:150c. Cue 0 belongs to the preceding VM update.
export function stepOddballzDrifting(w,enter,leave,local,global,emotion){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  playOddballzAction(sprite,882,-1,body);cat.field93e7=0;
  cat.sliders[11].setValue(15);
 }
 if(leave){
  cat.friction=.85;
  for(const i of [0,2,1]){sprite.fudgers[i].setDrift(0);sprite.fudgers[i].disableAim();}
  return;
 }
 if(sprite.cues&1)pushOddballzDriftingCat(w,3);
 const flags=stepOddballzScript(sprite,body);w.afterScript();
 if(draw(w,101)<Math.trunc(cat.sliders[10].value/5))emotion(w);
 if(!(flags&1))return;
 if(draw(w,101)<2&&cat.field93e7>10){
  if(draw(w,101)<50)local(96);else global(5);
  return;
 }
 playOddballzAction(sprite,882,-1,body);cat.field93e7=(cat.field93e7+1)<<16>>16;
}

// 10d8:116e and 130d. Only global 39 clears the previous-leg flag.
export function enterOddballzFlying(w,state,local,global){
 if(!w.retail){global(5);return;}
 if(state===39)w.cat.field94df=0;
 local(state===39?97:98);
}

// Locals 97/98, 10d8:11e2/1377. A completed script can end an activity
// that already has a leg recorded, before the Cat chooses another point.
export function stepOddballzFlying(w,leave,local,global){
 if(leave)return;
 const {cat}=w,{sprite,body}=cat.being;
 const flags=stepOddballzScript(sprite,body);w.afterScript();
 if(!(flags&1))return;
 if((w.random.next()<<16>>16)%101<10&&cat.field94df){global(5);return;}
 cat.field94bb=cat.field94df;cat.field94df=1;
 cat.field94b5=0;cat.targetType=0;
 selectOddballzStalkingPoint(w,0);
 local(24);
}
