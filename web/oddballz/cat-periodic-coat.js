import {playOddballzCatSound} from './cat-sound.js';
import {queueOddballzEvent} from './states.js';

const word=value=>(value<<16)>>16;

// Both divisions use CWD/IDIV: the dividend is one signed WORD sign-extended
// to DX:AX, and the quotient must also fit back into a signed WORD.
function divide(n,d){
 if(d===0||(n===-32768&&d===-1))throw RangeError('Cat periodic coat scan: signed WORD divide fault.');
 return Math.trunc(n/d);
}

// Cat +214, 10e0:0fb9..1186. The return value is local [bp-2]; the caller
// continues its other periodic work even when this scan finds no match.
export function scanOddballzPeriodicCoat(w){
 const {cat}=w,interval=word(cat.field9199);
 if(interval>128)return false;
 const countdown=word(cat.field920f),period=word(interval*14);
 if(countdown-divide(countdown,period)*period!==0||w.debugWord||!w.retail||word(cat.field920d)!==-1)return false;
 if(cat.gs.state===6||cat.gs.state===4)return false;
 const {model}=cat.being;
 // 1058:4a22/4ac3 bind model+3b8d to +3615 on the 256-colour display.
 if(w.shell.field3f4!==8)throw Error('The Cat coat scan requires the 256-colour model table.');
 const {colours,omitted,irises,eyes,keyBalls}=model,divisor=word(w.shell.field400);
 for(let i=0;i<67;i++){
  const ramp=divide(word(colours[i]),divisor);
  if(omitted[i]||i===irises[0]||i===irises[1]||i===eyes[0]||i===eyes[1]||
     i===keyBalls.nostril1||i===keyBalls.nostril2||i===keyBalls.nose||ramp!==word(cat.field9225))continue;
  playOddballzCatSound(w,24);
  queueOddballzEvent(cat,160);
  const current=word(cat.field9199);
  cat.field9199=word(current<8?current+1:current*2);
  return true;
 }
 return false;
}
