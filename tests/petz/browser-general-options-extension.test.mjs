import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserBackupReminderSetting,BROWSER_BACKUP_REMINDERS_CONTROL,BROWSER_BACKUP_REMINDERS_KEY,BROWSER_BACKUP_REMINDER_INTERVAL_KEY} from '../../web/petz/browser-general-options-extension.js';
import {createBrowserWidescreenPlayroomsSetting,BROWSER_WIDESCREEN_PLAYROOMS_CONTROL,BROWSER_WIDESCREEN_PLAYROOMS_KEY} from '../../web/petz/browser-general-options-extension.js';
import {createBrowserPetLimitSetting,BROWSER_PET_LIMIT_CONTROL} from '../../web/shared/browser-pet-limit-setting.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserGeneralOptionsExtension,createBrowserVoiceFeedbackSetting,browserGeneralOptionsLayout,BROWSER_FPS_OVERLAY_CONTROL,BROWSER_VOICE_FEEDBACK_CONTROL,BROWSER_VOICE_FEEDBACK_KEY} from '../../web/petz/browser-general-options-extension.js';

const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',
 setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
const all=node=>node.children.flatMap(c=>[c,...all(c)]);
const find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label);
const roomBackgroundKey='menu.options.general_options.room_background_downloads';
const roomDownloadKey='menu.options.general_options.download_remaining_rooms';
test('Gameplay stages the room set until the General Options window is accepted',()=>{
 const requests=[];
 function open({roomSet='classic',disabled=[]}={}){
  const node=createBrowserGeneralOptionsExtension({uiConfiguration:{roomSet,disabled},onOptionsRequest:value=>requests.push(value)})(doc);
  return {node,select:find(node,'Room Set')};
 }
 for(const [commandId,error] of [[2,null],[1,Error('Dialog failed')],[null,null]]){
  const {node,select}=open();
  assert.deepEqual(select.children.map(o=>[o.value,o.textContent]),[['restored','Petz 4'],['classic','Petz 5']]);
  assert.equal(select.value,'classic');select.value='restored';
  node.finish(0,error,{commandId});assert.deepEqual(requests,[]);
 }
 const unchanged=open();unchanged.node.finish(1,null,{commandId:1});assert.deepEqual(requests,[]);
 assert.equal(open({disabled:['toolbar.start']}).select.disabled,false,'switching rooms does not start a new game');
 const locked=open({disabled:['menu.options.general_options']});assert.equal(locked.select.disabled,true);
 locked.select.value='restored';locked.node.finish(1,null,{commandId:1});assert.deepEqual(requests,[]);
 const {node,select}=open({roomSet:'restored'});assert.equal(select.value,'restored');
 select.value='classic';assert.deepEqual(requests,[]);
 node.finish(1,null,{commandId:1});node.finish(1,null,{commandId:1});
 assert.deepEqual(requests,[{roomSet:'classic'}]);
});
function limitDialog(petLimit,uiConfiguration={}){
 const node=createBrowserGeneralOptionsExtension({petLimit,uiConfiguration,frameRate:{fps:20,set(){}}})(doc);
 return {select:find(node,'Maximum Pets Out'),close:(commandId=1,error=null)=>node.finish(commandId,error,{commandId})};
}
test('Maximum Pets Out stages the next game limit until General Options is accepted',()=>{
 const saved=new Map(),storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
 const setting=createBrowserPetLimitSetting({storage,defaultMaxPets:4});
 for(const [command,error] of [[2,null],[1,Error('interrupted')]]){
  const dialog=limitDialog(setting);dialog.select.value='7';dialog.close(command,error);
  assert.equal(saved.size,0);assert.equal(setting.snapshot().next,4);
 }
 const edit=limitDialog(setting);edit.select.value='7';assert.equal(saved.size,0);edit.close();
 assert.deepEqual(setting.snapshot(),{current:4,next:7,pending:true});
 const reopened=limitDialog(setting);assert.equal(reopened.select.value,'7');
 reopened.select.value='5';reopened.close(2);assert.equal(createBrowserPetLimitSetting({storage}).current,7);
});
test('Maximum Pets Out offers exactly the configured range and refuses altered values and disabled controls',()=>{
 assert.equal(BROWSER_PET_LIMIT_CONTROL,'menu.options.general_options.max_pets');
 for(const cap of [2,10,100]){
  const saved=[],setting=createBrowserPetLimitSetting({storage:{setItem:(_,value)=>saved.push(value)},maxPetsCap:cap,defaultMaxPets:2});
  const edit=limitDialog(setting);assert.equal(edit.select.value,'2');
  assert.deepEqual(edit.select.children.map(o=>o.value),Array.from({length:cap-1},(_,i)=>String(i+2)));
  for(const value of [String(cap+1),'1','0','03','1e2','']){
   const altered=limitDialog(setting);altered.select.value=value;altered.close();
  }
  assert.equal(limitDialog(setting,{hidden:[BROWSER_PET_LIMIT_CONTROL]}).select,undefined);
  const locked=limitDialog(setting,{disabled:[BROWSER_PET_LIMIT_CONTROL]});assert.equal(locked.select.disabled,true);
  locked.select.value=String(cap);locked.close();assert.deepEqual(saved,[]);
  edit.select.value=String(cap);edit.close();assert.deepEqual(saved,cap>2?[String(cap)]:[]);
 }
});

function speedDialog({rate=1,paused=false,uiConfiguration={},i18n}={}){
 const chosen=[],gameSpeed={state:()=>({rate,paused}),choose:value=>chosen.push(value)};
 const node=createBrowserGeneralOptionsExtension({gameSpeed,uiConfiguration,i18n})(doc);
 return{node,slider:node&&find(node,'Game Speed'),chosen};
}
test('Gameplay speed previews each half step and applies it when the dialog closes',()=>{
 for(const [speed,label] of [[0,'Pause'],[0.5,'0.5×'],[1,'1× (Normal)'],[1.5,'1.5×'],[2,'2×'],[2.5,'2.5×'],[3,'3×']]){
  const {node,slider,chosen}=speedDialog();
  assert.equal(slider.type,'range');assert.equal(slider.value,'1');
  assert.deepEqual(['min','max','step'].map(key=>slider.getAttribute(key)),['0','3','0.5']);
  slider.value=String(speed);slider.fire('input');assert.equal(slider.getAttribute('aria-valuetext'),label);
  assert.deepEqual(chosen,[]);node.finish(0,null,{commandId:1});
  assert.deepEqual(chosen,speed===1?[]:[speed]);
 }
 const paused=speedDialog({rate:2,paused:true});assert.equal(paused.slider.value,'0');
 paused.slider.value='0.5';paused.slider.fire('change');paused.node.finish(0,null,{commandId:2});assert.deepEqual(paused.chosen,[]);
 const translated=speedDialog({i18n:createBrowserI18n({messages:{'menu.speed.rateNormal':'Standard'}})});
 assert.equal(translated.slider.getAttribute('aria-valuetext'),'Standard');
});
test('the speed slider keeps deployment restrictions on the control and individual choices',()=>{
 for(const key of ['menu.options.game_speed','menu.options.general_options.game_speed']){
  assert.equal(speedDialog({uiConfiguration:{hidden:[key]}}).node,null);
  const {slider,node,chosen}=speedDialog({uiConfiguration:{disabled:[key]}});
  assert.ok(slider.disabled);slider.value='3';slider.fire('change');node.finish(0,null,{commandId:1});assert.deepEqual(chosen,[]);
 }
 const {node,slider,chosen}=speedDialog({uiConfiguration:{hidden:['command.61300'],disabled:['menu.options.game_speed.2x']}});
 assert.equal(slider.getAttribute('max'),'2');slider.value='1.5';slider.fire('input');
 assert.equal(slider.getAttribute('aria-valuetext'),'2.5×');node.finish(0,null,{commandId:1});assert.deepEqual(chosen,[2.5]);
});
function roomDialog(uiConfiguration={}){
 const state={enabled:false,complete:false,downloading:false,loaded:12000,total:18000,background:'idle'},listeners=new Set(),writes=[];
 let attempts=0,done;
 const refresh=()=>{for(const tell of listeners)tell();};
 const roomDownloads={snapshot:()=>({...state}),subscribe(tell){listeners.add(tell);return()=>listeners.delete(tell);},
  setBackground(value,{preview=false}={}){writes.push([value,preview]);state.enabled=value;refresh();},
  downloadAll(){attempts++;return new Promise(resolve=>{done=resolve;});}};
 const node=createBrowserGeneralOptionsExtension({roomDownloads,uiConfiguration})(doc);
 return{node,state,writes,refresh,listeners,roomDownloads,get attempts(){return attempts;},done:()=>done(),
  box:node&&find(node,'Download Rooms In The Background'),button:node&&find(node,'Download Remaining Rooms')};
}
test('room downloads preview the preference, restore edits on Cancel, store it on a close that keeps and respect deployment policy',()=>{
 const f=roomDialog();assert.equal(f.box.checked,false);f.box.checked=true;f.box.fire('change');
 assert.deepEqual(f.writes,[[true,true]]);f.node.finish(0,null,{commandId:2});assert.deepEqual(f.writes,[[true,true],[false,true]]);assert.equal(f.listeners.size,0);
 // IDOK, which the caption's X, Escape and Enter send, keeps the choice.
 const ok=roomDialog();ok.box.checked=true;ok.box.fire('change');ok.node.finish(0,null,{commandId:1});assert.deepEqual(ok.writes,[[true,true],[true,false]]);
 const locked=roomDialog({disabled:[roomBackgroundKey,roomDownloadKey]});
 assert.ok(locked.box.disabled&&locked.button.disabled);locked.box.checked=true;locked.box.fire('change');locked.button.fire('click');locked.node.finish(0,null,{commandId:2});
 assert.deepEqual(locked.writes,[]);assert.equal(locked.attempts,0);
 const hidden={hidden:[roomBackgroundKey,roomDownloadKey]};assert.equal(roomDialog(hidden).node,null);
 const template={controls:[{id:1},{id:2},{id:9}]},original=browserGeneralOptionsLayout(template);
 assert.deepEqual(browserGeneralOptionsLayout(template,{roomDownloads:f.roomDownloads,uiConfiguration:hidden}),original);
 const expanded=browserGeneralOptionsLayout(template,{roomDownloads:f.roomDownloads});
 const top=original.controls[0].y;
 assert.deepEqual(expanded.controls.map(c=>c.y),original.controls.map(c=>c.y+64));
 assert.equal(expanded.height,original.height+64);
 const group=f.node.children.find(c=>c.dataset.optionsGroup==='roomDownloads'&&c.getAttribute('role')==='group');
 assert.deepEqual([group.style.left,group.style.top,group.style.width,group.style.height],['4px',top+'px','348px','60px']);
 const row=all(f.node).find(c=>c.children?.includes(f.box));
 assert.deepEqual([row.style.top,f.button.style.top],[(top+10)+'px',(top+8)+'px']);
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
// commandId 1 is the IDOK that the caption's X, Escape and Enter send; 2 is Cancel.
test('Backup reminders apply and are kept at once, Cancel restores the opening choice and a close that keeps leaves it',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const backupReminders=createBrowserBackupReminderSetting({storage});
 const open=(uiConfiguration={})=>createBrowserGeneralOptionsExtension({backupReminders,uiConfiguration})(doc);
 assert.equal(backupReminders.enabled,true);
 for(const commandId of [2,1]){
  const dialog=open(),box=find(dialog,'Backup Reminders');
  assert.equal(box.checked,true);box.checked=false;box.fire('change');
  assert.equal(backupReminders.enabled,false);assert.equal(createBrowserBackupReminderSetting({storage}).enabled,false,'stored with the change');dialog.finish(0,null,{commandId});
  assert.equal(createBrowserBackupReminderSetting({storage}).enabled,commandId===2);
 }
 assert.equal(open({hidden:[BROWSER_BACKUP_REMINDERS_CONTROL]}),null);
 const box=find(open({disabled:[BROWSER_BACKUP_REMINDERS_CONTROL]}),'Backup Reminders');
 assert.equal(box.disabled,true);box.checked=true;box.fire('change');assert.equal(backupReminders.enabled,false);
});
// The backup reminder's "Don't show this again" (shared/browser-backup-reminder.js) turns this setting off from outside the dialog.
test('Backup reminders turned off by the reminder shows unticked in General Options, and ticking it there turns the reminders on again',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},backupReminders=createBrowserBackupReminderSetting({storage});
 const open=()=>createBrowserGeneralOptionsExtension({backupReminders})(doc);
 backupReminders.set(false);assert.equal(values.get(BROWSER_BACKUP_REMINDERS_KEY),'false');
 const dialog=open(),box=find(dialog,'Backup Reminders');assert.equal(box.checked,false);
 box.checked=true;box.fire('change');dialog.finish(0,null,{commandId:1});
 assert.equal(backupReminders.enabled,true);assert.equal(createBrowserBackupReminderSetting({storage}).enabled,true);
 // Turned off while the dialog is open: the box follows, and closing the dialog by its X keeps it.
 const shown=open(),live=find(shown,'Backup Reminders');assert.equal(live.checked,true);backupReminders.set(false);assert.equal(live.checked,false);
 shown.finish(0,null,{commandId:1});assert.equal(backupReminders.enabled,false);
 // The time until the next reminder has a key of its own, beside it.
 assert.equal(BROWSER_BACKUP_REMINDERS_KEY,'petz-port.backup-reminders');assert.equal(BROWSER_BACKUP_REMINDER_INTERVAL_KEY,'petz-port.backup-reminder-interval');
});
function fixture(uiConfiguration={},{fps=20,overlay=false,withOverlay=true,feedback=true,withFeedback=false}={}){
 const calls=[],frameRate={fps,set:n=>{calls.push(['fps',n]);frameRate.fps=n;}},rateOverlay={enabled:overlay,set:v=>{calls.push(['overlay',v]);rateOverlay.enabled=v;}},voiceFeedback={enabled:feedback,set:v=>{calls.push(['feedback',v]);voiceFeedback.enabled=v;}};
 const node=createBrowserGeneralOptionsExtension({uiConfiguration,frameRate,rateOverlay:withOverlay?rateOverlay:null,voiceFeedback:withFeedback?voiceFeedback:null})(doc);
 return{node,calls,frameRate,rateOverlay,voiceFeedback,fps:node&&find(node,'Presentation FPS'),box:node&&find(node,'Show FPS / TPS Overlay'),feedback:node&&find(node,'Show Voice Command Feedback')};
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
 assert.deepEqual(all(f.node).filter(c=>c.tag==='span'&&c.textContent&&!['Gameplay','Display'].includes(c.textContent)).map(c=>c.textContent),['Presentation FPS','Show FPS / TPS Overlay','Show Voice Command Feedback']);
 f.feedback.checked=false;f.feedback.fire('change');assert.deepEqual(f.calls,[['feedback',false]]);assert.equal(f.voiceFeedback.enabled,false);
 assert.equal(fixture({},{withFeedback:true,feedback:false}).feedback.checked,false);
 for(const key of [BROWSER_VOICE_FEEDBACK_CONTROL,'menu.options.voice_commands','command.61203'])assert.equal(fixture({hidden:[key]},{withFeedback:true}).feedback,undefined,key);
 const locked=fixture({disabled:[BROWSER_VOICE_FEEDBACK_CONTROL]},{withFeedback:true});assert.equal(locked.feedback.disabled,true);locked.feedback.checked=false;locked.feedback.fire('change');assert.deepEqual(locked.calls,[]);assert.equal(locked.feedback.checked,true);
 assert.equal(fixture({hidden:['menu.options.frame_rate']},{withOverlay:false,withFeedback:true}).node.children.filter(c=>c.tag==='label').length,1,'feedback row within existing Help group');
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

// Dialog 128 as in Petz 5.exe (id, title, x, y, width, height, style).
const DIALOG_128=[[1,'OK',171,225,92,15,0x50010001],[2,'Cancel',171,243,92,15,0x50010000],[9,'Help',171,261,92,15,0x50010000],[0x404,'Petz Door &Locked',8,14,76,12,0x50010003],[0x3fb,'&Mouse Holes Closed',8,44,84,12,0x50010003],
  [0x3f9,'&No Host Characters in Scene',8,57,150,12,0x50010003],[0x3fd,'Show &On-screen Tips',8,87,146,12,0x50010003],[0x3f8,'Petz 5 &Sounds On',8,117,146,12,0x50010003],[0x401,'Play En&vironment Sounds',8,130,152,12,0x50010003],
  [0x403,'Play Sound &Effects Only if Front Window',8,143,152,12,0x50010003],[0x3fa,'&Auto Save Photos',8,173,76,12,0x50010003],[0x402,'&Include Background In Photos',8,186,142,12,0x50010003],[0x3ff,'Start Petz 5 When &Windows Starts',8,216,145,12,0x50010003],
  [0x400,'Startup in &Desktop Mode',8,229,146,12,0x50010003],[0x473,'&Reset',8,260,28,13,0x50010000],[0xffff,'Turn All Warnings && Confirmations On',40,263,119,11,0x50020000],[0x3fc,'',180,82,76,17,0x50010000],[0x3fe,'Newspaper',182,104,71,8,0x50020001],
  [0x405,'',180,17,76,60,0x50000008],[0xffff,'Supply Case',4,4,160,26,0x50000007],[0xffff,'Help',4,77,160,26,0x50000007],[0xffff,'Sound Effects',4,107,160,52,0x50000007],[0x406,'Play Scenes',4,34,160,39,0x50000007],
  [0xffff,'Camera Options',4,163,160,39,0x50000007],[0xffff,'Startup',4,206,160,39,0x50000007],[0xffff,'Warnings and Confirmations',4,249,160,27,0x50000007],[0x52f,'Playpen Wallpaper',172,4,92,114,0x50000007],
  [0x527,'W',171,122,93,29,0x50000007],[0x528,'D',171,156,93,67,0x50020007],[0x40b,'Enabled',179,133,78,12,0x50010003],[0x4f8,'Radio1',177,166,75,12,0x50020009],[0x4f9,'Radio1',177,179,75,12,0x50020009],[0x4fa,'Radio1',177,193,75,12,0x50020009],[0x4fb,'Radio1',177,206,75,12,0x50020009]];
const dialog128=()=>Object.freeze({width:268,height:281,style:0x90c808c0,controls:Object.freeze(DIALOG_128.map(([id,title,x,y,width,height,style])=>Object.freeze({id,title,x,y,width,height,style})))});
test('the General Options port layout hides the Sound Effects and Camera Options groups and Mouse Holes Closed, shows the Playpen Wallpaper group in a third column and keeps every native ID',()=>{
 const template=dialog128(),out=browserGeneralOptionsLayout(template),at=(id,title)=>out.controls.find(c=>c.id===id&&(title===undefined||c.title===title)),shown=c=>Boolean(c.style&0x10000000);
 assert.equal(out.width,452);assert.equal(out.style,template.style);
 assert.deepEqual(out.controls.map(c=>[c.id,c.title]),template.controls.map(c=>[c.id,c.title]),'native IDs, labels and order retained');
 assert.deepEqual(out.controls.map(c=>c.style&~0x10000000),template.controls.map(c=>c.style&~0x10000000),'only visibility styles change');
 // Mouse Holes Closed (0x3fb) is a row of the Scene menu.
 for(const id of [0x3f8,0x401,0x403,0x3f9,0x3fa,0x402,0x3fb])assert.equal(shown(at(id)),false);
 // The Playpen Wallpaper group at Petz 4's size, to the right of the two columns, with its controls where Petz 4's dialog
 // places them in it (preview +8,+13, scroll bar +8,+78, name +10,+100).
 assert.deepEqual([0x52f,0x405,0x3fc,0x3fe].map(id=>[shown(at(id)),at(id).x,at(id).y,at(id).width,at(id).height]),[[true,356,4,92,114],[true,364,17,76,60],[true,364,82,76,17],[true,366,104,71,8]]);
 for(const title of ['Sound Effects','Camera Options'])assert.equal(shown(at(0xffff,title)),false,title);
 assert.equal(shown(at(1)),true);assert.equal(at(1).style&15,1,'BS_DEFPUSHBUTTON');
 assert.deepEqual([1,2,9].map(id=>[at(id).x,at(id).y,at(id).width,at(id).height]),[[226,out.height-23,70,15],[302,out.height-23,70,15],[378,out.height-23,70,15]],'common footer');
 assert.ok(out.controls.filter(shown).every(c=>c.x>=0&&c.x+c.width<=out.width&&c.y+c.height<=out.height));
 assert.equal(template.controls.find(c=>c.id===0x527).y,122,'the parsed template is not changed');
});
// Every group and row of the window, the native ones (from the layout) and the port's (from the extension given every
// service), each a rectangle [x, y, width, height] in dialog units.
async function generalOptionsBoxes(overrides={},roomDownloads=null){
 const uiConfiguration={roomSet:'restored',...overrides};
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const setting=enabled=>({enabled,set(value){this.enabled=value;}});
 const out=browserGeneralOptionsLayout(dialog128(),{uiConfiguration,roomDownloads}),shown=c=>Boolean(c.style&0x10000000);
 const node=createBrowserGeneralOptionsExtension({uiConfiguration,roomDownloads,petLimit:createBrowserPetLimitSetting(),frameRate:{fps:20,set(){}},rateOverlay:setting(false),gpuDrawing:{...setting(false),available:true},voiceFeedback:setting(true),
  onOptionsRequest(){},widescreenPlayrooms:setting(true),gameplay:{hideCertificate:setting(false),skipTravelIntros:setting(false),familiesInAllRooms:setting(false),disableAnts:setting(false),disableCockroaches:setting(false)},nameTags:setting(false),skipIntro:setting(false),backupReminders:setting(true),petAutosave:createBrowserPetAutosaveSettings(),language:{locale:'en',set(){}}})(doc);
 const px=element=>['left','top','width','height'].map(key=>Number.parseFloat(element.style[key]));
 const groups=[...out.controls.filter(c=>shown(c)&&(c.style&15)===7).map(c=>({name:c.title.length>1?c.title:c.id,rect:[c.x,c.y,c.width,c.height]})),
  ...node.children.filter(c=>c.getAttribute('role')==='group').map(c=>({name:c.dataset.optionsGroup,rect:px(c)}))];
 const rows=[...out.controls.filter(c=>shown(c)&&(c.style&15)!==7&&![1,2,9,0xffff].includes(c.id)).map(c=>({name:c.id,rect:[c.x,c.y,c.width,c.height]})),
  ...node.children.filter(c=>c.tag==='label').map(c=>({name:c.children[1].textContent,rect:px(c)}))];
 return{out,node,groups,rows,footer:[2,9].map(id=>out.controls.find(c=>c.id===id))};
}
const inside=([x,y,w,h],[gx,gy,gw,gh])=>x>=gx&&x+w<=gx+gw&&y>=gy&&y+h<=gy+gh;
test('General Options stands every group on one grid, 4 units apart, and Cancel and Help sit under the taller column',async()=>{
 // The Playpen Wallpaper group keeps Petz 4's own places (checked in the layout test above), off this grid.
 const boxes=await generalOptionsBoxes(),wallpaper=new Set(['Playpen Wallpaper',0x405,0x3fc,0x3fe]),{footer,out}=boxes;
 const groups=boxes.groups.filter(g=>!wallpaper.has(g.name)),rows=boxes.rows.filter(r=>!wallpaper.has(r.name));
 // Every row is in one group. In a group each column of rows starts 10 under the group's top, the next row 13 lower,
 // and the group ends 4 under its last row: 13 for each row and 13 more. A row is 154 by 12, 8 in from the group's edge.
 for(const row of rows)assert.equal(groups.filter(group=>inside(row.rect,group.rect)).length,1,String(row.name));
 for(const {name,rect:[gx,gy,gw,gh]} of groups){
  const mine=rows.filter(row=>inside(row.rect,[gx,gy,gw,gh])),columns=[...new Set(mine.map(row=>row.rect[0]))];
  assert.ok(mine.length,String(name));
  for(const x of columns){
   const ys=mine.filter(row=>row.rect[0]===x).map(row=>row.rect[1]).sort((a,b)=>a-b);
   assert.deepEqual(ys,ys.map((_,i)=>gy+10+13*i),String(name));
  }
  assert.equal(gh,13*Math.max(...columns.map(x=>mine.filter(row=>row.rect[0]===x).length))+13,String(name));
  assert.ok(columns.every(x=>x===gx+8||x===190),String(name));
 }
 for(const row of rows)if(row.name!==0x473)assert.equal(row.rect[2],154,String(row.name));
 const column=x=>groups.filter(group=>group.rect[0]===x).sort((a,b)=>a.rect[1]-b.rect[1]);
 const left=column(4),right=column(182);
 assert.deepEqual(left.map(group=>group.name),['gameplay','Supply Case','Help','Startup','Warnings and Confirmations']);
 assert.deepEqual(right.map(group=>group.name),['display',0x527,0x528,'intro','language','backups']);
 for(const list of [left,right]){
  assert.equal(list[0].rect[1],4);
  for(let i=1;i<list.length;i++)assert.equal(list[i].rect[1],list[i-1].rect[1]+list[i-1].rect[3]+4,String(list[i].name));
 }
 const groupRows=group=>rows.filter(row=>inside(row.rect,group.rect)).sort((a,b)=>a.rect[1]-b.rect[1]).map(row=>row.name);
 assert.deepEqual(groupRows(left[0]),['Room Set','Widescreen Playrooms','Maximum Pets Out','Draw Name Tags On Petz',"Don't Show The Happy Pet Certificate",'Skip Travel Intros','Parents And Babies In Every Room'],'the Scene menu has Mouse Holes Closed, Disable Ants and Disable Cockroaches');
 assert.deepEqual(new Set(groupRows(right.at(-1))),new Set(['Backup Reminders','Automatically Save Active Pets','Save Every']));
 assert.equal(boxes.node.focusable()[0],find(boxes.node,'Room Set'));
 const end=list=>list.at(-1).rect[1]+list.at(-1).rect[3],bottom=Math.max(end(left),end(right))+4;
 assert.deepEqual(footer.map(c=>c.y),[bottom,bottom]);assert.equal(out.height,bottom+15+8);
 const reset=out.controls.find(c=>c.id===0x473),text=out.controls.find(c=>c.title==='Turn All Warnings && Confirmations On');
 assert.deepEqual([reset.width,reset.height],[28,13]);assert.deepEqual([text.x,text.y,text.width,text.height],[reset.x+32,reset.y+3,122,11]);
});
test('General Options closes the gap of a row a deployment hides and puts Room downloads under both columns',async()=>{
 const full=await generalOptionsBoxes(),without=await generalOptionsBoxes({hidden:['menu.options.voice_commands']});
 const group=(boxes,name)=>boxes.groups.find(g=>g.name===name)?.rect;
 assert.equal(group(without,'Help')[3],26);assert.equal(group(without,'Startup')[1],group(full,'Startup')[1]-13);
 const plain=await generalOptionsBoxes({hidden:['menu.options.frame_rate','menu.options.general_options.fps_overlay','menu.options.general_options.gpu_drawing']});
 assert.equal(group(plain,'display'),undefined);assert.deepEqual([group(plain,'gameplay')[1],group(plain,0x527)[1]],[4,4]);
 const hidden=await generalOptionsBoxes({hidden:[BROWSER_BACKUP_REMINDERS_CONTROL,'menu.options.general_options.name_tags']});
 assert.equal(group(hidden,'gameplay')[3],group(full,'gameplay')[3]-13);
 assert.equal(group(await generalOptionsBoxes({hidden:[BROWSER_PET_LIMIT_CONTROL]}),'gameplay')[3],group(full,'gameplay')[3]-13);
 assert.equal(group(hidden,'backups')[3],group(full,'backups')[3]-13);
 const rooms=await generalOptionsBoxes({},{snapshot:()=>({enabled:true,loaded:0,total:1,background:'idle'}),subscribe:()=>()=>{}});
 const top=full.footer[0].y;
 assert.deepEqual(group(rooms,'roomDownloads'),[4,top,348,60]);assert.deepEqual(rooms.footer.map(c=>c.y),[top+64,top+64]);assert.equal(rooms.out.height,full.out.height+64);
});

// The window on the actual dialog platform and window platform over a small DOM (built as
// tests/petz/browser-native-dialog-grip.test.mjs builds it): dialog 128 from the rows above, laid out by
// browserGeneralOptionsLayout, with the close command browser-native-application.js gives General Options (IDOK) and a
// procedure that records the commands it gets.
class Node{
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attrs={};this.events={};this.classList={add:()=>{},toggle:()=>{}};}
 appendChild(n){this.children.push(n);n.parentElement=this;return n;}
 append(...nodes){nodes.forEach(n=>this.appendChild(n));}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){(this.events[k]??=[]).push(f);}removeEventListener(k,f){this.events[k]=(this.events[k]??[]).filter(g=>g!==f);}
 fire(k,event={}){const e={target:this,prevented:false,preventDefault(){this.prevented=true;},stopPropagation(){},...event};for(const f of [...this.events[k]??[]])f(e);return e;}
 focus(){this.ownerDocument.activeElement=this;}contains(n){return n===this||this.children.some(c=>c.contains(n));}
 get isConnected(){return true;}
 get offsetWidth(){return Number.parseFloat(this.style.width)||0;}get offsetHeight(){return Number.parseFloat(this.style.height)||0;}
 getBoundingClientRect(){const left=Number.parseFloat(this.style.left)||0,top=Number.parseFloat(this.style.top)||0;return{left,top,right:left+this.offsetWidth,bottom:top+this.offsetHeight,width:this.offsetWidth,height:this.offsetHeight};}
}
// DIALOG 128's bytes: its style (WS_VISIBLE, WS_CAPTION, WS_SYSMENU, DS_CENTER, DS_SETFONT), MS Sans Serif 8 and every
// row above, the scroll bar (class 132) and the Statics (130) among the buttons (128).
function dialog128Bytes(){
 const a=[],word=n=>a.push(n&255,(n>>>8)&255),dword=n=>{word(n);word(n>>>16);},text=value=>{for(const c of value)word(c.charCodeAt(0));word(0);};
 dword(0x90c808c0);dword(0);word(DIALOG_128.length);for(const n of [0,0,268,281])word(n);word(0);word(0);text('General Options');word(8);text('MS Sans Serif');
 for(const [id,title,x,y,width,height,style] of DIALOG_128){
  const kind=id===0x3fc?132:id===0x3fe||id===0x405||id===0xffff&&(style&15)!==7?130:128;
  while(a.length%4)a.push(0);dword(style);dword(0);for(const n of [x,y,width,height,id])word(n);word(65535);word(kind);text(title);word(0);
 }
 return Uint8Array.from(a);
}
async function generalOptionsWindow({extension=null}={}){
 const [{createBrowserIntroDialogPlatform},{createBrowserWindowPlatform},{NATIVE_GENERAL_OPTIONS_DIALOG}]=await Promise.all([import('../../web/petz/browser-intro-dialog-platform.js'),import('../../web/petz/browser-window-platform.js'),import('../../web/petz/native-general-options.js')]);
 const doc={adoptedStyleSheets:[],activeElement:null,defaultView:{CSSStyleSheet:class{replaceSync(){}},setTimeout:()=>0},createElement(tag){return new Node(this,tag);}};
 const container=doc.createElement('div');Object.assign(container.style,{left:'0px',top:'0px',width:'1024px',height:'768px'});
 const data=dialog128Bytes(),commands=[],scrolls=[];let next=1;
 const api=createBrowserIntroDialogPlatform({},{container,resourceServices:{findResource:()=>1,loadResource:()=>1,lockResource:()=>data,freeResource:()=>{}},messagePlatform:{createWindow:()=>next++,destroyWindow:()=>{}},surface:{bindWindow(){},unbindWindow(){}},
  windowPlatform:createBrowserWindowPlatform({bytes(){}}),viewport:()=>({left:0,top:0,right:1024,bottom:768}),
  resolveProcedure:()=>({procedure:(_h,message,wp,lp)=>{if(message===0x110)return 1;if(message===0x111)commands.push(wp&65535);if(message===0x114)scrolls.push([wp,lp]);return 0;}}),
  extension:({entry,doc:d,units})=>entry===NATIVE_GENERAL_OPTIONS_DIALOG&&extension?extension(d,{units}):null,
  templateOverride:({entry,template})=>entry===NATIVE_GENERAL_OPTIONS_DIALOG?browserGeneralOptionsLayout(template):null,closeCommand:({entry})=>entry===NATIVE_GENERAL_OPTIONS_DIALOG?1:2});
 const hwnd=api.hostServices.createDialogParamA({},128,null,NATIVE_GENERAL_OPTIONS_DIALOG,0),element=api.element(hwnd),control=id=>api.element(api.hostServices.getDlgItem(hwnd,id));
 const walk=node=>[node,...node.children.flatMap(walk)];
 return{api,hwnd,doc,element,control,commands,scrolls,close:walk(element).find(node=>node.className==='nd-close')};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('General Options starts on OK, the caption X, Escape and Enter send IDOK, and Cancel sends IDCANCEL',async()=>{
 const f=await generalOptionsWindow();
 assert.equal(f.control(1).style.display,'','OK is visible');assert.deepEqual([f.control(2).style.display,f.control(9).style.display],['','']);
 assert.equal(f.doc.activeElement,f.control(1),'WM_INITDIALOG answered TRUE: the first visible, enabled tab stop');
 for(const id of [2,9]){f.element.fire('keydown',{key:'Tab'});assert.equal(f.doc.activeElement,f.control(id));}
 f.element.fire('keydown',{key:'Escape'});await settle();assert.deepEqual(f.commands,[1],'Escape: IDOK, which keeps the changes');
 f.element.fire('keydown',{key:'Enter'});await settle();assert.deepEqual(f.commands,[1,1],'Enter presses the default button');
 assert.ok(f.close,'the caption has its close button');f.close.fire('click');await settle();assert.deepEqual(f.commands,[1,1,1],'the X: WM_CLOSE unhandled, then IDOK');
 f.control(2).fire('click');await settle();assert.deepEqual(f.commands,[1,1,1,2],'Cancel puts everything back');
});

test('General Options accepts the mouse wheel anywhere in the Playpen Wallpaper group and cleans up on close',async()=>{
 const f=await generalOptionsWindow({extension:createBrowserGeneralOptionsExtension({frameRate:{fps:20,set(){}}})});
 const barHwnd=f.api.hostServices.getDlgItem(f.hwnd,0x3fc);
 const [group,preview,bar,name]=[0x52f,0x405,0x3fc,0x3fe].map(id=>f.control(id));
 // Group sits behind its controls so clicks/drags on the scroll bar stay unobstructed while gaps still take the wheel.
 assert.deepEqual([group.style.pointerEvents,group.style.zIndex],['auto','0']);
 assert.deepEqual([preview.style.pointerEvents,preview.style.zIndex],['auto','1']);
 assert.deepEqual([bar.style.zIndex,name.style.zIndex],['1','1']);
 for(const target of [preview,bar,name,group]){
  const down=target.fire('wheel',{wheelDeltaY:-120,deltaY:100,deltaMode:0});
  assert.equal(down.prevented,true);assert.deepEqual(f.scrolls.at(-1),[1,barHwnd]);
  const up=target.fire('wheel',{wheelDeltaY:120,deltaY:-100,deltaMode:0});
  assert.equal(up.prevented,true);assert.deepEqual(f.scrolls.at(-1),[0,barHwnd]);
 }
 // Horizontal wheel and shared partial-notch accumulation across preview and bar.
 f.scrolls.length=0;
 preview.fire('wheel',{wheelDeltaX:-120,deltaX:100,deltaMode:0});
 assert.deepEqual(f.scrolls,[[1,barHwnd]]);
 preview.fire('wheel',{wheelDeltaY:-60,deltaY:50,deltaMode:0});
 assert.equal(f.scrolls.length,1);
 bar.fire('wheel',{wheelDeltaY:-60,deltaY:50,deltaMode:0});
 assert.deepEqual(f.scrolls,[[1,barHwnd],[1,barHwnd]]);
 // Disabling the scroll bar suppresses the wheel on every Playpen Wallpaper element.
 f.scrolls.length=0;f.api.hostServices.enableWindow(barHwnd,0);
 for(const target of [preview,bar,name,group])assert.equal(target.fire('wheel',{wheelDeltaY:-120,deltaY:100,deltaMode:0}).prevented,false);
 assert.deepEqual(f.scrolls,[]);
 f.api.hostServices.enableWindow(barHwnd,1);
 f.api.hostServices.destroyWindow(f.hwnd);
 for(const target of [preview,bar,name,group])assert.deepEqual(target.events.wheel??[],[]);
});

test('General Options omits Fast weather even with an old disabled setting',()=>{
 assert.equal(createBrowserGeneralOptionsExtension({weatherFast:{enabled:false}})(doc),null);
});

test('Cancel/error restore live previews; a close that keeps (IDOK) keeps them; repeated close is inert',()=>{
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
 for(const label of ['Prevent Neglect While Put Away','Prevent Neglect While Game Is Closed','Cats Hunt And Eat Mice','Petz Grow Up While Game Is Closed','Adoptable pigs and bunnies (on reload)'])assert.equal(find(node,label),undefined,label);
 assert.equal(node.children.some(c=>c.dataset.optionsGroup==='pets'),false);
 neglect.enabled=true;node.finish(2);assert.equal(neglect.enabled,true,'closing General Options does not touch them');
});

test('pet autosave controls preview both fields and Cancel restores one complete preference',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const s=createBrowserPetAutosaveSettings(),node=createBrowserGeneralOptionsExtension({petAutosave:s})(doc),box=find(node,'Automatically Save Active Pets'),select=find(node,'Save Every');
 assert.equal(box.checked,true);assert.equal(select.value,'60');assert.deepEqual(select.children.map(o=>[o.value,o.textContent]),[['30','30 Seconds'],['60','1 Minute'],['120','2 Minutes'],['300','5 Minutes']]);
 select.value='120';select.fire('change');box.checked=false;box.fire('change');assert.deepEqual(s.snapshot(),{enabled:false,intervalSeconds:120});assert.equal(select.disabled,true);select.value='300';select.fire('change');assert.equal(s.snapshot().intervalSeconds,120);
 node.finish(2);assert.deepEqual(s.snapshot(),{enabled:true,intervalSeconds:60});node.finish(0,null,{commandId:1});assert.equal(s.snapshot().intervalSeconds,60);
 const ok=createBrowserGeneralOptionsExtension({petAutosave:s})(doc);find(ok,'Save Every').value='300';find(ok,'Save Every').fire('change');ok.finish(0,null,{commandId:1});assert.equal(s.snapshot().intervalSeconds,300);
 const failure=createBrowserGeneralOptionsExtension({petAutosave:s})(doc);find(failure,'Automatically Save Active Pets').checked=false;find(failure,'Automatically Save Active Pets').fire('change');failure.finish(0,Error('closed'),{commandId:1});assert.deepEqual(s.snapshot(),{enabled:true,intervalSeconds:300});
});
test('autosave policy and subscription preserve stable native control identity',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');const s=createBrowserPetAutosaveSettings(),keys=['menu.options.general_options.pet_autosave','menu.options.general_options.pet_autosave_interval'];assert.equal(createBrowserGeneralOptionsExtension({petAutosave:s,uiConfiguration:{hidden:keys}})(doc),null);
 const node=createBrowserGeneralOptionsExtension({petAutosave:s,uiConfiguration:{disabled:keys}})(doc),box=find(node,'Automatically Save Active Pets'),select=find(node,'Save Every');assert.ok(box.disabled&&select.disabled);box.checked=false;box.fire('change');select.value='30';select.fire('change');assert.deepEqual(s.snapshot(),{enabled:true,intervalSeconds:60});s.update({enabled:false,intervalSeconds:120});assert.equal(box.checked,false);assert.equal(select.value,'120');node.finish(0,null,{commandId:1});s.update({enabled:true});assert.equal(box.checked,false,'subscription removed on close');
});

test('General translated Display labels retain rate values, numeric writes, rollback and stable group',()=>{
 const calls=[],frameRate={fps:20,set(v){calls.push(v);this.fps=v;}},rateOverlay={enabled:false,set(v){this.enabled=v;}};
 const i18n=createBrowserI18n({messages:{'general.display.title':'<Display>','general.presentationFps':'Draw rate','general.originalRate':'Original speed','general.fpsOverlay':'Show counters'}});
 const node=createBrowserGeneralOptionsExtension({frameRate,rateOverlay,i18n})(doc,{units:{x:n=>n*2,y:n=>n*3}}),fps=find(node,'Draw rate'),overlay=find(node,'Show counters');
 assert.ok(fps&&overlay);assert.deepEqual(fps.children.map(o=>[o.value,o.textContent]),[['20','Original speed'],['40','40'],['60','60']]);
 const group=node.children.find(c=>c.dataset.optionsGroup==='display'&&c.getAttribute('role')==='group');assert.equal(group.getAttribute('aria-label'),'<Display>');assert.equal(group.style.left,'364px','right column in scaled dialog units');assert.equal(group.children[1].textContent,'<Display>');assert.equal(group.children[1].children.length,0);
 fps.value='60';fps.fire('change');overlay.checked=true;overlay.fire('change');assert.equal(frameRate.fps,60);assert.equal(rateOverlay.enabled,true);node.finish(2);assert.deepEqual(calls,[60,20]);assert.equal(rateOverlay.enabled,false);
});

test('General translated checkboxes retain separate settings, subscriptions and keep/Cancel semantics',()=>{
 const controls=[['rateOverlay','general.fpsOverlay'],['voiceFeedback','general.voiceFeedback'],['nameTags','general.nameTags']];
 const calls=[],services={},messages={};
 for(const [key,id]of controls){const listeners=new Set();messages[id]='Label '+key;services[key]={enabled:false,set(value){this.enabled=value;calls.push([key,value]);for(const f of listeners)f();},subscribe(f){listeners.add(f);return()=>listeners.delete(f);}};}
 const i18n=createBrowserI18n({messages}),node=createBrowserGeneralOptionsExtension({...services,i18n})(doc);
 for(const [key]of controls){const box=find(node,'Label '+key);assert.ok(box);box.checked=true;box.fire('change');assert.deepEqual(calls.at(-1),[key,true]);}
 services.nameTags.set(false);assert.equal(find(node,'Label nameTags').checked,false);assert.equal(services.voiceFeedback.enabled,true,'the settings remain independent');
 node.finish(2);assert.ok(Object.values(services).every(s=>!s.enabled));const prior=calls.length;node.finish(2);assert.equal(calls.length,prior);
 services.rateOverlay.set(true);assert.equal(find(node,'Label rateOverlay').checked,true,'unsubscribed controls retain last visible value');
 const kept=createBrowserGeneralOptionsExtension({...services,i18n})(doc);const box=find(kept,'Label nameTags');box.checked=true;box.fire('change');kept.finish(0,null,{commandId:1});assert.equal(services.nameTags.enabled,true);
});

test('General translated labels cannot bypass hidden and disabled stable policy keys',()=>{
 const i18n=createBrowserI18n({messages:{'general.presentationFps':'Rate','general.nameTags':'Name tags','general.fpsOverlay':'Counters'}}),writes=[];
 const frameRate={fps:20,set(v){writes.push(v);this.fps=v;}},nameTags={enabled:false,set(){throw Error('disabled');}},rateOverlay={enabled:false,set(){throw Error('hidden');}};
 const node=createBrowserGeneralOptionsExtension({i18n,frameRate,nameTags,rateOverlay,uiConfiguration:{hidden:['command.61040','menu.options.general_options.fps_overlay'],disabled:['command.61060','menu.options.general_options.name_tags']}})(doc);
 const rate=find(node,'Rate');assert.ok(rate);assert.deepEqual(rate.children.map(o=>[o.value,o.disabled]),[['20',false],['60',true]]);rate.value='60';rate.fire('change');assert.equal(rate.value,'20');assert.deepEqual(writes,[]);
 const box=find(node,'Name tags');assert.ok(box.disabled);box.checked=true;box.fire('change');assert.equal(box.checked,false);assert.equal(find(node,'Counters'),undefined);node.finish(0,null,{commandId:1});
});

test('General translated existing group titles preserve English dataset identities and fallback',async()=>{
 const {createBrowserPetAutosaveSettings}=await import('../../web/petz/browser-pet-autosave-settings.js');
 const i18n=createBrowserI18n({messages:{'general.language.title':'Locale choices','general.backups.title':'Backup settings','general.display.title':'Screen'}}),language={locale:'en',set(){}};
 const node=createBrowserGeneralOptionsExtension({i18n,language,petAutosave:createBrowserPetAutosaveSettings(),frameRate:{fps:20,set(){}}})(doc);
 const groups=node.children.filter(c=>c.getAttribute('role')==='group').map(c=>[c.dataset.optionsGroup,c.getAttribute('aria-label')]);assert.deepEqual(Object.fromEntries(groups),{gameplay:'Gameplay',display:'Screen',language:'Locale choices',backups:'Backup settings'});
 assert.ok(find(node,'Presentation FPS'));assert.ok(find(node,'Language'));assert.ok(find(node,'Automatically Save Active Pets'));node.finish(0,null,{commandId:1});
});

test('Widescreen playrooms defaults to the device and remembers a General Options choice',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const setting=options=>createBrowserWidescreenPlayroomsSetting({storage,...options});
 const phone={userAgentData:{mobile:true}};
 for(const navigator of [phone,{userAgent:'Android'},{platform:'MacIntel',maxTouchPoints:5}]){
  assert.equal(setting({navigator}).enabled,false);
 }
 assert.equal(setting({navigator:{platform:'Win32',maxTouchPoints:10}}).enabled,true);
 assert.equal(setting({navigator:phone,desktopBuild:true}).enabled,true);
 assert.equal(values.size,0);
 const widescreenPlayrooms=setting({navigator:phone}),open=()=>createBrowserGeneralOptionsExtension({widescreenPlayrooms})(doc);
 const node=open(),box=find(node,'Widescreen Playrooms');assert.equal(box.checked,false);
 box.checked=true;box.fire('change');assert.equal(widescreenPlayrooms.enabled,true);
 node.finish(2);assert.equal(widescreenPlayrooms.enabled,false);
 const next=open(),choice=find(next,'Widescreen Playrooms');choice.checked=true;choice.fire('change');next.finish(0,null,{commandId:1});
 assert.equal(values.get(BROWSER_WIDESCREEN_PLAYROOMS_KEY),'true');assert.equal(setting({navigator:phone}).enabled,true);
 assert.equal(createBrowserGeneralOptionsExtension({widescreenPlayrooms,uiConfiguration:{hidden:[BROWSER_WIDESCREEN_PLAYROOMS_CONTROL]}})(doc),null);
});
