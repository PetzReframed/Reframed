// Browser-owned settings panels, shared by both games: the panel window with its modal overlay, focus, Escape, Tab,
// busy state, error line and buttons, and the Sound Options panel. A game's own panels are given as builders
// (Petz 5: petz/browser-options-panels.js adds Keybind, Hosts, Cheat and Debug Options; Oddballz has Sound Options alone).
// Each panel is drawn as a classic dialog like General Options
// (browser-classic-dialog-style.js): caption, close button, frame, dialog font,
// group boxes, check boxes, trackbars, combo boxes and push buttons.
// sound: {snapshot(), apply(values), backgroundMute?, checks?} with soundChannels, the game's categories ({id, key}; the
// row's text is soundOptions.channel.<id>, or the channel's own labelKey). checks: a game's own check boxes after the
// background mute, each {labelKey, enabled(), set(value)}: set at once as the background mute is, put back by Cancel
// (Oddballz: "Mute Oddballz in their eggs"; Petz 5 has none).
// panels: {kind: {title(), closeLabel?(), build(panel, tools)}}; tools are this module's node, button, input, run,
// enabled, footer, close and isActive.
// Leaving a panel (X and Escape keep changes): the caption's X and Escape run the panel's keep, where it has one
// (Sound, Keybind); only its Cancel button puts back what was changed (the panel's dismiss).
// A panel without a keep just closes: Debug and Cheat have nothing to put back, and Hosts, Behavior and Online Options
// apply each change at once (browserLatestWrites below), so they have no OK and their footer's Close only closes, as
// their caption's X and Escape do (footer(p, {closeLabel})). Sound and Keybind have Cancel alone; Debug and Cheat
// have neither, and their caption's X is their only Close. A footer without a button adds no row.
// help(page, dialog): a game's Help, given by its page (Petz 5: the help viewer's page of that name,
// browser-help-viewer.js page); footer(p, {help: page}) adds a Help button that opens that page above the panel, last
// in the footer's row. No window gets a row for Help alone: a panel whose footer has no other button gives its own
// last row of buttons (footer(p, {help, row}), a flex row such as Refresh's), which footer puts after the error
// line, with Help at its right end. A game that gives no help (Oddballz) gets no Help button.
// footer(p, {start}) puts a panel's own control (an element holding, for example, a check box made with input()) at the
// row's left end, apart from the buttons (Online Options' Disable online check box).
// The footer's row (or the panel's own last row) is the body's last element and is marked as the window's footer:
// when the size grip makes the window taller, it stays at the window's bottom (browser-window-resize.js).
import {createBrowserI18n} from './browser-i18n.js';
import {soundLevelRow} from './browser-trackbar-wheel.js';
import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {browserWindowOffset} from './browser-window-resize.js';
// The writes of a window that applies each change at once: one at a time, in order. A change made while a write is
// under way waits for it, taking the place of a change that already waits: each value is the window's whole state, so
// quick changes (a list ticked and unticked many times) cost at most one write more, and the last one is what stays.
// send(value) makes a write; write(value) answers what the write that carried the value answers; flush() answers once
// no write is left, and never fails.
export function browserLatestWrites(send){
 let last=Promise.resolve(),waiting=null;
 return Object.freeze({
  write(value){if(waiting){waiting.value=value;return waiting.task;}const next={value};waiting=next;next.task=last.then(()=>{waiting=null;return send(next.value);});last=next.task.catch(()=>{});return next.task;},
  flush:()=>last,
 });
}
export function createBrowserOptionsPanels({container,sound,soundChannels=[],panels={},i18n=createBrowserI18n(),onError,help=null}={}){
 if(!container?.ownerDocument)throw TypeError('Options panels require a DOM container.');
 const {t}=i18n,doc=container.ownerDocument;let active=null,disposed=false,soundWrites=Promise.resolve();
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(){const p=active;if(!p)return true;if(p.closing)return p.closing;
  const finish=()=>{if(active===p){active=null;p.stopFitting?.();p.unsubscribe?.();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();}return true;};
  const failed=error=>{p.closing=null;p.closeFailed?.();if(active===p)p.error.textContent=String(error.message??error);try{onError?.(error);}catch{}return false;};
  try{const result=p.beforeClose?.();if(result?.then)return p.closing=Promise.resolve(result).then(finish,failed);return finish();}catch(error){return failed(error);}
 }
 function enabled(p){for(const {element,allowed}of p.controls)element.disabled=p.busy||!allowed();p.dialog.setAttribute('aria-busy',String(p.busy));}
 async function run(p,action){if(active!==p||p.busy)return;p.busy=true;p.error.textContent='';enabled(p);try{await action();}catch(error){if(active===p){p.error.textContent=String(error?.message??error);try{onError?.(error);}catch{}}}finally{if(active===p){p.busy=false;enabled(p);}}}
 function button(p,label,action,allowed=()=>true){const b=classicPushButton(doc,label);p.controls.push({element:b,allowed});b.addEventListener('click',()=>{if(!b.disabled)void run(p,action);});return b;}
 function input(p,label,type,parent=p.body){const line=node('label'),e=node('input');e.type=type;e.style.font='inherit';if(type==='number'){e.className='nd-edit nd-sunken';e.style.height='21px';}e.setAttribute('aria-label',label);Object.assign(line.style,{display:'flex',alignItems:'center',gap:'4px',margin:'6px 0'});if(type==='checkbox'){line.appendChild(e);line.appendChild(node('span',label));}else{line.appendChild(node('span',label));line.appendChild(e);}p.controls.push({element:e,allowed:()=>true});parent.appendChild(line);return e;}
 function watchBounds(p){
  const view=doc.defaultView;if(typeof view?.requestAnimationFrame!=='function'||typeof p.dialog.getBoundingClientRect!=='function')return()=>{};
  const gameView=container.closest?.('[data-game-view]'),visual=view.visualViewport;let frame=null,stopped=false;
  function fit(){
   frame=null;if(stopped||active!==p)return;
   const area=p.overlay.getBoundingClientRect(),clip=gameView?.getBoundingClientRect()??area;
   if(!(area.width>0&&area.height>0))return;
   const x=visual?.offsetLeft??0,y=visual?.offsetTop??0,left=Math.max(area.left,clip.left,x),top=Math.max(area.top,clip.top,y),
    right=Math.min(area.right,clip.right,x+(visual?.width??view.innerWidth)),bottom=Math.min(area.bottom,clip.bottom,y+(visual?.height??view.innerHeight));
   if(!(right>left&&bottom>top))return;
   const scale=p.overlay.offsetWidth/area.width;
   // Keep the body's existing scroll layout. These caps also apply when the
   // logical game is taller than the visible page or a tab grows after a drag.
   for(const [key,value]of [['--nd-options-width',Math.floor((right-left)*scale)+'px'],['--nd-options-height',Math.floor((bottom-top)*scale)+'px']])
    if(p.dialog.style.getPropertyValue(key)!==value)p.dialog.style.setProperty(key,value);
   const rect=p.dialog.getBoundingClientRect(),dx=Math.max(left,Math.min(rect.left,right-rect.width))-rect.left,dy=Math.max(top,Math.min(rect.top,bottom-rect.height))-rect.top;
   if(dx||dy){const [ox,oy]=browserWindowOffset(p.dialog);p.dialog.style.translate=`${ox+dx*scale}px ${oy+dy*scale}px`;}
  }
  // Size writes run outside ResizeObserver delivery, and only while this panel
  // is open. Observing the visible frame also catches changes to the room size.
  const queue=()=>{if(!stopped&&frame===null)frame=view.requestAnimationFrame(fit);};
  const observer=typeof view.ResizeObserver==='function'?new view.ResizeObserver(queue):null;
  for(const element of new Set([p.dialog,p.overlay,gameView].filter(Boolean)))observer?.observe(element);
  // Caption/grip movement changes translate without resizing the observed box.
  const events=[[view,'resize'],[view,'scroll'],[visual,'resize'],[visual,'scroll'],[gameView,'scroll'],[p.dialog,'pointermove'],[p.dialog,'pointerup']];
  for(const [target,event]of events)target?.addEventListener?.(event,queue);
  queue();return()=>{stopped=true;observer?.disconnect();if(frame!==null)view.cancelAnimationFrame(frame);for(const [target,event]of events)target?.removeEventListener?.(event,queue);};
 }
 function make(kind){
  const previous=doc.activeElement,overlay=node('div'),own=kind==='sound'?null:panels[kind],name=own?own.title():t('soundOptions.title'),{dialog,body}=classicPortPanel(doc,name,()=>active?.keep?active.keep():close(),own?.closeLabel?own.closeLabel():i18n.t('dialog.closeWindow'));overlay.dataset.browserOptions=kind;
  // Centred in the shown game area, below the rows the page cuts off (browser-game-area.js).
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',name);dialog.tabIndex=-1;
  Object.assign(dialog.style,{maxWidth:'min(100%, var(--nd-options-width, 100%))',maxHeight:'min(100%, var(--nd-options-height, 100%))'});
  const error=node('p');error.setAttribute('role','alert');Object.assign(error.style,{color:'#a00000',whiteSpace:'pre-wrap'});
  const p={kind,overlay,dialog,body,error,previous,controls:[],busy:false,status:null};
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(p.keep)p.keep();else close();return;}if(e.key==='Tab'){const elements=[...dialog.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.tabIndex!==-1);if(!elements.length){e.preventDefault();dialog.focus();return;}const first=elements[0],last=elements.at(-1);if(e.shiftKey&&(doc.activeElement===first||doc.activeElement===dialog)){e.preventDefault();last.focus();}else if(!e.shiftKey&&(doc.activeElement===last||doc.activeElement===dialog)){e.preventDefault();first.focus();}}});
  overlay.appendChild(dialog);container.appendChild(overlay);active=p;p.stopFitting=watchBounds(p);dialog.focus();return p;
 }
 function footer(p,{cancel=false,cancelLabel='Cancel',closeLabel=null,help:page=null,row:last=null,start=null}={}){p.body.appendChild(p.error);const row=node('div');Object.assign(row.style,{display:'flex',justifyContent:'flex-end',gap:'6px',marginTop:'10px'});if(start){start.style.marginRight='auto';row.appendChild(start);}if(cancel){const b=classicPushButton(doc,cancelLabel);b.addEventListener('click',()=>p.dismiss?p.dismiss():close());row.appendChild(b);}if(closeLabel!==null){const b=classicPushButton(doc,closeLabel);b.addEventListener('click',()=>void close());row.appendChild(b);}
  if(page&&typeof help==='function'){const b=classicPushButton(doc,t('dialog.help'));b.dataset.windowHelp=page;b.addEventListener('click',()=>help(page,p.dialog));if(last){b.style.marginLeft='auto';last.appendChild(b);}else row.appendChild(b);}
  for(const bottom of [row.children.length?row:null,last])if(bottom){bottom.dataset.windowFooter='true';p.body.appendChild(bottom);}}
 async function open(kind){
  if(disposed)return;if(kind!=='sound'&&!Object.hasOwn(panels,kind))throw TypeError('Unknown browser options panel.');const closing=close();if((closing?.then?await closing:closing)===false||disposed)return;const p=make(kind);
  if(kind==='sound'){
   let initial=null,initialBackground=false,pending=null,flushing=null,backgroundChanged=false,writeError=null;
   // touched: the levels (and Mute) the player changed in this panel. A write carries only those,
   // so the panel never writes over a level set elsewhere (the Music Box / Pop Box panel's Music volume), and Cancel
   // puts back only those, each to the value the panel opened with.
   const touched=new Set(),only=from=>Object.fromEntries([...touched].map(key=>[key,from[key]]));
   const report=error=>{if(active!==p)return;p.error.textContent=String(error?.message??error);try{onError?.(error);}catch{}};
   // One write at a time across panels; rapid input joins the waiting write, the newest value of each key.
   // Never disable the sliders while a worker applies a preview.
   function queue(value){pending={...pending,...value};if(flushing)return flushing;writeError=null;
    const previous=soundWrites;flushing=(async()=>{await previous;while(pending){const next=pending;pending=null;await sound.apply(next);}})();
    soundWrites=flushing.catch(()=>{});flushing.then(()=>{flushing=null;},error=>{pending=null;flushing=null;writeError=error;report(error);});return flushing;
   }
   const values=()=>({...Object.fromEntries(Object.entries(sliders).map(([key,{control}])=>[key,Number(control.value)])),muted:fields.muted.checked});
   function preview(key){if(active!==p||!p.loaded||p.busy)return;touched.add(key);p.error.textContent='';void queue({[key]:values()[key]});}
   function finish(cancel){if(active!==p)return;if(!p.loaded||(!touched.size&&!backgroundChanged&&!flushing&&!checks.some(row=>row.changed))){close();return;}
    return run(p,async()=>{if(cancel){
      // Publish rollback before yielding so a reopened panel waits for it too.
      const restored=soundWrites.then(async()=>{if(touched.size)await sound.apply(only(initial));if(backgroundChanged)sound.backgroundMute.set(initialBackground);for(const row of checks)if(row.changed)row.check.set(row.initial);});
      soundWrites=restored.catch(()=>{});await restored;
     }else if(flushing)await flushing;else if(writeError)await queue(only(values()));if(active===p)close();});
   }
   p.dismiss=()=>finish(true);p.keep=()=>finish(false);
   const levels=node('fieldset');levels.appendChild(node('legend',t('soundOptions.levels')));p.body.appendChild(levels);const sliders={};
   for(const {key,label}of [{key:'volume',label:t('soundOptions.master')},...soundChannels.map(channel=>({...channel,label:t(channel.labelKey??'soundOptions.channel.'+channel.id)}))]){
    // The row, with its wheel, is the one the Music Box / Pop Box panel's Music volume uses (browser-trackbar-wheel.js).
    const {row,control,show}=soundLevelRow(doc,label,value=>t('soundOptions.percent',{value}),()=>preview(key));levels.appendChild(row);p.controls.push({element:control,allowed:()=>true});sliders[key]={control,show};
   }
   // Original Sound Effects flags are not edited by this panel.
   const fields={muted:input(p,t('soundOptions.mute'),'checkbox')},background=sound.backgroundMute?input(p,t('soundOptions.backgroundMute'),'checkbox'):null;
   fields.muted.addEventListener('change',()=>preview('muted'));
   // A level written by another window (the Music Box / Pop Box panel's Music volume) shows here at once. A key
   // whose newer value still waits to be written is left alone: the bar is ahead of what was kept, and of the
   // answers to the panel's own earlier writes.
   p.unsubscribe=sound.subscribe?.((next,written)=>{if(active!==p)return;
    for(const key of Object.keys(written)){if(pending&&key in pending)continue;if(sliders[key])sliders[key].show(next[key]);else if(key==='muted')fields.muted.checked=Boolean(next.muted);}});
   if(background){p.controls.find(c=>c.element===background).allowed=()=>p.loaded&&sound.backgroundMute.allowed();
    background.addEventListener('change',()=>{if(active!==p||background.disabled||!p.loaded||p.busy)return;try{sound.backgroundMute.set(background.checked);backgroundChanged=true;}catch(error){report(error);}});
   }
   const checks=(sound.checks??[]).map(check=>({check,box:input(p,t(check.labelKey),'checkbox'),initial:false,changed:false}));
   for(const row of checks){p.controls.find(c=>c.element===row.box).allowed=()=>Boolean(p.loaded);
    row.box.addEventListener('change',()=>{if(active!==p||row.box.disabled||!p.loaded||p.busy)return;try{row.check.set(row.box.checked);row.changed=true;}catch(error){report(error);}});
   }
   for(const {control}of Object.values(sliders))p.controls.find(c=>c.element===control).allowed=()=>Boolean(p.loaded);
   p.controls.find(c=>c.element===fields.muted).allowed=()=>Boolean(p.loaded);
   footer(p,{cancel:true,cancelLabel:t('soundOptions.cancel')}); //the caption's X and Escape keep (p.keep)
   await run(p,async()=>{await soundWrites;const value=await sound.snapshot();if(active!==p)return;
    for(const[key,{show}]of Object.entries(sliders))show(value[key]);fields.muted.checked=Boolean(value.muted);
    initial=values();if(background){initialBackground=sound.backgroundMute.enabled();background.checked=initialBackground;}
    for(const row of checks){row.initial=row.check.enabled()===true;row.box.checked=row.initial;}p.loaded=true;
   });
  }else await panels[kind].build(p,{node,button,input,run,enabled,footer,close,isActive:()=>active===p});
 }
 return{open,close,dispose(){close();disposed=true;}};
}
