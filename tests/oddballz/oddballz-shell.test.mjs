// The Oddballz page while the game is being built (web/oddballz/): its page, its texts, its own saved-data namespace,
// and that neither game's reset can remove the other's data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mountOddballzShell,mountOddballzPlaypen,bindOddballzRestoreColors,bindOddballzOptionsMenu,bindOddballzFileMenu,bindOddballzHelpMenu,bindOddballzCleanup} from '../../web/oddballz/app.js';
import {ODDBALLZ_DATABASE,ODDBALLZ_STORAGE_FORMAT,ODDBALLZ_STORAGE_PREFIX,oddballzStorageName,openOddballzStorage,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {browserSettingsBackupKey} from '../../web/petz/browser-player-backup.js';
import {BROWSER_VOICE_ENGINE_CACHE} from '../../web/petz/browser-voice-engine-store.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

test('playpen profile binding hydrates before play, queues saves immediately and checkpoints once on terminal pagehide',async()=>{
 const {bindOddballzCreatureProfiles}=await import('../../web/oddballz/app.js');
 const scene={},events=new EventTarget(),calls=[],profiles={integers:new Map(),learned:new Map(),paint:new Map()};
 let resolveRead;
 const db={readCreatureProfiles:()=>new Promise(resolve=>{resolveRead=resolve;}),writeCreatureProfile:d=>{calls.push(d);return Promise.resolve();},close:()=>calls.push('close')};
 const ready=bindOddballzCreatureProfiles(scene,{win:events,openStorage:async()=>db,
  onFailure:()=>assert.fail('storage is available'),checkpoint:options=>scene.writeCreatureProfile(options?.continuing?'suspend':'checkpoint')});
 await Promise.resolve();assert.equal(scene.writeCreatureProfile,undefined);resolveRead(profiles);await ready;
 assert.equal(scene.creatureProfiles,profiles);
 scene.writeCreatureProfile(1);scene.writeCreatureProfile(2);assert.deepEqual(calls,[1,2]);
 const hide=persisted=>events.dispatchEvent(Object.assign(new Event('pagehide'),{persisted}));
 hide(true);assert.deepEqual(calls,[1,2,'suspend']);events.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
 scene.writeCreatureProfile(3);hide(false);hide(false);scene.writeCreatureProfile(4);
 assert.deepEqual(calls,[1,2,'suspend',3,'checkpoint','close']);
});

test('an unreadable imported Pop Box song leaves creature saves and other songs available',async()=>{
 const {bindOddballzCreatureProfiles}=await import('../../web/oddballz/app.js');
 const lost='\\songs\\lost.wav',good='\\songs\\good.wav',errors=[],writes=[];
 const unreadable={arrayBuffer:async()=>{throw new DOMException('Offline backing file','NotReadableError');}};
 const profiles={popBoxFiles:new Map([[lost,unreadable],[good,new Blob([Uint8Array.of(1,2)])]]),excludedPopBoxTunes:[lost.toUpperCase()]};
 const scene={popBoxTunes:[]},db={async readCreatureProfiles(){return profiles;},
  writeCreatureProfile:async change=>writes.push(change),writeEggInfo:async change=>writes.push(change),
  writePopBoxSelection:async names=>writes.push(names),close(){}};
 const retire=await bindOddballzCreatureProfiles(scene,{win:new EventTarget(),openStorage:async()=>db,onFailure:key=>errors.push(key)});
 assert.deepEqual([...scene.customPopBoxWaves],[[good,Uint8Array.of(1,2)]]);
 assert.equal(scene.creatureProfiles,profiles);assert.equal(scene.canWriteEggInfo(),true);
 await scene.writeEggInfo({name:'Walret'});await scene.writeCreatureProfile({values:[[1,7]]});
 await scene.writePopBoxSelection([good.toUpperCase()]);
 assert.deepEqual(writes,[{name:'Walret'},{values:[[1,7]]},[good.toUpperCase(),lost.toUpperCase()]]);
 assert.deepEqual(errors,['oddballz.popBoxFilesUnavailable']);retire();
});
test('hiding the playpen saves an active profile before tab suspension and lets it resume',async()=>{
 const {bindOddballzCreatureProfiles}=await import('../../web/oddballz/app.js');
 const {indexedDB}=memoryOrigin(),win=new EventTarget(),doc=new EventTarget(),scene={};
 let value=7,write;
 const modes=[];
 const release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail,
  checkpoint(options){modes.push(options?.continuing??false);write=scene.writeCreatureProfile({tray:1,slot:6,values:[[20,value]]});}});
 async function saved(){
  await write;
  const db=await openOddballzStorage({indexedDB});
  try{return (await db.readCreatureProfiles()).integers.get('1/6/20');}finally{db.close();}
 }
 const visibility=state=>{doc.visibilityState=state;doc.dispatchEvent(new Event('visibilitychange'));};
 visibility('visible');assert.deepEqual(modes,[]);
 visibility('hidden');assert.deepEqual(modes,[true]);assert.equal(await saved(),7);
 win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));
 visibility('visible');win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
 value=8;visibility('hidden');assert.equal(await saved(),8);
 value=9;win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));
 assert.equal(await saved(),9);visibility('hidden');release();
 assert.deepEqual(modes,[true,true,false]);
});

test('open profile storage closes on native reset or upgrade and releases late successful blocked requests',async()=>{
 for(const newVersion of [null,2]){
  let request,closes=0,invalidated=false;
  const pending=openOddballzStorage({indexedDB:{open:()=>request={}},onVersionChange:()=>{invalidated=true;}});
  request.result={close:()=>{closes++;}};request.onsuccess();await pending;
  request.result.onversionchange({newVersion});assert.equal(invalidated,true);assert.equal(closes,1);
 }
 let request,closes=0;
 const pending=openOddballzStorage({indexedDB:{open:()=>request={}}});request.onblocked();
 await assert.rejects(pending,/another tab/);
 request.result={close:()=>{closes++;}};request.onsuccess();assert.equal(closes,1);
});

test('a failed hatch date write reports the error and the terminal checkpoint can still persist age and date',async()=>{
 const {bindOddballzCreatureProfiles}=await import('../../web/oddballz/app.js');
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB}),scene={},win=new EventTarget(),errors=[];
 const date={tray:1,slot:1,values:[[55,4],[56,12],[57,126]]};
 const full={...date,values:[[20,7],...date.values]};
 const db={readCreatureProfiles:()=>store.readCreatureProfiles(),close:()=>store.close(),
  writeCreatureProfile:delta=>delta===date?Promise.reject(Error('quota')):store.writeCreatureProfile(delta)};
 let pending;
 await bindOddballzCreatureProfiles(scene,{win,openStorage:async()=>db,onFailure:key=>errors.push(key),
  checkpoint:()=>{pending=scene.writeCreatureProfile(full);}});
 await scene.writeCreatureProfile(date);
 assert.deepEqual(errors,['oddballz.profileSaveFailed']);
 win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));await pending;
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const p=await reopened.readCreatureProfiles();
  assert.deepEqual([20,55,56,57].map(id=>p.integers.get('1/1/'+id)),[7,4,12,126]);
 }finally{reopened.close();}
});

test('playpen profile read and write failures leave the stage playable and reset or upgrade retires the writer',async()=>{
 const {bindOddballzCreatureProfiles}=await import('../../web/oddballz/app.js');
 for(const failRead of [true,false]){
  const errors=[],scene={},win=new EventTarget();let change,writes=0,closes=0;
  const db={async readCreatureProfiles(){if(failRead)throw Error('denied');return {};},
   async writeCreatureProfile(){writes++;throw Error('quota');},close(){closes++;}};
  await bindOddballzCreatureProfiles(scene,{win,openStorage:async({onVersionChange})=>{change=onVersionChange;return db;},
   onFailure:key=>errors.push(key),checkpoint:()=>assert.fail('retired connection')});
  if(failRead){
   assert.equal(scene.writeCreatureProfile,undefined);assert.deepEqual(errors,['oddballz.profilesUnavailable']);
   assert.equal(closes,1);
  }else{
   await scene.writeCreatureProfile({});assert.deepEqual(errors,['oddballz.profileSaveFailed']);
   change();await scene.writeCreatureProfile({});assert.equal(writes,1);assert.equal(errors.at(-1),'oddballz.profilesUnavailable');
  }
  win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));
 }
});

const read=name=>fs.readFileSync(new URL('../../web/oddballz/'+name,import.meta.url),'utf8');
const english=JSON.parse(fs.readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8')),t=createBrowserI18n().t;
const STATUS=JSON.parse(read('content/status.json')),RECORD={id:'version',format:'oddballz-storage-v1',milestone:STATUS.milestone};
const oddballz=name=>name.startsWith('oddballz.'),other=name=>!oddballz(name);
const ask=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
// The page's elements that the script touches, read from the page itself.
function page(){
 const html=read('index.html'),elements=[...html.matchAll(/<(\w+)([^>]*)>([^<]*)/g)].map(([,tag,attributes,text])=>{
  const values=Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,key,value])=>[key,value]));
  return{tag,id:values.id,dataset:values['data-i18n']?{i18n:values['data-i18n']}:{},textContent:text,attributes:values,setAttribute(key,value){values[key]=value;}};
 });
 return{html,elements,querySelectorAll:selector=>{assert.equal(selector,'[data-i18n]');return elements.filter(e=>e.dataset.i18n);},getElementById:id=>elements.find(e=>e.id===id)??null};
}
const fetchStatus=(body=read('content/status.json'),ok=true)=>async(url,options)=>{assert.equal(url,'/oddballz/content/status.json');assert.deepEqual(options,{cache:'no-store'});return{ok,json:async()=>JSON.parse(body)};};
// Data of both games in one origin, written through each game's own names.
async function bothGames(){
 const origin=memoryOrigin(),{storage,indexedDB,cacheStorage}=origin,heads='petz-native.pet-heads.v1';
 for(const [key,value] of [['petz-native.application.v1:80000002:OPTIONS','registry'],['petz-native.application.v1-files:lkv:room.lkv','room'],['petz-port.frame-rate','40'],['petz-port.language','en'],['petz-port.voice','{"enabled":true}'],
   [oddballzStorageName('sound'),'on'],[oddballzStorageName('playpen.window'),'640x480'],['unrelated','keep']])storage.setItem(key,value);
 // Petz 5's pet databases at the version its own storage leaves them (2 where Web Locks exist, browser-game-reset.js).
 const seed=async(name,version,store,rows)=>{const request=indexedDB.open(name,version);request.onupgradeneeded=()=>request.result.createObjectStore(store,{keyPath:'id'});const db=await ask(request),tx=db.transaction(store,'readwrite');for(const row of rows)tx.objectStore().put(row);await new Promise(resolve=>{tx.oncomplete=resolve;});};
 await seed(heads,typeof globalThis.navigator?.locks?.request==='function'?2:1,'heads',[{id:'pet-one.pet',name:'Pet one'}]);
 await seed(heads+'.blobs',1,'files',[{id:'a'.repeat(64),kind:'pet'}]);
 await seed('petz-online.file-library.v1',1,'files',[{id:'p',kind:'pet'},{id:'c',kind:'cat'}]);
 await (await cacheStorage.open(BROWSER_VOICE_ENGINE_CACHE)).put('/voice/engine','speech engine');
 await (await cacheStorage.open(oddballzStorageName('files.v1'))).put('/oddballz/files/egg','egg');
 const games=await openOddballzStorage({indexedDB});await games.writeVersion({milestone:STATUS.milestone});games.close();
 return origin;
}

test('every Oddballz storage name starts with "oddballz." and cannot be one of Petz 5\'s',()=>{
 assert.equal(ODDBALLZ_STORAGE_PREFIX,'oddballz.');assert.equal(ODDBALLZ_DATABASE,'oddballz.game.v1');assert.equal(ODDBALLZ_STORAGE_FORMAT,'oddballz-storage-v1');
 assert.equal(oddballzStorageName('files.v1'),'oddballz.files.v1');assert.equal(oddballzStorageName('playpen-window'),'oddballz.playpen-window');
 for(const name of ['','Files','a..b','.a','a.','../petz-port.voice','a b','a:b',5,null,undefined])assert.throws(()=>oddballzStorageName(name),/Invalid Oddballz storage name/,String(name));
 // Petz 5's backup takes its settings by prefix: none of them is this one.
 for(const name of ['sound','game.v1','petz-port.voice'])assert.equal(browserSettingsBackupKey(oddballzStorageName(name)),false);
});

test('only storage.js touches browser storage in the Oddballz modules, and it names nothing of Petz 5',()=>{
 const modules=fs.readdirSync(new URL('../../web/oddballz/',import.meta.url)).filter(name=>name.endsWith('.js')).sort();
 assert.ok(modules.includes('storage.js'));
 for(const name of modules.filter(name=>name!=='storage.js'))assert.doesNotMatch(read(name).replace(/^\s*\/\/.*$/gm,''),/indexedDB\.|localStorage|sessionStorage|caches\b|deleteDatabase|\.setItem|\.removeItem/,name);
 assert.doesNotMatch(read('storage.js').replace(/^\/\/.*$/gm,''),/petz/i);
 // The two games share menu, gallery, codec, clock and palette modules. The
 // Oddballz gallery passes its own database name and preference namespace.
 const imports=modules.flatMap(name=>[...read(name).matchAll(/from '([^']+)'/g)].map(match=>({name,path:match[1]})));
 for(const {name,path} of imports.filter(row=>row.path.startsWith('./'))){
  assert.match(path,/^\.\/[a-z0-9-]+\.js$/,name);assert.ok(modules.includes(path.slice(2)),`${name} imports missing ${path}`);
 }
 assert.deepEqual(imports.filter(row=>!row.path.startsWith('./')).map(row=>row.name+' '+row.path),
  ['app.js ../shared/browser-i18n.js','app.js ../shared/browser-menubar.js','bundle.js ../shared/browser-picture-keep.js',
   'camera.js ../shared/browser-photo-encoding.js','photo-gallery-data.js ../shared/browser-native-photo-storage.js',
   'photo-gallery-data.js ../shared/browser-picture-gallery.js','photo-gallery-data.js ../shared/browser-picture-keep.js',
   'photo-gallery-data.js ../shared/browser-system-time.js','photo-gallery-data.js ../shared/browser-picture-jxl.js',
   'photo-gallery-data.js ../shared/browser-photo-encoding.js','text-tips-canvas.js ../shared/browser-palette-platform.js']);
 assert.deepEqual(imports.filter(row=>row.name==='storage.js').map(row=>row.path),['./pop-box-tunes.js','./brain.js','./egg-profile-import.js']);
 assert.doesNotMatch(read('storage.js'),/\bimport\s*\(/);
});

test('the storage keeps a version record in its own database',async()=>{
 const origin=memoryOrigin(),first=await openOddballzStorage({indexedDB:origin.indexedDB});
 assert.equal(await first.readVersion(),null);
 assert.equal(await first.writeVersion({milestone:2}),undefined);
 assert.deepEqual(await first.readVersion(),{id:'version',format:'oddballz-storage-v1',milestone:2});
 await first.writeVersion({milestone:3});first.close();
 const again=await openOddballzStorage({indexedDB:origin.indexedDB});
 assert.deepEqual(await again.readVersion(),{id:'version',format:'oddballz-storage-v1',milestone:3});again.close();
 assert.deepEqual(origin.snapshot(),{keys:[],databases:[['oddballz.game.v1',[['records',[{id:'version',format:'oddballz-storage-v1',milestone:3}]]]]],caches:[]});
});

test('Petz 5\'s reset, at either scope, leaves every piece of Oddballz data',async()=>{
 for(const scope of ['rooms','all']){
  const origin=await bothGames(),kept=origin.snapshot(oddballz);
  assert.deepEqual(kept,{keys:[['oddballz.playpen.window','640x480'],['oddballz.sound','on']],databases:[['oddballz.game.v1',[['records',[RECORD]]]]],caches:[['oddballz.files.v1',[['/oddballz/files/egg','egg']]]]});
  let reloads=0;
  assert.equal(await resetBrowserGame({scope,storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage,close:async()=>true,reload:()=>reloads++}),true);
  assert.equal(reloads,1);
  assert.deepEqual(origin.snapshot(oddballz),kept,scope);
  // The reset did its own work: Petz 5's settings are gone, and with "all" its pets and its voice engine too.
  const rest=origin.snapshot(other);
  assert.deepEqual(rest.keys,scope==='all'?[['unrelated','keep']]:[['petz-port.voice','{"enabled":true}'],['unrelated','keep']]);
  assert.deepEqual(rest.databases,scope==='all'?[['petz-native.pet-heads.v1',[['heads',[]]]],['petz-native.pet-heads.v1.blobs',[['files',[]]]],['petz-online.file-library.v1',[['files',[{id:'c',kind:'cat'}]]]]]
   :[['petz-native.pet-heads.v1',[['heads',[{id:'pet-one.pet',name:'Pet one'}]]]],['petz-native.pet-heads.v1.blobs',[['files',[{id:'a'.repeat(64),kind:'pet'}]]]],['petz-online.file-library.v1',[['files',[{id:'p',kind:'pet'},{id:'c',kind:'cat'}]]]]]);
  assert.deepEqual(rest.caches,scope==='all'?[]:[[BROWSER_VOICE_ENGINE_CACHE,[['/voice/engine','speech engine']]]]);
  const games=await openOddballzStorage({indexedDB:origin.indexedDB});assert.deepEqual(await games.readVersion(),RECORD);games.close();
 }
});

test('the Oddballz reset removes every piece of Oddballz data and nothing of Petz 5',async()=>{
 const origin=await bothGames(),kept=origin.snapshot(other);
 assert.equal(kept.keys.length,6);assert.equal(kept.databases.length,3);assert.equal(kept.caches.length,1);
 assert.equal(await resetOddballzStorage({storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage}),undefined);
 assert.deepEqual(origin.snapshot(oddballz),{keys:[],databases:[],caches:[]});
 assert.deepEqual(origin.snapshot(other),kept);
 // Without Cache Storage (a browser that has none) the rest is still removed, and a second reset finds nothing to do.
 const bare=await bothGames();await resetOddballzStorage({storage:bare.storage,indexedDB:bare.indexedDB,cacheStorage:null});
 assert.deepEqual(bare.snapshot(oddballz),{keys:[],databases:[],caches:[['oddballz.files.v1',[['/oddballz/files/egg','egg']]]]});
 await resetOddballzStorage({storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage});assert.deepEqual(origin.snapshot(other),kept);
 // The page starts again on an empty database.
 const games=await openOddballzStorage({indexedDB:origin.indexedDB});assert.equal(await games.readVersion(),null);games.close();
 // A database another tab still holds open is reported, not passed over in silence.
 const blocked={deleteDatabase(){const request={};queueMicrotask(()=>request.onblocked());return request;}};
 await assert.rejects(resetOddballzStorage({storage:origin.storage,indexedDB:blocked,cacheStorage:null}),/in use by another tab/);
});

test('the page shows the milestone of its status file and writes its version record',async()=>{
 assert.deepEqual(STATUS,{format:'oddballz-status-v1',milestone:6,milestones:12,name:'Hatching and hands'});
 const origin=memoryOrigin(),doc=page();
 await mountOddballzShell(doc,{t,fetch:fetchStatus(),indexedDB:origin.indexedDB});
 assert.equal(doc.getElementById('oddballz-status').textContent,'Oddballz is being built.');
 assert.equal(doc.getElementById('oddballz-status').attributes.role,'status');
 assert.equal(doc.getElementById('oddballz-milestone').textContent,'Milestone 6 of 12: Hatching and hands');
 assert.equal(doc.getElementById('oddballz-storage').textContent,'Saved data: ready.');
 assert.equal(doc.getElementById('oddballz-back').textContent,'Games');
 assert.deepEqual(origin.snapshot(),{keys:[],databases:[['oddballz.game.v1',[['records',[RECORD]]]]],caches:[]});
});

test('a page that cannot read its status or keep its record says so and claims nothing',async()=>{
 const failing={open(){const request={};queueMicrotask(()=>{request.error=Error('storage denied');request.onerror();});return request;}};
 const forgetful=memoryOrigin().indexedDB,open=forgetful.open;
 // A database that opens and then drops what is written to it.
 forgetful.open=(...args)=>{const request=open(...args);let handler;Object.defineProperty(request,'onsuccess',{get:()=>handler,set(done){handler=()=>{const db=request.result,transaction=db.transaction;db.transaction=(store,mode)=>{const tx=transaction(store,mode),records=tx.objectStore();records.put=()=>records.get('nothing');return tx;};done();};}});return request;};
 const cases=[['status not served',{fetch:fetchStatus(undefined,false),indexedDB:memoryOrigin().indexedDB}],['another format',{fetch:fetchStatus('{"format":"other","milestone":2,"milestones":12,"name":"x"}'),indexedDB:memoryOrigin().indexedDB}],
  ['milestone not a number',{fetch:fetchStatus('{"format":"oddballz-status-v1","milestone":"2","milestones":12,"name":"x"}'),indexedDB:memoryOrigin().indexedDB}],['storage refused',{fetch:fetchStatus(),indexedDB:failing}],['record not kept',{fetch:fetchStatus(),indexedDB:forgetful}]];
 const error=console.error,seen=[];console.error=reason=>seen.push(reason);
 try{
  for(const [name,options] of cases){
   const doc=page();await mountOddballzShell(doc,{t,...options});
   const storageFailed=name==='storage refused'||name==='record not kept';
   assert.equal(doc.getElementById('oddballz-status').textContent,storageFailed?'Oddballz is being built.':'Oddballz build information is unavailable.',name);
   assert.equal(doc.getElementById('oddballz-status').attributes.role,storageFailed?'status':'alert',name);
   assert.equal(doc.getElementById('oddballz-storage').textContent,storageFailed?t('oddballz.profilesUnavailable'):'',name);
   if(storageFailed)assert.equal(doc.getElementById('oddballz-storage').attributes.role,'alert');
  }
 }finally{console.error=error;}
 assert.equal(seen.length,cases.length);assert.match(String(seen.at(-1)),/did not keep its version record/);
});

test('File Exit and its original mnemonics leave using the playpen Games link',()=>{
 const {elements,html}=page(),styleNode=()=>({style:{},setAttribute(key,value){this[key]=value;}});
 const bar=styleNode(),panel=styleNode(),summary=Object.assign(styleNode(),{focus(){doc.activeElement=this;}});
 assert.match(html,/<nav id="oddballz-menubar"[^>]*>\s*<details id="odd-file-menu"[^>]*>[\s\S]*?<div>\s*<button[^>]*id="oddballz-photos-open"/);
 assert.equal(t(elements.find(e=>e.id==='odd-file-exit').dataset.i18n),'Exit');
 let departures=0,modal=false;
 const photos=Object.assign(styleNode(),{click(){this.opened=true;}});
 const menu=Object.assign(new EventTarget(),{hidden:true,querySelector:()=>summary,contains:n=>[summary,exit,photos].includes(n),
  querySelectorAll:selector=>selector==='summary,button'?[summary,photos,exit]:selector==='summary'?[summary]:[panel]});
 const exit=Object.assign(new EventTarget(),styleNode(),{click(){this.dispatchEvent(new Event('click'));}});
 const nodes={'oddballz-menubar':bar,'odd-file-menu':menu,'odd-file-exit':exit,'oddballz-photos-open':photos,'oddballz-back':{click(){departures++;}}};
 const doc=Object.assign(new EventTarget(),{getElementById:id=>nodes[id],querySelector:()=>modal?{}:null});
 bindOddballzFileMenu(doc);assert.equal(menu.hidden,false);
 assert.deepEqual([bar.role,panel.role,summary.role,photos.role],['menubar','menu','menuitem','menuitem']);
 assert.equal(photos.style.background,'ButtonFace');
 const key=(key,props={})=>!doc.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key,...props}));
 assert.equal(key('x'),false);assert.ok(key('f',{altKey:true}));assert.equal(doc.activeElement,summary);
 assert.ok(key('Escape'));assert.equal(departures,0);
 assert.ok(key('F',{altKey:true}));assert.ok(key('p'));assert.equal(photos.opened,true);
 assert.ok(key('Escape'));
 modal=true;assert.equal(key('f',{altKey:true}),false);modal=false;
 assert.ok(key('F',{altKey:true}));assert.ok(key('X',{repeat:true}));assert.equal(departures,0);
 assert.ok(key('x'));assert.equal(departures,1);exit.click();assert.equal(departures,2);
});

test('Options menu mnemonics and arrow keys route available original commands without activating skipped items',()=>{
 const ids=new Map(),clicked=[];
 const doc=Object.assign(new EventTarget(),{getElementById:id=>ids.get(id),querySelector:()=>dialog.open?dialog:null});
 function node(id,parent,button=false){
  const n=Object.assign(new EventTarget(),{id,parent,hidden:false,open:false,focus(){doc.activeElement=this;},
   contains(child){for(;child;child=child.parent)if(child===this)return true;return false;},
   closest(selector){if(selector==='button')return button?this:null;if(selector==='details[name="oddballz-main-menu"]')return menu.contains(this)?menu:null;return null;},
   click(){
    if(menu.contains(this)){
     const event=new Event('click');Object.defineProperty(event,'target',{value:this});menu.dispatchEvent(event);
    }
    clicked.push(id);this.dispatchEvent(new Event('click'));
   }});
  ids.set(id,n);return n;
 }
 const menu=node('odd-options-menu'),restore=node('odd-restore-colors',menu),top=node('summary',menu),sub=node('color-summary',restore);
 menu.querySelector=()=>top;restore.querySelector=()=>sub;
 for(const id of ['general','toys','cleanup'])node('oddballz-'+id,menu,true);
 for(const id of ['everything','oddball','grubz','tube','lollipop'])node('odd-restore-'+id,restore,true);
 const dialog=node('oddballz-cleanup-dialog'),cancel=node('oddballz-cleanup-cancel',dialog,true);
 node('oddballz-cleanup-yes',dialog,true);
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 let cleanups=0;bindOddballzCleanup(doc,{cleanupPlaypen:()=>cleanups++},()=>{});
 menu.hidden=true;bindOddballzOptionsMenu(doc);assert.equal(menu.hidden,false);
 function key(key,props={}){
  const event=Object.assign(new Event('keydown',{cancelable:true}),{key,...props});
  doc.dispatchEvent(event);return event.defaultPrevented;
 }
 const open=()=>{assert.ok(key('O',{altKey:true}));assert.equal(doc.activeElement,top);};
 assert.equal(key('ArrowDown'),false);
 open();assert.equal(key('ArrowDown',{ctrlKey:true}),false);assert.equal(key('ArrowDown',{shiftKey:true}),false);
 assert.ok(key('ArrowDown'));assert.equal(doc.activeElement.id,'oddballz-general');
 assert.ok(key('ArrowDown'));assert.equal(doc.activeElement.id,'oddballz-toys');
 ids.get('oddballz-cleanup').disabled=true;
 assert.ok(key('ArrowDown'));assert.equal(doc.activeElement,sub);
 assert.ok(key('ArrowRight'));assert.ok(restore.open);assert.equal(doc.activeElement.id,'odd-restore-everything');
 assert.ok(key('ArrowUp'));assert.equal(doc.activeElement.id,'odd-restore-lollipop');
 assert.ok(key('ArrowLeft'));assert.equal(restore.open,false);assert.equal(doc.activeElement,sub);
 assert.ok(key('ArrowDown'));assert.equal(doc.activeElement.id,'oddballz-general');assert.deepEqual(clicked,[]);
 assert.ok(key('Escape'));ids.get('oddballz-cleanup').disabled=false;
 assert.equal(key('g'),false);assert.equal(key('O',{ctrlKey:true,altKey:true}),false);
 open();assert.equal(key('S'),false);assert.ok(key('g',{repeat:true}));assert.deepEqual(clicked,[]);
 assert.ok(key('G'));assert.equal(clicked.at(-1),'oddballz-general');assert.equal(menu.open,false);
 open();const toys=ids.get('oddballz-toys');toys.hidden=true;assert.equal(key('T'),false);
 toys.hidden=false;assert.ok(key('T'));assert.equal(clicked.at(-1),toys.id);
 open();assert.ok(key('C'));assert.equal(dialog.open,true);assert.equal(doc.activeElement,cancel);
 assert.equal(key('O',{altKey:true}),false);cancel.click();assert.equal(cleanups,0);assert.equal(doc.activeElement,top);
 open();assert.ok(key('r'));assert.equal(doc.activeElement,sub);assert.ok(key('Escape',{repeat:true}));assert.equal(restore.open,true);
 assert.ok(key('Escape'));assert.equal(restore.open,false);assert.equal(menu.open,true);
 assert.ok(key('Escape'));assert.equal(menu.open,false);assert.equal(doc.activeElement,top);
 for(const [letter,id] of [['e','everything'],['o','oddball'],['g','grubz'],['f','tube'],['l','lollipop']]){
  open();assert.ok(key('r'));assert.ok(key(letter));assert.equal(clicked.at(-1),'odd-restore-'+id);
  assert.equal(menu.open,false);assert.equal(restore.open,false);
 }
 open();doc.dispatchEvent(new Event('pointerdown'));assert.equal(menu.open,false);
 doc.activeElement={closest:()=>true};assert.equal(key('O',{altKey:true}),false);
});

test('left and right arrows switch open playpen menus and skip unavailable menus',()=>{
 const ids=new Map(),menus=[];
 const doc=Object.assign(new EventTarget(),{getElementById:id=>ids.get(id),querySelector:()=>null,querySelectorAll:()=>menus});
 function make(menuId,buttonId){
  const summary={focus(){doc.activeElement=this;}},first=Object.assign(new EventTarget(),{focus(){doc.activeElement=this;}});
  const menu=Object.assign(new EventTarget(),{hidden:true,open:false,contains:n=>n===summary||n===first,
   querySelector:selector=>selector==='summary'?summary:first});
  ids.set(menuId,menu);ids.set(buttonId,first);menus.push(menu);
  return {menu,summary,first};
 }
 const file=make('odd-file-menu','odd-file-exit'),options=make('odd-options-menu','oddballz-general'),
  help=make('oddballz-help-menu','oddballz-help-topics');
 ids.set('oddballz-back',{click(){assert.fail('switching menus exited the game');}});
 bindOddballzFileMenu(doc);bindOddballzOptionsMenu(doc);bindOddballzHelpMenu(doc);
 const key=(key,extra)=>doc.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key,...extra}));
 key('f',{altKey:true});assert.equal(doc.activeElement,file.summary);
 assert.equal(key('ArrowRight'),false);assert.equal(file.menu.open,false);
 assert.equal(options.menu.open,true);assert.equal(doc.activeElement,options.first);
 key('ArrowLeft');assert.equal(file.menu.open,true);assert.equal(doc.activeElement,file.first);
 options.menu.hidden=true;
 key('ArrowRight');assert.equal(help.menu.open,true);assert.equal(doc.activeElement,help.first);
 key('ArrowRight');assert.equal(file.menu.open,true);assert.equal(doc.activeElement,file.first);
 key('Escape');assert.equal(file.menu.open,false);assert.equal(key('ArrowLeft'),true);
});

test('the retail Restore Original Colors submenu uses the authored command order and dismisses without painting',()=>{
 const {html,elements}=page(),group=html.match(/<details id="odd-restore-colors" hidden>([\s\S]*?)<\/details>/)[1];
 const ids=[...group.matchAll(/<button id="([^"]+)"/g)].map(match=>match[1]);
 assert.deepEqual(ids.map(id=>t(elements.find(e=>e.id===id).dataset.i18n)),['Everything','Oddballz','Grubz','Liqui-Food','Locopop']);
 const controls=new Map(ids.map(id=>[id,new EventTarget()]));let focused=0;
 const menu=Object.assign(new EventTarget(),{hidden:true,contains:()=>false,querySelector:s=>{
  assert.equal(s,'summary');return {focus:()=>focused++};
 }});
 const doc=Object.assign(new EventTarget(),{getElementById:id=>id==='odd-restore-colors'?menu:controls.get(id)});
 const world={retail:false,shelf:{player:{}},slimeFood:{},lollipop:{}},redraw=()=>assert.fail('cancelled menu repainted');
 bindOddballzRestoreColors(doc,world,redraw);assert.equal(menu.hidden,true);
 world.retail=true;bindOddballzRestoreColors(doc,world,redraw);assert.equal(menu.hidden,false);
 menu.open=true;const key=Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'});
 menu.dispatchEvent(key);assert.ok(key.defaultPrevented);assert.equal(menu.open,false);assert.equal(focused,1);
 menu.open=true;doc.dispatchEvent(new Event('pointerdown'));assert.equal(menu.open,false);assert.equal(focused,1);
});

test('the page is a plain frame: its own files, the way back, texts from the catalogue',()=>{
 const {html,elements}=page();
 assert.match(html,/^<!doctype html>\r?\n<html lang="en">/);assert.match(html,/<title>Oddballz<\/title>/);
 assert.match(html,/<meta name="viewport" content="width=device-width, initial-scale=1">/);
 // Every address is the site's own and absolute: the chooser, or a file under /oddballz/. Nothing inline (the page's Content-Security-Policy allows none).
 const addresses=elements.flatMap(e=>[e.attributes.href,e.attributes.src]).filter(Boolean);
 assert.deepEqual(addresses,['/oddballz/icons/favicon.ico','/oddballz/icons/icon-32.png','/oddballz/icons/icon-192.png','/oddballz/style.css','/oddballz/app.js','/games/','/oddballz/icons/icon-32.png']);
 // The playpen's box, its canvas and its note: the box is what the stage fills.
 assert.deepEqual(['oddballz-stage','oddballz-playpen','oddballz-playpen-note'].map(id=>elements.find(e=>e.id===id)?.tag),['main','canvas','p']);
 assert.doesNotMatch(html,/<style|style=|\son\w+=|https?:|\/\//);
 assert.deepEqual(elements.filter(e=>e.tag==='script').map(e=>e.attributes),[{type:'module',src:'/oddballz/app.js'}]);
 const back=elements.find(e=>e.id==='oddballz-back');assert.equal(back.tag,'a');assert.equal(back.attributes.href,'/games/');
 // The texts in the page are the catalogue's English, which the script puts in again.
 const texts=elements.filter(e=>e.dataset.i18n).map(e=>[e.dataset.i18n,e.textContent]);
 for(const key of ['oddballz.back','oddballz.loading','oddballz.photosTitle','oddballz.photo.title','oddballz.toys.title'])assert.ok(texts.some(([id])=>id===key),key);
 for(const [key,text] of texts)assert.equal(english[key],text);
 for(const key of ['oddballz.building','oddballz.milestone','oddballz.storageReady','oddballz.profilesUnavailable','oddballz.profileSaveFailed','oddballz.error'])assert.equal(typeof english[key],'string',key);
 const css=read('style.css');assert.doesNotMatch(css,/url\(|@import|https?:/);assert.match(css,/a:focus-visible\{outline:/);
});

test('the playpen step: the stage fills the box on the canvas and follows its size; without the bundle the page says the art is not there',async()=>{
 const listening=target=>Object.assign(target,{listeners:{},addEventListener(type,f){(this.listeners[type]??=[]).push(f);}});
 const element=id=>listening({id,attributes:{},dataset:{},style:{},hidden:id==='oddballz-playpen',textContent:'',setAttribute(key,value){this.attributes[key]=value;}});
 // The box: a rectangle of the window, its edges between pixels when given so.
 const area=(left,top,width,height)=>({getBoundingClientRect:()=>({left,top,width,height,right:left+width,bottom:top+height})});
 const make=()=>{const nodes={'oddballz-playpen':element('oddballz-playpen'),'oddballz-playpen-note':element('oddballz-playpen-note'),'oddballz-stage':area(0,0,640,480)},put=[];
  nodes['oddballz-playpen'].getContext=kind=>{assert.equal(kind,'2d');return{putImageData:(image,x,y)=>put.push([image,x,y])};};return{doc:listening({getElementById:id=>nodes[id]}),nodes,put};};
 class ImageData{constructor(data,width,height){Object.assign(this,{data,width,height});}}
 const observers=[];class ResizeObserver{constructor(callback){this.callback=callback;observers.push(this);}observe(target){this.target=target;}}
 // A stand-in bundle: a two-colour palette text, a 2 by 2 tile and a shelf of one-pixel frames.
 const text=['// p','1 PAL BEGIN',"  '00 03 00 00'",...Array.from({length:256},(_,i)=>`  '${(i&255).toString(16)} ${i===5?'80':'0'} 0 00'`),'END;'].join('\r\n'),palette=Uint8Array.from(text,c=>c.charCodeAt(0));
 const frame=(name,value,left=0,top=0,size=1)=>({name,left,top,right:left+size,bottom:top+size,width:size,height:size,stride:4,pixels:new Uint8Array(4*size).fill(value)});
 // The crate's twelve slots (EggA .. EggL) as well: a first start's world (milestone 6) takes the crate's rectangle from them.
 const names=['ShlfA','Shlf_FnlA','RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA',...[...'ABCDEFGHIJKL'].map(l=>'Egg'+l)],strip=frames=>({frames,named:name=>frames.find(f=>f.name===name)});
 const bundle={manifest:{playpens:['ODD_MOON'],eggs:[]},file:async name=>{assert.equal(name,'palette');return palette;},filmstrip:async name=>name==='filmstrips/PLAY'?strip([frame('default',5,0,0,2)]):strip(names.map((n,i)=>frame(n,20+i,i,0)))};
 const page=make();await mountOddballzPlaypen(page.doc,{t,search:'?background=NOPE',open:async()=>bundle,ImageData,ResizeObserver});
 const canvas=page.nodes['oddballz-playpen'],[[image,x,y]]=page.put;
 assert.deepEqual([canvas.width,canvas.height,canvas.hidden,canvas.dataset.background,x,y],[640,480,false,'Logo',0,0]);
 assert.deepEqual([canvas.dataset.stage,canvas.dataset.zoom,canvas.dataset.shelf,canvas.style],['640x480','1','619,439',{width:'640px',height:'480px',left:'0px',top:'0px',cursor:''}]);
 assert.equal(canvas.attributes['aria-label'],english['oddballz.playpen']);assert.equal(page.nodes['oddballz-playpen-note'].textContent,'');
 assert.equal(page.nodes['oddballz-playpen-note'].hidden,true,'the empty status layer must release the middle of the canvas for pointer input');
 // The pointer (milestone 6): the canvas takes the presses (mouse and touch), the page the releases and moves.
 assert.deepEqual([Object.keys(canvas.listeners).sort(),Object.keys(page.doc.listeners).sort()],[['contextmenu','lostpointercapture','mousedown','mouseleave','pointercancel','pointerdown','pointermove','pointerup'],['mousemove','mouseup','pointercancel','visibilitychange']]);
 assert.deepEqual([image.width,image.height,image.data.length],[640,480,640*480*4]);
 // The background's index 5 in the palette's colour; the shelf frame's pixel (index 20) at 20 from the right and 40 from the bottom.
 assert.deepEqual([...image.data.subarray(0,4)],[5,0x80,0,255]);assert.deepEqual([...image.data.subarray((439*640+619)*4,(439*640+619)*4+4)],[20,0,0,255]);
 // The box is watched: smaller than the smallest stage, the stage is 400 by 300 shown at 250 CSS pixels high in the middle,
 // and the shelf's strip is kept inside (one pixel wide here: x 399; its 30 rows end at the bottom: y 270).
 assert.deepEqual(observers.map(o=>o.target),[page.nodes['oddballz-stage']]);
 // The box's whole pixels count: below a bar 42.5 pixels high and 250.5 high, it holds 250 rows from row 43.
 Object.assign(page.nodes['oddballz-stage'],area(0,42.5,400,250.5));observers[0].callback();
 const [,[smaller]]=page.put;
 assert.deepEqual([canvas.width,canvas.height,canvas.dataset.stage,canvas.dataset.shelf,smaller.width,smaller.height],[400,300,'400x300','399,270',400,300]);
 assert.deepEqual(canvas.style,{width:`${400*(250/300)}px`,height:'250px',left:'33px',top:'0.5px',cursor:''});
 assert.deepEqual([...smaller.data.subarray((270*400+399)*4,(270*400+399)*4+4)],[20,0,0,255]);
 // The same size again draws nothing new; a very large box zooms: 2600 by 1930 is a 1300 by 965 stage at twice the size.
 observers[0].callback();assert.equal(page.put.length,2);
 Object.assign(page.nodes['oddballz-stage'],area(0,0,2600,1930));observers[0].callback();
 assert.deepEqual([page.put.length,canvas.dataset.stage,canvas.dataset.zoom,canvas.style],[3,'1300x965','2',{width:'2600px',height:'1930px',left:'0px',top:'0px',cursor:''}]);
 // No bundle on the server: the canvas stays hidden and the page says so, without an alert or a console error.
 const errors=[],console=globalThis.console;globalThis.console={...console,error:(...a)=>errors.push(a)};
 try{
  const missing=make();await mountOddballzPlaypen(missing.doc,{t,open:async()=>{throw Object.assign(Error('none'),{missing:true});},ImageData,ResizeObserver});
  assert.deepEqual([missing.nodes['oddballz-playpen'].hidden,missing.nodes['oddballz-playpen-note'].textContent,missing.nodes['oddballz-playpen-note'].attributes.role,missing.put.length,errors.length],[true,'The Oddballz art is not on this server.',undefined,0,0]);
  // A bundle that does not check: the page says the playpen could not be drawn, as an alert, and logs why.
  const broken=make();broken.nodes['oddballz-playpen-note'].hidden=true;await mountOddballzPlaypen(broken.doc,{t,open:async()=>{throw Error('not the file its manifest names');},ImageData,ResizeObserver});
  assert.equal(broken.nodes['oddballz-playpen-note'].hidden,false,'show the startup error');
  assert.deepEqual([broken.nodes['oddballz-playpen'].hidden,broken.nodes['oddballz-playpen-note'].textContent,broken.nodes['oddballz-playpen-note'].attributes.role,errors.length],[true,'The playpen could not be drawn.','alert',1]);
 }finally{globalThis.console=console;}
});
