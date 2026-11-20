import {playOddballzAction,playOddballzEmotionAnimation,stepOddballzScript} from './script.js';
import {lookAtOddballzSprite,resetOddballzCatEyelids} from './petting.js';
import {redirectOddballzOutsideStage,resetNullLook,setOddballzGlobal,setupOddballzTargetAction,targetPositionClass,turnOddballzCatTowardStage} from './states.js';

const TIRED=28,SHORT_REST=29,SLEEP=30,WAKEUP=31;
const roll=w=>(w.random.next()<<16>>16)%101;
const lazyActions=[0x93,0xc,0x10,0x235,0x8c];
function play(w,action){
 const {sprite,body}=w.cat.being;
 playOddballzAction(sprite,action,-1,body);
}
function step(w){
 const {sprite,body}=w.cat.being,result=stepOddballzScript(sprite,body);
 w.afterScript();return result;
}

// 1178:0804. Retail chooses the grooming site before local 24 moves the
// Utility target. The direct grooming branch still consumes the first roll.
export function stepOddballzGlobalGrooming(w,enter,leave,local,global){
 const {cat,stage}=w;
 if(!enter){
  if(leave)cat.field94b7=0;
  else redirectOddballzOutsideStage(w,()=>w.debugWord,global);
  return;
 }
 const high=cat.sliders[6].value>90;
 cat.field973d=15;resetNullLook(cat.being.sprite,cat.being.body);
 const word=n=>n<<16>>16;
 const {width,height}=cat.baseSize;
 if(!w.retail){
  const coordinate=(extent,size)=>{
   const half=Math.trunc(word(size)/2);
   return word(half+word(w.random.next())%(word(extent-2*half)||1));
  };
  cat.field93a5=coordinate(stage.width,width);cat.field93a7=coordinate(stage.height,height);
 }else{
  if(roll(w)<50||cat.targetType===23||high){
   if(!high)turnOddballzCatTowardStage(w,cat.middle);
   local(33);return;
  }
  const mode=[1,2,5,8,9][word(w.random.next())%5];
  if(mode!==undefined)cat.field94b7=mode;
  const distance=word(width)*0.75;
  switch(cat.field94b7){
   case 1:case 2:
    cat.field93a5=word(cat.field94b7===1?distance:stage.width-distance);
    cat.field93a7=cat.middle.y;break;
   case 5:{
    const margin=word(2*Math.trunc(word(height)/2));
    cat.field93a5=cat.middle.x;cat.field93a7=word(cat.middle.y+250);
    if(cat.field93a7>word(stage.height-margin))cat.field93a7=margin;
    break;
   }
   case 8:case 9:{
    const shelf=w.resolveSprite(1).rect;
    cat.field93a5=word(cat.field94b7===8?shelf.left-distance:shelf.right+distance);
    cat.field93a7=word(shelf.top+Math.trunc(word(shelf.bottom-shelf.top)/2));break;
   }
  }
 }
 cat.field94b5=0;local(24);
}

// 1178:0c5a and 0e56. Both grooming locals advance the script on entry.
export function stepOddballzGroomingLocal(w,state,enter,leave,global){
 const {cat}=w;
 if(enter){
  if(state===33){
   const high=cat.sliders[6].value>90;
   cat.field94b7=0;
   if(targetPositionClass(w,8)===3){
    setupOddballzTargetAction(w,5,0x93,1);global(7);return;
   }
   if(!w.retail)play(w,0x24d);
   else if(high){playOddballzEmotionAnimation(cat,1,w);play(w,0x21f);}
   else{play(w,0x127);if(roll(w)<10)play(w,0x222);}
  }else{
   if(!w.retail){global(5);return;}
   play(w,0x140);
  }
 }
 if(leave){resetOddballzCatEyelids(cat.being.sprite.fudgers);return;}
 if(step(w)&1)global(5);
}

// 1178:14d3 and 152e. Birth watches the hand with mode 0. A distant
// released Grub selects mode 1, or mode 5 from rest or a previous watch.
export function stepOddballzGlobalLazy(w,enter,leave,local,global){
 if(enter){w.cat.field9737=15;local(32);}
 else if(!leave)redirectOddballzOutsideStage(w,()=>w.debugWord,global);
}

export function stepOddballzLazyWatch(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter&&(cat.sliders[14].value>1||cat.ageTicks>=28))lookAtOddballzSprite(w,cat.targetType,2000);
 if(leave){resetNullLook(sprite,body);return;}
 if(!(step(w)&1))return;
 if(roll(w)<10){global(5);return;}
 lookAtOddballzSprite(w,cat.targetType,2000);
 const action=lazyActions[cat.field94c7-1];
 if(action===undefined){global(5);return;}
 play(w,action);
 step(w);
}

// 1178:0052. A Cat entering rest from prolonged petting skips tired and
// shortRest. The retained-contact WORD survives the global transition.
export function stepOddballzGlobalResting(w,enter,leave,local){
 const {cat}=w;
 if(enter){
  if(!w.retail){setOddballzGlobal(w,5);return;}
  cat.field9737=15;cat.field9739=15;cat.field973b=15;
  local(cat.field9455?SLEEP:TIRED);
 }else if(leave)resetOddballzCatEyelids(cat.being.sprite.fudgers);
 else redirectOddballzOutsideStage(w,()=>w.debugWord,id=>setOddballzGlobal(w,id));
}

// 1178:01ab, 02d4, 049b and 0776. All four locals run the animation on
// entry. Only shortRest and sleep advance +93e7 between animation decisions.
export function stepOddballzRestingLocal(w,state,enter,leave,local){
 const {cat}=w;
 if(enter){
  if(!w.retail){setOddballzGlobal(w,5);return;}
  if(state===SHORT_REST||state===SLEEP){
   if(targetPositionClass(w)===3){
    resetOddballzCatEyelids(cat.being.sprite.fudgers);setOddballzGlobal(w,5);return;
   }
   cat.field93e7=0;
  }
  play(w,[0xb3,0xb4,0xd5,0xb5][state-TIRED]);
  if(state===SLEEP&&roll(w)<50&&!w.legacyCreatureStage){
   for(const type of [9,10,11])w.resolveSprite(type).sliders[1].subtract(50);
  }
 }
 if(leave)return;
 const done=step(w)&1;
 if(state===WAKEUP){if(done)setOddballzGlobal(w,5);return;}
 if(state===TIRED){if(done)local(roll(w)<cat.sliders[1].value?SHORT_REST:SLEEP);return;}
 if(cat.field93e7>100){cat.field93e7=0;cat.sliders[1].add(1);}
 else cat.field93e7++;
 if(!done)return;
 const draw=roll(w),slider=cat.sliders[1];
 if(state===SHORT_REST){
  if(draw<slider.value){local(WAKEUP);return;}
  play(w,0xb4);
 }else{
  if((draw<Math.trunc(slider.value/4)||slider.value>90)&&slider.value>8){local(WAKEUP);return;}
  play(w,cat.field93e7>25&&roll(w)<10?0x199:0xd5);
 }
 step(w);
}
