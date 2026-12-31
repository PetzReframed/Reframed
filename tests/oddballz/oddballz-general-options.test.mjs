// General Options (dialog 613, web/oddballz/app.js bindOddballzGeneralOptions) has no OK: every option takes effect as it
// is changed, as in Petz 5's General Options; Cancel puts back what the window opened with, and the caption's X, Escape
// and Enter close it and keep everything. Draw name tags on Oddballz, Backup reminders and Show FPS / TPS overlay, the
// port's options on or off, are boxes of this window, with their settings and storage keys, and the Options menu has no
// rows for them. The page is a small model: the dialog's elements as event targets, the dialog closing as a <dialog>
// does (its close event).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ODDBALLZ_MENU,bindOddballzGeneralOptions,oddballzCreatureOpacity,manageOddballzDialogs,oddballzNameTagsOf,oddballzRateOverlayOf} from '../../web/oddballz/app.js';
import {createOddballzGameSpeed} from '../../web/oddballz/game-speed.js';
import {ODDBALLZ_NAME_TAGS_KEY,createOddballzNameTagsSetting} from '../../web/oddballz/name-tags.js';
import {ODDBALLZ_BACKUP_REMINDERS_KEY,createOddballzBackupRemindersSetting,oddballzBackupRemindersOf} from '../../web/oddballz/backup-page.js';
import {ODDBALLZ_DIALOG_PLANS,ODDBALLZ_GENERAL_PORT_CONTROLS,oddballzGeneralOptionsTemplate} from '../../web/oddballz/classic-dialogs.js';
import {oddballzDialogTemplate} from '../../web/oddballz/dialog-templates.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserRateOverlaySetting,BROWSER_RATE_OVERLAY_KEY} from '../../web/shared/browser-rate-overlay.js';

const html=fs.readFileSync(new URL('../../web/oddballz/index.html',import.meta.url),'utf8'),t=createBrowserI18n().t;
const kept=()=>{const values=new Map();return{values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};};
// The window with every box: the world's four options (Shell words and their profile rows), the port's three, and the
// buttons. change() ticks or unticks a box as a browser does: its checked state, then its change event.
function generalOptions({storage=kept(),gameSpeed=createOddballzGameSpeed(kept()),nameTags=createOddballzNameTagsSetting(kept()),backupReminders=createOddballzBackupRemindersSetting(kept()),rateOverlay=createBrowserRateOverlaySetting({storage:kept()}),shell={field43a:0,field440:1,field442:1,field436:0}}={}){
 const box=()=>Object.assign(new EventTarget(),{checked:false,focus(){}}),writes=[];
 const form=new EventTarget(),button=new EventTarget(),cancel=new EventTarget();
 const dialog=Object.assign(new EventTarget(),{open:false,show(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event('close'));},querySelector:()=>form});
 const nodes={'odd-general-speed':Object.assign(box(),{setAttribute(key,value){this[key]=value;}}),'odd-general-speed-value':{},'oddballz-general':button,'odd-general-dialog':dialog,'odd-general-cancel':cancel,
  'odd-general-feed':box(),'odd-general-popup':box(),'odd-general-tips':box(),'odd-general-grub':box(),'odd-general-name-tags':box(),'odd-general-backup-reminders':box(),'odd-general-fps-overlay':box()};
 // As the page has them: the rows the world may not have are hidden until the binder shows them; Show On-screen Tips is shown.
 for(const id of ['feed','popup','tips','grub'])nodes[`odd-general-${id}-row`]={hidden:id!=='tips'};
 for(const id of ['name-tags','backups','display','speed'])nodes[`odd-general-${id}-group`]={hidden:true};
 const world={retail:true,slimeFood:{},shelfPopup:{},textTips:{},foodOwners:[],shell:{...shell},scene:{writeToyOptions:changes=>{writes.push([...changes]);return true;}}};
 nodes['odd-general-opacity']=Object.assign(box(),{setAttribute(key,value){this[key]=value;}});
 nodes['odd-general-opacity-group']={hidden:true};nodes['odd-general-opacity-value']={};nodes['odd-general-opacity-reset']=box();
 world.creatureOpacity=oddballzCreatureOpacity(storage);
 const bound=bindOddballzGeneralOptions({getElementById:id=>nodes[id]},world,()=>{},{nameTags,backupReminders,rateOverlay,gameSpeed,storage});
 const input=name=>nodes['odd-general-'+name];
 const change=(name,checked)=>{input(name).checked=checked;input(name).dispatchEvent(new Event('change'));};
 return{bound,dialog,form,nodes,world,writes,nameTags,backupReminders,rateOverlay,gameSpeed,input,change,open:()=>button.dispatchEvent(new Event('click')),cancel:()=>cancel.dispatchEvent(new Event('click'))};
}

test('every check box applies as it is changed, and Cancel puts back what the window opened with',()=>{
 const f=generalOptions();assert.equal(f.bound,f.dialog);
 assert.deepEqual(['feed','popup','tips','grub'].map(id=>f.nodes[`odd-general-${id}-row`].hidden),[false,false,false,false]);
 f.open();assert.deepEqual(['feed','popup','tips','grub'].map(f.input).map(box=>box.checked),[false,true,true,false]);
 // Each change sets its Shell word and saves its profile row at once, with the window still open.
 f.change('feed',true);f.change('popup',false);f.change('tips',false);f.change('grub',true);
 assert.deepEqual([f.world.shell.field43a,f.world.shell.field440,f.world.shell.field442,f.world.shell.field436,f.dialog.open],[1,0,0,1,true]);
 assert.deepEqual(f.writes,[[[0x30,1]],[[0x3a,0]],[[0x60,0]],[[0x2f,1]]]);
 // Changed back by hand, then Cancel: only what still differs is put back and saved, in one save.
 f.change('grub',false);f.writes.length=0;f.cancel();
 assert.deepEqual([f.world.shell.field43a,f.world.shell.field440,f.world.shell.field442,f.world.shell.field436,f.dialog.open],[0,1,1,0,false]);
 assert.deepEqual(f.writes,[[[0x30,0],[0x3a,1],[0x60,1]]]);
 assert.deepEqual(['feed','popup','tips','grub'].map(f.input).map(box=>box.checked),[false,true,true,false]);
 // A change while the window is closed does nothing (the page cannot make one).
 f.writes.length=0;f.change('feed',true);assert.deepEqual([f.world.shell.field43a,f.writes],[0,[]]);
});

test('the caption\'s X, Escape and Enter close the window and keep the changes',()=>{
 const f=generalOptions();
 // X: the classic caption's close button is the dialog's cancel request (shared/browser-classic-dialog-layout.js),
 // which General Options does not answer, so the dialog closes; nothing is put back.
 f.open();f.change('tips',false);
 if(f.dialog.dispatchEvent(new Event('cancel',{cancelable:true})))f.dialog.close();
 assert.deepEqual([f.dialog.open,f.world.shell.field442,f.writes],[false,0,[[[0x60,0]]]]);
 // Escape: the page sends the dialog the same request (manageOddballzDialogs).
 const doc=Object.assign(new EventTarget(),{defaultView:{MutationObserver:class{observe(){}},Event},querySelectorAll:()=>[f.dialog],getElementById:()=>null});
 manageOddballzDialogs(doc);f.open();f.change('grub',true);
 const escape=Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'});Object.defineProperty(escape,'target',{value:{closest:selector=>selector==='dialog[open]'&&f.dialog.open?f.dialog:null}}); //a key in the open dialog
 doc.dispatchEvent(escape);assert.deepEqual([f.dialog.open,f.world.shell.field436],[false,1]);
 // Enter on a box submits the form: closed and kept.
 f.open();f.change('popup',false);f.form.dispatchEvent(new Event('submit',{cancelable:true}));
 assert.deepEqual([f.dialog.open,f.world.shell.field440],[false,0]);
 assert.deepEqual(f.writes,[[[0x60,0]],[[0x2f,1]],[[0x3a,0]]],'nothing written again at a close');
});

test('a save that failed is made again with the next change, or when the window closes and keeps',async()=>{
 const f=generalOptions();let fail=true;
 f.world.scene.writeToyOptions=changes=>{f.writes.push([...changes]);const failed=fail;fail=false;return Promise.resolve(!failed);};
 f.open();f.change('tips',false);await Promise.resolve();
 // The next change carries the failed row with its own.
 f.change('grub',true);await Promise.resolve();assert.deepEqual(f.writes,[[[0x60,0]],[[0x2f,1],[0x60,0]]]);
 // Failed again, and the window closed by its X: the close makes it again.
 fail=true;f.change('feed',true);await Promise.resolve();f.dialog.close();await Promise.resolve();
 assert.deepEqual(f.writes.slice(2),[[[0x30,1]],[[0x30,1]]]);
 // Nothing left: the next close writes nothing.
 f.open();f.dialog.close();await Promise.resolve();assert.equal(f.writes.length,4);
});

test('Draw name tags on Oddballz and Backup reminders are boxes of General Options, with their settings and keys, and no rows of the Options menu',()=>{
 // The Options menu has no rows for them and no separator of theirs, and the page has no command buttons for them.
 const options=ODDBALLZ_MENU.find(menu=>menu.text==='&Options').rows;
 const flat=rows=>rows.flatMap(row=>Array.isArray(row)?[row]:flat(row.rows));
 assert.equal(flat(options).some(row=>[61609,61610].includes(row[0])||['oddballz-name-tags','oddballz-backup-reminders'].includes(row[2])),false);
 assert.deepEqual(options.at(-1).text,'&Restore Original Colors','the menu\'s own rows end with Restore Original Colors');
 assert.doesNotMatch(html,/id="oddballz-name-tags"|id="oddballz-backup-reminders"/);
 // In the window: each in a group of its own, with the catalogue's words (Petz 5's General Options groups for them).
 const general=/<dialog id="odd-general-dialog"[^>]*>([\s\S]*?)<\/dialog>/.exec(html)[1];
 assert.match(general,/<fieldset id="odd-general-name-tags-group" hidden>\s*<legend data-i18n="general\.nameTags\.title">Name Tags<\/legend>\s*<label id="odd-general-name-tags-row"><input type="checkbox" id="odd-general-name-tags"> <span data-i18n="oddballz\.nameTags">Draw Name Tags On Oddballz<\/span><\/label>\s*<\/fieldset>/);
 assert.match(general,/<fieldset id="odd-general-backups-group" hidden>\s*<legend data-i18n="general\.backups\.title">Backups<\/legend>\s*<label id="odd-general-backup-reminders-row"><input type="checkbox" id="odd-general-backup-reminders"> <span data-i18n="general\.backupReminders">Backup Reminders<\/span><\/label>\s*<\/fieldset>/);
 assert.deepEqual([t('general.nameTags.title'),t('oddballz.nameTags'),t('general.backups.title'),t('general.backupReminders')],['Name Tags','Draw Name Tags On Oddballz','Backups','Backup Reminders']);
 // Their settings' storage keys; Oddballz has no deployment keys for them.
 assert.deepEqual([ODDBALLZ_NAME_TAGS_KEY,ODDBALLZ_BACKUP_REMINDERS_KEY],['name-tags','backup-reminders']);
 const page={};assert.equal(oddballzNameTagsOf(page,null),oddballzNameTagsOf(page,null),'one name tags setting for a page');assert.equal(oddballzBackupRemindersOf(page),null,'none before File > Back Up... is bound');
 const tags=kept(),reminders=kept(),f=generalOptions({nameTags:createOddballzNameTagsSetting(tags),backupReminders:createOddballzBackupRemindersSetting(reminders)});
 assert.deepEqual([f.nodes['odd-general-name-tags-group'].hidden,f.nodes['odd-general-backups-group'].hidden],[false,false]);
 f.open();assert.deepEqual([f.input('name-tags').checked,f.input('backup-reminders').checked],[false,true],'off and on by default');
 // A change applies at once and is kept.
 f.change('name-tags',true);f.change('backup-reminders',false);
 assert.deepEqual([f.nameTags.enabled,f.backupReminders.enabled,tags.values.get('name-tags'),reminders.values.get('backup-reminders')],[true,false,'true','false']);
 assert.deepEqual(f.writes,[],'they are no profile rows');
 // Cancel puts back what the window opened with.
 f.cancel();assert.deepEqual([f.nameTags.enabled,f.backupReminders.enabled,tags.values.get('name-tags'),reminders.values.get('backup-reminders')],[false,true,'false','true']);
 // Kept by a close; and a change made elsewhere while the window is open (the reminder's "Don't show this again")
 // shows in its box.
 f.open();f.change('name-tags',true);f.backupReminders.set(false);assert.equal(f.input('backup-reminders').checked,false);
 f.dialog.close();assert.deepEqual([f.nameTags.enabled,f.backupReminders.enabled],[true,false]);
 f.open();assert.deepEqual([f.input('name-tags').checked,f.input('backup-reminders').checked],[true,false]);
 // Without its setting a box and its group stay hidden.
 const bare=generalOptions({nameTags:null,backupReminders:null});
 assert.deepEqual([bare.nodes['odd-general-name-tags-group'].hidden,bare.nodes['odd-general-backups-group'].hidden],[true,true]);
});

// Show FPS / TPS overlay, Petz 5's box (general.fpsOverlay), in a Display group of its own (general.display.title), with
// Petz 5's setting (shared/browser-rate-overlay.js) kept in Oddballz's preferences: off by default, applied as it is
// changed (the playpen's readout follows it: oddballz-menubar.test.mjs), put back by Cancel, and no profile row.
test('Show FPS / TPS overlay is a box of General Options in a Display group, applied at once and kept',()=>{
 const general=/<dialog id="odd-general-dialog"[^>]*>([\s\S]*?)<\/dialog>/.exec(html)[1];
 assert.match(general,/<fieldset id="odd-general-display-group" hidden>\s*<legend data-i18n="general\.display\.title">Display<\/legend>\s*<label id="odd-general-fps-overlay-row"><input type="checkbox" id="odd-general-fps-overlay"> <span data-i18n="general\.fpsOverlay">Show FPS \/ TPS Overlay<\/span><\/label>\s*<\/fieldset>/);
 assert.deepEqual([t('general.display.title'),t('general.fpsOverlay')],['Display','Show FPS / TPS Overlay']);
 const flat=rows=>rows.flatMap(row=>Array.isArray(row)?[row]:flat(row.rows));
 assert.equal(flat(ODDBALLZ_MENU.find(menu=>menu.text==='&Options').rows).some(row=>row[0]===61615),false,'no row of the Options menu');
 assert.equal(BROWSER_RATE_OVERLAY_KEY,'petz-port.fps-overlay');
 const page={};assert.equal(oddballzRateOverlayOf(page,null),oddballzRateOverlayOf(page,null),'one setting for a page');
 const rates=kept(),f=generalOptions({rateOverlay:createBrowserRateOverlaySetting({storage:rates})});
 assert.equal(f.nodes['odd-general-display-group'].hidden,false);
 f.open();assert.equal(f.input('fps-overlay').checked,false,'off by default');
 f.change('fps-overlay',true);assert.deepEqual([f.rateOverlay.enabled,rates.values.get(BROWSER_RATE_OVERLAY_KEY),f.dialog.open],[true,'true',true]);
 assert.deepEqual(f.writes,[],'no profile row');
 f.cancel();assert.deepEqual([f.rateOverlay.enabled,rates.values.get(BROWSER_RATE_OVERLAY_KEY)],[false,'false']);
 f.open();f.change('fps-overlay',true);f.dialog.close();assert.equal(f.rateOverlay.enabled,true,'kept by a close');
 f.open();assert.equal(f.input('fps-overlay').checked,true);
 // Without its setting the box and its group stay hidden.
 assert.equal(generalOptions({rateOverlay:null}).nodes['odd-general-display-group'].hidden,true);
});

test('the window has OK, and the port\'s five groups stand where the left-out groups were, the window as much shorter',()=>{
 assert.match(/<dialog id="odd-general-dialog"[^>]*>([\s\S]*?)<\/dialog>/.exec(html)[1],/type="submit" id="odd-general-ok" data-i18n="oddballz\.toys\.ok"/);
 const plan=ODDBALLZ_DIALOG_PLANS.find(plan=>plan.id===613);assert.equal(plan.controls[1],'#odd-general-ok');
 assert.deepEqual(oddballzDialogTemplate(613).controls.find(c=>c.id===1).title,'OK','the transcribed template keeps it');
 // The template the page lays out: dialog 613 with the five groups and their boxes under its last control.
 const made=oddballzGeneralOptionsTemplate(),{nameTags,backupReminders,nameTagsGroup,backupsGroup,rateOverlay,displayGroup}=ODDBALLZ_GENERAL_PORT_CONTROLS;
 assert.equal(plan.template.controls.length,made.controls.length);
 const place=id=>{const c=made.controls.find(item=>item.id===id);return[c.title,c.x,c.y,c.width,c.height,c.style];};
 assert.deepEqual([nameTagsGroup,nameTags,backupsGroup,backupReminders,displayGroup,rateOverlay].map(place),[['Name Tags',4,183,160,26,0x50000007],['',8,193,146,12,0x50010003],['Backups',4,213,160,26,0x50000007],['',8,223,146,12,0x50010003],['Display',4,243,160,26,0x50000007],['',8,253,146,12,0x50010003]]);
 assert.deepEqual([made.width,made.height],[268,336]);
 assert.deepEqual([rateOverlay,displayGroup],[61615,61616],'the port\'s numbers after those of the other two and their groups');
 assert.deepEqual([plan.controls[nameTags],plan.controls[backupReminders],plan.controls[rateOverlay],plan.parents[nameTagsGroup],plan.parents[backupsGroup],plan.parents[displayGroup]],['#odd-general-name-tags-row','#odd-general-backup-reminders-row','#odd-general-fps-overlay-row','#odd-general-name-tags-group','#odd-general-backups-group','#odd-general-display-group']);
});

test('creature opacity applies on the next draw, keeps its own preference and supports Reset and Cancel',()=>{
 const storage=kept(),f=generalOptions({storage}),input=f.input('opacity');
 const slide=percent=>{input.value=String(percent);input.dispatchEvent(new Event('input'));};
 f.open();
 assert.equal(input.value,'100');
 slide(35);
 assert.equal(f.world.creatureOpacity,35);
 assert.equal(f.input('opacity-value').textContent,'35%');
 assert.equal(generalOptions({storage}).world.creatureOpacity,35);
 f.dialog.close();f.open();
 slide(0);
 assert.equal(f.world.creatureOpacity,0);
 f.input('opacity-reset').dispatchEvent(new Event('click'));
 assert.equal(f.world.creatureOpacity,100);
 f.cancel();
 assert.equal(f.world.creatureOpacity,35);
 assert.equal(generalOptions({storage}).world.creatureOpacity,35);
 assert.deepEqual(f.writes,[]);
 storage.setItem('creature-opacity','101');
 assert.equal(generalOptions({storage}).world.creatureOpacity,100);
});

test('the Game Speed slider applies each step immediately, keeps it on close and restores the opening speed on Cancel',()=>{
 const storage=kept(),gameSpeed=createOddballzGameSpeed(storage),f=generalOptions({gameSpeed}),slider=f.input('speed');
 const select=rate=>{slider.value=String(rate);slider.dispatchEvent(new Event('input'));};
 assert.match(html,/<input type="range" id="odd-general-speed" min="0" max="3" step="0.5"/);
 f.open();assert.equal(slider.value,'1');
 for(const [rate,label] of [[0,'Pause'],[0.5,'0.5×'],[1,'1× (Normal)'],[1.5,'1.5×'],[2,'2×'],[2.5,'2.5×'],[3,'3×']]){
  select(rate);assert.equal(gameSpeed.rate,rate);assert.equal(slider['aria-valuetext'],label);assert.equal(f.input('speed-value').textContent,label);
 }
 f.cancel();assert.equal(storage.values.get('game-speed'),'original');
 f.open();select(0);f.dialog.close();assert.equal(createOddballzGameSpeed(storage).rate,0);
 gameSpeed.choose('timer');f.open();select(1.5);f.cancel();assert.equal(gameSpeed.speed,'timer');
});
