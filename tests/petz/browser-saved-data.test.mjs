// Keeping saved data (web/petz/browser-saved-data.js, web/petz/browser-capabilities.js): the request to the browser, who counts as
// an iPhone or iPad tab at risk, and the once-only note; then File > File Manager' storage summary
// (web/petz/browser-local-files-panel.js), whose browser is a stand-in navigator.storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../web/petz/browser-capabilities.js';
import {createBrowserSavedData,requestBrowserStoragePersistence,readBrowserStorageState,keepBrowserStoragePersistence,browserSavedDataRisk,browserStoragePersistenceRecord,BROWSER_SAVED_DATA_CONTROL} from '../../web/petz/browser-saved-data.js';
import {createBrowserErrorReport} from '../../web/shared/browser-error-report.js';
import {createRecycleBin} from '../../web/petz/browser-recycle-bin.js';
import {createBrowserLocalFilesPanel} from '../../web/petz/browser-local-files-panel.js';
import {LocalFileError} from '../../web/petz/browser-local-files-types.js';
import {openBrowserLocalFilesStore} from '../../web/petz/browser-local-files-store.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {localFilesDocument,localFilesWindowView,localFilesIdle,shownText} from '../shared/local-files-window-dom.mjs';
import {TEST_PETS} from './test-pets.js';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {wav} from './local-files-fixture.mjs';
const api=globalThis.petzBrowserCapabilities,GIB=1073741824,MIB=1048576;
const touchCallout={supports:(name,value)=>name==='-webkit-touch-callout'&&value==='none'},plainCss={supports:()=>false};
const windows={iphoneTab:{navigator:{platform:'iPhone',standalone:false,maxTouchPoints:5},CSS:touchCallout},
 iphoneHome:{navigator:{platform:'iPhone',standalone:true,maxTouchPoints:5},CSS:touchCallout},
 ipad:{navigator:{platform:'MacIntel',standalone:false,maxTouchPoints:5},CSS:touchCallout},
 oldIpad:{navigator:{platform:'iPad',maxTouchPoints:5},CSS:touchCallout},
 mac:{navigator:{platform:'MacIntel',maxTouchPoints:0},CSS:plainCss},
 emulatedPhone:{navigator:{platform:'iPhone',maxTouchPoints:5},CSS:plainCss}, //a desktop browser imitating a phone
 android:{navigator:{platform:'Linux armv81',maxTouchPoints:5},CSS:plainCss},
 touchLaptop:{navigator:{platform:'Win32',maxTouchPoints:10},CSS:plainCss}};

test('an iPhone or iPad browser is one whose platform name and a WebKit-only property agree',()=>{
 const ios=Object.fromEntries(Object.entries(windows).map(([name,view])=>[name,api.platform(view).ios]));
 assert.deepEqual(ios,{iphoneTab:true,iphoneHome:true,ipad:true,oldIpad:true,mac:false,emulatedPhone:false,android:false,touchLaptop:false});
 assert.deepEqual(api.platform(windows.iphoneTab),{ios:true,standalone:false,evidence:['platform iPhone','navigator.standalone','-webkit-touch-callout']});
 assert.deepEqual(api.platform(windows.ipad).evidence,['platform MacIntel with touch','navigator.standalone','-webkit-touch-callout']);
 assert.deepEqual(api.platform(windows.oldIpad).evidence,['platform iPad','-webkit-touch-callout']);
 assert.deepEqual(api.platform(windows.emulatedPhone),{ios:false,standalone:false,evidence:['platform iPhone']});
 // A WebKit-only property without the platform name (a Mac's Safari with it) is not a phone either.
 assert.equal(api.platform({navigator:{platform:'MacIntel',maxTouchPoints:0,standalone:false},CSS:touchCallout}).ios,false);
});
test('a Home Screen app is told by navigator.standalone or the display mode, and nothing throws',()=>{
 assert.equal(api.platform(windows.iphoneHome).standalone,true);assert.equal(api.platform(windows.iphoneTab).standalone,false);
 assert.equal(api.platform({navigator:{platform:'iPhone',standalone:false},CSS:touchCallout,matchMedia:query=>({matches:query==='(display-mode: standalone)'})}).standalone,true);
 const hostile=new Proxy({},{get(){throw Error('no');}});assert.deepEqual(api.platform(hostile),{ios:false,standalone:false,evidence:[]});assert.deepEqual(api.platform({}),{ios:false,standalone:false,evidence:[]});
});
test('storage is persistent when the browser agreed, temporary when it is not kept and offers under 1 GiB',()=>{
 assert.equal(api.storageKind(true,64*GIB),'persistent');assert.equal(api.storageKind(true,1000),'persistent');
 assert.equal(api.storageKind(false,GIB-1),'temporary');assert.equal(api.storageKind(undefined,120*1048576),'temporary');
 assert.equal(api.storageKind(false,GIB),'best-effort');assert.equal(api.storageKind(false,undefined),'best-effort');assert.equal(api.storageKind(false,0),'best-effort');
 assert.equal(api.storageKind(undefined,undefined),'unknown');assert.equal(api.storageKind(undefined,64*GIB),'unknown');
});
test('only a tab on an iPhone or iPad is at risk: a week where data is not kept, the session where storage is temporary',()=>{
 const tab=api.platform(windows.iphoneTab),home=api.platform(windows.iphoneHome),desktop=api.platform(windows.touchLaptop);
 assert.equal(browserSavedDataRisk({platform:tab,state:'no',kind:'best-effort'}),'week');assert.equal(browserSavedDataRisk({platform:tab,state:'unsupported',kind:'unknown'}),'week');
 assert.equal(browserSavedDataRisk({platform:tab,state:'no',kind:'temporary'}),'session');assert.equal(browserSavedDataRisk({platform:tab,state:'yes',kind:'persistent'}),null);
 for(const [state,kind]of [['no','best-effort'],['no','temporary'],['unsupported','unknown']]){assert.equal(browserSavedDataRisk({platform:home,state,kind}),null);assert.equal(browserSavedDataRisk({platform:desktop,state,kind}),null);}
 assert.equal(browserSavedDataRisk({platform:null,state:'no',kind:'temporary'}),null);
});
// A stand-in storage manager: what it answers, and the calls it was asked in order. A granted request is kept, as a
// browser keeps it: persisted() answers true from then on.
function manager({persisted=false,grant=false,quota=64*GIB,usage=1,fail=null}={}){
 const calls=[];let kept=persisted;return{calls,async persisted(){calls.push('persisted');if(fail==='persisted')throw Error('x');return kept;},async persist(){calls.push('persist');if(fail==='persist')throw Error('x');if(grant===true)kept=true;return grant;},async estimate(){calls.push('estimate');if(fail==='estimate')throw Error('x');return{quota,usage};}};
}
test('the request asks once, does not ask a browser that already keeps the data, and never rejects',async()=>{
 assert.deepEqual(await requestBrowserStoragePersistence({navigator:{}}),{state:'unsupported',quota:undefined});assert.deepEqual(await requestBrowserStoragePersistence({}),{state:'unsupported',quota:undefined});
 assert.deepEqual(await requestBrowserStoragePersistence({navigator:{storage:{estimate:async()=>({quota:5})}}}),{state:'unsupported',quota:5});
 let m=manager({persisted:true});assert.deepEqual(await requestBrowserStoragePersistence({navigator:{storage:m}}),{state:'yes',quota:64*GIB});assert.deepEqual(m.calls,['persisted','estimate']);
 m=manager({grant:true});assert.deepEqual(await requestBrowserStoragePersistence({navigator:{storage:m}}),{state:'yes',quota:64*GIB});assert.deepEqual(m.calls,['persisted','persist','estimate']);
 m=manager({quota:100});assert.deepEqual(await requestBrowserStoragePersistence({navigator:{storage:m}}),{state:'no',quota:100});
 for(const fail of ['persisted','persist'])assert.deepEqual(await requestBrowserStoragePersistence({navigator:{storage:manager({fail,grant:true})}}),{state:'no',quota:undefined});
 assert.deepEqual(await requestBrowserStoragePersistence({navigator:{storage:manager({fail:'estimate',grant:true})}}),{state:'yes',quota:undefined});
 const hostile=new Proxy({},{get(){throw Error('no');}});assert.deepEqual(await requestBrowserStoragePersistence(hostile),{state:'unsupported',quota:undefined});
});
// A stand-in page: listeners by type, a settings storage, and a note presenter that records what it was asked to show.
function page(base,{storageManager=manager(),values=new Map(),hidden=false,storage}={}){
 const listeners=new Map(),shown=[],errors=[];let removed=0;
 const view={...base,navigator:{...base.navigator,storage:storageManager},document:{},console:{error:e=>errors.push(e)},addEventListener(type,fn,capture){assert.equal(capture,true);listeners.set(type,fn);},removeEventListener(type,fn){if(listeners.get(type)===fn)listeners.delete(type);}};
 const settings=storage===undefined?{getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))}:storage;
 const saved=createBrowserSavedData({view,storage:settings,capabilities:api,t:key=>'<'+key+'>',area:{},hidden,now:()=>777,present:note=>{shown.push(note);return()=>{removed++;};}});
 return{saved,view,listeners,shown,errors,values,fire:async type=>{listeners.get(type)?.({type});for(let i=0;i<12;i++)await null;await new Promise(resolve=>setImmediate(resolve));},get removed(){return removed;}};
}
test('nothing is asked until the game has begun and the player touches or presses a key; then once',async()=>{
 const f=page(windows.touchLaptop);assert.equal(f.listeners.size,0);
 f.saved.begin();f.saved.begin();assert.deepEqual([...f.listeners.keys()].sort(),['keyup','pointerup']);assert.deepEqual(f.view.navigator.storage.calls,[]);assert.equal(f.saved.recorded(),null);
 await f.fire('pointerup');assert.equal(f.listeners.size,0,'both listeners go with the first event');assert.deepEqual(f.view.navigator.storage.calls,['persisted','persist','estimate']);
 await f.fire('keyup');f.saved.begin();assert.equal(f.listeners.size,0);assert.equal(f.view.navigator.storage.calls.length,3);
 assert.deepEqual(f.saved.recorded(),{state:'no',time:777});assert.deepEqual(f.saved.result,{state:'no',quota:64*GIB,kind:'best-effort',risk:null});
 assert.deepEqual(f.shown,[],'nothing is shown on a desktop browser');assert.deepEqual(f.errors,[]);
 const key=page(windows.mac);key.saved.begin();await key.fire('keyup');assert.equal(key.view.navigator.storage.calls.length,3);assert.deepEqual(key.shown,[]);
});
test('a tab on an iPhone is told once: the note is remembered when dismissed, not when merely removed',async()=>{
 const values=new Map(),first=page(windows.iphoneTab,{values});first.saved.begin();assert.equal(first.shown.length,0,'not before the first touch');
 await first.fire('pointerup');assert.equal(first.shown.length,1);assert.equal(first.saved.shown,true);
 const note=first.shown[0];assert.equal(note.kind,'week');assert.deepEqual([note.title,note.text,note.ok,note.closeLabel],['<savedData.title>','<savedData.week>','<savedData.ok>','<dialog.closeWindow>']);assert.equal(typeof note.dismiss,'function');
 first.saved.hide();assert.equal(first.removed,1);assert.equal(first.saved.shown,false);assert.equal([...values.keys()].join(),'petz-port.storage-persist');
 const second=page(windows.iphoneTab,{values});second.saved.begin();await second.fire('pointerup');assert.equal(second.shown.length,1,'removed without an answer: told again at the next start');
 second.shown[0].dismiss();assert.equal(second.removed,1);assert.equal(values.get('petz-port.saved-data-note'),'777');second.shown[0].dismiss();assert.equal(second.removed,1);
 const third=page(windows.iphoneTab,{values});third.saved.begin();await third.fire('pointerup');assert.deepEqual(third.shown,[]);assert.equal(third.view.navigator.storage.calls.length,3,'the browser is still asked');
});
test('no note as a Home Screen app, where the browser keeps the data, or where the deployment hides it; the session note where storage is temporary',async()=>{
 for(const [name,base,options]of [['home',windows.iphoneHome,{}],['kept',windows.iphoneTab,{storageManager:manager({grant:true})}],['already kept',windows.ipad,{storageManager:manager({persisted:true})}],['hidden',windows.iphoneTab,{hidden:true}],['android',windows.android,{}]]){
  const f=page(base,options);f.saved.begin();await f.fire('pointerup');assert.deepEqual(f.shown,[],name);assert.ok(f.saved.recorded(),name);
 }
 const klar=page(windows.iphoneTab,{storageManager:manager({quota:200*1048576})});klar.saved.begin();await klar.fire('pointerup');
 assert.equal(klar.shown.length,1);assert.equal(klar.shown[0].kind,'session');assert.equal(klar.shown[0].text,'<savedData.session>');assert.equal(klar.saved.result.kind,'temporary');
 const ipad=page(windows.ipad);ipad.saved.begin();await ipad.fire('keyup');assert.equal(ipad.shown[0].kind,'week');
 const none=page(windows.iphoneTab,{storageManager:null});none.saved.begin();await none.fire('pointerup');assert.equal(none.shown[0].kind,'week');assert.deepEqual(none.saved.recorded(),{state:'unsupported',time:777});
});
test('settings that cannot be read or written, a presenter that fails and a view without events never throw',async()=>{
 const broken={getItem(){throw Error('denied');},setItem(){throw Error('full');}};
 const f=page(windows.iphoneTab,{storage:broken});f.saved.begin();await f.fire('pointerup');assert.equal(f.shown.length,1,'it cannot be remembered, so it is shown');f.shown[0].dismiss();assert.equal(f.removed,1);assert.equal(f.saved.recorded(),null);
 const none=page(windows.iphoneTab,{storage:null});none.saved.begin();await none.fire('pointerup');assert.equal(none.shown.length,1);none.shown[0].dismiss();
 const errors=[],view={...windows.iphoneTab,document:{},console:{error:e=>errors.push(e)},addEventListener(type,fn){this[type]=fn;},removeEventListener(){}};
 const failing=createBrowserSavedData({view,storage:null,capabilities:api,t:key=>key,present(){throw Error('no panel');}});failing.begin();view.pointerup({});for(let i=0;i<12;i++)await null;await new Promise(resolve=>setImmediate(resolve));
 assert.equal(errors.length,1);assert.equal(failing.shown,false);
 const silent=createBrowserSavedData({view:{navigator:{}},t:key=>key});silent.begin();silent.hide();assert.equal(silent.recorded(),null);assert.equal((await silent.ask()).risk,null);
});
test('the stored answer is read back strictly, and the error report carries it',()=>{
 const reads=text=>browserStoragePersistenceRecord({getItem:()=>text});
 assert.deepEqual(reads('{"state":"yes","time":5}'),{state:'yes',time:5});assert.deepEqual(reads('{"state":"unsupported"}'),{state:'unsupported',time:0});
 for(const text of [null,'','{','[]','{"state":"maybe"}','"yes"'])assert.equal(reads(text),null,String(text));assert.equal(browserStoragePersistenceRecord(null),null);
 assert.ok(createBrowserErrorReport(Error('x'),{environment:{storagePersisted:'no'}}).text.split('\n').includes('storagePersisted: no'));
 assert.equal(BROWSER_SAVED_DATA_CONTROL,'notice.saved_data');
});
test('what the browser says of the site\'s storage is read without asking it anything; a missing or failing call is unanswered',async()=>{
 const m=manager({persisted:true,quota:5*GIB,usage:3*MIB});
 assert.deepEqual(await readBrowserStorageState({navigator:{storage:m}}),{estimate:{usage:3*MIB,quota:5*GIB},kept:true,askable:true});assert.deepEqual(m.calls,['persisted','estimate'],'nothing is requested');
 assert.deepEqual(await readBrowserStorageState({navigator:{storage:manager()}}),{estimate:{usage:1,quota:64*GIB},kept:false,askable:true});
 assert.deepEqual(await readBrowserStorageState({navigator:{storage:manager({persisted:true,fail:'persisted'})}}),{estimate:{usage:1,quota:64*GIB},kept:false,askable:true});
 assert.deepEqual(await readBrowserStorageState({navigator:{storage:manager({persisted:true,fail:'estimate'})}}),{estimate:null,kept:true,askable:true});
 // A browser without the calls, or whose figures are not figures, gives no estimate; without persist() it cannot be asked.
 for(const [label,storage]of [['no manager',null],['no calls',{}],['usage as text',{estimate:async()=>({usage:'1',quota:5})}],['no quota',{estimate:async()=>({usage:1,quota:0})}],['usage below zero',{estimate:async()=>({usage:-1,quota:5})}],['no answer',{estimate:async()=>null}],['persisted as text',{persisted:async()=>'yes'}]])
  assert.deepEqual(await readBrowserStorageState({navigator:{storage}}),{estimate:null,kept:false,askable:false},label);
 const hostile=new Proxy({},{get(){throw Error('no');}});
 assert.deepEqual(await readBrowserStorageState(hostile),{estimate:null,kept:false,askable:false});assert.deepEqual(await readBrowserStorageState({navigator:{storage:hostile}}),{estimate:null,kept:false,askable:false});
 // The answer of a request is kept where the page keeps its own, and read back as that one is.
 const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 keepBrowserStoragePersistence(storage,'yes',42);assert.deepEqual(browserStoragePersistenceRecord(storage),{state:'yes',time:42});assert.deepEqual([...values.keys()],['petz-port.storage-persist']);
 keepBrowserStoragePersistence(null,'no',1);keepBrowserStoragePersistence({setItem(){throw Error('full');}},'no',1); //settings that cannot be written keep nothing and throw nothing
});

// File > File Manager' storage summary: the Petz 5 window (browser-local-files-panel.js) in the small document of the
// window's tests (tests/shared/local-files-window-dom.mjs), over a store of records and, where given, a running game's
// snapshot. Its browser is a stand-in storage manager, and the page's fetch fails the test: nothing leaves the device.
const stored=(folder,name,size)=>({key:folder+'\\'+name.toLowerCase(),folder,name,id:'0'.repeat(64),size,stat:{mtime:1,ctime:1}});
const settle=async()=>{for(let i=0;i<20;i++)await null;await new Promise(resolve=>setImmediate(resolve));};
async function summaryWindow({storageManager=manager(),rows=[],snapshot=null,values=new Map(),openStore=null,i18n=null,capabilities=api}={}){
 const {view,add}=localFilesDocument(),container=add('area'),requests=[];
 view.navigator.storage=storageManager;view.fetch=(...args)=>{requests.push(args);throw Error('Nothing is sent anywhere.');};
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)},game=snapshot&&{snapshot:async()=>snapshot};
 const panel=createBrowserLocalFilesPanel({container,bin:createRecycleBin('files',memoryIndexedDB()),storage,capabilities,game:()=>game,running:()=>Boolean(game),openStore:openStore??(async()=>({list:async()=>rows.map(row=>({...row})),close(){}})),...(i18n?{i18n}:{})});
 const v=localFilesWindowView(container);await panel.open();await localFilesIdle(v);await settle();
 const place=()=>v.one('[data-local-files-storage]'),ask=()=>v.one('[data-local-files-storage-ask]');
 return{panel,v,values,requests,storageManager,place,ask,text:()=>shownText(place().children[0]),offered:()=>ask().style.visibility==='visible'&&ask().disabled===false,press:async()=>{ask().click();await settle();}};
}
test('File Manager says what the game measured of the player\'s files, by folder, apart from the browser\'s estimate for the whole site',async()=>{
 const pet=TEST_PETS.femaleCat,skin=800*600*3+54;
 const rows=[stored('skinz','Sunset.bmp',skin),stored('skinz','Meadow.bmp',skin),stored('songz','Rain Song.wav',12*MIB)];
 const snapshot={folders:[],mounted:[],failed:[],hidden:[],playscenes:[stored('area','Garden.env',300*1024)],pets:[{file:pet.name+'.pet',size:45*1024,name:pet.name,breed:pet.breed,kind:'cat',place:'case',id:1,leave:true}]};
 const w=await summaryWindow({rows,snapshot,storageManager:manager({persisted:true,quota:120*GIB,usage:768*MIB})});
 assert.equal(w.text(),'Measured by the game: Petz 45 KB, Skinz 2.7 MB, Songz 12.0 MB and Playscenes 300 KB. The browser\'s estimate for this whole site, game files included: 768.0 MB used of 120.0 GB allowed. The browser keeps this site\'s data until you clear it.');
 assert.deepEqual([w.place().dataset.kept,w.place().dataset.risk,w.ask().style.visibility,w.ask().disabled],['kept','','hidden',true]);
 assert.deepEqual([...new Set(w.storageManager.calls)],['persisted','estimate'],'opening the window requests nothing');assert.deepEqual(w.requests,[]);
 // Its place: right below the usage line, which is unchanged, and above Reload game, the window's last row. One height.
 const body=w.place().parentElement.children,usage=w.v.one('[data-local-files-usage]');
 assert.equal(body.indexOf(w.place()),body.indexOf(usage)+1);assert.ok(w.v.dialog().children.at(-1).querySelector('[data-local-files-reload]'));assert.equal(w.place().dataset.localFilesSummary,'true');
 assert.ok(usage.textContent.startsWith('Yours: 3 files, 14.7 MB of the 1024 MB you can keep here.'),usage.textContent);assert.equal(w.place().children[0].style.height,'3lh');
 w.panel.close();
 // The same files without a running game: the window lists no pets and no playscenes then, and neither does the summary.
 assert.match((await summaryWindow({rows})).text(),/^Measured by the game: Skinz 2\.7 MB and Songz 12\.0 MB\. The browser's estimate/);
 assert.match((await summaryWindow()).text(),/^Measured by the game: no files of yours are listed here\. /);
});
test('after a change in the window the summary measures again and asks the browser for its estimate again',async()=>{
 const rows=[stored('skinz','Sunset.bmp',800*600*3+54),stored('songz','Rain Song.wav',12*MIB)],figures={usage:40*MIB};
 const store={list:async()=>rows.map(row=>({...row})),read:async key=>({bytes:Uint8Array.of(1),...rows.find(row=>row.key===key)}),remove:async key=>{rows.splice(rows.findIndex(row=>row.key===key),1);return true;},close(){}};
 const browser={async persisted(){return true;},async persist(){return true;},async estimate(){return{usage:figures.usage,quota:64*GIB};}};
 const w=await summaryWindow({storageManager:browser,openStore:async()=>store});
 assert.match(w.text(),/^Measured by the game: Skinz 1\.4 MB and Songz 12\.0 MB\. .*: 40\.0 MB used of 64\.0 GB allowed\./);
 // Moving the song into the Recycle Bin reduces the active total and refreshes the site estimate.
 w.v.folder('songz').click();w.v.row('Rain Song.wav').click();w.v.button('Delete').click();figures.usage=28*MIB;
 w.v.question().buttons[0].click();await localFilesIdle(w.v);await settle();
 assert.match(w.text(),/^Measured by the game: Skinz 1\.4 MB\. .*: 28\.0 MB used of 64\.0 GB allowed\./);w.panel.close();
});
test('the summary says whether the browser keeps the site\'s data: it does, it refused when last asked, it has not agreed, or it cannot be asked',async()=>{
 // Not kept, not asked from here, and no estimate: the browser can be asked.
 const plain=await summaryWindow({storageManager:{async persisted(){return false;},async persist(){return false;}}});
 assert.equal(plain.text(),'Measured by the game: no files of yours are listed here. The browser has not agreed to keep this site\'s data, so it may delete it without asking.');
 assert.deepEqual([plain.place().dataset.kept,plain.offered()],['notKept',true]);
 // The page's last request was refused: the stored answer says so.
 const refused=await summaryWindow({values:new Map([['petz-port.storage-persist',JSON.stringify({state:'no',time:5})]])});
 assert.ok(refused.text().endsWith('The browser refused to keep this site\'s data, so it may delete it without asking.'),refused.text());assert.equal(refused.offered(),true);
 // Without persist(), or without a storage manager at all, the browser cannot be asked: no button.
 const none=await summaryWindow({storageManager:{async persisted(){return false;},async estimate(){return{usage:2*MIB,quota:10*GIB};}}});
 assert.ok(none.text().endsWith('2.0 MB used of 10.0 GB allowed. This browser cannot be asked to keep the site\'s data.'),none.text());assert.deepEqual([none.place().dataset.kept,none.offered(),none.ask().style.visibility],['unsupported',false,'hidden']);
 const bare=await summaryWindow({storageManager:null});
 assert.equal(bare.text(),'Measured by the game: no files of yours are listed here. This browser cannot be asked to keep the site\'s data.');assert.equal(bare.offered(),false);
 // Calls that throw are unanswered: not kept or no estimate, and the browser can still be asked.
 const failing=await summaryWindow({storageManager:manager({persisted:true,fail:'persisted'})});assert.deepEqual([failing.place().dataset.kept,failing.offered()],['notKept',true]);
 const blind=await summaryWindow({storageManager:manager({fail:'estimate'})});assert.ok(!blind.text().includes('estimate'),blind.text());assert.equal(blind.offered(),true);
});
test('Ask the browser asks again while the window and the game go on, and keeps the answer where the page keeps its own',async()=>{
 // Granted, after a while: meanwhile the button waits and the window is not busy.
 let answer,kept=false;const gate=new Promise(resolve=>{answer=resolve;}),calls=[];
 const slow={async persisted(){calls.push('persisted');return kept;},async persist(){calls.push('persist');kept=await gate;return kept;},async estimate(){calls.push('estimate');return{usage:MIB,quota:64*GIB};}};
 const w=await summaryWindow({storageManager:slow});
 assert.equal(w.offered(),true);assert.equal(calls.includes('persist'),false,'not before it is pressed');
 await w.press();
 assert.equal(w.ask().disabled,true,'one request at a time');assert.equal(w.v.dialog().getAttribute('aria-busy'),'false','the window is not busy');assert.equal(w.v.button('Upload...').disabled,false);
 answer(true);await settle();
 assert.equal(calls.filter(call=>call==='persist').length,1);assert.ok(w.text().endsWith('The browser keeps this site\'s data until you clear it.'),w.text());assert.deepEqual([w.offered(),w.ask().style.visibility],[false,'hidden']);
 const record=JSON.parse(w.values.get('petz-port.storage-persist'));assert.equal(record.state,'yes');assert.equal(typeof record.time,'number');
 // Refused: the answer is kept as no, and the button stays, to ask once more.
 const refused=await summaryWindow();await refused.press();
 assert.equal(JSON.parse(refused.values.get('petz-port.storage-persist')).state,'no');assert.ok(refused.text().endsWith('The browser refused to keep this site\'s data, so it may delete it without asking.'));assert.equal(refused.offered(),true);
 await refused.press();assert.equal(refused.storageManager.calls.filter(call=>call==='persist').length,2);
 // A request that throws is a refusal too; one granted at once keeps the data.
 const throwing=await summaryWindow({storageManager:manager({fail:'persist'})});await throwing.press();
 assert.equal(JSON.parse(throwing.values.get('petz-port.storage-persist')).state,'no');assert.equal(throwing.place().dataset.kept,'refused');
 const granted=await summaryWindow({storageManager:manager({grant:true})});await granted.press();assert.equal(granted.place().dataset.kept,'kept');
 for(const each of [w,refused,throwing,granted])assert.deepEqual(each.requests,[]);
});
test('one sentence says to keep a copy with File > Backup... where storage is unavailable, private or nearly full',async()=>{
 // The store cannot be opened: the window says so, and the summary adds the sentence.
 const blocked=await summaryWindow({openStore:async()=>{throw new LocalFileError('store','blocked');}});
 assert.equal(blocked.v.status().textContent,'File Manager could not be opened: This browser\'s storage could not be used.');
 assert.deepEqual([blocked.place().dataset.risk,blocked.text()],['unavailable','The browser\'s estimate for this whole site, game files included: 1 KB used of 64.0 GB allowed. The browser has not agreed to keep this site\'s data, so it may delete it without asking. This browser\'s storage cannot be used now: use File > Backup... to keep a copy of your Petz.']);
 // Not kept, with room for under 1 GiB: a private window or a browser that keeps nothing (browser-capabilities.js).
 const temporary=await summaryWindow({storageManager:manager({quota:300*MIB,usage:20*MIB})});
 assert.equal(temporary.place().dataset.risk,'private');assert.ok(temporary.text().endsWith('This browser may keep nothing once it is closed (private browsing): use File > Backup... to keep a copy of your Petz.'),temporary.text());
 assert.equal((await summaryWindow({storageManager:manager({persisted:true,quota:300*MIB,usage:20*MIB})})).place().dataset.risk,'','data the browser keeps is not private');
 assert.equal((await summaryWindow({storageManager:manager({quota:300*MIB,usage:20*MIB}),capabilities:null})).place().dataset.risk,'','without the capability check nothing is judged private');
 // Nearly full: from 90% of the quota the browser gives.
 for(const [share,risk]of [[0.89,''],[0.9,'full'],[0.99,'full']]){
  const w=await summaryWindow({storageManager:manager({persisted:true,quota:2*GIB,usage:Math.ceil(share*2*GIB)})});
  assert.equal(w.place().dataset.risk,risk,String(share));if(risk)assert.ok(w.text().endsWith('This site\'s storage is nearly full: use File > Backup... to keep a copy of your Petz.'),w.text());
 }
});
test('a write the browser refuses for want of room is said by the window, and the summary then says to keep a copy with File > Backup...',async()=>{
 // The Local Files store over the IndexedDB model whose browser has no room left (tests/petz/local-files-idb-model.mjs):
 // a write that adds a file aborts with a QuotaExceededError, which the store refuses as browser-quota.
 const noRoom=()=>openBrowserLocalFilesStore({indexedDB:memoryIndexedDB({full:()=>true}).indexedDB});
 const upload=async w=>{w.v.upload([new File([wav()],'Rain Song.wav')]);await localFilesIdle(w.v);await settle();};
 const w=await summaryWindow({openStore:noRoom});assert.equal(w.place().dataset.risk,'','nothing is said before a write is refused');
 await upload(w);
 assert.deepEqual(w.v.results().map(r=>[r.kind,r.code,r.text]),[['refused','browser-quota','Rain Song.wav: not added. This browser has no room left for it.']]);
 assert.equal(w.text(),'Measured by the game: no files of yours are listed here. The browser\'s estimate for this whole site, game files included: 1 KB used of 64.0 GB allowed. The browser has not agreed to keep this site\'s data, so it may delete it without asking. This browser ran out of room for this site\'s data: use File > Backup... to keep a copy of your Petz.');
 assert.equal(w.place().dataset.risk,'quota');assert.deepEqual(w.requests,[]);w.panel.close();
 // It takes the place of the nearly-full judgment; a storage that looks private keeps its own sentence, which says more.
 for(const [storageManager,before,after]of [[manager({persisted:true,quota:2*GIB,usage:Math.ceil(0.95*2*GIB)}),'full','quota'],[manager({quota:300*MIB,usage:20*MIB}),'private','private']]){
  const each=await summaryWindow({storageManager,openStore:noRoom});assert.equal(each.place().dataset.risk,before);
  await upload(each);assert.deepEqual(each.v.results().map(r=>r.code),['browser-quota']);assert.equal(each.place().dataset.risk,after,before);each.panel.close();
 }
 // The deployment's own total for local files is the game's bound, not the browser's room: no sentence.
 const bounded=await summaryWindow({openStore:async()=>({list:async()=>[],put:async()=>{throw new LocalFileError('store-quota','1024');},close(){}})});
 await upload(bounded);assert.deepEqual(bounded.v.results().map(r=>r.code),['store-quota']);assert.equal(bounded.place().dataset.risk,'');bounded.panel.close();
});
test('the summary\'s words are the catalog\'s, in English where a language or a message is missing',async()=>{
 const english=await summaryWindow(),french=await summaryWindow({i18n:createBrowserI18n({locale:'fr'})});
 assert.equal(french.text(),english.text(),'an unsupported language is English');assert.equal(french.ask().textContent,'Ask the browser');
 const custom=await summaryWindow({i18n:createBrowserI18n({messages:{'localFiles.storage.notKept':'Not kept.','localFiles.storage.ask':'Ask'}})});
 assert.equal(custom.text(),'Measured by the game: no files of yours are listed here. The browser\'s estimate for this whole site, game files included: 1 KB used of 64.0 GB allowed. Not kept.','each message falls back to English by itself');assert.equal(custom.ask().textContent,'Ask');
 const {t}=createBrowserI18n();
 assert.equal(t('localFiles.storage.measured',{sizes:'Petz 1 KB'}),'Measured by the game: Petz 1 KB.');assert.equal(t('localFiles.storage.folder',{folder:'Petz',size:'1 KB'}),'Petz 1 KB');assert.equal(t('localFiles.size.gb',{size:'1.5'}),'1.5 GB');
 for(const key of ['kept','refused','notKept','unsupported','risk.unavailable','risk.private','risk.quota','risk.full'])assert.match(t('localFiles.storage.'+key),/^[A-Z].*\.$/,key);
});
test('the desktop games, whose files are on disk, have no storage summary',async()=>{
 const {view,add}=localFilesDocument(),container=add('area');view.navigator.storage=manager();let panel;
 globalThis.__REFRAMED_DESKTOP_RESOURCES__=true;try{panel=createBrowserLocalFilesPanel({container,openStore:async()=>({list:async()=>[],close(){}})});}finally{delete globalThis.__REFRAMED_DESKTOP_RESOURCES__;}
 const v=localFilesWindowView(container);await panel.open();await localFilesIdle(v);await settle();
 assert.equal(v.one('[data-local-files-storage]'),null);assert.ok(v.one('[data-local-files-usage]'));assert.deepEqual(view.navigator.storage.calls,[]);panel.close();
});
