// Options > Game Speed (port addition, as in Petz 5: the rows are the shared menu's, browser-application-menu-platform.js
// gameSpeedRows). A speed is the real time between two updates and nothing else: an update is the same update at any
// speed, and what the program reads from the machine's clock (the sliders' 1020:001d, the sounds' GETTICKCOUNT) stays
// the real clock, as it is in the original.
// - original: the program asks Windows for a 30 ms timer (11b0:18a3, ODDBALLZ_UPDATE_MS) and does one update a
//   WM_TIMER. Windows 3.1 and 95, the systems it was made for, count their timers on the system timer's tick
//   (1193182 Hz / 65536: 18.2 a second), so a 30 ms timer gave one message a tick: 54.925 ms. The default, and the
//   menu's Normal row (Petz 5's word for its own).
// - double, triple: two and three times the original, as Petz 5's 2x and 3x.
// - timer: the 30 ms asked for. A stored value with no menu row (owner, 2026-11-22), kept solely so the browser checks'
//   paused-clock contexts and the image check count in the program's nominal 30 ms steps.
// The choice is kept in Oddballz's preferences (storage: storage.js's; none keeps it for the visit); a browser with
// none kept, or with a value this list does not have, plays at the original speed.
import {ODDBALLZ_UPDATE_MS} from './creature.js';
import {keepOddballzPreference} from './storage.js';
export const ODDBALLZ_SYSTEM_TICK_MS=65536e3/1193182;
export const ODDBALLZ_GAME_SPEEDS=Object.freeze({original:ODDBALLZ_SYSTEM_TICK_MS,timer:ODDBALLZ_UPDATE_MS,double:ODDBALLZ_SYSTEM_TICK_MS/2,triple:ODDBALLZ_SYSTEM_TICK_MS/3});
export const ODDBALLZ_DEFAULT_GAME_SPEED='original',ODDBALLZ_GAME_SPEED_KEY='game-speed';
// The rows (commands 61606 to 61608, the port's own numbers), worded as Petz 5's. There is no Pause: nothing stops
// Oddballz's updates.
export const ODDBALLZ_GAME_SPEED_MENU=Object.freeze({parent:'menu.options',text:'Game Speed',items:Object.freeze([
 Object.freeze({id:61606,text:'Normal',speed:'original',message:'menu.speed.normal'}),
 Object.freeze({id:61607,text:'2x',speed:'double',message:'menu.speed.double'}),Object.freeze({id:61608,text:'3x',speed:'triple',message:'menu.speed.triple'})])});
// What the menu asks of a game speed (menu, state, choose), and the period the playpen counts its updates by.
export function createOddballzGameSpeed(storage){
 const kept=storage?.getItem(ODDBALLZ_GAME_SPEED_KEY);
 let speed=Object.hasOwn(ODDBALLZ_GAME_SPEEDS,kept)?kept:ODDBALLZ_DEFAULT_GAME_SPEED;
 return Object.freeze({
  menu:ODDBALLZ_GAME_SPEED_MENU,
  get speed(){return speed;},
  get period(){return ODDBALLZ_GAME_SPEEDS[speed];},
  state:()=>({paused:false,rate:speed,canPause:false,canResume:false}),
  choose(value){
   if(!Object.hasOwn(ODDBALLZ_GAME_SPEEDS,value))throw RangeError('Unknown Oddballz game speed.');
   if(value===speed)return;speed=value;keepOddballzPreference(storage,ODDBALLZ_GAME_SPEED_KEY,value);
  },
 });
}
