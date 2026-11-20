import {lookAtOddballzSprite} from './petting.js';
import {playOddballzAction,playOddballzEmotionAnimation,stepOddballzScript} from './script.js';
import {groupedCatPredicate,setupOddballzTargetAction,showNavigationEmotion} from './states.js';

const word=n=>n<<16>>16;
const draw=w=>word(w.random.next());
const roll=w=>draw(w)%101;
const lookEmotions=[8,39,6,19];

function shelved(w,type){
 if(type===1)return true;
 const holder=()=>w.resolveSprite(type).holder;
 return holder()!=null&&(holder()===w.resolveSprite(1)||holder()===w.resolveSprite(3));
}

// 10e8:2be8..346d. All five predicates are evaluated before target
// dispatch, including the probabilistic fallbacks for the first four.
function reactToLookObject(w){
 const type=w.cat.targetType;
 const probable=id=>groupedCatPredicate(w,id)||roll(w)<10;
 const approach=probable(18),play=probable(17),hungry=probable(19),inspect=probable(21),afraid=groupedCatPredicate(w,20);
 if(type===5){
  if(!hungry&&roll(w)<25)return 14;
  return hungry||play?1:15;
 }
 if(type>=9&&type<=11)return 42;
 if(shelved(w,type))return 15;
 if(type===25){if(roll(w)<25)return 15;return roll(w)<25?36:4;}
 if(hungry){
  if(roll(w)<20)return 3;
  if(roll(w)<25)return 31;
  if(roll(w)<25)return 32;
  return roll(w)<10?36:1;
 }
 if(afraid){if(roll(w)<40)return 36;return roll(w)<20?15:17;}
 if(inspect){if(roll(w)<25)return 15;return roll(w)<10?36:24;}
 if(approach){
  if(roll(w)<25)return 11;
  if(roll(w)<20)return 36;
  if(roll(w)<10)return 3;
  return roll(w)<10?10:15;
 }
 if(roll(w)<15)return 3;
 if(roll(w)<15)return 15;
 return roll(w)<10?36:30;
}

// 10e8:3654 clears all 100 words. +398 (3b5a) appends to the
// first free word below slot 99, leaving a terminating zero.
function prepareLookObjects(w){
 const {cat}=w,objects=cat.lookObjects??=new Int16Array(100);
 objects.fill(0);
 let count=0;
 const add=type=>{if(count<99)objects[count++]=type;};
 const probable=id=>roll(w)<80&&(groupedCatPredicate(w,id)||roll(w)<10);
 const approach=probable(18),play=probable(17),hungry=probable(19),inspect=probable(21);
 const afraid=roll(w)<80&&groupedCatPredicate(w,20);
 if(roll(w)<80){add(20);add(20);}
 if(approach||inspect)add(26);
 else if(play){for(const id of [19,21,25,17])add(id);}
 else if(hungry){for(const id of [16,22,17,24,1,9,10,11])add(id);}
 else if(afraid){add(22);add(26);}
 // 3b42 dispatches Shelf and these five toys. The Shelf itself skips the
 // speed check. A loose, moving toy gets a place before the random toy pass.
 for(const type of [16,17,19,24,25]){
  if(shelved(w,type))continue;
  const speed=w.resolveSprite(type).speed; // +170, 10c0:6048
  if(speed>0||speed<0)add(type);
 }
 for(const type of [1,16,17,18,19,20,21,22,23,24,25,26])if(roll(w)<50)add(type);
 add(5);
}

// 10e8:2abf, local 14. The look countdown and candidate cursor are
// independent. Only an exhausted countdown can advance to another object.
export function stepOddballzLookAtObjects(w,enter,leave,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  prepareLookObjects(w);
  cat.field93f9=0;cat.field93e9=0;cat.field93e7=0;
 }
 if(leave)return;
 if(roll(w)<Math.trunc(cat.sliders[10].value/5)){
  if(roll(w)<50)playOddballzEmotionAnimation(cat,lookEmotions[Math.max(0,draw(w)%4)],w);
  else showNavigationEmotion(w);
 }
 if(cat.field93e9!==0)cat.field93e9=word(cat.field93e9-1);
 else{
  if(cat.field93e7>=1&&roll(w)<10){
   cat.targetType=cat.field9221;changeGlobal(15);return;
  }
  if(cat.field93e7>0&&roll(w)<20){
   cat.targetType=cat.lookObjects[cat.field93e7-1];
   changeGlobal(reactToLookObject(w));return;
  }
  const type=cat.lookObjects[cat.field93e7];
  if(type===0){setupOddballzTargetAction(w,5,0x93,1);changeGlobal(7);return;}
  lookAtOddballzSprite(w,type,2500);
  cat.field93e7=word(cat.field93e7+1);cat.field93e9=word(draw(w)%50+9);
  if(roll(w)<70){sprite.fudgers[5].setRate(2000);sprite.fudgers[5].setTarget(draw(w)%20-10);}
  if(roll(w)<Math.trunc((100-cat.sliders[3].value)/4))playOddballzEmotionAnimation(cat,20,w);
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){
  playOddballzAction(sprite,sprite.current===0x77?0xc:0x93,-1,body);
  stepOddballzScript(sprite,body);w.afterScript();
 }
}
