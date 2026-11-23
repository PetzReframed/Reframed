import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserBackupReminderSetting,BROWSER_BACKUP_REMINDERS_CONTROL,BROWSER_BACKUP_REMINDERS_KEY,BROWSER_BACKUP_REMINDER_INTERVAL_KEY} from '../../web/petz/browser-general-options-extension.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGeneralOptionsExtension,createBrowserVoiceFeedbackSetting,browserGeneralOptionsLayout,BROWSER_FPS_OVERLAY_CONTROL,BROWSER_VOICE_FEEDBACK_CONTROL,BROWSER_VOICE_FEEDBACK_KEY} from '../../web/petz/browser-general-options-extension.js';

const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const roomBackgroundKey='menu.options.general_options.room_background_downloads';
const roomDownloadKey='menu.options.general_options.download_remaining_rooms';
function roomDialog(uiConfiguration={}){
 const state={enabled:false,complete:false,downloading:false,loaded:12000,total:18000,background:'idle'},listeners=new Set(),writes=[];
 let attempts=0,done;
 const refresh=()=>{for(const tell of listeners)tell();};
 const roomDownloads={snapshot:()=>({...state}),subscribe(tell){listeners.add(tell);return()=>listeners.delete(tell);},
  setBackground(value,{preview=false}={}){writes.push([value,preview]);state.enabled=value;refresh();},
  downloadAll(){attempts++;return new Promise(resolve=>{done=resolve;});}};
 const node=createBrowserGeneralOptionsExtension({roomDownloads,uiConfiguration})(doc);
 return{node,state,writes,refresh,listeners,roomDownloads,get attempts(){return attempts;},done:()=>done(),
  box:node&&find(node,'Download rooms in the background'),button:node&&find(node,'Download remaining rooms')};
}
test('room downloads preview the preference, restore edits on Cancel and respect deployment policy',()=>{
 const f=roomDialog();assert.equal(f.box.checked,false);f.box.checked=true;f.box.fire('change');
 assert.deepEqual(f.writes,[[true,true]]);f.node.finish(0,null,{commandId:2});assert.deepEqual(f.writes,[[true,true],[false,true]]);assert.equal(f.listeners.size,0);
 const ok=roomDialog();ok.box.checked=true;ok.box.fire('change');ok.node.finish(0,null,{commandId:1});assert.deepEqual(ok.writes,[[true,true],[true,false]]);
 const locked=roomDialog({disabled:[roomBackgroundKey,roomDownloadKey]});
 assert.ok(locked.box.disabled&&locked.button.disabled);locked.box.checked=true;locked.box.fire('change');locked.button.fire('click');locked.node.finish(0,null,{commandId:2});
 assert.deepEqual(locked.writes,[]);assert.equal(locked.attempts,0);
 const hidden={hidden:[roomBackgroundKey,roomDownloadKey]};assert.equal(roomDialog(hidden).node,null);
 const template={controls:[{id:1},{id:2},{id:9}]},original=browserGeneralOptionsLayout(template);
 assert.deepEqual(browserGeneralOptionsLayout(template,{roomDownloads:f.roomDownloads,uiConfiguration:hidden}),original);
 const expanded=browserGeneralOptionsLayout(template,{roomDownloads:f.roomDownloads});
 assert.ok(expanded.height>original.height);
 for(const button of expanded.controls)assert.ok(button.y>=354&&button.y+button.height<=expanded.height);
});
test('room downloads report session bytes, block repeated or unavailable transfers and follow live progress',async()=>{
 const f=roomDialog(),text=()=>all(f.node).map(c=>c.textContent).join(' ');
 assert.match(text(),/12,000 of 18,000 bytes available this session/);
 assert.equal(f.button.listeners.click(),undefined,'the worker DOM bridge receives a synchronous event result');
 f.button.fire('click');assert.equal(f.attempts,1);assert.equal(f.button.disabled,true);
 f.state.downloading=true;f.state.background='loading';f.refresh();assert.match(text(),/Downloading rooms/);
 f.done();await new Promise(resolve=>setImmediate(resolve));assert.equal(f.button.disabled,true);
 f.state.downloading=false;f.state.background='unavailable';f.refresh();f.button.fire('click');
 assert.equal(f.attempts,1);assert.match(text(),/cache.*unavailable.*enter rooms/i);
 f.state.complete=true;f.state.loaded=f.state.total;f.state.background='complete';f.refresh();f.button.fire('click');
 assert.equal(f.attempts,1);assert.match(text(),/18,000 of 18,000 bytes available this session/);
 f.state.complete=false;f.state.background='cacheTimeout';f.refresh();assert.equal(f.button.disabled,false);
 assert.match(text(),/try again/i);f.button.fire('click');assert.equal(f.attempts,2);f.done();
});
test('Backup reminders preview immediately, Cancel restores the opening choice and OK persists it',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const backupReminders=createBrowserBackupReminderSetting({storage});
 const open=(uiConfiguration={})=>createBrowserGeneralOptionsExtension({backupReminders,uiConfiguration})(doc);
 assert.equal(backupReminders.enabled,true);
 for(const commandId of [2,1]){
  const dialog=open(),box=find(dialog,'Backup reminders');
  assert.equal(box.checked,true);box.checked=false;box.fire('change');
  assert.equal(backupReminders.enabled,false);dialog.finish(0,null,{commandId});
  assert.equal(createBrowserBackupReminderSetting({storage}).enabled,commandId===2);
 }
 assert.equal(open({hidden:[BROWSER_BACKUP_REMINDERS_CONTROL]}),null);
 const box=find(open({disabled:[BROWSER_BACKUP_REMINDERS_CONTROL]}),'Backup reminders');
 assert.equal(box.disabled,true);box.checked=true;box.fire('change');assert.equal(backupReminders.enabled,false);
});
// The backup reminder's "Don't show this again" (shared/browser-backup-reminder.js) turns this setting off from outside the dialog.
test('Backup reminders turned off by the reminder shows unticked in General Options, and ticking it there turns the reminders on again',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},backupReminders=createBrowserBackupReminderSetting({storage});
 const open=()=>createBrowserGeneralOptionsExtension({backupReminders})(doc);
 backupReminders.set(false);assert.equal(values.get(BROWSER_BACKUP_REMINDERS_KEY),'false');
 const dialog=open(),box=find(dialog,'Backup reminders');assert.equal(box.checked,false);
 box.checked=true;box.fire('change');dialog.finish(0,null,{commandId:1});
 assert.equal(backupReminders.enabled,true);assert.equal(createBrowserBackupReminderSetting({storage}).enabled,true);
 // Turned off while the dialog is open: the box follows, and OK keeps it.
 const shown=open(),live=find(shown,'Backup reminders');assert.equal(live.checked,true);backupReminders.set(false);assert.equal(live.checked,false);
 shown.finish(0,null,{commandId:1});assert.equal(backupReminders.enabled,false);
 // The time until the next reminder has a key of its own, beside it.
 assert.equal(BROWSER_BACKUP_REMINDERS_KEY,'petz-port.backup-reminders');assert.equal(BROWSER_BACKUP_REMINDER_INTERVAL_KEY,'petz-port.backup-reminder-interval');
});
function fixture(uiConfiguration={},{fps=20,overlay=false,withOverlay=true,feedback=true,withFeedback=false}={}){
 const calls=[],frameRate={fps,set:n=>{calls.push(['fps',n]);frameRate.fps=n;}},rateOverlay={enabled:overlay,set:v=>{calls.push(['overlay',v]);rateOverlay.enabled=v;}},voiceFeedback={enabled:feedback,set:v=>{calls.push(['feedback',v]);voiceFeedback.enabled=v;}};
 const node=createBrowserGeneralOptionsExtension({uiConfiguration,frameRate,rateOverlay:withOverlay?rateOverlay:null,voiceFeedback:withFeedback?voiceFeedback:null})(doc);
 return{node,calls,frameRate,rateOverlay,voiceFeedback,fps:node&&find(node,'Presentation FPS'),box:node&&find(node,'Show FPS / TPS overlay'),feedback:node&&find(node,'Show voice command feedback')};
}

test('General Options puts Display controls inside the native dialog',()=>{
 const f=fixture();assert.equal(f.node.dataset.portGeneralOptions,'true');assert.equal(f.node.style.position,'absolute');assert.equal(f.node.dataset.nativeDialogClient,'true');assert.equal(f.node.style.inset,'0');
 assert.deepEqual(f.fps.children.map(o=>[o.value,o.textContent,o.disabled]),[['20','20 (Original)',false],['40','40',false],['60','60',false]]);assert.equal(f.fps.value,'20');assert.equal(f.box.type,'checkbox');assert.equal(f.box.checked,false);
 f.fps.value='60';f.fps.fire('change');assert.equal(f.frameRate.fps,60);f.box.checked=true;f.box.fire('change');assert.deepEqual(f.calls,[['fps',60],['overlay',true]]);
 assert.equal(fixture({},{fps:40,overlay:true}).box.checked,true);assert.equal(fixture({},{fps:40}).fps.value,'40');
});

test('Presentation FPS keeps the Frame Rate deployment keys',()=>{
 assert.equal(fixture({hidden:['menu.options.frame_rate']}).fps,undefined);
 const hiddenRate=fixture({hidden:['command.61040']});assert.deepEqual(hiddenRate.fps.children.map(o=>o.value),['20','60']);hiddenRate.fps.value='40';hiddenRate.fps.fire('change');assert.deepEqual(hiddenRate.calls,[]);assert.equal(hiddenRate.fps.value,'20');
 const disabledRate=fixture({disabled:['command.61060']});assert.equal(disabledRate.fps.children[2].disabled,true);disabledRate.fps.value='60';disabledRate.fps.fire('change');assert.deepEqual(disabledRate.calls,[]);assert.equal(disabledRate.fps.value,'20');
 const disabled=fixture({disabled:['menu.options.frame_rate']});assert.equal(disabled.fps.disabled,true);disabled.fps.value='40';disabled.fps.fire('change');assert.deepEqual(disabled.calls,[]);
 assert.equal(fixture({hidden:['command.61020','command.61040','command.61060']}).fps,undefined,'no selectable rate leaves the control out');
});

test('the overlay switch has its own key, and with nothing to show there is no extension',()=>{
 assert.equal(BROWSER_FPS_OVERLAY_CONTROL,'menu.options.general_options.fps_overlay');
 assert.equal(fixture({hidden:[BROWSER_FPS_OVERLAY_CONTROL]}).box,undefined);
 const locked=fixture({disabled:[BROWSER_FPS_OVERLAY_CONTROL]});assert.equal(locked.box.disabled,true);locked.box.checked=true;locked.box.fire('change');assert.deepEqual(locked.calls,[]);assert.equal(locked.box.checked,false);
 assert.equal(fixture({hidden:['menu.options.frame_rate',BROWSER_FPS_OVERLAY_CONTROL]}).node,null);
 assert.ok(fixture({hidden:['menu.options.general_options']}).fps,'the dialog key itself does not hide the FPS select');
 assert.equal(fixture({hidden:['menu.options.frame_rate']},{withOverlay:false}).node,null);
});

test('the voice command feedback switch (default on) has its own key and storage, and follows Voice Commands',()=>{
 assert.equal(BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.general_options.voice_feedback');
 const f=fixture({},{withFeedback:true});assert.equal(f.feedback.type,'checkbox');assert.equal(f.feedback.checked,true);
 assert.deepEqual(all(f.node).filter(c=>c.tag==='span'&&c.textContent&&c.textContent!=='Display').map(c=>c.textContent),['Presentation FPS','Show FPS / TPS overlay','Show voice command feedback']);
 f.feedback.checked=false;f.feedback.fire('change');assert.deepEqual(f.calls,[['feedback',false]]);assert.equal(f.voiceFeedback.enabled,false);
 assert.equal(fixture({},{withFeedback:true,feedback:false}).feedback.checked,false);
 for(const key of [BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.voice_commands','command.61203'])assert.equal(fixture({hidden:[key]},{withFeedback:true}).feedback,undefined,key);
 const locked=fixture({disabled:[BROWSER_VOICE_FEEDBACK_CONTROL]},{withFeedback:true});assert.equal(locked.feedback.disabled,true);locked.feedback.checked=false;locked.feedback.fire('change');assert.deepEqual(locked.calls,[]);assert.equal(locked.feedback.checked,true);
 assert.equal(fixture({hidden:['menu.options.frame_rate']},{withOverlay:false,withFeedback:true}).node.children.length,1,'feedback row within existing Help group');
 assert.equal(fixture({hidden:['menu.options.frame_rate',BROWSER_VOICE_FEEDBACK_CONTROL]},{withOverlay:false,withFeedback:true}).node,null);
});

test('the voice command feedback setting is on until switched off, and is kept per browser',()=>{
 const store=(values={})=>{const map=new Map(Object.entries(values));return{map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};
 assert.equal(BROWSER_VOICE_FEEDBACK_KEY,'petz-port.voice-feedback');
 assert.equal(createBrowserVoiceFeedbackSetting().enabled,true);
 const storage=store(),setting=createBrowserVoiceFeedbackSetting({storage}),seen=[];setting.subscribe(v=>seen.push(v));
 assert.equal(setting.enabled,true);assert.equal(storage.map.size,0,'reading never writes');
 setting.set(false);setting.set(false);assert.equal(storage.map.get(BROWSER_VOICE_FEEDBACK_KEY),'false');assert.deepEqual(seen,[false]);
 assert.equal(createBrowserVoiceFeedbackSetting({storage}).enabled,false,'a new page reads the stored choice');
 setting.set(true);assert.equal(storage.map.get(BROWSER_VOICE_FEEDBACK_KEY),'true');assert.deepEqual(seen,[false,true]);
 assert.equal(createBrowserVoiceFeedbackSetting({storage:store({[BROWSER_VOICE_FEEDBACK_KEY]:'no'})}).enabled,true,'only false switches it off');
 const throwing={getItem(){throw Error('denied');},setItem(){throw Error('denied');}},fallback=createBrowserVoiceFeedbackSetting({storage:throwing});assert.equal(fallback.enabled,true);fallback.set(false);assert.equal(fallback.enabled,false);
});

test('the General Options port layout drops the logo and the Sound Effects group and closes up both columns',()=>{
 // Dialog 128 as in Petz 5.exe (id, title, x, y, width, height, style).
 const rows=[[1,'OK',171,225,92,15,0x50010001],[2,'Cancel',171,243,92,15,0x50010000],[9,'Help',171,261,92,15,0x50010000],[0x404,'Petz Door &Locked',8,14,76,12,0x50010003],[0x3fb,'&Mouse Holes Closed',8,44,84,12,0x50010003],
  [0x3f9,'&No Host Characters in Scene',8,57,150,12,0x50010003],[0x3fd,'Show &On-screen Tips',8,87,146,12,0x50010003],[0x3f8,'Petz 5 &Sounds On',8,117,146,12,0x50010003],[0x401,'Play En&vironment Sounds',8,130,152,12,0x50010003],
  [0x403,'Play Sound &Effects Only if Front Window',8,143,152,12,0x50010003],[0x3fa,'&Auto Save Photos',8,173,76,12,0x50010003],[0x402,'&Include Background In Photos',8,186,142,12,0x50010003],[0x3ff,'Start Petz 5 When &Windows Starts',8,216,145,12,0x50010003],
  [0x400,'Startup in &Desktop Mode',8,229,146,12,0x50010003],[0x473,'&Reset',8,260,28,13,0x50010000],[0xffff,'Turn All Warnings && Confirmations On',40,263,119,11,0x50020000],[0x3fc,'',180,82,76,17,0x50010000],[0x3fe,'Newspaper',182,104,71,8,0x50020001],
  [0x405,'',180,17,76,60,0x50000008],[0xffff,'Supply Case',4,4,160,26,0x50000007],[0xffff,'Help',4,77,160,26,0x50000007],[0xffff,'Sound Effects',4,107,160,52,0x50000007],[0x406,'Play Scenes',4,34,160,39,0x50000007],
  [0xffff,'Camera Options',4,163,160,39,0x50000007],[0xffff,'Startup',4,206,160,39,0x50000007],[0xffff,'Warnings and Confirmations',4,249,160,27,0x50000007],[0x52f,'Playpen Wallpaper',172,4,92,114,0x50000007],
  [0x527,'W',171,122,93,29,0x50000007],[0x528,'D',171,156,93,67,0x50020007],[0x40b,'Enabled',179,133,78,12,0x50010003],[0x4f8,'Radio1',177,166,75,12,0x50020009],[0x4f9,'Radio1',177,179,75,12,0x50020009],[0x4fa,'Radio1',177,193,75,12,0x50020009],[0x4fb,'Radio1',177,206,75,12,0x50020009]];
 const template=Object.freeze({width:268,height:281,style:0x90c808c0,controls:Object.freeze(rows.map(([id,title,x,y,width,height,style])=>Object.freeze({id,title,x,y,width,height,style})))});
 const out=browserGeneralOptionsLayout(template),at=(id,title)=>out.controls.find(c=>c.id===id&&(title===undefined||c.title===title)),shown=c=>Boolean(c.style&0x10000000);
 assert.equal(out.width,360);assert.equal(out.height,317);assert.equal(out.style,template.style);
 assert.deepEqual(out.controls.map(c=>[c.id,c.title]),template.controls.map(c=>[c.id,c.title]),'native IDs, labels and order retained');
 assert.deepEqual(out.controls.map(c=>c.style&~0x10000000),template.controls.map(c=>c.style&~0x10000000),'only visibility styles change');
 for(const id of [0x405,0x3f8,0x401,0x403,0x52f,0x3fc,0x3fe,0x3f9])assert.equal(shown(at(id)),false);
 assert.ok(at(0x405).y>=out.height);
 assert.deepEqual([1,2,9].map(id=>at(id).y),[294,294,294],'common footer');
 assert.deepEqual([1,2,9].map(id=>at(id).x),[130,206,282]);
 assert.ok(out.controls.filter(shown).every(c=>c.x>=0&&c.x+c.width<=out.width&&c.y+c.height<=out.height));
 assert.equal(at(0xffff,'Help').height,56,'room for feedback');
 assert.equal(at(0x527).height,50,'room for weather setting');
 assert.ok(at(0xffff,'Warnings and Confirmations').y+at(0xffff,'Warnings and Confirmations').height<at(1).y);
 assert.equal(template.controls.find(c=>c.id===0x527).y,122,'the parsed template is not changed');
});

test('the fast weather switch (default on) has its own key and storage, and applies at once',async()=>{
 const {BROWSER_WEATHER_FAST_CONTROL,BROWSER_WEATHER_FAST_KEY,createBrowserWeatherFastSetting}=await import('../../web/petz/browser-general-options-extension.js');
 assert.equal(BROWSER_WEATHER_FAST_CONTROL,'menu.options.general_options.weather_fast');assert.equal(BROWSER_WEATHER_FAST_KEY,'petz-port.weather-fast');
 const calls=[],weatherFast={enabled:true,set:v=>{calls.push(v);weatherFast.enabled=v;}};
 const make=(ui={})=>createBrowserGeneralOptionsExtension({uiConfiguration:ui,weatherFast})(doc);
 const node=make(),box=find(node,'Fast weather');assert.equal(box.type,'checkbox');assert.equal(box.checked,true);
 assert.deepEqual(all(node).filter(c=>c.tag==='span').map(c=>c.textContent),['Fast weather']);
 box.checked=false;box.fire('change');assert.deepEqual(calls,[false]);assert.equal(weatherFast.enabled,false);
 assert.equal(make({hidden:[BROWSER_WEATHER_FAST_CONTROL]}),null,'hidden, it is left out (here nothing else shows)');
 const locked=find(make({disabled:[BROWSER_WEATHER_FAST_CONTROL]}),'Fast weather');assert.equal(locked.disabled,true);locked.checked=true;locked.fire('change');assert.deepEqual(calls,[false]);assert.equal(locked.checked,false);
 assert.equal(find(createBrowserGeneralOptionsExtension({frameRate:{fps:20,set(){}},weatherFast,uiConfiguration:{hidden:[BROWSER_WEATHER_FAST_CONTROL]}})(doc),'Fast weather'),undefined);
 const store=(values={})=>{const map=new Map(Object.entries(values));return{map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};
 assert.equal(createBrowserWeatherFastSetting().enabled,true);
 const storage=store(),setting=createBrowserWeatherFastSetting({storage}),seen=[];setting.subscribe(v=>seen.push(v));
 assert.equal(storage.map.size,0,'reading never writes');setting.set(false);setting.set(false);assert.equal(storage.map.get(BROWSER_WEATHER_FAST_KEY),'false');assert.deepEqual(seen,[false]);
 assert.equal(createBrowserWeatherFastSetting({storage}).enabled,false,'a new page reads the stored choice');
 assert.equal(createBrowserWeatherFastSetting({storage:store({[BROWSER_WEATHER_FAST_KEY]:'no'})}).enabled,true,'only false switches it off');
 const throwing={getItem(){throw Error('denied');},setItem(){throw Error('denied');}},fallback=createBrowserWeatherFastSetting({storage:throwing});assert.equal(fallback.enabled,true);fallback.set(false);assert.equal(fallback.enabled,false);
});

test('Cancel/error restore live previews; OK keeps them; repeated close is inert',()=>{
 const f=fixture({},{withFeedback:true});f.fps.value='60';f.fps.fire('change');f.box.checked=true;f.box.fire('change');f.feedback.checked=false;f.feedback.fire('change');
 f.node.finish(2);assert.deepEqual([f.frameRate.fps,f.rateOverlay.enabled,f.voiceFeedback.enabled],[20,false,true]);const count=f.calls.length;f.node.finish(1);assert.equal(f.calls.length,count);
 const ok=fixture();ok.fps.value='40';ok.fps.fire('change');ok.node.finish(0,null,{commandId:1});assert.equal(ok.frameRate.fps,40);
 const failed=fixture();failed.fps.value='60';failed.fps.fire('change');failed.node.finish(0,Error('failure'),{commandId:1});assert.equal(failed.frameRate.fps,20);
});
// The neglect switches (with Cats hunt and eat mice and Petz grow up while game is closed) moved to Behavior Options'
// Reframed sections on 2026-11-22: their rollback, independence and policy keys are tested there
// (browser-behavior-panel.test.mjs).
test('the pet rules are not in General Options: no Pets group and no neglect box; adoptable pigs and bunnies is in Local Files',()=>{
 const neglect={enabled:false,set(v){this.enabled=v;}},offline={enabled:false,set(v){this.enabled=v;}};
 assert.equal(createBrowserGeneralOptionsExtension({neglectPutAway:neglect,neglectOffline:offline})(doc,{units:{x:n=>n*2,y:n=>n*3}}),null,'their services alone give no extension');
 const node=createBrowserGeneralOptionsExtension({neglectPutAway:neglect,neglectOffline:offline,rateOverlay:{enabled:false,set(v){this.enabled=v;}}})(doc,{units:{x:n=>n*2,y:n=>n*3}});
 for(const label of ['Prevent neglect while put away','Prevent neglect while game is closed','Cats hunt and eat mice','Petz grow up while game is closed','Adoptable pigs and bunnies (on reload)'])assert.equal(find(node,label),undefined,label);
 assert.equal(node.children.some(c=>c.dataset.optionsGroup==='pets'),false);
 neglect.enabled=true;node.finish(2);assert.equal(neglect.enabled,true,'closing General Options does not touch them');
});

test('pet autosave controls preview both fields and Cancel restores one complete preference',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const s=createBrowserPetAutosaveSettings(),node=createBrowserGeneralOptionsExtension({petAutosave:s})(doc),box=find(node,'Automatically save active pets'),select=find(node,'Save every');
 assert.equal(box.checked,true);assert.equal(select.value,'60');assert.deepEqual(select.children.map(o=>[o.value,o.textContent]),[['30','30 seconds'],['60','1 minute'],['120','2 minutes'],['300','5 minutes']]);
 select.value='120';select.fire('change');box.checked=false;box.fire('change');assert.deepEqual(s.snapshot(),{enabled:false,intervalSeconds:120});assert.equal(select.disabled,true);select.value='300';select.fire('change');assert.equal(s.snapshot().intervalSeconds,120);
 node.finish(2);assert.deepEqual(s.snapshot(),{enabled:true,intervalSeconds:60});node.finish(0,null,{commandId:1});assert.equal(s.snapshot().intervalSeconds,60);
 const ok=createBrowserGeneralOptionsExtension({petAutosave:s})(doc);find(ok,'Save every').value='300';find(ok,'Save every').fire('change');ok.finish(0,null,{commandId:1});assert.equal(s.snapshot().intervalSeconds,300);
 const failure=createBrowserGeneralOptionsExtension({petAutosave:s})(doc);find(failure,'Automatically save active pets').checked=false;find(failure,'Automatically save active pets').fire('change');failure.finish(0,Error('closed'),{commandId:1});assert.deepEqual(s.snapshot(),{enabled:true,intervalSeconds:300});
});
test('autosave policy and subscription preserve stable native control identity',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');const s=createBrowserPetAutosaveSettings(),keys=['menu.options.general_options.pet_autosave','menu.options.general_options.pet_autosave_interval'];assert.equal(createBrowserGeneralOptionsExtension({petAutosave:s,uiConfiguration:{hidden:keys}})(doc),null);
 const node=createBrowserGeneralOptionsExtension({petAutosave:s,uiConfiguration:{disabled:keys}})(doc),box=find(node,'Automatically save active pets'),select=find(node,'Save every');assert.ok(box.disabled&&select.disabled);box.checked=false;box.fire('change');select.value='30';select.fire('change');assert.deepEqual(s.snapshot(),{enabled:true,intervalSeconds:60});s.update({enabled:false,intervalSeconds:120});assert.equal(box.checked,false);assert.equal(select.value,'120');node.finish(0,null,{commandId:1});s.update({enabled:true});assert.equal(box.checked,false,'subscription removed on close');
});

test('General translated Display labels retain rate values, numeric writes, rollback and stable group',()=>{
 const calls=[],frameRate={fps:20,set(v){calls.push(v);this.fps=v;}},rateOverlay={enabled:false,set(v){this.enabled=v;}};
 const i18n=createBrowserI18n({messages:{'general.display.title':'<Display>','general.presentationFps':'Draw rate','general.originalRate':'Original speed','general.fpsOverlay':'Show counters'}});
 const node=createBrowserGeneralOptionsExtension({frameRate,rateOverlay,i18n})(doc,{units:{x:n=>n*2,y:n=>n*3}}),fps=find(node,'Draw rate'),overlay=find(node,'Show counters');
 assert.ok(fps&&overlay);assert.deepEqual(fps.children.map(o=>[o.value,o.textContent]),[['20','Original speed'],['40','40'],['60','60']]);
 const group=node.children.find(c=>c.getAttribute('role')==='group');assert.equal(group.dataset.optionsGroup,'display');assert.equal(group.getAttribute('aria-label'),'<Display>');assert.equal(group.style.left,'364px');assert.equal(group.children[1].textContent,'<Display>');assert.equal(group.children[1].children.length,0);
 fps.value='60';fps.fire('change');overlay.checked=true;overlay.fire('change');assert.equal(frameRate.fps,60);assert.equal(rateOverlay.enabled,true);node.finish(2);assert.deepEqual(calls,[60,20]);assert.equal(rateOverlay.enabled,false);
});

test('General translated checkboxes retain separate settings, subscriptions and OK/Cancel semantics',()=>{
 const controls=[['rateOverlay','general.fpsOverlay'],['voiceFeedback','general.voiceFeedback'],['weatherFast','general.fastWeather']];
 const calls=[],services={},messages={};
 for(const [key,id]of controls){const listeners=new Set();messages[id]='Label '+key;services[key]={enabled:false,set(value){this.enabled=value;calls.push([key,value]);for(const f of listeners)f();},subscribe(f){listeners.add(f);return()=>listeners.delete(f);}};}
 const i18n=createBrowserI18n({messages}),node=createBrowserGeneralOptionsExtension({...services,i18n})(doc);
 for(const [key]of controls){const box=find(node,'Label '+key);assert.ok(box);box.checked=true;box.fire('change');assert.deepEqual(calls.at(-1),[key,true]);}
 services.weatherFast.set(false);assert.equal(find(node,'Label weatherFast').checked,false);assert.equal(services.voiceFeedback.enabled,true,'the settings remain independent');
 node.finish(2);assert.ok(Object.values(services).every(s=>!s.enabled));const prior=calls.length;node.finish(2);assert.equal(calls.length,prior);
 services.rateOverlay.set(true);assert.equal(find(node,'Label rateOverlay').checked,true,'unsubscribed controls retain last visible value');
 const kept=createBrowserGeneralOptionsExtension({...services,i18n})(doc);const box=find(kept,'Label weatherFast');box.checked=true;box.fire('change');kept.finish(0,null,{commandId:1});assert.equal(services.weatherFast.enabled,true);
});

test('General translated labels cannot bypass hidden and disabled stable policy keys',()=>{
 const i18n=createBrowserI18n({messages:{'general.presentationFps':'Rate','general.fastWeather':'Quick weather','general.fpsOverlay':'Counters'}}),writes=[];
 const frameRate={fps:20,set(v){writes.push(v);this.fps=v;}},weatherFast={enabled:false,set(){throw Error('disabled');}},rateOverlay={enabled:false,set(){throw Error('hidden');}};
 const node=createBrowserGeneralOptionsExtension({i18n,frameRate,weatherFast,rateOverlay,uiConfiguration:{hidden:['command.61040','menu.options.general_options.fps_overlay'],disabled:['command.61060','menu.options.general_options.weather_fast']}})(doc);
 const rate=find(node,'Rate');assert.ok(rate);assert.deepEqual(rate.children.map(o=>[o.value,o.disabled]),[['20',false],['60',true]]);rate.value='60';rate.fire('change');assert.equal(rate.value,'20');assert.deepEqual(writes,[]);
 const box=find(node,'Quick weather');assert.ok(box.disabled);box.checked=true;box.fire('change');assert.equal(box.checked,false);assert.equal(find(node,'Counters'),undefined);node.finish(0,null,{commandId:1});
});

test('General translated existing group titles preserve English dataset identities and fallback',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const i18n=createBrowserI18n({messages:{'general.language.title':'Locale choices','general.autosave.title':'Scheduled saving','general.display.title':'Screen'}}),language={locale:'en',set(){}};
 const node=createBrowserGeneralOptionsExtension({i18n,language,petAutosave:createBrowserPetAutosaveSettings(),frameRate:{fps:20,set(){}}})(doc);
 const groups=node.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,c.getAttribute('aria-label')]);assert.deepEqual(groups,[['display','Screen'],['language','Locale choices'],['pet autosave','Scheduled saving']]);
 assert.ok(find(node,'Presentation FPS'));assert.ok(find(node,'Language'));assert.ok(find(node,'Automatically save active pets'));node.finish(0,null,{commandId:1});
});
