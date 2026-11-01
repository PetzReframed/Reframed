// Port addition: browser settings at the foot of Options > General Options
// (dialog 128, procedure 40b0b0). The original window, its controls, pixels and
// procedure are unchanged: the dialog platform (browser-intro-dialog-platform.js
// extension) attaches this panel below the window frame. Presentation FPS
// (frameRate, the Options > Frame Rate keys menu.options.frame_rate and
// command.61020/61040/61060) and the FPS / TPS overlay switch (rateOverlay, key
// menu.options.general_options.fps_overlay) apply at once; OK and Cancel decide
// only the original options. A hidden control is left out, and with both
// hidden the dialog has no extension.
import {createUiAvailability} from './ui-availability.js';
export const BROWSER_FPS_OVERLAY_CONTROL='menu.options.general_options.fps_overlay';
const FPS_CONTROL='menu.options.frame_rate',rateCommand=n=>'command.'+(61000+n);
export function createBrowserGeneralOptionsExtension({uiConfiguration={},frameRate=null,rateOverlay=null}={}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc){
  const rates=[20,40,60].filter(n=>!policy.hidden(rateCommand(n)));
  const fps=frameRate&&!policy.hidden(FPS_CONTROL)&&rates.length>0,overlay=rateOverlay&&!policy.hidden(BROWSER_FPS_OVERLAY_CONTROL);
  if(!fps&&!overlay)return null;
  const node=doc.createElement('div'),group=doc.createElement('fieldset'),legend=doc.createElement('legend');
  node.dataset.portGeneralOptions='true';node.className='nd-window nd-frame3';
  Object.assign(node.style,{position:'absolute',left:'0',right:'0',top:'100%',padding:'4px 8px 8px'});
  Object.assign(group.style,{margin:'0',padding:'2px 8px 6px',minWidth:'0'});
  legend.textContent='Browser settings (apply at once)';group.appendChild(legend);node.appendChild(group);
  const row=(control,text)=>{const label=doc.createElement('label'),span=doc.createElement('span');span.textContent=text;Object.assign(label.style,{display:'flex',alignItems:'center',gap:'6px',margin:'4px 0'});label.appendChild(control);label.appendChild(span);group.appendChild(label);};
  if(fps){
   const select=doc.createElement('select');select.setAttribute('aria-label','Presentation FPS');select.className='nd-edit nd-sunken';Object.assign(select.style,{font:'inherit',height:'21px'}); /*the classic combo box look of the dialog's own controls*/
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
  return node;
 };
}
