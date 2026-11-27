import {scanOddballzPeriodicCoat} from './cat-periodic-coat.js';
import {applyOddballzPeriodicCalendar} from './cat-calendar.js';
import {applyOddballzPeriodicReinforcement} from './cat-reinforcement.js';
import {clearOddballzScript,oddballzLayerHasFrame,playOddballzLayeredAction} from './script.js';
import {setOddballzGlobal} from './states.js';
import {oddballzSnowCounter} from './units.js';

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
 if(cat.field920f%84===0&&oddballzSnowCounter(w)?.field7fc5>0){
  const snow=oddballzSnowCounter(w);
  snow.field7fc5=(snow.field7fc5-1)<<16>>16;
 }
 if(cat.field920f>0){cat.field920f--;return;}
 cat.field920f=280;
 if(w.retail&&!reactedToCoat){
  if(oddballzCatWantsToPlay(cat)&&(!w.legacyCreatureStage||w.lightSwitch)){
   cat.targetType=26;
   clearOddballzScript(cat.being.sprite,1,cat.being.body);
   setOddballzGlobal(w,15);
   return;
  }
  applyOddballzPeriodicReinforcement(cat);
 }
 applyOddballzPeriodicCalendar(w,w.readLocalTime);
}

// Cat +220 (10e0:3c31). The countdown is independent of +214's
// calendar. A due check rearms it even when layer two is occupied.
export function updateOddballzPeriodicLayer(w){
 const {cat}=w;
 if(cat.field946b>0){cat.field946b--;return;}
 const {sprite,body}=cat.being,global=cat.gs.state,local=cat.sm.state;
 const roll=modulus=>(w.random.next()<<16>>16)%modulus;
 if(!oddballzLayerHasFrame(sprite,2)){
  let action;
  if(local!==30&&roll(101)<25&&w.retail)action=667+Math.max(0,roll(4));
  else if(cat.sliders[4].value>98&&roll(101)<10&&w.retail)action=701;
  else if(body.state[0x18]===0&&(global===7||global===9||global===13||local===14||local===35))action=415;
  if(action!==undefined)playOddballzLayeredAction(sprite,action,-1,1,2,body);
 }
 cat.field946b=60+roll(200);
}
