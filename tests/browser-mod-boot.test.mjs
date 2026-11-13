import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserModBoot,BROWSER_MODS_ACTIVE_KEY,BROWSER_MODS_BOOT_KEY,BROWSER_MODS_CHANNEL} from '../web/browser-mod-boot.js';
import {startBrowserModRuntime} from '../web/browser-mod-runtime.js';
import {browserModErrorMessage} from '../web/browser-mods-panel.js';
import {createBrowserI18n} from '../web/browser-i18n.js';
import {createBrowserModService} from '../web/browser-mod-service.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
import {idbModel} from './mod-music-idb-model.mjs';
import {buildPack,buildArchive,skinBmp,ENGINE} from './mod-pack-fixture.mjs';
import {lockManager} from './mod-service-fixture.mjs';
const {t}=createBrowserI18n(),NS='petz-native.application.v1';
function storage(initial={}){const rows=new Map(Object.entries(initial));return{rows,get length(){return rows.size;},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.has(k)?rows.get(k):null,setItem:(k,v)=>rows.set(k,String(v)),removeItem:k=>rows.delete(k)};}
// Channels of one name deliver to every other open one, as BroadcastChannel does, on a later task.
function channels(){const open=new Set();return class{constructor(name){this.name=name;open.add(this);}postMessage(data){const copy=structuredClone(data);for(const other of open)if(other!==this&&other.name===this.name)setTimeout(()=>other.onmessage?.({data:copy}),0);}close(){open.delete(this);}};}
// The page's own polling (the 250 ms start watch) runs at 40 ms here; the 400 ms it gives a running game to answer
// is kept, so a busy machine cannot turn a late answer into stale references (seen in the whole suite).
function fixture({store=storage(),mods={enabled:true}}={}){const Channel=channels(),notices=[],timers=[];const view={BroadcastChannel:Channel,setTimeout:(fn,ms)=>{timers.push(fn);return setTimeout(fn,ms<400?Math.min(ms,40):ms);}};return{store,Channel,notices,view,boot:createBrowserModBoot({configuration:{mods},storage:store,view,t,notify:(text,role)=>notices.push([role,text])})};}
const bytes=text=>[...text].map(c=>c.charCodeAt(0)).concat(0);
const tick=()=>new Promise(resolve=>setTimeout(resolve,60));

test('with the feature off, or no pack enabled, a start does nothing and opens no channel',()=>{
 let opened=0;const view={BroadcastChannel:class{constructor(){opened++;}},setTimeout};
 const off=createBrowserModBoot({configuration:{},storage:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":3,"count":2}'}),view,t});
 assert.equal(off.enabled,false);assert.deepEqual(off.begin(),{modsActive:false,modsSession:null});assert.equal(opened,0);
 const {boot,store}=fixture();assert.equal(boot.begin().modsActive,false);assert.equal(store.rows.size,0);
 for(const bad of ['nonsense','{"generation":1}','{"generation":1,"count":0}','[]','null']){const f=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:bad})});assert.equal(f.boot.begin().modsActive,false,bad);assert(!f.store.rows.has(BROWSER_MODS_BOOT_KEY));}
});
test('a start with packs is noted, and confirmed only after the game has run',async()=>{
 const {boot,store}=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":4,"count":1}'})}),answer=boot.begin();
 assert.equal(answer.modsActive,true);assert.equal(typeof answer.modsSession,'string');assert.deepEqual(JSON.parse(store.rows.get(BROWSER_MODS_BOOT_KEY)),{generation:4,state:'starting'});
 let now=10;boot.confirm(()=>now);await tick();assert.equal(JSON.parse(store.rows.get(BROWSER_MODS_BOOT_KEY)).state,'starting');
 now=12;await tick();await tick();assert.deepEqual(JSON.parse(store.rows.get(BROWSER_MODS_BOOT_KEY)),{generation:4,state:'ok'});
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
test('the Mods window keeps the key in step with the store',()=>{
 const {boot,store}=fixture();boot.setActive(2,3);assert.deepEqual(JSON.parse(store.rows.get(BROWSER_MODS_ACTIVE_KEY)),{generation:2,count:3});boot.setActive(3,0);assert(!store.rows.has(BROWSER_MODS_ACTIVE_KEY));
});
test('saved options and the running game give the mounted paths in use',async()=>{
 const used='C:\\Petz\\Skinz\\mod_'+'ab'.repeat(32)+'.bmp',other='C:\\Petz\\Resource\\Songz\\mod_'+'cd'.repeat(32)+'.wav';
 const record=JSON.stringify({version:1,values:[{name:'CASE SIZE',type:4,bytes:[1,0,0,0]},{name:'CASE SKINNAME',type:1,bytes:bytes(used)}]});
 const checkpoint=JSON.stringify({entries:[[NS+':80000002:SOFTWARE\\X',JSON.stringify({version:1,values:[{name:'CASE SKINNAME',type:1,bytes:bytes('file-1')}]})],[NS+':lkv:file-1',JSON.stringify(bytes(other))],[NS+':gone',null]]});
 const {boot}=fixture({store:storage({[NS+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00']:record,[NS+':world-checkpoint.v1']:checkpoint,'unrelated':JSON.stringify({values:[{name:'CASE SKINNAME',bytes:bytes('C:\\Petz\\Skinz\\mod_'+'ef'.repeat(32)+'.bmp')}]}),[NS+':broken']:'{'})});
 assert.deepEqual((await boot.references()).sort(),[other.toLowerCase(),used.toLowerCase()].sort());
 assert.deepEqual(await fixture({store:storage({[NS+':x']:JSON.stringify({version:1,values:[{name:'CASE SKINNAME',type:1,bytes:bytes('C:\\Uploads\\mine.bmp')}]})})}).boot.references(),[]);
});
test('the starting game reports to its page only; a left-out pack raises a notice; live references and release travel back',async()=>{
 const model=idbModel(),locks=lockManager(),service=await createBrowserModService({config:{localImport:true},indexedDB:model.indexedDB,locks});
 const pack=await buildPack({id:'look.pack',files:{'assets/skins/night.bmp':skinBmp(),'notices/LICENSE.txt':new TextEncoder().encode('MIT')}});await service.importLocal((await buildArchive(pack)).file());
 const {boot,store,Channel,notices}=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":1,"count":1}'})}),stranger=fixture({store:storage()}),started=boot.begin(),heard=[];boot.subscribe(report=>heard.push(report));
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Songz'],currentDirectory:'C:\\Petz'});let picked=null;
 const report=await startBrowserModRuntime({filesystem:fs,configuration:{mods:{enabled:true},...started},references:()=>picked?[picked]:[],indexedDB:model.indexedDB,locks,Channel});
 assert.deepEqual(report.mounted.map(m=>m.key),['look.pack@1.0.0']);await tick();
 assert.deepEqual(boot.report.mounted,[{key:'look.pack@1.0.0',name:'Synthetic pack'}]);assert.equal(heard.length,1);assert.equal(stranger.boot.report,null,'another page does not take this game\'s report');assert.deepEqual(notices,[]);
 picked=report.skins[0].path;assert.deepEqual(await boot.references(),[picked.toLowerCase()]);
 await assert.rejects(service.disable('look.pack@1.0.0',{references:await boot.references()}),e=>e.code==='in-use');
 picked=null;await service.disable('look.pack@1.0.0',{references:await boot.references()});await assert.rejects(service.remove('look.pack@1.0.0'),e=>e.code==='in-use-running');
 boot.release();await tick();await service.remove('look.pack@1.0.0');assert(store);
 // Nothing can be read: the game still starts, and the page says mods were left out.
 const broken=fixture({store:storage({[BROWSER_MODS_ACTIVE_KEY]:'{"generation":1,"count":1}'})}),answer=broken.boot.begin();
 const failed=await startBrowserModRuntime({filesystem:fs,configuration:{mods:{enabled:true,engineVersion:'not-a-build'},...answer},indexedDB:model.indexedDB,locks,Channel:broken.Channel});
 assert.deepEqual(failed.mounted,[]);assert.equal(failed.failed[0].code,'engine-identity');await tick();assert.equal(broken.notices.length,1);assert.equal(broken.notices[0][0],'alert');assert(Channel);assert.equal(BROWSER_MODS_CHANNEL,'petz-mods.runtime');assert(ENGINE);
});
test('every stable code has a sentence and shows the code',()=>{
 assert.equal(browserModErrorMessage({code:'archive-hash'},t),t('mods.error',{message:t('mods.error.hash'),code:'archive-hash'}));
 assert.equal(browserModErrorMessage({code:'in-use',detail:'night'},t),t('mods.error.detail',{message:t('mods.error.inUse'),code:'in-use',detail:'night'}));
 assert.match(browserModErrorMessage(Error('boom'),t),/code unexpected/);assert.match(browserModErrorMessage({code:'brand-new-code'},t),/brand-new-code/);
});
