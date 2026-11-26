// Port addition (not an original feature): the FPS / TPS overlay, switched in
// Options > General Settings and off by default. It is a page element over the
// game area, never drawn into a native canvas, so game pixels and display
// hashes are unchanged. Off, nothing is created and no timer runs. On, a timer
// samples counters() ({frames, ticks}) twice a second and updates one text
// node when the displayed rates or note change. FPS is the frame presenter's count of animation frames that showed a
// published frame or a new in-between phase, TPS the native update counter
// (Shell +368), each as a rate over the last second of samples. counters() may
// add note, a short text shown after the rates (the drawing backend while
// General Options' Use GPU drawing is on). The choice is
// kept per browser under its own storage key, like the presented frame rate.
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
export function createBrowserRateOverlay({container,counters,interval=500}){
 const doc=container?.ownerDocument,view=doc?.defaultView;
 if(!view||typeof counters!=='function')throw TypeError('Rate overlay requires a DOM container and counters.');
 let element=null,text=null,timer=0,samples=[];
 const rate=key=>{const a=samples[0],b=samples.at(-1);return b.t>a.t&&Number.isFinite(a[key])&&Number.isFinite(b[key])?String(Math.max(0,Math.round((b[key]-a[key])*1000/(b.t-a.t)))):'–';};
 function sample(){
  const {frames=null,ticks=null,note=''}=counters()??{};
  const t=view.performance.now(),entry=samples.length===3?samples.shift():{};
  entry.t=t;entry.frames=frames;entry.ticks=ticks;samples.push(entry);
  const label=`FPS ${rate('frames')}  TPS ${rate('ticks')}`+(note?`  ${note}`:'');
  if(text.nodeValue!==label)text.nodeValue=label;
 }
 return Object.freeze({
  get shown(){return element!==null;},
  start(){
   if(element)return;element=doc.createElement('div');element.dataset.rateOverlay='true';element.setAttribute('aria-hidden','true');
   Object.assign(element.style,{position:'absolute',top:'50px',right:'6px',zIndex:'15',pointerEvents:'none',padding:'2px 6px',background:'#000a',color:'#fff',font:'12px monospace',whiteSpace:'pre',borderRadius:'3px'});
   text=doc.createTextNode('');element.appendChild(text);container.appendChild(element);samples=[];sample();timer=view.setInterval(sample,interval);
  },
  stop(){if(!element)return;view.clearInterval(timer);timer=0;element.remove();element=null;text=null;samples=[];},
 });
}
