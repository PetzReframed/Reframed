// Windows 3.1 and 95 delivered the game's 30 ms timer once per system timer tick.
// Speed changes the interval between complete updates. The machine clock stays real.
import {BROWSER_GAME_SPEED_STEPS} from '../shared/browser-game-speed-slider.js';
import {ODDBALLZ_UPDATE_MS} from './creature.js';
import {keepOddballzPreference} from './storage.js';
export const ODDBALLZ_SYSTEM_TICK_MS=65536e3/1193182;
export const ODDBALLZ_DEFAULT_GAME_SPEED='original',ODDBALLZ_GAME_SPEED_KEY='game-speed';
// Keep the preference names used by existing profiles and backups.
const names=['pause','0.5','original','1.5','double','2.5','triple'];
const rates=Object.fromEntries(names.map((name,i)=>[name,BROWSER_GAME_SPEED_STEPS[i]]));
export const ODDBALLZ_GAME_SPEEDS=Object.freeze({...Object.fromEntries(Object.entries(rates).map(([name,rate])=>[name,ODDBALLZ_SYSTEM_TICK_MS/rate])),timer:ODDBALLZ_UPDATE_MS});
export function createOddballzGameSpeed(storage){
 const kept=storage?.getItem(ODDBALLZ_GAME_SPEED_KEY),listeners=new Set();
 let speed=Object.hasOwn(ODDBALLZ_GAME_SPEEDS,kept)?kept:ODDBALLZ_DEFAULT_GAME_SPEED;
 function choose(value){
  if(typeof value!=='string'||!Object.hasOwn(ODDBALLZ_GAME_SPEEDS,value))throw RangeError('Unknown Oddballz game speed.');
  if(value===speed)return;
  const previous=speed;speed=value;keepOddballzPreference(storage,ODDBALLZ_GAME_SPEED_KEY,value);
  for(const listener of listeners)listener(value,previous);
 }
 return Object.freeze({
  get speed(){return speed;},
  get period(){return ODDBALLZ_GAME_SPEEDS[speed];},
  get rate(){return rates[speed]??ODDBALLZ_SYSTEM_TICK_MS/ODDBALLZ_UPDATE_MS;},
  choose,chooseRate(rate){choose(names[BROWSER_GAME_SPEED_STEPS.indexOf(rate)]);},
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
