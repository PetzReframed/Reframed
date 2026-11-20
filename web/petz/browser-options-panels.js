// Browser-owned settings panels; native General Options remains a separate dialog.
// Presentation FPS is in General Options (browser-general-options-extension.js).
// Each panel is drawn as a classic dialog like General Options
// (browser-classic-dialog-style.js): caption, close button, frame, dialog font,
// group boxes, check boxes, trackbars, combo boxes and push buttons.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {buildBrowserHostPanel} from './browser-host-options.js';
import {BROWSER_SOUND_CHANNELS} from './browser-sound-options.js';
import {browserWheelDelta,trackbarWheelLines} from './browser-trackbar-wheel.js';
import {classicPortPanel,classicPushButton} from '../shared/browser-classic-dialog-style.js';
import {buildBrowserCheatPanel} from './browser-cheat-panel.js';
import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';
import {BROWSER_KEYBIND_ACTIONS,BROWSER_KEYBIND_CODES,BROWSER_KEYBIND_DEFAULTS} from './browser-keybind-settings.js';
export function createBrowserOptionsPanels({container,debug,sound,cheats,hosts,keybinds,i18n=createBrowserI18n(),reset,onError}={}){
 if(!container?.ownerDocument)throw TypeError('Options panels require a DOM container.');
 const {t}=i18n,doc=container.ownerDocument;let active=null,disposed=false,soundWrites=Promise.resolve(),hostWrites=Promise.resolve(),keybindWrites=Promise.resolve();
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return true;if(p.closing)return p.closing;
  const finish=()=>{if(active===p){active=null;p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}return true;};
  const failed=error=>{p.closing=null;p.closeFailed?.();if(active===p)p.error.textContent=String(error.message??error);try{onError?.(error);}catch{}return false;};
  try{const result=p.beforeClose?.();if(result?.then)return p.closing=Promise.resolve(result).then(finish,failed);return finish();}catch(error){return failed(error);}
 }
 function enabled(p){for(const {element,allowed}of p.controls)element.disabled=p.busy||!allowed();p.dialog.setAttribute('aria-busy',String(p.busy));}
 async function run(p,action){if(active!==p||p.busy)return;p.busy=true;p.error.textContent='';enabled(p);try{await action();}catch(error){if(active===p){p.error.textContent=String(error?.message??error);try{onError?.(error);}catch{}}}finally{if(active===p){p.busy=false;enabled(p);}}}
 function button(p,label,action,allowed=()=>true){const b=classicPushButton(doc,label);p.controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled)void run(p,action);});return b;}
 function input(p,label,type,parent=p.body){const line=node('label'),e=node('input');e.type=type;e.style.font='inherit';if(type==='number'){e.className='nd-edit nd-sunken';e.style.height='21px';}e.setAttribute('aria-label',label);Object.assign(line.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});if(type==='checkbox'){line.appendChild(e);line.appendChild(node('span',label));}else{line.appendChild(node('span',label));line.appendChild(e);}p.controls.push({element:e,allowed:()=>true});parent.appendChild(line);return e;}
 function make(kind){
  const previous=doc.activeElement,overlay=node('div'),name=kind==='keybind'?t('keybinds.title'):kind==='debug'?t('debug.title'):kind==='cheat'?(cheats?.i18n??i18n).t('cheats.title'):kind==='hosts'?(i18n?.t('hosts.title')??'Hosts Options'):t('soundOptions.title'),{dialog,body}=classicPortPanel(doc,name,()=>active?.dismiss?active.dismiss():close(),(kind==='cheat'?(cheats?.i18n??i18n):i18n).t('dialog.closeWindow'));overlay.dataset.browserOptions=kind;
  // Centred in the shown game area, below the rows the page cuts off (browser-game-area.js).
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',name);dialog.tabIndex=-1;
  const error=node('p');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  const p={kind,overlay,dialog,body,error,previous,controls:[],busy:false,status:null};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(p.dismiss)p.dismiss();else close();return;}if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.tabIndex!==-1);if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;dialog.focus();return p;
 }
 function footer(p,{cancel=false,keepLabel='Close',cancelLabel='Cancel'}={}){p.body.appendChild(p.error);const row=node('div');Object.assign(row.style,{display:'flex',justifyContent:'flex-end',gap:'6px',marginTop:'10px'});if(cancel){const b=classicPushButton(doc,cancelLabel);b.addEventListener('click',()=>p.dismiss?p.dismiss():close());row.appendChild(b);}const b=classicPushButton(doc,keepLabel);b.addEventListener('click',()=>p.keep?p.keep():close());row.appendChild(b);p.body.appendChild(row);}
 async function open(kind){
  if(disposed)return;if(kind!=='debug'&&kind!=='sound'&&kind!=='cheat'&&kind!=='hosts'&&kind!=='keybind')throw TypeError('Unknown browser options panel.');const closing=close();if((closing?.then?await closing:closing)===false||disposed)return;const p=make(kind);
  if(kind==='sound'){
   let initial=null,initialBackground=false,pending=null,flushing=null,changed=false,backgroundChanged=false,writeError=null;
   const report=error=>{if(active!==p)return;p.error.textContent=String(error?.message??error);try{onError?.(error);}catch{}};
   // One write at a time across panels; rapid input replaces the queued value.
   // Never disable the sliders while a worker applies a preview.
   function queue(value){pending=value;if(flushing)return flushing;writeError=null;
    const previous=soundWrites;flushing=(async()=>{await previous;while(pending){const next=pending;pending=null;await sound.apply(next);}})();
    soundWrites=flushing.catch(()=>{});flushing.then(()=>{flushing=null;},error=>{pending=null;flushing=null;writeError=error;report(error);});return flushing;
   }
   const values=()=>({...Object.fromEntries(Object.entries(sliders).map(([key,{control}])=>[key,Number(control.value)])),muted:fields.muted.checked});
   function preview(){if(active!==p||!p.loaded||p.busy)return;changed=true;p.error.textContent='';void queue(values());}
   function finish(cancel){if(active!==p)return;if(!p.loaded||(!changed&&!backgroundChanged&&!flushing)){close();return;}
    return run(p,async()=>{if(cancel){
      // Publish rollback before yielding so a reopened panel waits for it too.
      const restored=soundWrites.then(async()=>{if(changed)await sound.apply(initial);if(backgroundChanged)sound.backgroundMute.set(initialBackground);});
      soundWrites=restored.catch(()=>{});await restored;
     }else if(flushing)await flushing;else if(writeError)await queue(values());if(active===p)close();});
   }
   p.dismiss=()=>finish(true);p.keep=()=>finish(false);
   const levels=node('fieldset');levels.appendChild(node('legend',t('soundOptions.levels')));p.body.appendChild(levels);const sliders={};
   for(const {key,label}of [{key:'volume',label:t('soundOptions.master')},...BROWSER_SOUND_CHANNELS.map(channel=>({...channel,label:t('soundOptions.channel.'+channel.id)}))]){
    const control=input(p,label,'range',levels),level=node('output');control.min='0';control.max='100';control.step='1';control.style.width='100%';
    Object.assign(control.parentElement.style,{display:'grid',gridTemplateColumns:'minmax(0, 1.2fr) minmax(0, 1fr) 40px'});Object.assign(level.style,{textAlign:'right',fontVariantNumeric:'tabular-nums'});
    control.parentElement.appendChild(level);control.addEventListener('input',()=>{level.textContent=t('soundOptions.percent',{value:control.value});preview();});sliders[key]={control,level};
    // The wheel over a slider moves it as a trackbar does (browser-trackbar-wheel.js): one step a notch, shown like an arrow key's.
    const wheel={wheel:0};control.addEventListener('wheel',e=>{if(control.disabled)return;e.preventDefault();const lines=trackbarWheelLines(wheel,browserWheelDelta(e)),value=Math.max(0,Math.min(100,Number(control.value)+lines));if(String(value)===control.value)return;control.value=String(value);level.textContent=t('soundOptions.percent',{value:control.value});preview();},{passive:false});
   }
   // Original Sound Effects flags are not edited by this panel.
   const fields={muted:input(p,t('soundOptions.mute'),'checkbox')},background=sound.backgroundMute?input(p,t('soundOptions.backgroundMute'),'checkbox'):null;
   fields.muted.addEventListener('change',preview);
   if(background){p.controls.find(c=>c.element===background).allowed=()=>p.loaded&&sound.backgroundMute.allowed();
    background.addEventListener('change',()=>{if(active!==p||background.disabled||!p.loaded||p.busy)return;try{sound.backgroundMute.set(background.checked);backgroundChanged=true;}catch(error){report(error);}});
   }
   for(const {control}of Object.values(sliders))p.controls.find(c=>c.element===control).allowed=()=>Boolean(p.loaded);
   p.controls.find(c=>c.element===fields.muted).allowed=()=>Boolean(p.loaded);
   footer(p,{cancel:true,keepLabel:t('soundOptions.close'),cancelLabel:t('soundOptions.cancel')});
   await run(p,async()=>{await soundWrites;const value=await sound.snapshot();if(active!==p)return;
    for(const[key,{control,level}]of Object.entries(sliders)){control.value=String(value[key]);level.textContent=t('soundOptions.percent',{value:value[key]});}fields.muted.checked=Boolean(value.muted);
    initial=values();if(background){initialBackground=sound.backgroundMute.enabled();background.checked=initialBackground;}p.loaded=true;
   });
  }else if(kind==='keybind'){
   let initial=null,values=null,restoring=null;const fields={};
   const label=code=>/^Key[A-Z]$/.test(code)?code.slice(3):/^Digit[0-9]$/.test(code)?code.slice(5):t('keybinds.key.'+code);
   p.body.appendChild(node('p',t('keybinds.note')));
   const group=node('fieldset');group.appendChild(node('legend',t('keybinds.controls')));p.body.appendChild(group);
   const show=()=>{if(values)for(const {id}of BROWSER_KEYBIND_ACTIONS)fields[id].value=values[id]??'';};
   const apply=async next=>{const task=keybindWrites.then(()=>keybinds.apply(next));keybindWrites=task.catch(()=>{});try{values=await task;}finally{if(active===p)show();}};
   for(const {id}of BROWSER_KEYBIND_ACTIONS){
    const line=node('label'),select=node('select');line.appendChild(node('span',t('keybinds.action.'+id)));select.className='nd-combo';select.setAttribute('aria-label',t('keybinds.action.'+id));
    Object.assign(line.style,{display:'grid',gridTemplateColumns:'minmax(0, 1fr) minmax(100px, 1fr)',gap:'8px',alignItems:'center',margin:'6px 0'});select.style.width='100%';
    for(const code of[null,...BROWSER_KEYBIND_CODES]){const option=node('option',code===null?t('keybinds.unassigned'):label(code));option.value=code??'';select.appendChild(option);}
    fields[id]=select;line.appendChild(select);group.appendChild(line);p.controls.push({element:select,allowed:()=>initial!==null&&!restoring});
    select.addEventListener('change',()=>{if(select.disabled||!values)return;const code=select.value||null;
     if(code&&BROWSER_KEYBIND_ACTIONS.some(a=>a.id!==id&&values[a.id]===code)){p.error.textContent=t('keybinds.conflict',{key:label(code)});show();return;}
     void run(p,()=>apply({...values,[id]:code}));
    });
   }
   p.body.appendChild(button(p,t('keybinds.reset'),()=>apply({...BROWSER_KEYBIND_DEFAULTS}),()=>initial!==null&&!restoring));
   p.beforeClose=()=>restoring??keybindWrites;
   p.dismiss=()=>{
    if(!initial)return close();if(restoring)return restoring;
    // Cancel must queue its rollback even while a worker preview is pending.
    restoring=apply(initial);p.busy=true;enabled(p);
    return restoring.then(()=>close(),error=>{restoring=null;if(active===p){p.busy=false;p.error.textContent=String(error?.message??error);enabled(p);try{onError?.(error);}catch{}}});
   };
   p.keep=()=>{if(!p.busy&&!restoring)void close();};
   footer(p,{cancel:true,keepLabel:t('keybinds.close'),cancelLabel:t('keybinds.cancel')});
   await run(p,async()=>{await keybindWrites;const value=await keybinds.snapshot();if(active!==p)return;initial={...value};values={...value};show();});
  }else if(kind==='hosts'){
   const service={rooms:hosts.rooms,control:hosts.control,flush:()=>hostWrites,snapshot:async()=>{await hostWrites;return hosts.snapshot();},apply:value=>{const task=hostWrites.then(()=>hosts.apply(value));hostWrites=task.catch(()=>{});return task;}};
   const loading=buildBrowserHostPanel(p,{node,hosts:service,close,isActive:()=>active===p,i18n});footer(p,{cancel:true,keepLabel:i18n?.t('hosts.ok')??'OK',cancelLabel:i18n?.t('hosts.cancel')??'Cancel'});await loading;
  }else if(kind==='cheat'){
   await buildBrowserCheatPanel(p,{node,button,input,run,enabled,footer,isActive:()=>active===p,cheats,i18n:cheats.i18n??i18n});
  }else{
   const summary=node('p'),actions=node('div'),diagnostics=node('textarea');Object.assign(actions.style,{display:'flex',flexWrap:'wrap',gap:'6px'});diagnostics.readOnly=true;diagnostics.className='nd-edit nd-sunken nd-scroll';diagnostics.setAttribute('aria-label',t('debug.diagnostics'));Object.assign(diagnostics.style,{boxSizing:'border-box',width:'100%',height:'170px',marginTop:'10px',font:'12px monospace'});p.body.appendChild(summary);p.body.appendChild(actions);
   const refresh=async()=>{const state=await debug.status(),text=await debug.diagnosticsText();if(active!==p)return;p.status=state;const label=t(state.ready?(state.running?'debug.running':'debug.paused'):'debug.notReady');summary.textContent=state.runtime?.tick===undefined?label:t('debug.stateTick',{state:label,tick:state.runtime.tick});diagnostics.value=String(text);};
   for(const [label,method,gate]of [['debug.pause','pause','canPause'],['debug.resume','resume','canResume'],['debug.step','step','canStep']])actions.appendChild(button(p,t(label),async()=>{await debug[method]();if(active===p)await refresh();},()=>Boolean(p.status?.[gate])));
   actions.appendChild(button(p,t('debug.refresh'),refresh));
   if(typeof debug.testCrash==='function')actions.appendChild(button(p,i18n?.t('debug.testCrash')??'Test crash report',()=>debug.testCrash(),()=>debug.canTestCrash?.()!==false));
   actions.appendChild(button(p,t('debug.copy'),async()=>{const text=String(await debug.diagnosticsText());if(active!==p)return;diagnostics.value=text;try{const clipboard=doc.defaultView?.navigator?.clipboard;if(!clipboard?.writeText)throw Error('Clipboard unavailable');await clipboard.writeText(text);if(active===p)summary.textContent=t('debug.copied');}catch{if(active!==p)return;diagnostics.focus();diagnostics.select();summary.textContent=t('debug.selected');}}));
   // Shows or hides the page's touch bar whatever the device reports, until the page is reloaded.
   if(debug.touchControls){const touch=input(p,i18n?.t('debug.touchControls')??'Show phone controls','checkbox');touch.checked=debug.touchControls.shown();touch.addEventListener('change',()=>{if(active===p&&!touch.disabled)debug.touchControls.set(touch.checked);});}
   p.body.appendChild(diagnostics);
   const resetLabel=node('label',t('debug.resetLabel')),scope=node('select');scope.setAttribute('aria-label',t('debug.resetScope'));scope.className='nd-combo';scope.style.maxWidth='100%';
   for(const [value,text]of [['',t('debug.resetChoose')],['rooms',t('debug.resetRooms')],['all',t('debug.resetAll')]]){const option=node('option',text);option.value=value;scope.appendChild(option);}scope.value='';resetLabel.appendChild(scope);p.body.appendChild(resetLabel);p.controls.push({element:scope,allowed:()=>true});scope.addEventListener('change',()=>enabled(p));
   p.body.appendChild(button(p,t('debug.reset'),async()=>{await reset(scope.value);if(active===p)await refresh();},()=>['rooms','all'].includes(scope.value)));footer(p,{keepLabel:t('debug.close')});await run(p,refresh);
  }
 }
 return{open,close,dispose(){close();disposed=true;}};
}
