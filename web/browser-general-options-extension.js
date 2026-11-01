// Port addition: browser settings at the foot of Options > General Options
// (dialog 128, procedure 40b0b0). The original window, its controls, pixels and
// procedure are unchanged: the dialog platform (browser-intro-dialog-platform.js
// extension) attaches this panel below the window frame. Presentation FPS
// (frameRate, keys menu.options.frame_rate and command.61020/61040/61060, kept
// from the former Options > Frame Rate menu), the FPS / TPS overlay switch
// (rateOverlay, key menu.options.general_options.fps_overlay) and the voice
// command feedback switch (voiceFeedback, key
// menu.options.general_options.voice_feedback, left out with Voice Commands)
// apply at once; OK and Cancel decide only the original options. A hidden
// control is left out, and with all hidden the dialog has no extension.
import {createUiAvailability} from './ui-availability.js';
export const BROWSER_FPS_OVERLAY_CONTROL='menu.options.general_options.fps_overlay';
export const BROWSER_VOICE_FEEDBACK_CONTROL='menu.options.general_options.voice_feedback';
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
export const browserVoiceFeedbackHidden=policy=>[BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.voice_commands','command.61203'].some(key=>policy.hidden(key));
const FPS_CONTROL='menu.options.frame_rate',rateCommand=n=>'command.'+(61000+n);
// Port layout (owner request): dialog 128 without the Studio Mythos logo. The
// logo frame (static 0x405, 180,17 76x60 units) is hidden and moved below the
// client area, where the unchanged WM_PAINT preview (40a910, PaintDIBToDlgItem
// into 0x405) still draws it but nothing shows. Weather Effects (group 0x527
// and Enabled 0x40b) and Day-Night Effects (group 0x528 and radios 0x4f8 to
// 0x4fb) move up 118 units into its place, so Weather Effects starts at y 4 like
// Supply Case and the 5-unit gap between the groups is kept. OK, Cancel and Help,
// the dialog size, every control ID, style and text stay as in the template.
export const BROWSER_GENERAL_OPTIONS_RAISED=Object.freeze([0x527,0x40b,0x528,0x4f8,0x4f9,0x4fa,0x4fb]);
export const BROWSER_GENERAL_OPTIONS_LOGO=0x405;
export function browserGeneralOptionsLayout(template){
 return{...template,controls:template.controls.map(c=>BROWSER_GENERAL_OPTIONS_RAISED.includes(c.id)?{...c,y:c.y-118}:c.id===BROWSER_GENERAL_OPTIONS_LOGO?{...c,y:template.height+8,style:(c.style&~0x10000000)>>>0}:c)};
}
export function createBrowserGeneralOptionsExtension({uiConfiguration={},frameRate=null,rateOverlay=null,voiceFeedback=null}={}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc){
  const rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
  const fps=frameRate&&!policy.hidden(FPS_CONTROL)&&rates.length>0,overlay=rateOverlay&&!policy.hidden(BROWSER_FPS_OVERLAY_CONTROL),feedback=voiceFeedback&&!browserVoiceFeedbackHidden(policy);
  if(!fps&&!overlay&&!feedback)return null;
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
  return node;
 };
}
