// The Oddballz page while the game is being built (web/oddballz/): its page, its texts, its own saved-data namespace,
// and that neither game's reset can remove the other's data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mountOddballzShell,mountOddballzPlaypen} from '../web/oddballz/app.js';
import {ODDBALLZ_DATABASE,ODDBALLZ_STORAGE_FORMAT,ODDBALLZ_STORAGE_PREFIX,oddballzStorageName,openOddballzStorage,resetOddballzStorage} from '../web/oddballz/storage.js';
import {resetBrowserGame} from '../web/browser-game-reset.js';
import {browserSettingsBackupKey} from '../web/browser-player-backup.js';
import {BROWSER_VOICE_ENGINE_CACHE} from '../web/browser-voice-engine-store.js';
import {createBrowserI18n} from '../web/browser-i18n.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

const read=name=>fs.readFileSync(new URL('../web/oddballz/'+name,import.meta.url),'utf8');
const english=JSON.parse(fs.readFileSync(new URL('../web/content/ui-en.json',import.meta.url),'utf8')),t=createBrowserI18n().t;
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
 const modules=fs.readdirSync(new URL('../web/oddballz/',import.meta.url)).filter(name=>name.endsWith('.js')).sort();
 assert.deepEqual(modules,['app.js','art.js','ballz.js','bundle.js','creature.js','cursor.js','draw.js','egg.js','input.js','lnz.js','playpen.js','raster.js','script.js','shape.js','states.js','storage.js','texture.js','world.js']);
 for(const name of modules.filter(name=>name!=='storage.js'))assert.doesNotMatch(read(name),/indexedDB\.|localStorage|sessionStorage|caches\b|deleteDatabase|\.setItem|\.removeItem/,name);
 assert.doesNotMatch(read('storage.js').replace(/^\/\/.*$/gm,''),/petz/i);
 // Shared code is imported from web/, not copied: the catalogue and the picture keeper; everything else is the page's own.
 assert.deepEqual(modules.flatMap(name=>[...read(name).matchAll(/from '([^']+)'/g)].map(match=>name+' '+match[1])),
  ['app.js ../browser-i18n.js','app.js ./storage.js','app.js ./bundle.js','app.js ./playpen.js','app.js ./creature.js','bundle.js ../browser-picture-keep.js','bundle.js ./art.js','bundle.js ./lnz.js','bundle.js ./ballz.js','bundle.js ./texture.js','bundle.js ./raster.js',
   'creature.js ./ballz.js','creature.js ./shape.js','creature.js ./script.js','creature.js ./draw.js','draw.js ./raster.js','draw.js ./texture.js','egg.js ./input.js','playpen.js ./draw.js','playpen.js ./raster.js','playpen.js ./input.js','playpen.js ./world.js',
   'shape.js ./ballz.js','states.js ./script.js','states.js ./creature.js','states.js ./egg.js','texture.js ./art.js','texture.js ./raster.js',
   'world.js ./input.js','world.js ./cursor.js','world.js ./egg.js','world.js ./states.js','world.js ./ballz.js','world.js ./script.js','world.js ./creature.js','world.js ./draw.js','world.js ./playpen.js']);
 assert.deepEqual([...read('storage.js').matchAll(/\bimport\b/g)],[]);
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
   assert.equal(doc.getElementById('oddballz-status').textContent,'Oddballz could not start.',name);
   assert.equal(doc.getElementById('oddballz-status').attributes.role,'alert',name);
   assert.equal(doc.getElementById('oddballz-storage').textContent,'',name);
  }
 }finally{console.error=error;}
 assert.equal(seen.length,cases.length);assert.match(String(seen.at(-1)),/did not keep its version record/);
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
 assert.deepEqual(texts,[['oddballz.back','Games'],['oddballz.loading','Loading Oddballz…']]);
 for(const [key,text] of texts)assert.equal(english[key],text);
 for(const key of ['oddballz.building','oddballz.milestone','oddballz.storageReady','oddballz.error'])assert.equal(typeof english[key],'string',key);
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
 assert.deepEqual([canvas.dataset.stage,canvas.dataset.zoom,canvas.dataset.shelf,canvas.style],['640x480','1','619,439',{width:'640px',height:'480px',left:'0px',top:'0px'}]);
 assert.equal(canvas.attributes['aria-label'],english['oddballz.playpen']);assert.equal(page.nodes['oddballz-playpen-note'].textContent,'');
 // The pointer (milestone 6): the canvas takes the presses (mouse and touch), the page the releases and moves.
 assert.deepEqual([Object.keys(canvas.listeners).sort(),Object.keys(page.doc.listeners).sort()],[['contextmenu','mousedown','pointercancel','pointerdown','pointermove','pointerup'],['mousemove','mouseup']]);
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
 assert.deepEqual(canvas.style,{width:`${400*(250/300)}px`,height:'250px',left:'33px',top:'0.5px'});
 assert.deepEqual([...smaller.data.subarray((270*400+399)*4,(270*400+399)*4+4)],[20,0,0,255]);
 // The same size again draws nothing new; a very large box zooms: 2600 by 1930 is a 1300 by 965 stage at twice the size.
 observers[0].callback();assert.equal(page.put.length,2);
 Object.assign(page.nodes['oddballz-stage'],area(0,0,2600,1930));observers[0].callback();
 assert.deepEqual([page.put.length,canvas.dataset.stage,canvas.dataset.zoom,canvas.style],[3,'1300x965','2',{width:'2600px',height:'1930px',left:'0px',top:'0px'}]);
 // No bundle on the server: the canvas stays hidden and the page says so, without an alert or a console error.
 const errors=[],console=globalThis.console;globalThis.console={...console,error:(...a)=>errors.push(a)};
 try{
  const missing=make();await mountOddballzPlaypen(missing.doc,{t,open:async()=>{throw Object.assign(Error('none'),{missing:true});},ImageData,ResizeObserver});
  assert.deepEqual([missing.nodes['oddballz-playpen'].hidden,missing.nodes['oddballz-playpen-note'].textContent,missing.nodes['oddballz-playpen-note'].attributes.role,missing.put.length,errors.length],[true,'The Oddballz art is not on this server.',undefined,0,0]);
  // A bundle that does not check: the page says the playpen could not be drawn, as an alert, and logs why.
  const broken=make();await mountOddballzPlaypen(broken.doc,{t,open:async()=>{throw Error('not the file its manifest names');},ImageData,ResizeObserver});
  assert.deepEqual([broken.nodes['oddballz-playpen'].hidden,broken.nodes['oddballz-playpen-note'].textContent,broken.nodes['oddballz-playpen-note'].attributes.role,errors.length],[true,'The playpen could not be drawn.','alert',1]);
 }finally{globalThis.console=console;}
});
