// Port addition (not in the original): Options > Game Speed. Normal is the
// original rate; 2x and 3x deliver the original 50 ms WM_TIMER 1003 twice or
// three times as often in real time. Every update still runs the unchanged
// native timer path (404310 / 402f30); only the machine tick clock runs faster.
//
// now() is the game's tick clock: GetTickCount, timeGetTime,
// QueryPerformanceCounter, MSG.time and USER timer deadlines read it, so at 2x
// the whole game sees the machine timer run twice as fast and every update sees
// the same tick values it would at Normal for the same update sequence. The
// calendar clock (time, localtime, GetLocalTime, GetSystemTime) stays real: it
// is written into saves and compared across sessions, so it must never run ahead.
// Before the first change now() is the host clock itself (0 + (t - 0) * 1 === t),
// so Normal speed is bit-identical to a build without this control.
// delay(ms) converts a tick-clock wait into real milliseconds. reach(target)
// corrects floating-point arithmetic only (away from Normal). A genuinely early
// host timer must wait again: advancing its clock would accumulate extra game time.
// The speed is not stored: every page load starts at Normal. Pause is the Debug
// Options pause, owned by the Application (browser-debug-options.js).
export const BROWSER_GAME_SPEEDS=Object.freeze([1,2,3]);
export const BROWSER_GAME_SPEED_MENU=Object.freeze({parent:'menu.options',text:'Game Speed',items:Object.freeze([
 Object.freeze({id:61300,text:'Pause',speed:0,message:'menu.speed.pause'}),Object.freeze({id:61301,text:'Normal',speed:1,message:'menu.speed.normal'}),
 Object.freeze({id:61302,text:'2x',speed:2,message:'menu.speed.double'}),Object.freeze({id:61303,text:'3x',speed:3,message:'menu.speed.triple'})])});
export function createBrowserGameSpeed({now}){
 if(typeof now!=='function')throw TypeError('Game speed requires a monotonic clock.');
 let rate=1,realAt=0,gameAt=0,frozen=null,holds=0;const listeners=new Set();
 const clock=()=>frozen??gameAt+(now()-realAt)*rate;
 return Object.freeze({
  get rate(){return rate;},
  now:clock,
  delay:ms=>ms/rate,
  reach(target){
   if(frozen!==null||rate===1)return;
   const real=now(),current=gameAt+(real-realAt)*rate;
   if(target>current&&target-current<=4*Number.EPSILON*Math.max(1,Math.abs(target),Math.abs(current))){gameAt=target;realAt=real;}
  },
  // Port addition (load on demand, native-asset-store.js): while the world is held for a room's files the tick
  // clock stands still and then goes on from where it stopped; calendar time stays real. Holds nest.
  freeze(){if(holds++===0)frozen=clock();},
  thaw(){if(holds===0)throw Error('Game speed has no hold to end.');if(--holds===0){gameAt=frozen;realAt=now();frozen=null;}},
  set(value){
   if(!BROWSER_GAME_SPEEDS.includes(value))throw RangeError('Game speed must be 1, 2 or 3.');
   if(value===rate)return;if(frozen===null){gameAt=clock();realAt=now();}rate=value;
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// In-between frames per update at a game speed: the presented rate (20, 40 or
// 60) divided among 20 x speed updates a second, at least the update itself.
// 60 FPS gives two phases at Normal, one (1/2) at 2x and none at 3x, where every
// display frame already shows a new update.
export const browserFramePhaseRate=(fps,speed)=>20*Math.max(1,Math.ceil(fps/(20*speed)));
