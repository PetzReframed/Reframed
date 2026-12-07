import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserGameSpeed} from '../../web/shared/browser-game-speed.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserNativeTaskDriver} from '../../web/petz/browser-native-task-driver.js';
import {runNativeTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativeAssetStore} from '../../web/petz/native-asset-store.js';
import {nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeBackyardAnts} from '../../web/petz/native-backyard-ants.js';

const model={frame(){assert.fail('asset waits do not render or update ants');}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
async function fixture({loadModel=()=>model,withAssets=true}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const area={field0:nativeBackYardTables({container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256}).root};
 const api=createNativeBackyardAnts({...heap.hostServices},{surface:{},loadModel});
 const jobs=new Map(),events=[],errors=[],delegated=[];let serial=0,now=0;
 const gameSpeed=createBrowserGameSpeed({now:()=>now});
 const messages=createBrowserMessagePlatform(heap,{now:gameSpeed.now,getCursorPosition:()=>({x:0,y:0}),
  schedule:fn=>{jobs.set(++serial,fn);return serial;},cancel:id=>jobs.delete(id)});
 const container={inert:false},boundary=createBrowserNativeSaveBoundary({container,messages,
  input:{suspend(){events.push('input suspend');return()=>events.push('input resume');}},
  isRunning:()=>true,start:()=>assert.fail('asset waits retain the native timer'),stop:()=>assert.fail('asset waits retain the native timer')});
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:()=>assert.fail('asset waits do not save pets')},
  filesystem:{mountFile:()=>assert.fail('asset waits do not mount pet files')}});
 const assets=withAssets?createNativeAssetStore({mode:'all',plan:{start:[],rooms:new Map(),deferred:new Set()},
  index:{rows:new Map(),paths:new Map()},cacheStorage:null}):null;
 // The application's resolver chooses the exact companion token before the
 // normal asset store. Both paths use the real persistence/task boundary.
 async function resolveAssets(intent){
  if(api.ownsAssetWait(intent)){
   gameSpeed.freeze();
   try{return await api.resolveAssetWait(intent);}finally{gameSpeed.thaw();}
  }
  if(!assets)throw Error('Native asset wait requires its asset store.');
  delegated.push(intent);return assets.resolve(intent);
 }
 const driver=createBrowserNativeTaskDriver({messages,boundary,persistence,resolveAssets,
  handleError:error=>{events.push('handle error');throw error;},onFailure:error=>errors.push(error)});
 function pump(){assert.ok(jobs.size,'a deferred native delivery is scheduled');const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();}
 function request(intent){return runNativeTask((function*(){
  const raw=heap.registerStackStorage(new Uint8Array(16));events.push('native begin');
  try{const result=yield intent;events.push('native tail');return result;}
  finally{heap.releaseStackStorage(raw);events.push('native release');}
 })());}
 function dispose(){api.dispose();assets?.dispose();messages.dispose();}
 return{heap,area,api,jobs,events,errors,delegated,gameSpeed,messages,container,boundary,assets,driver,pump,request,dispose,
  advance:milliseconds=>{now+=milliseconds;}};
}

test('ant asset intents are frozen, stable, lazy and owned by one adapter',async t=>{
 let calls=0;const pending=deferred(),f=await fixture({loadModel:()=>{calls++;return pending.promise;}});
 const other=await fixture();t.after(()=>{f.dispose();other.dispose();});
 assert.equal(f.api.sceneGate({field0:NATIVE_AREA_TABLES.root}),null);
 const intent=f.api.sceneGate(f.area);
 assert.deepEqual(intent,{kind:'assets',room:'Back Yard'});
 assert.equal(intent,f.api.sceneGate(f.area));assert.ok(Object.isFrozen(intent));assert.equal(intent.then,undefined);
 assert.equal(f.api.ownsAssetWait(intent),true);
 for(const foreign of [null,{...intent},other.api.sceneGate(other.area)]){
  assert.equal(f.api.ownsAssetWait(foreign),false);
  assert.throws(()=>f.api.resolveAssetWait(foreign),/own asset intent/);
 }
 await flush();assert.equal(calls,0,'describing a native wait must not start loading');
 const first=f.api.resolveAssetWait(intent),second=f.api.resolveAssetWait(intent);
 assert.equal(first,second);await flush();assert.equal(calls,1);
 pending.resolve(model);assert.deepEqual(await Promise.all([first,second]),[true,true]);
 assert.equal(f.api.sceneGate(f.area),null);
});

test('the task driver awaits the ant asset token while native delivery and tick time remain held',async t=>{
 let calls=0;const pending=deferred(),f=await fixture({loadModel:()=>{calls++;return pending.promise;}});t.after(f.dispose);
 const delivered=[],hwnd=f.messages.createWindow(message=>delivered.push(message.message));
 const request=f.request(f.api.sceneGate(f.area));
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:16});assert.equal(calls,0);
 f.driver.queue(request);assert.equal(calls,0);f.pump();await flush();
 assert.equal(calls,1);assert.equal(f.container.inert,true);assert.equal(f.boundary.saving,true);
 assert.deepEqual(f.events,['native begin','input suspend']);
 f.messages.hostServices.postMessageA(hwnd,0x113,1,0);
 f.messages.hostServices.postMessageA(hwnd,0x201,1,0);
 f.advance(5000);assert.equal(f.gameSpeed.now(),0);assert.equal(f.jobs.size,0);assert.deepEqual(delivered,[]);
 pending.resolve(model);assert.equal(await f.driver.completion(request),true);
 assert.deepEqual(f.events,['native begin','input suspend','native tail','native release','input resume']);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.container.inert,false);assert.equal(f.boundary.saving,false);
 assert.equal(f.gameSpeed.now(),0);f.advance(50);assert.equal(f.gameSpeed.now(),50);
 f.pump();f.pump();assert.deepEqual(delivered,[0x113,0x201]);
 assert.deepEqual(f.errors,[]);assert.deepEqual(f.delegated,[]);assert.equal(f.api.sceneGate(f.area),null);
});

test('failed ant loading unwinds native storage, releases the clock and permits a fresh lazy retry',async t=>{
 let calls=0;const first=deferred(),second=deferred(),failure=Error('ant model unavailable');
 const f=await fixture({loadModel:()=>++calls===1?first.promise:second.promise});t.after(f.dispose);
 const intent=f.api.sceneGate(f.area),request=f.request(intent);
 f.driver.queue(request);f.pump();await flush();assert.equal(calls,1);
 f.advance(4000);first.reject(failure);await assert.rejects(f.driver.completion(request),error=>error===failure);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.boundary.saving,false);assert.equal(f.container.inert,false);
 assert.deepEqual(f.events,['native begin','input suspend','native release','handle error','input resume']);assert.deepEqual(f.errors,[failure]);
 f.advance(50);assert.equal(f.gameSpeed.now(),50);
 assert.equal(f.api.sceneGate(f.area),intent);await flush();assert.equal(calls,1);
 const retry=f.request(intent);f.driver.queue(retry);f.pump();await flush();assert.equal(calls,2);
 second.resolve(model);assert.equal(await f.driver.completion(retry),true);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.api.sceneGate(f.area),null);
});

test('ordinary asset waits delegate and copied ant tokens retain strict store rejection',async t=>{
 let calls=0;const f=await fixture({loadModel:()=>{calls++;return model;}});t.after(f.dispose);
 const roomIntent=Object.freeze({kind:'assets',room:'Kitchen',files:Object.freeze([])}),ordinary=f.request(roomIntent);
 f.driver.queue(ordinary);f.pump();assert.equal(await f.driver.completion(ordinary),true);
 assert.deepEqual(f.delegated,[roomIntent]);assert.equal(f.assets.diagnostics().waits,1);assert.equal(calls,0);
 const copied={...f.api.sceneGate(f.area)},request=f.request(copied);
 f.driver.queue(request);f.pump();await assert.rejects(f.driver.completion(request),/Native asset store requires its own intent/);
 assert.deepEqual(f.delegated,[roomIntent,copied]);assert.equal(calls,0);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.boundary.saving,false);
});

test('unrelated unknown intents still fail and ant loading works without an ordinary asset store',async t=>{
 let calls=0;const f=await fixture({withAssets:false,loadModel:()=>{calls++;return model;}});t.after(f.dispose);
 const unknown=f.request({kind:'unknown'});f.driver.queue(unknown);f.pump();
 await assert.rejects(f.driver.completion(unknown),/Unknown native save intent/);
 assert.equal(calls,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const ordinary=f.request({kind:'assets',room:'Kitchen',files:[]});f.driver.queue(ordinary);f.pump();
 await assert.rejects(f.driver.completion(ordinary),/Native asset wait requires its asset store/);
 const owned=f.request(f.api.sceneGate(f.area));f.driver.queue(owned);f.pump();
 assert.equal(await f.driver.completion(owned),true);assert.equal(calls,1);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.boundary.saving,false);assert.equal(f.container.inert,false);
});
