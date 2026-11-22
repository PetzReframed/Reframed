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
import {bindOddballzBackup,oddballzBackupPlaypen,oddballzBackupStores} from '../../web/oddballz/backup-page.js';
import {oddballzBackupEmpty,oddballzBackupItems,oddballzBackupLeftOut,oddballzRestoreSaid} from '../../web/oddballz/backup.js';
import {ODDBALLZ_MENU,manageOddballzDialogs,watchOddballzDialog} from '../../web/oddballz/app.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';

const t=createBrowserI18n().t,read=name=>fs.readFileSync(new URL('../../web/oddballz/'+name,import.meta.url),'utf8');
const english=JSON.parse(fs.readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
const settle=async()=>{for(let i=0;i<3;i++)await new Promise(resolve=>setImmediate(resolve));};
// The page's notice, kept as what was said: the text, then its kind and options where given.
const noted=said=>(...args)=>said.push(args.filter(value=>value!==undefined));
function page({controls=true}={}){
 const tab=new Map(),reloads=[];
 const win={location:{reload:()=>reloads.push(true)},CSSStyleSheet:class{replaceSync(text){this.text=text;}},URL:{createObjectURL:()=>'blob:made',revokeObjectURL(){}},
  sessionStorage:{getItem:key=>tab.get(key)??null,setItem:(key,value)=>{tab.set(key,String(value));},removeItem:key=>{tab.delete(key);}}};
 const nodes=new Map(),doc={activeElement:null,adoptedStyleSheets:[],defaultView:win,getElementById:id=>nodes.get(id)??null};
 doc.createElement=tag=>({tag,ownerDocument:doc,style:{},dataset:{},attributes:{},children:[],listeners:new Map(),disabled:false,hidden:false,textContent:'',parentElement:null,opened:[],
  append(...children){for(const child of children)this.appendChild(child);},appendChild(child){child.parentElement=this;this.children.push(child);return child;},
  insertBefore(child,before){child.parentElement=this;this.children.splice(this.children.indexOf(before),0,child);return child;},
  remove(){const list=this.parentElement?.children;if(list)list.splice(list.indexOf(this),1);this.parentElement=null;},
  showModal(){this.open=true;this.opened.push('modal');},show(){this.open=true;this.opened.push('beside');},close(){this.open=false;},
  setAttribute(key,value){this.attributes[key]=value;},getAttribute(key){return this.attributes[key];},
  get isConnected(){return this===workspace||Boolean(this.parentElement?.isConnected);},
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);},
  fire(type,event={}){event.preventDefault??=()=>{event.prevented=true;};for(const fn of this.listeners.get(type)??[])fn(event);return event;},
  click(){this.fire('click');},focus(){doc.activeElement=this;}});
 const workspace=doc.createElement('div'),game=doc.createElement('div');workspace.appendChild(game);nodes.set('oddballz-window',game);
 if(controls)for(const id of ['oddballz-backup','oddballz-restore']){const button=doc.createElement('button');button.hidden=true;nodes.set(id,button);}
 const all=(node=workspace,out=[])=>{for(const child of node.children){out.push(child);all(child,out);}return out;};
 return{doc,win,tab,reloads,nodes,all,dialog:()=>workspace.children.find(node=>node.tag==='dialog')};
}
// The page's stores and backup.js, as stand-ins that say what was asked of them.
function parts({made=null,restored=null,refuse=null,fail=null}={}){
 const log=[];
 const stores={game:{name:'game'},songs:{name:'songs'},photos:{name:'photos'},settings:create=>{log.push(['settings',create===createBackupSettingsStore]);return{name:'settings'};},prepare:async()=>{log.push(['prepare']);}};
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

test('Back Up... and Restore... end the File menu after a separator, as Petz 5\'s do, and their commands are on the page',()=>{
 assert.deepEqual(ODDBALLZ_MENU[0].rows.slice(-4),[[109,'E&xit','odd-file-exit'],[0,'','oddballz-backup'],[61604,'&Back Up...','oddballz-backup'],[61605,'&Restore...','oddballz-restore']]);
 const html=read('index.html'),commands=html.match(/<div id="oddballz-commands" hidden>([\s\S]*?)\n  <\/div>/)[1];
 assert.match(commands,/<button type="button" id="oddballz-backup" aria-haspopup="dialog" data-i18n="oddballz\.file\.backUp" hidden>Back Up\.\.\.<\/button>\s*<button type="button" id="oddballz-restore" aria-haspopup="dialog" data-i18n="oddballz\.file\.restore" hidden>Restore\.\.\.<\/button>/);
 // Worded as Petz 5 words its rows (the action's name and three full stops).
 assert.deepEqual([english['oddballz.file.backUp'],english['oddballz.file.restore']],[english['action.backup']+'...',english['action.restore']+'...']);
 for(const key of ['oddballz.backup.title','oddballz.restore.title','oddballz.backup.none','oddballz.backup.eggs','oddballz.backup.settings','oddballz.backup.complete','oddballz.restore.complete','oddballz.restore.failed','oddballz.count.song','oddballz.backup.leftOutRows','oddballz.backup.leftOutSongs'])assert.ok(english[key],key);
 // The page binds them before its menu bar, at its first picture; the window is the one Petz 5 uses.
 const app=read('app.js'),source=read('backup-page.js');
 assert.match(app,/ bindOddballzBackup\(doc,t,\{win,notice:frame\.notice,onDialog:watchOddballzDialog\}\);\r?\n bindOddballzMenubar\(doc,t,win\);\r?\n start\.addEventListener/);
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
 assert.deepEqual(Object.keys(bound),['open','backUp','restore']);
 assert.deepEqual(p.log,[],'nothing is read or made until a row is used');
 // Before the start there is no playpen to keep running and the start button stands over the game: modal, as Petz 5's.
 f.nodes.get('oddballz-restore').click();
 assert.deepEqual([f.dialog().opened,seen.length],[['modal'],1]);f.dialog().fire('cancel');assert.equal(f.dialog(),undefined);seen.length=0;
 // While a playpen is up: beside it.
 oddballzBackupPlaypen(f.doc,{checkpoint(){},finish(){}});
 f.nodes.get('oddballz-backup').click();
 const dialog=f.dialog();
 assert.deepEqual([dialog.opened,dialog.dataset.playerTransfer,seen[0]===dialog],[['beside'],'backup',true]);
 assert.ok(f.all().some(node=>node.textContent===english['oddballz.backup.title']));assert.ok(f.all().some(node=>node.textContent===english['transfer.preparing']));
 // The one bottom button is "Download" (owner, 2026-11-22), gray and no link until the backup is made; the window
 // has no "Close" button (its caption's close box and Escape close it) and no choice of game to export for.
 const download=f.all().find(node=>node.tag==='a');
 assert.deepEqual([download.textContent,download.href,download.className,download.attributes['aria-disabled'],download.parentElement.className],['Download',undefined,'nd-push nd-disabled','true','nd-msg-buttons']);
 assert.deepEqual(f.all().filter(node=>node.tag==='button').map(node=>[node.className,node.attributes['aria-label']]),[['nd-close',english['transfer.close']]]);
 assert.equal(f.all().some(node=>node.tag==='select'),false);
 await settle();
 assert.deepEqual(f.all().filter(node=>node.tag==='a').map(node=>[node.href,node.download,node.textContent,node.className,node.attributes['aria-disabled']]),[['blob:made','made.zip',english['transfer.download'],'nd-push','false']]);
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
 g.nodes.get('oddballz-backup').click();await settle();
 assert.ok(g.all().some(node=>node.textContent===english['oddballz.backup.none']));assert.deepEqual(g.all().filter(node=>node.tag==='a').map(node=>[node.href,node.className,node.attributes['aria-disabled']]),[[undefined,'nd-push nd-disabled','true']],'Download stays gray and is no link');
 // A failure is said and handed to the window.
 const broken=parts({fail:Error('A song is damaged: Bell.wav.')});said.length=0;
 await assert.rejects(bindOddballzBackup(page().doc,t,{...broken,notice:noted(said)}).backUp(),/A song is damaged/);
 assert.deepEqual(said,[['The backup could not be made: A song is damaged: Bell.wav.','alert']]);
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
