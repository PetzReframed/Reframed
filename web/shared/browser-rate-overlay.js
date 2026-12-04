// Port addition (not an original feature): the FPS / TPS overlay of both games, switched in Options > General Options
// and off by default. The readout sits in the main window's menu bar beside the file and fullscreen actions. Off,
// nothing is created and no timer runs. On, a timer
// samples counters() ({frames, ticks}) twice a second and updates one text
// node when the displayed rates or note change. FPS is the count of frames the game presented, TPS of its updates,
// each as a rate over the last second of samples: in Petz 5 the frame presenter's animation frames that showed a
// published frame or a new in-between phase and the native update counter (Shell +368), in Oddballz the pictures the
// playpen put on its canvas and its updates (oddballz/app.js mountOddballzPlaypen). counters() may
// add note, a short text shown after the rates (Petz 5's drawing backend while
// General Options' Use GPU drawing is on). The choice is
// kept per browser under its own storage key, like the presented frame rate (Oddballz's through its own preferences).
// The readout's words are the page catalog's (overlay.rates, and overlay.ratesNote with a note); without the page's
// i18n, the English catalog's.
import {createBrowserI18n} from './browser-i18n.js';
export const BROWSER_RATE_OVERLAY_KEY='petz-port.fps-overlay';
export function createBrowserRateOverlaySetting({storage=null}={}){
 let enabled=false;try{enabled=storage?.getItem(BROWSER_RATE_OVERLAY_KEY)==='true';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_RATE_OVERLAY_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
export function createBrowserRateOverlay({container,counters,menuBar=()=>container,interval=500,i18n=createBrowserI18n()}){
 const doc=container?.ownerDocument,view=doc?.defaultView;
 if(!view||typeof counters!=='function')throw TypeError('Rate overlay requires a DOM container and counters.');
 let element=null,text=null,timer=0,samples=[],mountedBar=null;
 const rate=key=>{const a=samples[0],b=samples.at(-1);return b.t>a.t&&Number.isFinite(a[key])&&Number.isFinite(b[key])?String(Math.max(0,Math.round((b[key]-a[key])*1000/(b.t-a.t)))):'–';};
 function sample(){
  const bar=menuBar();
  if(bar!==mountedBar){
   if(bar){
    const firstAction=bar.querySelector?.(':scope > [data-port-command]');
    if(firstAction)bar.insertBefore(element,firstAction);else bar.appendChild(element);
   }else element.remove();
   mountedBar=bar;
  }
  const {frames=null,ticks=null,note=''}=counters()??{};
  const t=view.performance.now(),entry=samples.length===3?samples.shift():{};
  entry.t=t;entry.frames=frames;entry.ticks=ticks;samples.push(entry);
  const rates=i18n.t('overlay.rates',{fps:rate('frames'),tps:rate('ticks')}),label=note?i18n.t('overlay.ratesNote',{rates,note}):rates;
  if(text.nodeValue!==label)text.nodeValue=label;
 }
 return Object.freeze({
  get shown(){return element!==null;},
  start(){
   if(element)return;element=doc.createElement('span');element.dataset.rateOverlay='true';element.setAttribute('aria-hidden','true');
   Object.assign(element.style,{alignSelf:'center',marginLeft:'auto',minWidth:'0',overflow:'hidden',textOverflow:'ellipsis',pointerEvents:'none',color:'inherit',font:'inherit',fontVariantNumeric:'tabular-nums',whiteSpace:'pre'});
   text=doc.createTextNode('');element.appendChild(text);samples=[];sample();timer=view.setInterval(sample,interval);
  },
  stop(){if(!element)return;view.clearInterval(timer);timer=0;element.remove();element=null;text=null;mountedBar=null;samples=[];},
 });
}
