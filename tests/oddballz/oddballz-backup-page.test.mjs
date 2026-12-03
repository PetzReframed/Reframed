// File > Back Up... and File > Restore... on the Oddballz page (web/oddballz/backup-page.js): the two rows of the
// File menu, the shared transfer window opened beside the playpen (never modal), what the page asks of a running
// playpen (a save before a backup; a last save and then no more before a restore), the reload after a restore, with
// or without a failure once the playpen has stopped saving, and the sentence the next start says. What a backup holds
// and how a restore writes is tests/oddballz/oddballz-backup.test.mjs. The page is a small model: elements with
// children and listeners, and a window with a tab's session storage.
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBackupSettingsStore} from '../../web/shared/browser-backup-core.js';
import {bindOddballzBackup,oddballzBackupPlaypen,oddballzBackupRemindersOf,oddballzBackupOf,oddballzBackupStores,createOddballzBackupRemindersSetting,ODDBALLZ_BACKUP_REMINDERS_KEY,ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY} from '../../web/oddballz/backup-page.js';
import {oddballzBackupEmpty,oddballzBackupItems,oddballzBackupLeftOut,oddballzRestoreSaid} from '../../web/oddballz/backup.js';
import {ODDBALLZ_MENU,manageOddballzDialogs,mountOddballzPage,watchOddballzDialog} from '../../web/oddballz/app.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';

const t=createBrowserI18n().t,read=name=>fs.readFileSync(new URL('../../web/oddballz/'+name,import.meta.url),'utf8');
const english=JSON.parse(fs.readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
const settle=async()=>{for(let i=0;i<3;i++)await new Promise(resolve=>setImmediate(resolve));};
// The page's notice, kept as what was said: the text, then its kind and options where given.
const noted=said=>(...args)=>said.push(args.filter(value=>value!==undefined));
function page({controls=true}={}){
 const tab=new Map(),reloads=[],downloads=[],ticks=[]; //downloads: the links the page pressed itself, [file name, address]; ticks: the page's repeating timers
 const win={location:{reload:()=>reloads.push(true)},CSSStyleSheet:class{replaceSync(text){this.text=text;}},URL:{createObjectURL:()=>'blob:made',revokeObjectURL(){}},setTimeout:()=>0,
  setInterval:(run,delay)=>{ticks.push({run,delay,cleared:false});return ticks.length;},clearInterval:id=>{ticks[id-1].cleared=true;},
  sessionStorage:{getItem:key=>tab.get(key)??null,setItem:(key,value)=>{tab.set(key,String(value));},removeItem:key=>{tab.delete(key);}}};
 const nodes=new Map(),doc={activeElement:null,adoptedStyleSheets:[],defaultView:win,getElementById:id=>nodes.get(id)??null,querySelectorAll:()=>[]};win.document=doc;
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,hidden:false,textContent:'',parentElement:null,opened:[],
  append(...children){for(const child of children)this.appendChild(child);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},
  insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},
  replaceChildren(...children){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);},
  remove(){const list=this.parentElement?.children;if(list)list.splice(list.indexOf(this),1);this.parentElement=null;},
  showModal(){this.open=true;this.opened.push('modal');},show(){this.open=true;this.opened.push('beside');},close(){this.open=false;},
  setAttribute(key,value){this.attributes[key]=value;},getAttribute(key){return this.attributes[key];},contains(node){for(let n=node;n;n=n.parentElement)if(n===this)return true;return false;},
  get isConnected(){return this===workspace||Boolean(this.parentElement?.isConnected);},
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  click(){if(this.tag==='a')downloads.push([this.download,this.href]);this.fire('click');},focus(){doc.activeElement=this;}});
 const workspace=doc.createElement('div'),game=doc.createElement('div');workspace.appendChild(game);nodes.set('oddballz-window',game);
 if(controls)for(const id of ['oddballz-backup','oddballz-restore']){const button=doc.createElement('button');button.hidden=true;nodes.set(id,button);}
 const all=(node=workspace,out=[])=>{for(const child of node.children){out.push(child);all(child,out);}return out;};
 return{doc,win,tab,reloads,downloads,ticks,nodes,all,workspace,dialog:()=>workspace.children.find(node=>node.tag==='dialog')};
}
// The page's stores and backup.js, as stand-ins that say what was asked of them.
function parts({made=null,restored=null,refuse=null,fail=null}={}){
 const log=[];
 const stores={game:{name:'game'},songs:{name:'songs'},photos:{name:'photos'},eggs:async()=>[],settings:create=>{log.push(['settings',create===createBackupSettingsStore]);return{name:'settings'};},prepare:async()=>{log.push(['prepare']);}};
 const backup={oddballzBackupEmpty,oddballzBackupItems,oddballzBackupLeftOut,oddballzRestoreSaid,
  async exportOddballzBackup(given){log.push(['export',given.game===stores.game,given.songs===stores.songs,given.photos===stores.photos,given.settings?.name]);if(fail)throw fail;return made;},
  async restoreOddballzBackup(given){
   log.push(['restore',given.file.name,given.game===stores.game,given.settings?.name]);
   if(refuse)throw refuse;
   log.push(['asked',await given.beforeRestore({rows:1,songs:0,photos:0,settings:0})]);
   if(fail)throw fail;
   return restored;
  }};
 return{log,stores,load:async()=>backup,core:async()=>({createBackupSettingsStore})};
}
const FILE={name:'made.zip'},MADE={file:FILE,rows:13,songs:2,songBytes:10,photos:1,settings:3,leftOut:{rows:0,songs:0}};
const RESTORED={songs:{imported:2,duplicates:0,kept:0,total:2},photos:{imported:0,duplicates:1,kept:0,total:1},rows:13,settings:3};

test('Back Up... and Restore... follow a separator in the File menu and Exit ends it, as Petz 5\'s do, and their commands are on the page',async()=>{
 assert.deepEqual(ODDBALLZ_MENU[0].rows.slice(-5),[[0,'','oddballz-backup'],[61604,'&Back Up...','oddballz-backup'],[61605,'&Restore...','oddballz-restore'],[0,'','odd-file-exit'],[109,'E&xit','odd-file-exit']]);
 const html=read('index.html'),commands=html.match(/<div id="oddballz-commands" hidden>([\s\S]*?)\n  <\/div>/)[1];
 assert.match(commands,/<button type="button" id="oddballz-backup" aria-haspopup="dialog" data-i18n="oddballz\.file\.backUp" hidden>Backup\.\.\.<\/button>\s*<button type="button" id="oddballz-restore" aria-haspopup="dialog" data-i18n="oddballz\.file\.restore" hidden>Restore\.\.\.<\/button>/);
 // Worded as Petz 5 words its rows (the action's name and three full stops).
 assert.deepEqual([english['oddballz.file.backUp'],english['oddballz.file.restore']],[english['action.backup']+'...',english['action.restore']+'...']);
 assert.equal(english['action.backup'],'Backup','the feature\'s name is one word');
 for(const key of ['oddballz.backup.title','oddballz.restore.title','oddballz.backup.none','oddballz.backup.eggs','oddballz.backup.settings','oddballz.backup.complete','oddballz.restore.complete','oddballz.restore.failed','oddballz.count.song','oddballz.backup.leftOutRows','oddballz.backup.leftOutSongs'])assert.ok(english[key],key);
 // A mounted page lets the player use both commands before starting the game.
 const f=page(),frame={start:f.doc.createElement('button'),progress:{hidden:true},label:{},overlay:{style:{}},notice(){}};
 const visit=await mountOddballzPage(f.doc,{win:f.win,t,frame,indexedDB:memoryOrigin().indexedDB,
  fetch:async()=>({ok:true,json:async()=>({format:'oddballz-status-v1',milestone:1,milestones:1,name:'test'})})});
 assert.equal(visit.snapshot().phase,'idle');
 for(const kind of ['backup','restore']){
  f.nodes.get('oddballz-'+kind).click();
  assert.equal(f.dialog().dataset.playerTransfer,kind);
  f.dialog().fire('cancel');
 }
 const source=read('backup-page.js');
 assert.match(source,/from '\.\.\/shared\/browser-player-transfer-panel\.js'/);assert.match(source,/modal:\(\)=>!playpens\.has\(doc\)/);
 assert.doesNotMatch(source.replace(/^\s*\/\/.*$/gm,''),/showModal|\.confirm\(|\.alert\(|\.prompt\(/);
 assert.equal(fs.readFileSync(new URL('../../web/petz/browser-player-transfer-panel.js',import.meta.url),'utf8').includes("export {createBrowserPlayerTransferPanel} from '../shared/browser-player-transfer-panel.js';"),true);
});

test('the page shows the two commands and opens Petz 5\'s transfer window beside the playpen, never over a stopped page',async()=>{
 assert.equal(bindOddballzBackup(page({controls:false}).doc,t,parts()),null);
 const f=page(),p=parts({made:MADE}),seen=[];
 assert.equal(bindOddballzBackup(f.doc,t,{...p,win:null}),null);assert.equal(f.nodes.get('oddballz-backup').hidden,true);
 const bound=bindOddballzBackup(f.doc,t,{...p,onDialog:dialog=>seen.push(dialog)});
 assert.deepEqual([f.nodes.get('oddballz-backup').hidden,f.nodes.get('oddballz-restore').hidden],[false,false]);
 assert.equal(oddballzBackupOf(f.doc),bound);
 assert.equal(bound.busy,false);
 assert.deepEqual(p.log,[],'nothing is read or made until a row is used');
 // Before the start there is no playpen to keep running and the start button stands over the game: modal, as Petz 5's.
 f.nodes.get('oddballz-restore').click();
 assert.deepEqual([f.dialog().opened,seen.length],[['modal'],1]);f.dialog().fire('cancel');assert.equal(f.dialog(),undefined);seen.length=0;
 // While a playpen is up: beside it.
 oddballzBackupPlaypen(f.doc,{checkpoint(){},finish(){}});
 f.nodes.get('oddballz-backup').click();
 const dialog=f.dialog();
 assert.deepEqual([dialog.opened,dialog.dataset.playerTransfer,seen[0]===dialog],[['beside'],'backup',true]);
 assert.ok(f.all().some(node=>node.textContent===english['oddballz.backup.title']));
 // Nothing is made when the window opens: nothing is read and no line says so.
 await settle();assert.deepEqual(p.log,[]);assert.equal(f.all().some(node=>node.textContent===english['transfer.preparing']),false);
 // The one bottom button is "Download", a classic push button; the window has no "Close" button
 // (its caption's close box and Escape close it). Under the description is Petz 5's choice of the game the download is
 // made for, the same classic drop-down: Reframed, the default, or Original. Its caption moves it.
 const download=f.all().find(node=>node.textContent===english['transfer.download']);
 assert.deepEqual([download.tag,download.type,download.className,download.disabled,download.parentElement.className],['button','button','nd-push',false,'nd-msg-buttons']);
 assert.deepEqual(f.all().filter(node=>node.tag==='button').map(node=>[node.className,node.attributes['aria-label']??node.textContent]),[['nd-close',english['transfer.close']],['nd-push',english['transfer.download']]]);
 const choice=f.all().find(node=>node.tag==='select');
 assert.deepEqual([choice.className,choice.parentElement.tag,choice.parentElement.dataset.exportTarget,choice.parentElement.textContent,choice.value,choice.children.map(option=>[option.value,option.textContent])],
  ['nd-combo','label','true',english['exportTarget.label']+' ','reframed',[['reframed','Reframed'],['original','Original']]]);
 assert.equal(f.all().some(node=>node.tag==='a'),false);
 assert.deepEqual([dialog.children[0].className,dialog.children[0].listeners.get('pointerdown')?.length],['nd-caption nd-has-close',1]);
 // The press makes the backup (Download waits meanwhile), and the page then starts its download.
 let release,start;
 const preparing=new Promise(resolve=>{start=resolve;}),gate=new Promise(resolve=>{release=resolve;});
 const prepare=p.stores.prepare;
 p.stores.prepare=async()=>{start();await gate;await prepare();};
 download.click();assert.ok(f.all().some(node=>node.textContent===english['transfer.preparing']));assert.equal(download.disabled,true);
 await preparing;assert.equal(bound.busy,true);release();
 await settle();
 assert.equal(bound.busy,false);
 assert.deepEqual([p.log.map(row=>row[0]),f.downloads],[['prepare','settings','export'],[['made.zip','blob:made']]]);
 assert.deepEqual([download.disabled,download.className],[false,'nd-push']);assert.ok(f.all().some(node=>node.textContent===english['transfer.started']));
 f.all().find(node=>node.className==='nd-close').click();assert.equal(f.dialog(),undefined);
 f.nodes.get('oddballz-backup').click();await settle();f.dialog().fire('cancel');assert.equal(f.dialog(),undefined);
 f.nodes.get('oddballz-restore').click();
 assert.deepEqual([f.dialog().opened,f.dialog().dataset.playerTransfer],[['beside'],'restore']);
 assert.ok(f.all().some(node=>node.textContent===english['oddballz.restore.title']));
 assert.ok(f.all().some(node=>node.textContent===english['transfer.restoreReload']));
 // After a stop the page has no playpen again.
 f.dialog().fire('cancel');oddballzBackupPlaypen(f.doc,null);f.nodes.get('oddballz-backup').click();assert.deepEqual(f.dialog().opened,['modal']);
});

test('a window made after the page was mounted joins the order of the page\'s dialogs',()=>{
 const observed=[],first={open:false,style:{setProperty(key,value){this[key]=value;},removeProperty(key){delete this[key];}},addEventListener(){}};
 const doc={defaultView:{MutationObserver:class{constructor(react){this.react=react;}observe(node){observed.push(node);}},Event:class{}},querySelectorAll:()=>[first],addEventListener(){},getElementById:()=>null};
 const order=manageOddballzDialogs(doc);
 const late={open:true,ownerDocument:doc,style:{setProperty(key,value){this[key]=value;},removeProperty(key){delete this[key];}},addEventListener(){}};
 watchOddballzDialog(late);
 assert.deepEqual(observed,[first,late]);assert.deepEqual(order.order(),[late]);assert.equal(late.style['--odd-layer'],'2');
 watchOddballzDialog({ownerDocument:{}});watchOddballzDialog(null);
});

test('a backup asks the running playpen to save first, reads the stores of the page, and says what it holds',async()=>{
 const f=page(),p=parts({made:MADE}),said=[],asked=[];
 const bound=bindOddballzBackup(f.doc,t,{...p,notice:noted(said)});
 // Before a start there is no playpen to ask.
 assert.equal(await bound.backUp(),MADE);
 assert.deepEqual(p.log,[['prepare'],['settings',true],['export',true,true,true,'settings']]);
 assert.deepEqual(said,[['Backed up your eggs and options, 2 songs, 1 photo, preferences. Keep the file outside this browser.','status',{duration:6000}]]);
 oddballzBackupPlaypen(f.doc,{checkpoint:()=>asked.push('checkpoint:'+p.log.length),finish:()=>asked.push('finish')});
 p.log.length=0;await bound.backUp();
 assert.deepEqual(asked,['checkpoint:0'],'asked before anything is read, and never to stop saving');
 // After a stop there is none again.
 oddballzBackupPlaypen(f.doc,null);await bound.backUp();assert.deepEqual(asked,['checkpoint:0']);
 // Rows this build cannot read are said, not passed over.
 const partly=parts({made:{...MADE,leftOut:{rows:2,songs:1}}});said.length=0;
 await bindOddballzBackup(page().doc,t,{...partly,notice:noted(said)}).backUp();
 assert.equal(said[0][0],'Backed up your eggs and options, 2 songs, 1 photo, preferences. 2 saved rows could not be read and are not in the backup. 1 old song could not be read and is not in the backup. Keep the file outside this browser.');
 // Nothing saved: no file is offered, and the window says so in Oddballz's words.
 const none=parts({made:{file:FILE,rows:0,songs:0,songBytes:0,photos:0,settings:0,leftOut:{rows:0,songs:0}}}),g=page();said.length=0;
 const empty=bindOddballzBackup(g.doc,t,{...none,notice:noted(said)});
 assert.equal(await empty.backUp(),false);assert.deepEqual(said,[[english['oddballz.backup.none']]]);
 g.nodes.get('oddballz-backup').click();const get=g.all().find(node=>node.textContent===english['transfer.download']);get.click();await settle();
 assert.ok(g.all().some(node=>node.textContent===english['oddballz.backup.none']));assert.deepEqual([g.downloads,get.disabled,get.className],[[],false,'nd-push'],'nothing is downloaded, and Download can be pressed again');
 // A failure is said and handed to the window.
 const broken=parts({fail:Error('A song is damaged: Bell.wav.')});said.length=0;
 await assert.rejects(bindOddballzBackup(page().doc,t,{...broken,notice:noted(said)}).backUp(),/A song is damaged/);
 assert.deepEqual(said,[['The backup could not be made: A song is damaged: Bell.wav.','alert']]);
});

test('an Oddballz backup that took longer than the press allows is kept for a second press of Download, which makes no other',async()=>{
 const f=page(),p=parts({made:MADE});f.win.navigator={userActivation:{isActive:false}};
 bindOddballzBackup(f.doc,t,p);f.nodes.get('oddballz-backup').click();
 const get=f.all().find(node=>node.textContent===english['transfer.download']);get.click();await settle();
 assert.deepEqual([f.downloads,get.disabled,p.log.map(row=>row[0])],[[],false,['prepare','settings','export']]);assert.ok(f.all().some(node=>node.textContent===english['transfer.ready']));
 p.log.length=0;get.click();await settle();
 assert.deepEqual([f.downloads,p.log],[[['made.zip','blob:made']],[]],'the made file is downloaded in the press itself');
 assert.ok(f.all().some(node=>node.textContent===english['transfer.started']));
});

// The menu bar's download icon (app.js bindOddballzMenubar) is Back Up... in one press (backUpNow): the same backup, its
// download started at once. Once the press's user activation has run out, Back Up...'s window opens with the made file
// behind its Download button, as Petz 5's icon does. busy is told when the backup starts and when it is done; a press
// meanwhile, or while Back Up... is greyed, makes nothing, and a failure is said as Back Up... says it.
test('backUpNow makes Back Up...\'s backup and downloads it, or offers it in Back Up...\'s window once the press has run out',async context=>{
 context.mock.method(console,'error',()=>{});
 const f=page(),p=parts({made:MADE}),said=[],busy=[];
 const bound=bindOddballzBackup(f.doc,t,{...p,notice:noted(said)});
 assert.equal(oddballzBackupOf(f.doc),bound,'the bar finds the page\'s binding');assert.equal(oddballzBackupOf(page().doc),null);
 const pressed=bound.backUpNow(on=>busy.push(on));
 await bound.backUpNow(on=>busy.push('again '+on));await pressed;
 assert.deepEqual([busy,f.downloads,f.dialog()],[[true,false],[['made.zip','blob:made']],undefined]);
 assert.deepEqual(p.log.map(row=>row[0]),['prepare','settings','export']);
 assert.deepEqual(said,[['Backed up your eggs and options, 2 songs, 1 photo, preferences. Keep the file outside this browser.','status',{duration:6000}]]);
 // The activation ran out: nothing is downloaded, and Back Up...'s window offers the made file for a second press.
 f.win.navigator={userActivation:{isActive:false}};p.log.length=0;
 await bound.backUpNow();
 assert.deepEqual([f.downloads.length,p.log.map(row=>row[0]),f.dialog()?.dataset.playerTransfer],[1,['prepare','settings','export'],'backup']);
 assert.ok(f.all().some(node=>node.textContent===english['transfer.ready']));
 p.log.length=0;f.all().find(node=>node.textContent===english['transfer.download']).click();await settle();
 assert.deepEqual([f.downloads.at(-1),p.log],[['made.zip','blob:made'],[]],'the made file is downloaded in the press itself');
 f.dialog().fire('cancel');
 // A failure is said as Back Up... says it, and the press throws nothing. With Back Up... greyed nothing is made.
 const broken=page(),q=parts({fail:Error('A song is damaged: Bell.wav.')}),told=[];
 const failing=bindOddballzBackup(broken.doc,t,{...q,notice:noted(told)});
 await failing.backUpNow();assert.deepEqual(told,[['The backup could not be made: A song is damaged: Bell.wav.','alert']]);
 broken.nodes.get('oddballz-backup').disabled=true;q.log.length=0;await failing.backUpNow();assert.deepEqual(q.log,[]);
});

// Back Up's choice (web/shared/browser-game-files.js), kept in Oddballz's preferences, and the files for the original
// Oddballz (web/oddballz/original-files.js, here a stand-in that says what it was given; what it makes is
// tests/oddballz/oddballz-original-files.test.mjs).
test('with Original chosen, Download makes the files for the original Oddballz: the playpen saves first, the window lists what was left out, and the reminder\'s countdown stays',async()=>{
 const f=page(),p=parts({made:MADE}),said=[],values=new Map(),asked=[],given=[];
 const preferences={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
 const FILES={name:'oddballz-original-files.zip'};let made={file:FILES,target:'original',eggs:2,songs:1,leftOut:[{code:'learned',count:2},{code:'options',count:1}],lost:[]};
 const original=async()=>({async exportOddballzOriginalFiles(stores){asked.push('export');given.push(stores);return made;}});
 bindOddballzBackup(f.doc,t,{...p,notice:noted(said),preferences,original});
 oddballzBackupPlaypen(f.doc,{checkpoint:()=>asked.push('checkpoint'),finish(){}});
 const stamp=values.get('backup-reminder-started');assert.ok(stamp);
 f.nodes.get('oddballz-backup').click();
 const choice=f.all().find(node=>node.tag==='select'),noteOf=()=>f.all().find(node=>node.textContent===english['oddballz.exportTarget.note.original']);
 assert.equal(noteOf(),undefined,'Reframed has no note');
 // Choosing Original makes nothing: it is kept (oddballz.export-target), and its note shows.
 choice.value='original';choice.fire('change');await settle();
 assert.deepEqual([values.get('export-target'),noteOf()?.hidden,asked,p.log],['original',false,[],[]]);
 const download=f.all().find(node=>node.textContent===english['transfer.download']);download.click();await settle();
 assert.deepEqual(asked,['checkpoint','export'],'the playpen saves what is in play first');
 assert.deepEqual([given[0].game,given[0].eggs,given[0].songs,given[0].photos,given[0].settings.name,given[0].i18n.t],[p.stores.game,p.stores.eggs,p.stores.songs,p.stores.photos,'settings',t]);
 assert.deepEqual([f.downloads,p.log.map(row=>row[0])],[[['oddballz-original-files.zip','blob:made']],['settings']],'no backup is made');
 assert.deepEqual(said,[['Made files for the original Oddballz: 2 egg files, 1 song. This is not a backup.','status',{duration:6000}]]);
 assert.ok(f.all().some(node=>node.textContent==='Your files for the original Oddballz are ready: 2 egg files, 1 song. '+english['transfer.started']));
 const lines=f.all().filter(node=>node.tag==='li').map(node=>node.textContent);
 assert.ok(f.all().some(node=>node.textContent===english['oddballz.exportTarget.leftTitle']));
 assert.deepEqual(lines,['What 2 Oddballz have learned: this game keeps it in a form of its own.',english['oddballz.exportTarget.left.options']]);
 assert.equal(values.get('backup-reminder-started'),stamp,'files for another game are no backup: the reminder\'s countdown does not start anew');
 // Nothing the original can hold: no file, and the list still says why.
 made={file:null,target:'original',eggs:0,songs:0,leftOut:[{code:'photos',count:3}],lost:[]};said.length=0;f.downloads.length=0;
 download.click();await settle();
 assert.deepEqual([f.downloads,said],[[],[[english['oddballz.exportTarget.none'],'status',{duration:6000}]]]);
 assert.deepEqual(f.all().filter(node=>node.tag==='li').map(node=>node.textContent),['3 photos: the original keeps its photos as 8-bit BMP pictures, which this game does not make. File > Picture Gallery... downloads them.']);
 // Nothing at all: the sentence of a backup with nothing to back up.
 made={file:null,target:'original',eggs:0,songs:0,leftOut:[],lost:[]};said.length=0;
 download.click();await settle();assert.deepEqual(said,[[english['oddballz.backup.none']]]);
 // Reframed again: no key, and Download makes the backup.
 choice.value='reframed';choice.fire('change');asked.length=0;p.log.length=0;
 download.click();await settle();
 assert.deepEqual([values.has('export-target'),asked,p.log.map(row=>row[0])],[false,['checkpoint'],['prepare','settings','export']]);
 // The words of the choice and the note.
 assert.deepEqual([english['oddballz.exportTarget.reframed'],english['oddballz.exportTarget.original']],['Reframed','Original']);
 assert.match(english['oddballz.exportTarget.note.original'],/not a backup.*keep a Reframed backup too/);
});

test('a restore stops the playpen\'s saving once the archive is good, reloads the page, and the next start says what was restored',async()=>{
 const f=page(),p=parts({restored:RESTORED}),said=[],asked=[];
 const bound=bindOddballzBackup(f.doc,t,{...p,notice:noted(said)});
 oddballzBackupPlaypen(f.doc,{checkpoint:()=>asked.push('checkpoint'),finish:()=>asked.push('finish:'+p.log.length)});
 assert.equal(await bound.restore({name:'backup.zip'}),RESTORED);
 assert.deepEqual(p.log,[['settings',true],['restore','backup.zip',true,'settings'],['asked',true]]);
 assert.deepEqual(asked,['finish:2'],'the last save, after the archive was checked and before anything is written');
 assert.deepEqual(f.reloads,[true]);assert.deepEqual(said,[]);
 const sentence='Restored your eggs and options, 2 songs, 0 photos, preferences. 1 item already stored under the same name was kept.';
 assert.deepEqual([...f.tab],[['oddballz.restore-notice',sentence]]);
 // The page that starts next says it, once.
 const next=[];
 bindOddballzBackup(f.doc,t,{...parts(),notice:noted(next)});
 assert.deepEqual(next,[[sentence,'status',{duration:20000}]]);assert.equal(f.tab.size,0);
 bindOddballzBackup(f.doc,t,{...parts(),notice:noted(next)});assert.equal(next.length,1);
 // Through the window: "Restore and reload" hands the chosen file over and the window closes.
 const g=page(),q=parts({restored:RESTORED});
 bindOddballzBackup(g.doc,t,q);g.nodes.get('oddballz-restore').click();
 const input=g.all().find(node=>node.tag==='input'),use=g.all().find(node=>node.textContent===english['transfer.restoreReload']);
 assert.equal(use.disabled,true);input.files=[{name:'chosen.zip'}];input.fire('change');assert.equal(use.disabled,false);
 use.click();await settle();
 assert.deepEqual(q.log.map(row=>row[0]+':'+row[1]),['settings:true','restore:chosen.zip','asked:true']);assert.deepEqual(g.reloads,[true]);assert.equal(g.dialog(),undefined);
});

test('a backup that is refused changes nothing and the game plays on; a failure after the playpen stopped saving reloads the page and says so',async()=>{
 // Refused while it is checked: the playpen is not asked to stop, the page is not reloaded, the window says why.
 const f=page(),p=parts({refuse:Error('This is a backup of Petz 5, not of Oddballz.')}),said=[],asked=[];
 const bound=bindOddballzBackup(f.doc,t,{...p,notice:noted(said)});
 oddballzBackupPlaypen(f.doc,{checkpoint:()=>asked.push('checkpoint'),finish:()=>asked.push('finish')});
 await assert.rejects(bound.restore({name:'theirs.zip'}),/backup of Petz 5/);
 assert.deepEqual([asked,f.reloads,[...f.tab]],[[],[],[]]);
 assert.deepEqual(said,[['This backup could not be restored: This is a backup of Petz 5, not of Oddballz. Your saved eggs and options were not replaced.','alert']]);
 f.nodes.get('oddballz-restore').click();
 const input=f.all().find(node=>node.tag==='input'),use=f.all().find(node=>node.textContent===english['transfer.restoreReload']);
 input.files=[{name:'theirs.zip'}];input.fire('change');use.click();await settle();
 assert.deepEqual(f.dialog().opened,['beside','beside'],'the window is back, beside the game');
 assert.ok(f.all().some(node=>node.textContent==='This is a backup of Petz 5, not of Oddballz.'));assert.deepEqual(f.reloads,[]);
 // Failed while it wrote: the playpen no longer saves, so the page starts again from what is stored.
 const g=page(),q=parts({fail:Error('The browser\'s storage failed.')}),told=[],stopped=[];
 const second=bindOddballzBackup(g.doc,t,{...q,notice:noted(told)});
 oddballzBackupPlaypen(g.doc,{checkpoint(){},finish:()=>stopped.push('finish')});
 assert.equal(await second.restore({name:'backup.zip'}),true);
 assert.deepEqual([stopped,g.reloads,told],[['finish'],[true],[]]);
 assert.deepEqual([...g.tab],[['oddballz.restore-notice','This backup could not be restored: The browser\'s storage failed. Your saved eggs and options were not replaced.']]);
 // A tab that cannot keep the sentence says it at once.
 const h=page(),r=parts({restored:RESTORED}),now=[];
 h.win.sessionStorage.setItem=()=>{throw new DOMException('denied','SecurityError');};
 await bindOddballzBackup(h.doc,t,{...r,notice:noted(now)}).restore({name:'backup.zip'});
 assert.deepEqual([now.map(row=>row[1]),h.reloads],[['status'],[true]]);
});

test('the page\'s stores are the game\'s own and none is made for the asking',async()=>{
 const origin=localFilesOrigin(),warnings=[],win={indexedDB:origin.indexedDB,localStorage:origin.storage};
 const stores=oddballzBackupStores({win,onWarning:reason=>warnings.push(reason)});
 assert.deepEqual(await stores.game.read(),{rows:[],oldSongs:new Map()});
 assert.equal(await stores.photos.open({create:false}),null);assert.equal(await stores.photos.open(),null);
 await stores.prepare();
 origin.storage.setItem('oddballz.check','kept');origin.storage.setItem('petz-port.voice','on');
 assert.deepEqual(stores.settings(createBackupSettingsStore).loadEntries(),[['oddballz.check','kept']]);
 assert.deepEqual(origin.snapshot().databases,[]);assert.equal(origin.local(),null);assert.deepEqual(warnings,[]);
 await stores.game.replace([{id:'toy/46',value:1}]);
 assert.deepEqual(origin.snapshot().databases.map(([name])=>name),['oddballz.game.v1']);
});

// The backup reminder: Petz 5's window (web/shared/browser-backup-reminder.js, whose own tests are
// tests/shared/browser-backup-reminder.test.mjs) on this page, and Oddballz's box for it in General Options (its
// binding: tests/oddballz/oddballz-general-options.test.mjs).
test('Backup reminders is a kept option, on by default: a box of General Options, not a row of the Options menu',()=>{
 const options=ODDBALLZ_MENU.find(menu=>menu.text==='&Options').rows,rows=list=>list.flatMap(row=>Array.isArray(row)?[row]:rows(row.rows));
 assert.equal(rows(options).some(row=>row[0]===61610||row[2]==='oddballz-backup-reminders'),false);
 assert.doesNotMatch(read('index.html'),/id="oddballz-backup-reminders"/,'no command button for a menu row');
 assert.match(read('index.html'),/<label id="odd-general-backup-reminders-row"><input type="checkbox" id="odd-general-backup-reminders"> <span data-i18n="general\.backupReminders">Backup reminders<\/span><\/label>/);
 assert.equal(english['general.backupReminders'],'Backup reminders','the words of Petz 5\'s General Options box');
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 const setting=createOddballzBackupRemindersSetting(storage),heard=[];setting.subscribe(value=>heard.push(value));
 assert.equal(setting.enabled,true);setting.set(true);assert.deepEqual([heard,values.size],[[],0],'the default is not written');
 setting.set(false);assert.deepEqual([setting.enabled,heard,[...values]],[false,[false],[['backup-reminders','false']]]);
 assert.equal(createOddballzBackupRemindersSetting(storage).enabled,false);
 setting.set(true);assert.deepEqual([createOddballzBackupRemindersSetting(storage).enabled,heard],[true,[false,true]]);
 const visit=createOddballzBackupRemindersSetting(null);visit.set(false);assert.equal(visit.enabled,false,'without storage the choice lasts for the visit');
 assert.deepEqual([ODDBALLZ_BACKUP_REMINDERS_KEY,ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY],['backup-reminders','backup-reminder-interval']);
 for(const key of ['oddballz.backup.reminder','backup.reminder.title','backup.reminder.again','backup.reminder.never'])assert.equal(typeof english[key],'string',key);
});

test('while a playpen is up the page asks the reminder every five seconds: it opens beside the game with Oddballz\'s sentence, its Download is this page\'s backup, and its box turns Backup reminders off',async context=>{
 // The countdown reads the time of day (Date.now), which the test gives.
 const START=1800000000000;let now=START;context.mock.method(Date,'now',()=>now);
 const HOUR=3600000,f=page(),p=parts({made:MADE}),said=[],values=new Map(),preferences={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 const bound=bindOddballzBackup(f.doc,t,{...p,notice:noted(said),preferences});
 // The page's setting, which General Options' Backup reminders box shows and sets.
 const setting=oddballzBackupRemindersOf(f.doc),shown=()=>f.all().find(node=>node.dataset.browserOptions==='backup-reminder'),tick=()=>f.ticks.at(-1).run();
 const part=text=>f.all().find(node=>node.textContent===text);
 // Before the start: the reminders are on, and nothing is asked.
 assert.deepEqual([setting.enabled,f.ticks.length,values.size],[true,0,0]);
 oddballzBackupPlaypen(f.doc,{checkpoint(){},finish(){}});
 assert.deepEqual([f.ticks.length,f.ticks[0].delay,f.ticks[0].cleared],[1,5000,false]);
 // The first start ever: the countdown's stamp is written (in Oddballz's preferences), so the first reminder is an hour away.
 assert.deepEqual([...values],[['backup-reminder-started',String(START)]]);
 tick();now+=HOUR-1;tick();assert.equal(shown(),undefined);now+=1;tick();
 const holder=shown();assert.equal(holder.parentElement,f.workspace,'in the game area, where the Sound Options panel is');assert.equal(holder.style.pointerEvents,'none');
 assert.equal(f.dialog(),undefined,'not a dialog of the page: nothing is modal');
 assert.ok(part(english['oddballz.backup.reminder']));assert.equal(part(english['backup.reminder']),undefined,'Oddballz\'s own sentence');
 assert.deepEqual(holder.children[0].children[0].textContent,english['backup.reminder.title']);
 tick();assert.equal(f.all().filter(node=>node.dataset.browserOptions==='backup-reminder').length,1,'never a second one');
 // Download: this page's backup (the playpen is asked to save first), downloaded in the press; the window closes.
 const get=part(english['transfer.download']);get.click();assert.ok(part(english['transfer.preparing']));assert.equal(get.disabled,true);await settle();
 assert.deepEqual([p.log.map(entry=>entry[0]),f.downloads,shown()],[['prepare','settings','export'],[['made.zip','blob:made']],undefined]);
 assert.deepEqual(said,[['Backed up your eggs and options, 2 songs, 1 photo, preferences. Keep the file outside this browser.','status',{duration:6000}]]);
 // The next one an hour after that close; a backup made from the File menu meanwhile puts it an hour after that backup.
 now+=HOUR-1;tick();assert.equal(shown(),undefined);await bound.backUp();now+=1;tick();assert.equal(shown(),undefined);now+=HOUR-1;tick();assert.ok(shown());
 // The chosen time is kept the moment it is chosen, in Oddballz's preferences.
 const select=f.all().find(node=>node.tag==='select');select.value='15';select.fire('change');assert.equal(values.get('backup-reminder-interval'),'15');
 // "Don't show this again" and X: Backup reminders is off, kept, and no reminder comes.
 f.all().find(node=>node.tag==='input').checked=true;f.all().find(node=>node.className==='nd-close').click();
 assert.deepEqual([shown(),setting.enabled,values.get('backup-reminders')],[undefined,false,'false']);
 now+=10*HOUR;tick();assert.equal(shown(),undefined);
 // Ticked again (General Options' box sets it): the reminders are on, and the clock starts anew with the chosen time.
 setting.set(true);assert.deepEqual([setting.enabled,values.get('backup-reminders')],[true,'true']);
 tick();assert.equal(shown(),undefined);now+=15*60000;tick();assert.ok(shown());
 f.all().find(node=>node.className==='nd-close').click();
 // While File > Backup... cannot be used (a deployment's restriction) a due reminder waits.
 f.nodes.get('oddballz-backup').disabled=true;now+=15*60000;tick();assert.equal(shown(),undefined);
 f.nodes.get('oddballz-backup').disabled=false;tick();assert.ok(shown());
 // The playpen stopped: the reminder goes and the page asks no more.
 oddballzBackupPlaypen(f.doc,null);assert.deepEqual([shown(),f.ticks.length,f.ticks[0].cleared],[undefined,1,true]);
 // A page that starts on the same preferences has both choices, and the countdown where it was: the reminder that
 // was open when the playpen stopped was not answered, so it is due, and comes once the playpen has run a minute.
 const kept=values.get('backup-reminder-started');assert.equal(Number(kept)+15*60000,now);
 const next=page();bindOddballzBackup(next.doc,t,{...parts(),preferences});
 assert.equal(oddballzBackupRemindersOf(next.doc).enabled,true);
 const again=()=>next.all().some(node=>node.dataset.browserOptions==='backup-reminder');
 oddballzBackupPlaypen(next.doc,{checkpoint(){},finish(){}});assert.equal(values.get('backup-reminder-started'),kept,'a start moves no stamp');
 next.ticks.at(-1).run();assert.equal(again(),false,'not at once');now+=60000-1;next.ticks.at(-1).run();assert.equal(again(),false);now+=1;next.ticks.at(-1).run();assert.equal(again(),true);
 oddballzBackupPlaypen(next.doc,null);assert.deepEqual([again(),values.get('backup-reminder-started')],[false,kept]);
 values.set('backup-reminders','false');const off=page();bindOddballzBackup(off.doc,t,{...parts(),preferences});
 assert.equal(oddballzBackupRemindersOf(off.doc).enabled,false);
 oddballzBackupPlaypen(off.doc,{checkpoint(){},finish(){}});now+=10*HOUR;off.ticks.at(-1).run();assert.equal(off.all().some(node=>node.dataset.browserOptions==='backup-reminder'),false);
 oddballzBackupPlaypen(off.doc,null);
 // Oddballz has no debug window: nothing in the page opens the reminder on demand.
 assert.doesNotMatch(read('backup-page.js').replace(/^\s*\/\/.*$/gm,''),/reminder\.open\(/);
});
