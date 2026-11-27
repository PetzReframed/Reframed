import {clearOddballzScript,clearOddballzScriptLayer,playOddballzAction,playOddballzEmotionAnimation,playOddballzLayeredAction,stepOddballzScript} from './script.js';
import {setupOddballzTargetAction} from './states.js';
import {lookAtOddballzSprite} from './petting.js';
import {playOddballzCatSound} from './cat-sound.js';
import {oddballzSnowCounter} from './units.js';

const word=n=>n<<16>>16;
const draw=w=>word(w.random.next());
// 1180:0ef0..0f45 divides by 3 or 6, multiplies by 10 and truncates.
const sprayFuzz=tick=>tick<=3?Math.trunc(tick*10/3):10-Math.trunc((tick-3)*10/6);

// 1180:0e40..0ee0. +258 clears the first 67 extra-fuzz WORDs.
function leaveSprayed(w){
 const {cat}=w;
 cat.being.model.extraFuzz.fill(0,0,67);
 if(!w.retail||!(oddballzSnowCounter(w)?.field7fc5>=2))return;
 if(cat.field9273===214)cat.emotionCooldown=0;
 oddballzSnowCounter(w).field7fc5=0;
 w.event(149);w.brain.recordEvent(149,-1);
}

// 1180:0fad..105b. Response 215 returns to the Cursor after the action.
function finishSprayed(w,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(cat.field9273===215){
  setupOddballzTargetAction(w,5,147,0);global(7);
 }else{
  if(w.retail){
   clearOddballzScriptLayer(sprite,2,body);
   playOddballzLayeredAction(sprite,567,-1,draw(w)%3,2,body);
  }
  global(17);
 }
}

export function stepOddballzSprayReaction(w,enter,leave,global){
 const {cat}=w,{sprite,body,model}=cat.being;
 if(enter){
  if(!w.retail){global(5);return;}
  clearOddballzScript(sprite,2,body);cat.field93e7=0;
  lookAtOddballzSprite(w,cat.targetType,3000);
  if(cat.targetType===21)playOddballzCatSound(w,146);
  const emotion=cat.field9273===215?[16,6,39][Math.max(0,draw(w)%3)]:24;
  playOddballzEmotionAnimation(cat,emotion,w);
  playOddballzAction(sprite,draw(w)%101<50?291:264,-1,body);
 }
 if(leave){leaveSprayed(w);return;}
 const tick=cat.field93e7;
 if(tick<9){
  model.extraFuzz.fill(sprayFuzz(tick),0,67);cat.field93e7=word(tick+1);
 }else if(tick===9)model.extraFuzz.fill(0,0,67);
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1)finishSprayed(w,global);
}
