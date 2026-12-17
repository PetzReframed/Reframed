import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserModBoot,BROWSER_MODS_ACTIVE_KEY,BROWSER_MODS_BOOT_KEY,BROWSER_MODS_CHANNEL} from '../../web/petz/browser-mod-boot.js';
import {startBrowserModRuntime} from '../../web/petz/browser-mod-runtime.js';
import {browserModErrorMessage} from '../../web/petz/browser-mods-panel.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserModService} from '../../web/petz/browser-mod-service.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {buildPack,buildArchive,skinBmp,ENGINE} from './mod-pack-fixture.mjs';
import {lockManager} from './mod-service-fixture.mjs';
const {t}=createBrowserI18n(),NS='petz-native.application.v1';
function storage(initial={}){const rows=new Map(Object.entries(initial));return{rows,get length(){return rows.size;},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.has(k)?rows.get(k):null,setItem:(k,v)=>rows.set(k,String(v)),removeItem:k=>rows.delete(k)};}
// Deliver messages asynchronously. Only the test advances the startup and reply deadlines.
function channels(){const open=new Set();return class{constructor(name){this.name=name;open.add(this);}postMessage(data){const copy=structuredClone(data);for(const other of open)if(other!==this&&other.name===this.name)queueMicrotask(()=>other.onmessage?.({data:copy}));}close(){open.delete(this);}};}
function fixture({store=storage(),mods={enabled:true}}={}){
 const Channel=channels(),notices=[],timers=[];
 const view={BroadcastChannel:Channel,setTimeout:(fn,ms)=>timers.push({fn,ms})};
 const expire=ms=>{const timer=timers.shift();assert.equal(timer?.ms,ms);timer.fn();};
 return{store,Channel,notices,view,expire,boot:createBrowserModBoot({configuration:{mods},storage:store,view,t,notify:(text,role)=>notices.push([role,text])})};
}
const bytes=text=>[...text].map(c=>c.charCodeAt(0)).concat(0);
const delivered=()=>new Promise(resolve=>queueMicrotask(resolve));

test('with the feature off, or no pack enabled, a start does nothing and opens no channel',()=>{
 let opened=0;const view={BroadcastChannel:class{constructor(){opened++;}},setTimeout};
 const off=createBrowserModBoot({configuration:{},storage:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":3,"count":2}'}),view,t});
 assert.equal(off.enabled,false);assert.deepEqual(off.begin(),{modsActive:false,modsSession:null});assert.equal(opened,0);
 const {boot,store}=fixture();assert.equal(boot.begin().modsActive,false);assert.equal(store.rows.size,0);
 for(const bad of ['nonsense','{"generation":1}','{"generation":1,"count":0}','[]','null']){const f=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:bad})});assert.equal(f.boot.begin().modsActive,false,bad);assert(!f.store.rows.has(BROWSER_MODS_BOOT_KEY));}
});
test('backup Case skin preflight checks the next start without marking the game as starting',()=>{
 const {boot,store}=fixture();
 assert.equal(boot.canMountNextStart(),false);assert.equal(boot.hasEnabledPacks,false);
 boot.setActive(7,1);assert.equal(boot.hasEnabledPacks,true);assert.equal(boot.canMountNextStart(),true);assert.equal(store.getItem(BROWSER_MODS_BOOT_KEY),null);
 boot.begin();assert.equal(boot.canMountNextStart(),false);assert.equal(boot.hasEnabledPacks,true);
 boot.setActive(8,1);assert.equal(boot.canMountNextStart(),true);
});
test('a start with packs is noted, and confirmed only after the game has run',()=>{
 const {boot,store,expire}=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":4,"count":1}'})}),answer=boot.begin();
 assert.equal(answer.modsActive,true);assert.equal(typeof answer.modsSession,'string');assert.deepEqual(JSON.parse(store.rows.get(BROWSER_MODS_BOOT_KEY)),{generation:4,state:'starting',session:answer.modsSession});
 let now=10;boot.confirm(()=>now);expire(250);assert.equal(JSON.parse(store.rows.get(BROWSER_MODS_BOOT_KEY)).state,'starting');
 now=12;expire(250);assert.deepEqual(JSON.parse(store.rows.get(BROWSER_MODS_BOOT_KEY)),{generation:4,state:'ok'});
});
test('a start that follows an unfinished one leaves mods out and says so; Try Again clears it',()=>{
 const store=storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":4,"count":1}',[BROWSER_MODS_BOOT_KEY]:'{"generation":4,"state":"starting"}'}),{boot,notices}=fixture({store});
 assert.equal(boot.begin().modsActive,false);assert.equal(boot.safeMode,true);assert.deepEqual(notices,[['alert',t('mods.notice.safeMode')]]);
 // The page clears its notices as the game begins to play; the notice is raised again then.
 boot.confirm(()=>5);assert.deepEqual(notices,[['alert',t('mods.notice.safeMode')],['alert',t('mods.notice.safeMode')]]);
 boot.retry();assert.equal(boot.safeMode,false);assert.equal(boot.begin().modsActive,true);
 // A note about another selection (the player changed the set since) does not block the start.
 const other=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":5,"count":1}',[BROWSER_MODS_BOOT_KEY]:'{"generation":4,"state":"starting"}'})});assert.equal(other.boot.begin().modsActive,true);
 const fine=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":4,"count":1}',[BROWSER_MODS_BOOT_KEY]:'{"generation":4,"state":"ok"}'})});assert.equal(fine.boot.begin().modsActive,true);
});
test('cancelling room preparation restores only its own starting record',()=>{
 const store=storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":4,"count":1}'}),{boot}=fixture({store});
 assert.equal(boot.begin().modsActive,true);
 boot.release({cancelStart:true});assert.equal(store.getItem(BROWSER_MODS_BOOT_KEY),null);
 const previous='{"generation":4,"state":"ok"}';
 store.setItem(BROWSER_MODS_BOOT_KEY,previous);assert.equal(boot.begin().modsActive,true);
 boot.release({cancelStart:true});assert.equal(store.getItem(BROWSER_MODS_BOOT_KEY),previous);
 assert.equal(boot.begin().modsActive,true);
 const other='{"generation":4,"state":"starting","session":"other-tab"}';
 store.setItem(BROWSER_MODS_BOOT_KEY,other);boot.release({cancelStart:true});assert.equal(store.getItem(BROWSER_MODS_BOOT_KEY),other);
});
test('only the current mod startup can confirm its recovery record',()=>{
 const store=storage(),timers=[],view={setTimeout:fn=>timers.push(fn)};
 const page=()=>createBrowserModBoot({configuration:{mods:{enabled:true}},storage:store,view});
 const first=page(),second=page();
 first.setActive(4,1);first.begin();let tick=8;first.confirm(()=>tick);
 // Retry the very same generation from another tab after safe mode.
 assert.equal(second.begin().modsActive,false);second.retry();second.begin();
 const secondRecord=store.getItem(BROWSER_MODS_BOOT_KEY);
 assert.equal(JSON.parse(secondRecord).state,'starting');
 tick+=2;timers.shift()();
 assert.equal(store.getItem(BROWSER_MODS_BOOT_KEY),secondRecord,'a late tick from the first tab cannot confirm the retry');
 // A timer can also outlive release and a later start on the same page.
 second.confirm(()=>tick);second.release();second.setActive(5,1);second.begin();
 const nextRecord=store.getItem(BROWSER_MODS_BOOT_KEY);
 tick+=2;timers.shift()();
 assert.equal(store.getItem(BROWSER_MODS_BOOT_KEY),nextRecord,'the previous session timer cannot confirm the new one');
 second.confirm(()=>tick);tick+=2;timers.shift()();
 assert.equal(JSON.parse(store.getItem(BROWSER_MODS_BOOT_KEY)).state,'ok');
});
for(const destination of ['playing','closed','failed','stopped'])test(`Mods confirmation after early Close handles ${destination} without losing its tick baseline`,()=>{
 const store=storage(),timers=[];let phase='playing',tick=0,reads=0;
 const view={setTimeout(fn,ms){assert.equal(ms,250);assert.equal(timers.length,0);timers.push(fn);}};
 const boot=createBrowserModBoot({configuration:{mods:{enabled:true}},storage:store,view});
 boot.setActive(7,1);boot.begin();boot.confirm(()=>{reads++;return tick;},()=>phase);
 const poll=()=>{assert.equal(timers.length,1);timers.shift()();};
 const record=()=>JSON.parse(store.getItem(BROWSER_MODS_BOOT_KEY)).state;
 phase='closing';tick=2;poll();poll();poll();
 assert.equal(reads,1);assert.equal(record(),'starting');
 phase=destination;if(phase==='closed')boot.release();poll();
 assert.equal(reads,destination==='playing'?2:1);
 assert.equal(record(),destination==='playing'?'ok':'starting');assert.equal(timers.length,0);
});
test('worker startup confirms mods two ticks after its first available snapshot',()=>{
 const store=storage(),timers=[];
 const boot=createBrowserModBoot({configuration:{mods:{enabled:true}},storage:store,view:{setTimeout:fn=>timers.push(fn)}});
 boot.setActive(3,1);boot.begin();let tick=null;boot.confirm(()=>tick);
 function poll(){assert.equal(timers.length,1);timers.shift()();}
 const state=()=>JSON.parse(store.getItem(BROWSER_MODS_BOOT_KEY)).state;
 poll();assert.equal(state(),'starting');
 tick=61;poll();assert.equal(state(),'starting');
 tick=62;poll();assert.equal(state(),'starting');
 tick=63;poll();assert.equal(state(),'ok');assert.equal(timers.length,0);
});
test('an empty mod runtime report preserves packs enabled after that start',async()=>{
 const {boot,store,Channel}=fixture();
 boot.setActive(4,1);const start=boot.begin(),worker=new Channel(BROWSER_MODS_CHANNEL);
 const empty={session:start.modsSession,type:'report',report:{generation:0,failed:[],mounted:[]}};
 boot.setActive(5,2);worker.postMessage(empty);await delivered();
 assert.deepEqual(JSON.parse(store.getItem(BROWSER_MODS_ACTIVE_KEY)),{generation:5,count:2});
 boot.release();const current=boot.begin();
 worker.postMessage({...empty,session:current.modsSession});await delivered();
 assert.equal(store.getItem(BROWSER_MODS_ACTIVE_KEY),null,'an unchanged stale flag is still repaired');
 worker.close();boot.release();
});
test('the Mods window keeps the key in step with the store',()=>{
 const {boot,store}=fixture();boot.setActive(2,3);assert.deepEqual(JSON.parse(store.rows.get(BROWSER_MODS_ACTIVE_KEY)),{generation:2,count:3});boot.setActive(3,0);assert(!store.rows.has(BROWSER_MODS_ACTIVE_KEY));
});
test('saved options and the running game give the mounted paths in use',async()=>{
 const used='C:\\Petz\\Skinz\\mod_'+'ab'.repeat(32)+'.bmp',other='C:\\Petz\\Resource\\Songz\\mod_'+'cd'.repeat(32)+'.wav';
 const record=JSON.stringify({version:1,values:[{name:'CASE SIZE',type:4,bytes:[1,0,0,0]},{name:'CASE SKINNAME',type:1,bytes:bytes(used)}]});
 const checkpoint=JSON.stringify({version:1,entries:[[NS+':80000002:SOFTWARE\\X',JSON.stringify({version:1,values:[{name:'CASE SKINNAME',type:1,bytes:bytes('file-1')}]})],[NS+'-files:lkv:c:\\petz\\resource\\keys\\file-1.lkv',JSON.stringify(bytes(other))],[NS+':80000002:GONE',null]]});
 const {boot}=fixture({store:storage({[NS+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00']:record,[NS+':world-checkpoint.v1']:checkpoint,'unrelated':JSON.stringify({values:[{name:'CASE SKINNAME',bytes:bytes('C:\\Petz\\Skinz\\mod_'+'ef'.repeat(32)+'.bmp')}]}),[NS+':broken']:'{'})});
 assert.deepEqual((await boot.references()).sort(),[other.toLowerCase(),used.toLowerCase()].sort());
 assert.deepEqual(await fixture({store:storage({[NS+':x']:JSON.stringify({version:1,values:[{name:'CASE SKINNAME',type:1,bytes:bytes('C:\\Uploads\\mine.bmp')}]})})}).boot.references(),[]);
});
test('saved pack references follow checkpoint replacements, tombstones and relative Case skin paths',async()=>{
 const key=NS+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00';
 const old='C:\\Petz\\Skinz\\mod_'+'1'.repeat(64)+'.bmp',relative='\\Skinz\\mod_'+'2'.repeat(64)+'.bmp';
 const wav='C:\\Petz\\Resource\\Songz\\mod_'+'3'.repeat(64)+'.wav';
 const file=NS+'-files:lkv:c:\\petz\\resource\\keys\\music.lkv',checkpoint=NS+':world-checkpoint.v1';
 const registry=path=>JSON.stringify({version:1,values:[{name:'CASE SKINNAME',type:3,bytes:bytes(path)}]});
 const store=storage({[key]:registry(old),[file]:JSON.stringify(bytes(wav))});
 const {boot}=fixture({store});
 store.setItem(checkpoint,JSON.stringify({version:1,entries:[[key,registry(relative)]]}));
 assert.deepEqual((await boot.references()).sort(),[('C:\\Petz'+relative).toLowerCase(),wav.toLowerCase()].sort());
 store.setItem(checkpoint,JSON.stringify({version:1,entries:[[key,null],[file,null]]}));
 assert.deepEqual(await boot.references(),[]);
 store.removeItem(checkpoint);
 assert.deepEqual((await boot.references()).sort(),[old.toLowerCase(),wav.toLowerCase()].sort());
});

test('stopped games retain rooms named by the startup option or by saved Host toys',async()=>{
 const registry=NS+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',record=values=>JSON.stringify({version:1,values});
 const row=(name,type,b)=>({name,type,bytes:b});
 const rows=[row("OBERON'S AREA",1,bytes('My Den')),row("HOST JAR ROOM'S LISTSIZE",3,[1,0,0,0]),
  row("HOST TOY BOX'S ALPOINFO",1,bytes('C:\\Petz\\Resource\\Keys\\big.lkv')),
  row("HOST TREE HOUSE'S REFRAMED TREE STATE V1 SIZE",3,[23,0,0,0]),
  row("HOST EMPTY'S LISTSIZE",3,[0,0,0,0]),row("HOST EMPTY'S ONCEONLY",3,[1]),
  row("HOST ..\\OUTSIDE'S LISTSIZE",3,[1,0,0,0])];
 const store=storage({[registry]:record(rows)}),{boot}=fixture({store});
 const base='c:\\petz\\resource\\area\\';
 assert.deepEqual((await boot.references()).sort(),['jar room','my den','toy box','tree house'].map(n=>base+n+'.env'));
 store.setItem(NS+':world-checkpoint.v1',JSON.stringify({version:1,entries:[[registry,record([row("OBERON'S AREA",1,bytes('Family Room'))])]]}));
 assert.deepEqual(await boot.references(),[base+'family room.env']);
});

test('the starting game reports to its page only; a left-out pack raises a notice; live references and release travel back',{timeout:10000},async context=>{
 const model=idbModel(),locks=lockManager(),service=await createBrowserModService({config:{localImport:true},indexedDB:model.indexedDB,locks});
 const pack=await buildPack({id:'look.pack',files:{'assets/skins/night.bmp':skinBmp(),'notices/LICENSE.txt':new TextEncoder().encode('MIT')}});await service.importLocal((await buildArchive(pack)).file());
 const {boot,store,Channel,notices}=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":1,"count":1}'})}),stranger=fixture({store:storage()}),started=boot.begin(),heard=[];boot.subscribe(report=>heard.push(report));
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'});let picked=null,more=[];
 const report=await startBrowserModRuntime({filesystem:fs,configuration:{mods:{enabled:true},...started},references:()=>picked?[...more,picked]:[],indexedDB:model.indexedDB,locks,Channel});
 assert.deepEqual(report.mounted.map(m=>m.key),['look.pack@1.0.0']);await delivered();
 assert.deepEqual(boot.report.mounted,[{key:'look.pack@1.0.0',name:'Synthetic pack'}]);assert.equal(heard.length,1);assert.equal(stranger.boot.report,null,'another page does not take this game\'s report');assert.deepEqual(notices,[]);
 picked=report.skins[0].path;assert.deepEqual(await boot.references(),[picked.toLowerCase()]);
 more=Array.from({length:18},(_,i)=>'c:\\petz\\resource\\area\\room'+i+'.env');
 assert.deepEqual(await boot.references(),[...more,picked.toLowerCase()]);
 await assert.rejects(service.disable('look.pack@1.0.0',{references:await boot.references()}),e=>e.code==='in-use');
 picked=null;await service.disable('look.pack@1.0.0',{references:await boot.references()});await assert.rejects(service.remove('look.pack@1.0.0'),e=>e.code==='in-use-running');
 boot.release();await context.waitFor(()=>assert.equal(locks.held.size,0));await service.remove('look.pack@1.0.0');assert(store);
 // Nothing can be read: the game still starts, and the page says mods were left out.
 const broken=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":1,"count":1}'})}),answer=broken.boot.begin();
 const failed=await startBrowserModRuntime({filesystem:fs,configuration:{mods:{enabled:true,engineVersion:'not-a-build'},...answer},indexedDB:model.indexedDB,locks,Channel:broken.Channel});
 assert.deepEqual(failed.mounted,[]);assert.equal(failed.failed[0].code,'engine-identity');await delivered();assert.equal(broken.notices.length,1);assert.equal(broken.notices[0][0],'alert');assert(Channel);assert.equal(BROWSER_MODS_CHANNEL,'petz-mods.runtime');assert(ENGINE);
});
test('live room references preserve the seventeenth path and a missing worker reply protects the mounted inventory',{timeout:5000},async()=>{
 const store=storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":1,"count":1}'}),{boot,Channel,expire}=fixture({store}),started=boot.begin();
 const paths=Array.from({length:19},(_,i)=>'c:\\petz\\resource\\area\\room'+i+'.env'),seen=[];
 const worker=new Channel(BROWSER_MODS_CHANNEL),report={generation:1,mounted:[{key:'rooms@1'}],failed:[],breeds:[],playscenes:paths.map(path=>({path}))};
 const publish=message=>worker.postMessage({session:started.modsSession,...message});
 publish({type:'report',report});await delivered();
 worker.onmessage=({data})=>{if(data.type==='ask'){seen.push(data.request);publish({type:'references',request:data.request,references:paths.slice(0,18)});}};
 assert.deepEqual(await boot.references(),paths.slice(0,18));
 expire(400);
 const stale=Promise.withResolvers();
 worker.onmessage=({data})=>{if(data.type==='ask'){publish({type:'references',request:seen[0],references:[]});publish({type:'report',report});stale.resolve();}};
 const unanswered=boot.references();
 await stale.promise;expire(400);
 assert.deepEqual((await unanswered).sort(),[...paths].sort());
 worker.onmessage=({data})=>{if(data.type==='ask')publish({type:'references',request:data.request,references:[]});};
 assert.deepEqual(await boot.references(),[]);boot.release();assert.deepEqual(await boot.references(),[]);
});
test('unreachable active runtime without a mount inventory protects unknown rooms until close; safe start allows recovery',async()=>{
 const store=storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":1,"count":1}'});
 const boot=createBrowserModBoot({configuration:{mods:{enabled:true}},storage:store,view:{setTimeout}});
 assert.equal(boot.begin().modsActive,true);assert.deepEqual(await boot.references(),['c:\\petz\\resource\\area\\*.env','unknown-live-breed-provider']);
 boot.release();assert.deepEqual(await boot.references(),[]);assert.equal(boot.begin().modsActive,false);assert.deepEqual(await boot.references(),[]);
});
test('every stable code has a sentence and shows the code',()=>{
 assert.equal(browserModErrorMessage({code:'archive-hash'},t),t('mods.error',{message:t('mods.error.hash'),code:'archive-hash'}));
 assert.equal(browserModErrorMessage({code:'in-use',detail:'night'},t),t('mods.error.detail',{message:t('mods.error.inUse'),code:'in-use',detail:'night'}));
 assert.match(browserModErrorMessage(Error('boom'),t),/code unexpected/);assert.match(browserModErrorMessage({code:'brand-new-code'},t),/brand-new-code/);
});
