// Keeping saved data (web/petz/browser-saved-data.js, web/petz/browser-capabilities.js): the request to the browser, who counts as
// an iPhone or iPad tab at risk, and the once-only note.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../web/petz/browser-capabilities.js';
import {createBrowserSavedData,requestBrowserStoragePersistence,browserSavedDataRisk,browserStoragePersistenceRecord,BROWSER_SAVED_DATA_CONTROL} from '../../web/petz/browser-saved-data.js';
import {createBrowserErrorReport} from '../../web/petz/browser-error-report.js';
const api=globalThis.petzBrowserCapabilities,GIB=1073741824;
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
function manager({persisted=false,grant=false,quota=64*GIB,fail=null}={}){
 const calls=[];return{calls,async persisted(){calls.push('persisted');if(fail==='persisted')throw Error('x');return persisted;},async persist(){calls.push('persist');if(fail==='persist')throw Error('x');return grant;},async estimate(){calls.push('estimate');if(fail==='estimate')throw Error('x');return{quota,usage:1};}};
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
