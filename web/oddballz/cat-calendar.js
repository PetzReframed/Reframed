import {queueOddballzEvent} from './states.js';
import {ODDBALLZ_SCHEDULE_FIELDS} from './lnz.js';

// 10c0:22d0..237a, Cat +9229, +9235, +9241 and +924d.
export function initializeOddballzCatSchedules(cat){
 for(const field of ODDBALLZ_SCHEDULE_FIELDS){
  cat[field]??=new Int16Array(6);
  cat[field].set(cat.being.model[field]);
 }
}

function queueSliderEvent(cat){
 const sliders=cat.sliders;
 if(sliders[4].value<10&&cat.targetType!==24)queueOddballzEvent(cat,0xa5);
 else if(sliders[1].value<5)queueOddballzEvent(cat,0xa6);
 else if(sliders[11].value<10&&sliders[1].value>=50)queueOddballzEvent(cat,0xa7);
 else if(sliders[11].value<10&&sliders[1].value<50)queueOddballzEvent(cat,0xa8);
 else if(sliders[11].value>90)queueOddballzEvent(cat,0xa9);
 else if(sliders[7].value>90)queueOddballzEvent(cat,0xaa);
}

// 10e0:152a..1ea6 walks all six columns in order, even when the schedule
// is empty. Only the five-minute feeding comparison also gates on Cat +9229.
function applyScheduleColumn(cat,column,value){
 const sliders=cat.sliders;
 if((column!==0||cat.feedingTimes[0]!==0)&&cat.being.model.feedingTimes[column]===value&&sliders[4].value>90)sliders[4].setValue(0);
 if(cat.fastingTimes[column]===value){sliders[4].setValue(100);cat.field93e5=1;}
 if(cat.awakeTimes[column]===value)sliders[1].setValue(100);
 if(cat.sleepingTimes[column]===value)sliders[1].setValue(0);
}

// 10e0:1306. The C runtime reads local civil time once after the debug gate.
export function applyOddballzPeriodicCalendar(w,readLocalTime=()=>new Date()){
 const {cat}=w;cat.field9455=0;
 if(w.debugWord)return;
 const now=readLocalTime(),minute=now.getMinutes(),hour=now.getHours();
 if(minute===0)queueOddballzEvent(cat,0xae+hour);
 if(cat.gs.state!==6)queueSliderEvent(cat);
 cat.field93e5=0;
 applyScheduleColumn(cat,0,1+Math.trunc(minute/5));
 applyScheduleColumn(cat,1,(w.resolveSprite(26)?.field7f73??w.lightsOn)?1:2);
 applyScheduleColumn(cat,2,hour||24);
 applyScheduleColumn(cat,3,hour>=6&&hour<=18?1:2);
 applyScheduleColumn(cat,4,now.getDay()||7);
 applyScheduleColumn(cat,5,now.getDate());
}
