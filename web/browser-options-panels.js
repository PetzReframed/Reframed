// Browser-owned settings panels; native General Options remains a separate dialog.
// Presentation FPS is in General Options (browser-general-options-extension.js).
// Each panel is drawn as a classic dialog like General Options
// (browser-classic-dialog-style.js): caption, close button, frame, dialog font,
// group boxes, check boxes, trackbars, combo boxes and push buttons.
import {BROWSER_SOUND_CHANNELS} from './browser-sound-options.js';
import {browserWheelDelta,trackbarWheelLines} from './browser-trackbar-wheel.js';
import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
import {buildBrowserCheatPanel} from './browser-cheat-panel.js';
export function createBrowserOptionsPanels({container,debug,sound,cheats,reset,onError}={}){
 if(!container?.ownerDocument)throw TypeError('Options panels require a DOM container.');
 const doc=container.ownerDocument;let active=null,disposed=false;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return;active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}
 function enabled(p){for(const {element,allowed}of p.controls)element.disabled=p.busy||!allowed();p.dialog.setAttribute('aria-busy',String(p.busy));}
 async function run(p,action){if(active!==p||p.busy)return;p.busy=true;p.error.textContent='';enabled(p);try{await action();}catch(error){if(active===p){p.error.textContent=String(error?.message??error);try{onError?.(error);}catch{}}}finally{if(active===p){p.busy=false;enabled(p);}}}
 function button(p,label,action,allowed=()=>true){const b=classicPushButton(doc,label);p.controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled)void run(p,action);});return b;}
 function input(p,label,type,parent=p.body){const line=node('label'),e=node('input');e.type=type;e.style.font='inherit';if(type==='number'){e.className='nd-edit nd-sunken';e.style.height='21px';}e.setAttribute('aria-label',label);Object.assign(line.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});if(type==='checkbox'){line.appendChild(e);line.appendChild(node('span',label));}else{line.appendChild(node('span',label));line.appendChild(e);}p.controls.push({element:e,allowed:()=>true});parent.appendChild(line);return e;}
 function make(kind){
  const previous=doc.activeElement,overlay=node('div'),name=kind==='debug'?'Debug Options':kind==='cheat'?'Cheat Options':'Sound Options',{dialog,body}=classicPortPanel(doc,name,close);overlay.dataset.browserOptions=kind;
  Object.assign(overlay.style,{position:'absolute',inset:'0',zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',name);dialog.tabIndex=-1;
  const error=node('p');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  const p={kind,overlay,dialog,body,error,previous,controls:[],busy:false,status:null};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.tabIndex!==-1);if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;dialog.focus();return p;
 }
 function footer(p,{cancel=false}={}){p.body.appendChild(p.error);const row=node('div');Object.assign(row.style,{display:'flex',justifyContent:'flex-end',gap:'6px',marginTop:'10px'});if(cancel){const b=classicPushButton(doc,'Cancel');b.addEventListener('click',close);row.appendChild(b);}const b=classicPushButton(doc,'Close');b.addEventListener('click',close);row.appendChild(b);p.body.appendChild(row);}
 async function open(kind){
  if(disposed)return;if(kind!=='debug'&&kind!=='sound'&&kind!=='cheat')throw TypeError('Unknown browser options panel.');close();const p=make(kind);
  if(kind==='sound'){
   const levels=node('fieldset');levels.appendChild(node('legend','Volume levels'));p.body.appendChild(levels);const sliders={};
   for(const {key,label}of [{key:'volume',label:'Master volume'},...BROWSER_SOUND_CHANNELS]){
    const control=input(p,label,'range',levels),level=node('output');control.min='0';control.max='100';control.step='1';control.style.width='100%';
    Object.assign(control.parentElement.style,{display:'grid',gridTemplateColumns:'minmax(0, 1.2fr) minmax(0, 1fr) 40px'});Object.assign(level.style,{textAlign:'right',fontVariantNumeric:'tabular-nums'});
    control.parentElement.appendChild(level);control.addEventListener('input',()=>{level.textContent=`${control.value}%`;});sliders[key]={control,level};
    // The wheel over a slider moves it as a trackbar does (browser-trackbar-wheel.js): one step a notch, shown like an arrow key's.
    const wheel={wheel:0};control.addEventListener('wheel',e=>{if(control.disabled)return;e.preventDefault();const lines=trackbarWheelLines(wheel,browserWheelDelta(e)),value=Math.max(0,Math.min(100,Number(control.value)+lines));if(String(value)===control.value)return;control.value=String(value);level.textContent=`${control.value}%`;},{passive:false});
   }
   // The original Sound Effects options (ShlGlobals +3ec/+3ed/+3ee) are not shown
   // (owner decision): their stored values stay as they are, and General Options'
   // hidden boxes write them back unchanged. Port addition in their place:
   // "Mute when the game is in the background" (browser-sound-options.js
   // createBrowserBackgroundMute), applied with Apply like the rest of the panel.
   const fields={muted:input(p,'Mute','checkbox')},background=sound.backgroundMute?input(p,'Mute when the game is in the background','checkbox'):null;
   if(background)p.controls.find(c=>c.element===background).allowed=()=>sound.backgroundMute.allowed();
   const show=value=>{if(active!==p)return;p.loaded=true;for(const[key,{control,level}]of Object.entries(sliders)){control.value=String(value[key]);level.textContent=`${value[key]}%`;}for(const [key,e]of Object.entries(fields))e.checked=Boolean(value[key]);if(background)background.checked=sound.backgroundMute.enabled();};
   p.body.appendChild(button(p,'Apply',async()=>{const value=Object.fromEntries(Object.entries(sliders).map(([key,{control}])=>[key,Number(control.value)]));for(const [key,e]of Object.entries(fields))value[key]=e.checked;if(background&&sound.backgroundMute.allowed())sound.backgroundMute.set(background.checked);const result=await sound.apply(value);if(active===p)show(result??await sound.snapshot());},()=>Boolean(p.loaded)));footer(p,{cancel:true});
   await run(p,async()=>show(await sound.snapshot()));
  }else if(kind==='cheat'){
   await buildBrowserCheatPanel(p,{node,button,input,run,enabled,footer,isActive:()=>active===p,cheats});
  }else{
   const summary=node('p'),actions=node('div'),diagnostics=node('textarea');Object.assign(actions.style,{display:'flex',flexWrap:'wrap',gap:'6px'});diagnostics.readOnly=true;diagnostics.className='nd-edit nd-sunken nd-scroll';diagnostics.setAttribute('aria-label','Diagnostics');Object.assign(diagnostics.style,{boxSizing:'border-box',width:'100%',height:'170px',marginTop:'10px',font:'12px monospace'});p.body.appendChild(summary);p.body.appendChild(actions);
   const refresh=async()=>{const state=await debug.status(),text=await debug.diagnosticsText();if(active!==p)return;p.status=state;summary.textContent=state.ready?(state.running?'Running':'Paused'):'Not ready';if(state.runtime?.tick!==undefined)summary.textContent+=` — tick ${state.runtime.tick}`;diagnostics.value=String(text);};
   for(const [label,method,gate]of [['Pause','pause','canPause'],['Resume','resume','canResume'],['Step one tick','step','canStep']])actions.appendChild(button(p,label,async()=>{await debug[method]();if(active===p)await refresh();},()=>Boolean(p.status?.[gate])));
   actions.appendChild(button(p,'Refresh diagnostics',refresh));
   actions.appendChild(button(p,'Copy diagnostics',async()=>{const text=String(await debug.diagnosticsText());if(active!==p)return;diagnostics.value=text;try{const clipboard=doc.defaultView?.navigator?.clipboard;if(!clipboard?.writeText)throw Error('Clipboard unavailable');await clipboard.writeText(text);if(active===p)summary.textContent='Diagnostics copied.';}catch{if(active!==p)return;diagnostics.focus();diagnostics.select();summary.textContent='Diagnostics selected. Press Ctrl+C to copy.';}}));
   p.body.appendChild(diagnostics);
   const resetLabel=node('label','Reset game '),scope=node('select');scope.setAttribute('aria-label','Reset scope');scope.className='nd-combo';scope.style.maxWidth='100%';
   for(const [value,text]of [['','Choose what to reset'],['rooms','Reset rooms and settings; keep adopted pets'],['all','Reset rooms and settings; delete all saved and imported pets']]){const option=node('option',text);option.value=value;scope.appendChild(option);}scope.value='';resetLabel.appendChild(scope);p.body.appendChild(resetLabel);p.controls.push({element:scope,allowed:()=>true});scope.addEventListener('change',()=>enabled(p));
   p.body.appendChild(button(p,'Reset game',async()=>{await reset(scope.value);if(active===p)await refresh();},()=>['rooms','all'].includes(scope.value)));footer(p);await run(p,refresh);
  }
 }
 return{open,close,dispose(){close();disposed=true;}};
}
