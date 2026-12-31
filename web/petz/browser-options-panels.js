// Petz 5's browser-owned settings panels; native General Options remains a separate dialog.
// Presentation FPS is in General Options (browser-general-options-extension.js).
// The panel window and Sound Options are web/shared/browser-options-panels.js's, which Oddballz uses too; this
// module gives it Petz 5's sound categories and its own panels: Keybind, Hosts, Behavior, Mutation, Hex, Cheat and Debug
// Options, and the Tools menu's Breed and Editor windows.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {createBrowserOptionsPanels as createOptionsPanels,browserLatestWrites} from '../shared/browser-options-panels.js';
import {buildBrowserHostPanel} from './browser-host-options.js';
import {BROWSER_SOUND_CHANNELS} from './browser-sound-options.js';
import {buildBrowserCheatPanel,buildBrowserPetManagerPanel} from './browser-cheat-panel.js';
import {buildBrowserRoomItemsPanel} from './browser-cheat-room-items-panel.js';
import {buildBrowserCheatHostSection} from './browser-cheat-hosts-panel.js';
import {buildBrowserBehaviorPanel} from './browser-behavior-panel.js';
import {buildReframedHex} from './browser-reframed-hex.js';
import {buildBrowserMutationPanel} from './browser-mutation-panel.js';
import {buildBrowserBreedPanel} from './browser-breed-panel.js';
import {buildBrowserPetEditorPanel} from './browser-pet-editor-panel.js';
import {BROWSER_KEYBIND_ACTIONS,BROWSER_KEYBIND_CODES,BROWSER_KEYBIND_DEFAULTS} from './browser-keybind-settings.js';
export function createBrowserOptionsPanels({container,debug,sound,cheats,hosts,behavior,mutations,hex,breed,editor,keybinds,i18n=createBrowserI18n(),reset,onError,help=null}={}){
 const {t}=i18n;let keybindWrites=Promise.resolve();
 // Hosts, Behavior, Mutation and Hex Options apply each change at once, through the game's command boundary (the worker's,
 // in the worker runtime): one write at a time, the newest waiting, so the game ends with the last change.
 const hostWrites=browserLatestWrites(value=>hosts.apply(value)),behaviorWrites=browserLatestWrites(value=>behavior.apply(value)),mutationWrites=browserLatestWrites(value=>mutations.apply(value)),hexWrites=browserLatestWrites(value=>hex.apply(value));
 const panels={
  keybind:{title:()=>t('keybinds.title'),async build(p,{node,button,run,enabled,footer,close,isActive}){
   let initial=null,values=null,restoring=null;const fields={};
   const label=code=>/^Key[A-Z]$/.test(code)?code.slice(3):/^Digit[0-9]$/.test(code)?code.slice(5):t('keybinds.key.'+code);
   p.body.appendChild(node('p',t('keybinds.note')));
   const group=node('fieldset');group.appendChild(node('legend',t('keybinds.controls')));p.body.appendChild(group);
   const show=()=>{if(values)for(const {id}of BROWSER_KEYBIND_ACTIONS)fields[id].value=values[id]??'';};
   const apply=async next=>{const task=keybindWrites.then(()=>keybinds.apply(next));keybindWrites=task.catch(()=>{});try{values=await task;}finally{if(isActive())show();}};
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
    return restoring.then(()=>close(),error=>{restoring=null;if(isActive()){p.busy=false;p.error.textContent=String(error?.message??error);enabled(p);try{onError?.(error);}catch{}}});
   };
   p.keep=()=>{if(!p.busy&&!restoring)void close();};
   footer(p,{cancel:true,cancelLabel:t('keybinds.cancel'),help:'keybind-options'}); //the caption's X and Escape keep (p.keep)
   await run(p,async()=>{await keybindWrites;const value=await keybinds.snapshot();if(!isActive())return;initial={...value};values={...value};show();});
  }},
  debug:{title:()=>t('debug.title'),async build(p,{node,button,input,run,enabled,footer,isActive}){
   const doc=container.ownerDocument;let geometry=null;
   const summary=node('p'),actions=node('div'),diagnostics=node('textarea');Object.assign(actions.style,{display:'flex',flexWrap:'wrap',gap:'6px'});diagnostics.readOnly=true;diagnostics.dataset.windowGrow='true';diagnostics.className='nd-edit nd-sunken nd-scroll';diagnostics.setAttribute('aria-label',t('debug.diagnostics'));Object.assign(diagnostics.style,{boxSizing:'border-box',width:'100%',height:'170px',marginTop:'10px',font:'12px monospace'});p.body.appendChild(summary);p.body.appendChild(actions);
   const refresh=async()=>{const state=await debug.status(),text=await debug.diagnosticsText();if(!isActive())return;p.status=state;const label=t(state.ready?(state.running?'debug.running':'debug.paused'):'debug.notReady');summary.textContent=state.runtime?.tick===undefined?label:t('debug.stateTick',{state:label,tick:state.runtime.tick});diagnostics.value=String(text);if(geometry)geometry.checked=state.geometry===true;};
   for(const [label,method,gate]of [['debug.pause','pause','canPause'],['debug.resume','resume','canResume'],['debug.step','step','canStep']])actions.appendChild(button(p,t(label),async()=>{await debug[method]();if(isActive())await refresh();},()=>Boolean(p.status?.[gate])));
   actions.appendChild(button(p,t('debug.refresh'),refresh));
   if(typeof debug.testCrash==='function')actions.appendChild(button(p,i18n?.t('debug.testCrash')??'Test Crash Report',()=>debug.testCrash(),()=>debug.canTestCrash?.()!==false));
   actions.appendChild(button(p,t('debug.copy'),async()=>{const text=String(await debug.diagnosticsText());if(!isActive())return;diagnostics.value=text;try{const clipboard=doc.defaultView?.navigator?.clipboard;if(!clipboard?.writeText)throw Error('Clipboard unavailable');await clipboard.writeText(text);if(isActive())summary.textContent=t('debug.copied');}catch{if(!isActive())return;diagnostics.focus();diagnostics.select();summary.textContent=t('debug.selected');}}));
   // Shows or hides the page's touch bar whatever the device reports, until the page is reloaded.
   // Opens the backup reminder at once, whatever its clock and General Options' Backup reminders say; this panel closes (shared/browser-backup-reminder.js).
   if(typeof debug.backupReminder==='function')actions.appendChild(button(p,t('debug.backupReminder'),()=>debug.backupReminder()));
   if(debug.touchControls){const touch=input(p,i18n?.t('debug.touchControls')??'Show Phone Controls','checkbox');touch.checked=debug.touchControls.shown();touch.addEventListener('change',()=>{if(isActive()&&!touch.disabled)debug.touchControls.set(touch.checked);});}
   if(typeof debug.setGeometry==='function'){
    geometry=input(p,t('debug.geometry'),'checkbox');p.controls.find(control=>control.element===geometry).allowed=()=>Boolean(p.status?.canSetGeometry);
    geometry.addEventListener('change',()=>{if(!isActive()||geometry.disabled)return;const value=geometry.checked;void run(p,async()=>{try{await debug.setGeometry(value);}finally{if(isActive())await refresh();}});});
    p.body.appendChild(node('p',t('debug.geometryNote')));
   }
   p.body.appendChild(diagnostics);
   const resetLabel=node('label',t('debug.resetLabel')),scope=node('select');scope.setAttribute('aria-label',t('debug.resetScope'));scope.className='nd-combo';scope.style.maxWidth='100%';
   for(const [value,text]of [['',t('debug.resetChoose')],['rooms',t('debug.resetRooms')],['all',t('debug.resetAll')]]){const option=node('option',text);option.value=value;scope.appendChild(option);}scope.value='';resetLabel.appendChild(scope);p.body.appendChild(resetLabel);p.controls.push({element:scope,allowed:()=>true});scope.addEventListener('change',()=>enabled(p));
   p.body.appendChild(button(p,t('debug.reset'),async()=>{await reset(scope.value);if(isActive())await refresh();},()=>['rooms','all'].includes(scope.value)));footer(p,{help:'debug-options'});await run(p,refresh);
  }},
  'room-items':{title:()=>t('cheats.items.group'),build:(p,tools)=>buildBrowserRoomItemsPanel(p,{...tools,cheats,i18n:cheats.i18n??i18n})},
  'pet-manager':{title:()=>(cheats?.i18n??i18n).t('petManager.title'),closeLabel:()=>(cheats?.i18n??i18n).t('dialog.closeWindow'),build:(p,tools)=>buildBrowserPetManagerPanel(p,{...tools,cheats,i18n:cheats.i18n??i18n})},
  cheat:{title:()=>(cheats?.i18n??i18n).t('cheats.title'),closeLabel:()=>(cheats?.i18n??i18n).t('dialog.closeWindow'),build:(p,tools)=>buildBrowserCheatPanel(p,{...tools,cheats,i18n:cheats.i18n??i18n})},
  // Hosts Options (browser-host-options.js): no OK, and Close only closes. A reopened window reads after the writes.
  hosts:{title:()=>i18n?.t('hosts.title')??'Hosts Options',async build(p,{node,button,enabled,footer,isActive}){
   const service={rooms:hosts.rooms,control:hosts.control,flush:hostWrites.flush,snapshot:async()=>{await hostWrites.flush();return hosts.snapshot();},
    apply:async value=>{await hostWrites.write(value);await visitors?.refresh();}};
   const loading=buildBrowserHostPanel(p,{node,hosts:service,isActive,i18n});
   const visitors=buildBrowserCheatHostSection(p,{node,button,enabled,isActive,cheats,i18n,flush:hostWrites.flush});
   footer(p,{help:'hosts-options',closeLabel:i18n?.t('hosts.close')??'Close'});
   await loading;
   if(isActive())await visitors?.start();
  }},
  // Behavior Options (browser-behavior-panel.js): written as Hosts Options' choices are.
  behavior:{title:()=>t('behavior.title'),async build(p,{node,footer,isActive,close}){
   const service={control:behavior.control,flush:behaviorWrites.flush,snapshot:async()=>{await behaviorWrites.flush();return behavior.snapshot();},apply:behaviorWrites.write};
   const loading=buildBrowserBehaviorPanel(p,{node,behavior:service,isActive,i18n,close});footer(p,{cancel:true,cancelLabel:t('behavior.cancel'),help:'behavior-options'});await loading;
  }},
  // Mutation Options (browser-mutation-panel.js): written as Behavior Options' choices are, and Cancel as its Cancel.
  mutation:{title:()=>t('mutation.title'),async build(p,{node,footer,isActive,close}){
   const service={flush:mutationWrites.flush,snapshot:async()=>{await mutationWrites.flush();return mutations.snapshot();},apply:mutationWrites.write};
   const loading=buildBrowserMutationPanel(p,{node,mutations:service,isActive,i18n,close});footer(p,{cancel:true,cancelLabel:t('mutation.cancel'),help:'mutation-options'});await loading;
  }},
  hex:{title:()=>t('hex.title'),async build(p,{node,input,footer,isActive,close,enabled}){
   let initial=null,changed=false,cancel=false,pending=null;
   const group=key=>{const box=node('fieldset');box.appendChild(node('legend',t('hex.'+key)));p.body.appendChild(box);return box;};
   const palettes=group('palettes'),fields={};
   const check=(parent,key)=>{fields[key]=input(p,t('hex.'+key),'checkbox',parent);};
   check(palettes,'enablePaletteSwaps');
   const label=node('label'),select=node('select'),title=t('hex.defaultPalette');
   Object.assign(label.style,{display:'flex',alignItems:'center',gap:'8px',margin:'6px 0'});
   select.className='nd-combo';select.setAttribute('aria-label',title);Object.assign(select.style,{flex:'1',minWidth:'0'});
   label.appendChild(node('span',title));label.appendChild(select);palettes.appendChild(label);
   p.controls.push({element:select,allowed:()=>fields.enablePaletteSwaps.checked});
   check(palettes,'unlockPalette');palettes.appendChild(node('p',t('hex.note')));
   const genes=group('genetics');check(genes,'tweakEyelidColors');genes.appendChild(node('p',t('hex.genesNote')));
   const reframed=buildReframedHex(p.body,{node,t,changed:()=>apply()});
   p.controls.push({element:reframed.group,allowed:()=>initial!==null});
   const choice=(name,text)=>{const item=node('option',text);item.value=name;select.appendChild(item);};
   choice('',t('hex.game'));
   const apply=()=>{
    if(!isActive()||p.closing||!initial)return;
    changed=true;enabled(p);
    const value={defaultPalette:select.value};for(const [key,box] of Object.entries(fields))value[key]=box.checked;
    pending=hexWrites.write(reframed.withSettings(value));
    pending.then(()=>{if(isActive())p.error.textContent='';},error=>{if(isActive())p.error.textContent=String(error.message??error);});
   };
   for(const field of [...Object.values(fields),select])field.addEventListener('change',apply);
   p.dismiss=()=>{if(!p.closing){cancel=true;return close();}};
   p.beforeClose=()=>{if(!cancel)reframed.commit();p.busy=true;enabled(p);return cancel&&changed?hexWrites.write(initial):pending;};
   p.closeFailed=()=>{cancel=false;p.busy=!initial;enabled(p);};
   p.dialog.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.defaultPrevented&&event.target!==select&&event.target!==reframed.part&&event.target?.tagName!=='BUTTON'){event.preventDefault();void close();}
   });
   footer(p,{cancel:true,cancelLabel:t('messageBox.cancel'),help:'hex-options'});
   p.busy=true;enabled(p);
   try{
    await hexWrites.flush();const state=await hex.snapshot();if(!isActive()||p.closing)return;
    initial=state.options;reframed.load(initial.reframed);
    for(const name of state.palettes)choice(name,name);
    if(initial.defaultPalette&&!state.palettes.includes(initial.defaultPalette))choice(initial.defaultPalette,t('hex.missing',{name:initial.defaultPalette}));
    select.value=initial.defaultPalette;
    for(const [key,box] of Object.entries(fields))box.checked=initial[key];
    p.busy=false;enabled(p);
   }catch(error){if(isActive())p.error.textContent=String(error.message??error);}
  }},
  // Tools > Breed (browser-breed-panel.js): nothing to put back, so the window just closes.
  breed:{title:()=>t('breed.title'),async build(p,{node,button,input,run,enabled,footer,isActive}){
   await buildBrowserBreedPanel(p,{node,button,input,run,enabled,footer,isActive,breed,cheats,i18n});
  }},
  // Tools > Editor (browser-pet-editor-panel.js): the chooser; the editor itself replaces the page (browser-pet-editor-session.js).
  editor:{title:()=>t('petEditor.choose.title'),async build(p,{node,button,run,enabled,footer,isActive}){
   await buildBrowserPetEditorPanel(p,{node,button,run,enabled,footer,isActive,editor,i18n});
  }},
 };
 return createOptionsPanels({container,sound,soundChannels:BROWSER_SOUND_CHANNELS,panels,i18n,onError,help});
}
