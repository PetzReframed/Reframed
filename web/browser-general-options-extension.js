// Port addition: browser settings at the foot of Options > General Options
// (dialog 128, procedure 40b0b0). The original window, its controls, pixels and
// procedure are unchanged: the dialog platform (browser-intro-dialog-platform.js
// extension) attaches this panel below the window frame. Presentation FPS
// (frameRate, keys menu.options.frame_rate and command.61020/61040/61060, kept
// from the former Options > Frame Rate menu), the FPS / TPS overlay switch
// (rateOverlay, key menu.options.general_options.fps_overlay) and the voice
// command feedback switch (voiceFeedback, key
// menu.options.general_options.voice_feedback, left out with Voice Commands)
// apply at once; OK and Cancel decide only the original options. The fast
// weather switch (weatherFast, key menu.options.general_options.weather_fast,
// "Fast weather (port)", on by default; native-weather-dormancy.js) applies at
// once as well; the pigs and bunnies switch (pigsBunnies, key
// menu.options.general_options.pigs_bunnies) applies on reload. A hidden control
// is left out, and with all hidden the dialog has no extension.
import {createUiAvailability} from './ui-availability.js';
export const BROWSER_FPS_OVERLAY_CONTROL='menu.options.general_options.fps_overlay';
export const BROWSER_VOICE_FEEDBACK_CONTROL='menu.options.general_options.voice_feedback';
export const BROWSER_WEATHER_FAST_CONTROL='menu.options.general_options.weather_fast';
// Voice commands' "Heard: ..." line (browser-voice-feedback.js), on by default:
// kept per browser under its own storage key, like the FPS / TPS overlay. It is
// here, not in the voice modules, so the page and worker read it without
// loading them.
export const BROWSER_VOICE_FEEDBACK_KEY='petz-port.voice-feedback';
export function createBrowserVoiceFeedbackSetting({storage=null}={}){
 let enabled=true;try{enabled=storage?.getItem(BROWSER_VOICE_FEEDBACK_KEY)!=='false';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_VOICE_FEEDBACK_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// Fast weather (port addition, owner-approved deviation; on by default): idle
// weather particles skip the per-sprite passes that change nothing for them
// (native-weather-dormancy.js); off runs the original path. Kept per browser
// under its own key; the page and the worker read it without the game modules.
export const BROWSER_WEATHER_FAST_KEY='petz-port.weather-fast';
export function createBrowserWeatherFastSetting({storage=null}={}){
 let enabled=true;try{enabled=storage?.getItem(BROWSER_WEATHER_FAST_KEY)!=='false';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_WEATHER_FAST_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// Adoptable pigs and bunnies (port addition, owner-approved deviation; on by
// default from PETZ_PIGS_BUNNIES): Pick a Pet lists Pig and Bunny, they arrive
// able to breed and same-breed pairs can mate (native-pigs-bunnies.js). It is
// read when the game loads (the breed catalog 4bbb70 is built at startup), so a
// change applies on reload. Kept per browser; without a stored choice the
// deployment default (fallback) applies.
export const BROWSER_PIGS_BUNNIES_CONTROL='menu.options.general_options.pigs_bunnies';
export const BROWSER_PIGS_BUNNIES_KEY='petz-port.pigs-bunnies';
export function createBrowserPigsBunniesSetting({storage=null,fallback=true}={}){
 let enabled=fallback!==false;try{const stored=storage?.getItem(BROWSER_PIGS_BUNNIES_KEY);if(stored==='true'||stored==='false')enabled=stored==='true';}catch{}
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   try{storage?.setItem(BROWSER_PIGS_BUNNIES_KEY,String(value));}catch{}
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
export const browserVoiceFeedbackHidden=policy=>[BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.voice_commands','command.61203'].some(key=>policy.hidden(key));
const FPS_CONTROL='menu.options.frame_rate',rateCommand=n=>'command.'+(61000+n);
// Port layout (owner requests): dialog 128 without the Studio Mythos logo and
// without the Sound Effects group (the volumes and Mute in Sound Options cover it).
// - The logo frame (static 0x405, 180,17 76x60 units) is hidden and moved below
//   the client area, where the unchanged WM_PAINT preview (40a910,
//   PaintDIBToDlgItem into 0x405) still draws it but nothing shows.
// - Weather Effects (group 0x527, Enabled 0x40b) and Day-Night Effects (group
//   0x528, radios 0x4f8 to 0x4fb) move up 118 units into its place: Weather
//   Effects starts at y 4 like Supply Case, with the original 5-unit gap.
// - The Sound Effects group and its check boxes 0x3f8, 0x401 and 0x403 are hidden
//   but kept: WM_INITDIALOG still sets them from ShlGlobals +3ec/+3ed/+3ee and OK
//   writes them back unchanged, so the stored values never change here.
// - Camera Options, Startup and Warnings and Confirmations (with their controls)
//   move up 56 units into its place, keeping the 4-unit gap between groups; OK,
//   Cancel and Help move up 56 units too, so Help still ends level with the last
//   group, and the dialog is 56 units shorter (225 units).
// Every control ID, style bit other than WS_VISIBLE, and text is unchanged.
export const BROWSER_GENERAL_OPTIONS_RAISED=Object.freeze([0x527,0x40b,0x528,0x4f8,0x4f9,0x4fa,0x4fb]);
export const BROWSER_GENERAL_OPTIONS_LOGO=0x405;
export const BROWSER_GENERAL_OPTIONS_SOUND=Object.freeze([0x3f8,0x401,0x403]);
const LOWER_LEFT=Object.freeze([0x3fa,0x402,0x3ff,0x400,0x473,1,2,9]),LOWER_LEFT_TEXT=Object.freeze(['Camera Options','Startup','Warnings and Confirmations','Turn All Warnings && Confirmations On']);
export function browserGeneralOptionsLayout(template){
 const height=template.height-56,unnamed=c=>c.id===0xffff,hide=c=>({...c,style:(c.style&~0x10000000)>>>0});
 return{...template,height,controls:template.controls.map(c=>{
  if(BROWSER_GENERAL_OPTIONS_RAISED.includes(c.id))return{...c,y:c.y-118};
  if(c.id===BROWSER_GENERAL_OPTIONS_LOGO)return{...hide(c),y:height+8};
  if(BROWSER_GENERAL_OPTIONS_SOUND.includes(c.id)||unnamed(c)&&c.title==='Sound Effects')return hide(c);
  if(LOWER_LEFT.includes(c.id)||unnamed(c)&&LOWER_LEFT_TEXT.includes(c.title))return{...c,y:c.y-56};
  return c;
 })};
}
export function createBrowserGeneralOptionsExtension({uiConfiguration={},frameRate=null,rateOverlay=null,voiceFeedback=null,weatherFast=null,pigsBunnies=null}={}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc){
  const rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
  const fps=frameRate&&!policy.hidden(FPS_CONTROL)&&rates.length>0,overlay=rateOverlay&&!policy.hidden(BROWSER_FPS_OVERLAY_CONTROL),feedback=voiceFeedback&&!browserVoiceFeedbackHidden(policy),weather=weatherFast&&!policy.hidden(BROWSER_WEATHER_FAST_CONTROL),pigs=pigsBunnies&&!policy.hidden(BROWSER_PIGS_BUNNIES_CONTROL);
  if(!fps&&!overlay&&!feedback&&!weather&&!pigs)return null;
  const node=doc.createElement('div'),group=doc.createElement('fieldset'),legend=doc.createElement('legend');
  node.dataset.portGeneralOptions='true';node.className='nd-window nd-frame3';
  Object.assign(node.style,{position:'absolute',left:'0',right:'0',top:'100%',padding:'4px 8px 8px'});
  Object.assign(group.style,{margin:'0',padding:'2px 8px 6px',minWidth:'0'});
  legend.textContent='Browser settings (apply at once)';group.appendChild(legend);node.appendChild(group);
  const row=(control,text)=>{const label=doc.createElement('label'),span=doc.createElement('span');span.textContent=text;Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px',margin:'4px 0'});label.appendChild(control);label.appendChild(span);group.appendChild(label);};
  if(fps){
   const select=doc.createElement('select');select.setAttribute('aria-label','Presentation FPS');select.className='nd-combo'; /*the classic combo box look, as in the port's other settings panels*/
   for(const n of rates){const option=doc.createElement('option');option.value=String(n);option.textContent=n===20?'20 (Original)':String(n);option.disabled=!policy.allowed(rateCommand(n));select.appendChild(option);}
   select.value=String(frameRate.fps);select.disabled=!policy.allowed(FPS_CONTROL);
   select.addEventListener('change',()=>{const n=Number(select.value);if(policy.allowed(FPS_CONTROL)&&policy.allowed(rateCommand(n)))frameRate.set(n);select.value=String(frameRate.fps);});
   row(select,'Presentation FPS');
  }
  if(overlay){
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label','Show FPS / TPS overlay');box.checked=rateOverlay.enabled;box.disabled=!policy.allowed(BROWSER_FPS_OVERLAY_CONTROL);
   box.addEventListener('change',()=>{if(policy.allowed(BROWSER_FPS_OVERLAY_CONTROL))rateOverlay.set(box.checked);box.checked=rateOverlay.enabled;});
   row(box,'Show FPS / TPS overlay');
  }
  if(feedback){
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label','Show voice command feedback');box.checked=voiceFeedback.enabled;box.disabled=!policy.allowed(BROWSER_VOICE_FEEDBACK_CONTROL);
   box.addEventListener('change',()=>{if(policy.allowed(BROWSER_VOICE_FEEDBACK_CONTROL))voiceFeedback.set(box.checked);box.checked=voiceFeedback.enabled;});
   row(box,'Show voice command feedback');
  }
  if(weather){
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label','Fast weather (port)');box.checked=weatherFast.enabled;box.disabled=!policy.allowed(BROWSER_WEATHER_FAST_CONTROL);
   box.addEventListener('change',()=>{if(policy.allowed(BROWSER_WEATHER_FAST_CONTROL))weatherFast.set(box.checked);box.checked=weatherFast.enabled;});
   row(box,'Fast weather (port)');
  }
  if(pigs){
   const box=doc.createElement('input');box.type='checkbox';box.setAttribute('aria-label','Adoptable pigs and bunnies (port, on reload)');box.checked=pigsBunnies.enabled;box.disabled=!policy.allowed(BROWSER_PIGS_BUNNIES_CONTROL);
   box.addEventListener('change',()=>{if(policy.allowed(BROWSER_PIGS_BUNNIES_CONTROL))pigsBunnies.set(box.checked);box.checked=pigsBunnies.enabled;});
   row(box,'Adoptable pigs and bunnies (port, on reload)');
  }
  return node;
 };
}
