// Port setting (not an original option): presented frames per second, 20, 40 or
// 60, while the simulation stays at 20 updates per second. The player's choice
// is kept per browser under its own storage key, apart from the native option
// storage and .pet files; PETZ_FPS is the default until a choice is made.
import {BROWSER_FRAME_RATES} from './browser-frame-motion.js';

export const BROWSER_FRAME_RATE_KEY='petz-port.frame-rate';
export function createBrowserFrameRateSetting({storage=null,defaultFps=60}={}){
 if(!BROWSER_FRAME_RATES.includes(defaultFps))throw RangeError('Default frame rate must be 20, 40 or 60.');
 let stored=null;try{stored=Number(storage?.getItem(BROWSER_FRAME_RATE_KEY));}catch{}
 let fps=BROWSER_FRAME_RATES.includes(stored)?stored:defaultFps;const listeners=new Set();
 return Object.freeze({
  get fps(){return fps;},
  set(value){
   if(!BROWSER_FRAME_RATES.includes(value))throw RangeError('Frame rate must be 20, 40 or 60.');
   if(value===fps)return;fps=value;
   try{storage?.setItem(BROWSER_FRAME_RATE_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
