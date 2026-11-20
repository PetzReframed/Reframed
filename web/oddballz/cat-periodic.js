import {scanOddballzPeriodicCoat} from './cat-periodic-coat.js';
import {applyOddballzPeriodicCalendar} from './cat-calendar.js';
import {applyOddballzPeriodicReinforcement} from './cat-reinforcement.js';
import {clearOddballzScript} from './script.js';
import {setOddballzGlobal} from './states.js';

// 10b8:0000, selectors 24 through 26. The original reads the sliders
// independently for each half of the group, before checking the active transformation.
export function oddballzCatWantsToPlay(cat){
 const highEnergy=cat.sliders[11].value<31&&cat.sliders[1].value>=50;
 const lowEnergy=cat.sliders[11].value<31&&cat.sliders[1].value<50;
 return cat.field920d!==-1&&(lowEnergy||highEnergy);
}

// 10e0:0fb9. Only the positive countdown path decrements the timer. A due
// update leaves it at 280, including when play interrupts the calendar pass.
export function updateOddballzPeriodicCat(w){
 const {cat}=w;
 const reactedToCoat=scanOddballzPeriodicCoat(w);
 if(cat.field920f%84===0&&w.resolveSprite(29).field7fc5>0){
  const snow=w.resolveSprite(29);
  snow.field7fc5=(snow.field7fc5-1)<<16>>16;
 }
 if(cat.field920f>0){cat.field920f--;return;}
 cat.field920f=280;
 if(w.retail&&!reactedToCoat){
  if(oddballzCatWantsToPlay(cat)){
   cat.targetType=26;
   clearOddballzScript(cat.being.sprite,1,cat.being.body);
   setOddballzGlobal(w,15);
   return;
  }
  applyOddballzPeriodicReinforcement(cat);
 }
 applyOddballzPeriodicCalendar(w,w.readLocalTime);
}
