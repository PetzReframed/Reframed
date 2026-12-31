import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import {mirrorBrowserAudioState} from '../../web/petz/browser-remote-audio.js';
import {createBrowserFrameRateSetting} from '../../web/petz/browser-frame-rate-setting.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserDebugOptions} from '../../web/petz/browser-debug-options.js';
import {createBrowserDebugGeometry} from '../../web/petz/browser-debug-geometry.js';
import {TEST_PETS} from './test-pets.js';

// Exercise the production page-side factory with inert transport/presenter
// boundaries. No browser, actual Worker, native application or resource load.
const source=readFileSync(new URL('../../web/petz/browser-native-application-host.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
function fixture({createError=null,workerError=null,bridgeError=null,disposeError=null,heldCommand=null,closeResults=[true],slotPolicy,navigator}={}){
 let worker,receive,poseStops=0,bridgeDisposals=0,prevented=0,subscriptions=0;
 const messages=[],reported=[],setting=createBrowserFrameRateSetting(),frameRate={get fps(){return setting.fps;},set:setting.set,subscribe(listener){subscriptions++;const unsubscribe=setting.subscribe(listener);return()=>{subscriptions--;unsubscribe();};}};
 class Worker{
  constructor(){worker=this;this.terminations=0;}
  postMessage(message){messages.push(message);if(message.name===heldCommand)return;queueMicrotask(()=>{
   if(message.name==='create'&&workerError){this.onerror?.({error:workerError,preventDefault(){prevented++;}});return;}
   receive({k:'result',i:message.i,...(message.name==='create'&&createError?{e:createError}:{v:message.name==='close'?closeResults.shift():true})});
  });}
  terminate(){this.terminations++;}
 }
 const bridge={buffer:{},roots:{},presenter:{setFrameRate(){},setGameSpeed(){}},endPoseWorker(){poseStops++;},dispose(){bridgeDisposals++;this.endPoseWorker();if(disposeError)throw disposeError;}};
 const connect=options=>{if(bridgeError)throw bridgeError;receive=options.onMessage;options.worker.onmessage=()=>{};return bridge;};
 const factory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker','browserPictureKeepSlots',body+';return createBrowserNativeApplicationWorker;')(()=>true,connect,slotPolicy);
 const options={container:{ownerDocument:{defaultView:{Worker,navigator}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),frameRate,onFailure:error=>reported.push(error)};
 return{factory,options,frameRate,messages,reported,get receive(){return receive;},get worker(){return worker;},get poseStops(){return poseStops;},get bridgeDisposals(){return bridgeDisposals;},get prevented(){return prevented;},get subscriptions(){return subscriptions;}};
}

test('the worker accepts only named commands with an argument list and still handles the next request',async()=>{
 const source=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const handler=source.slice(source.indexOf('const commands='),source.indexOf("self.addEventListener('error'"));
 const replies=[],calls=[],application={saveOnLeave:hidden=>{calls.push(hidden);return true;}};
 const receive=new Function('application','post','const create=()=>{},bridge=null,self={},publishSnapshot=()=>{},failure=e=>({m:e.message});'+handler+';return self.onmessage;')(application,reply=>replies.push(reply));
 let i=0;
 for(const [name,args] of [['constructor',[]],['toString',[]],['missing',[]],[['saveOnLeave'],[true]],['saveOnLeave','yes']]){
  await receive({data:{k:'command',name,args,i:++i}});
  assert.deepEqual(replies.pop(),{k:'result',i,e:{m:'Invalid application command.'}});
 }
 assert.deepEqual(calls,[]);
 await receive({data:{k:'command',name:'saveOnLeave',args:[false],i:++i}});
 assert.deepEqual(replies,[{k:'result',i,v:true}]);
 assert.deepEqual(calls,[false]);
});

for(const [method,command] of [['pets','localFilesPets'],['playscene','localFilesPlayscene']])
test('Local Files worker transfers only the downloaded '+method+' bytes and preserves the mounted file',async()=>{
 const f=fixture({heldCommand:command}),app=await f.factory(f.options);
 const path='C:/Game/example',expected=Uint8Array.of(0,255,127,128);
 const fs=createBrowserRuntimeFilesystem({currentDirectory:'C:/Game',files:[{path,bytes:expected}]});
 const source=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const handler=source.slice(source.indexOf('const commands='),source.indexOf("self.addEventListener('error'"));
 let bytes,transfer,backing;
 const application={localFiles:{[method](action){
  if(action!=='read')return {ok:false,missing:undefined,number:NaN};
  bytes=backing?backing.subarray(1,5):fs.fileBytes(path);
  return {ok:true,name:'example',bytes,missing:undefined,number:NaN};
 }}};
 const receive=new Function('application','post','const create=()=>{},bridge=null,self={},publishSnapshot=()=>{},failure=e=>({m:e.message});'+handler+';return self.onmessage;')(application,(message,list=[])=>{
  transfer=list;f.receive(structuredClone(message,{transfer:list}));
 });
 async function request(action){
  const pending=app.localFiles[method](action,{});
  await receive({data:f.messages.at(-1)});
  return pending;
 }
 try{
  const result=await request('read');
  assert.deepEqual(result,{ok:true,name:'example',bytes:expected,number:null});
  assert.deepEqual(transfer,[bytes.buffer]);assert.equal(bytes.byteLength,0);
  result.bytes.fill(99);assert.deepEqual(fs.fileBytes(path),expected);
  backing=Uint8Array.of(91,...expected,92);
  const part=await request('read');
  assert.deepEqual(part.bytes,expected);assert.equal(part.bytes.buffer.byteLength,expected.length);
  assert.deepEqual(backing,Uint8Array.of(91,...expected,92));assert.equal(transfer.length,1);
  assert.deepEqual(await request('list'),{ok:false,number:null});assert.deepEqual(transfer,[]);
 }finally{await app.close();}
});

test('File Manager worker previews keep WAV bytes playable across folders and return sound lists as text',async()=>{
 const f=fixture({heldCommand:'localFilesPreviewSound'}),app=await f.factory(f.options);
 const source=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const handler=source.slice(source.indexOf('const commands='),source.indexOf("self.addEventListener('error'"));
 const wav=Uint8Array.of(82,73,70,70,0,255),list='call.wav';
 const application={localFiles:{previewSound:(_id,name)=>name.endsWith('.txt')?list:wav.slice()}};
 const receive=new Function('application','post','const create=()=>{},bridge=null,self={},publishSnapshot=()=>{},failure=e=>({m:e.message});'+handler+';return self.onmessage;')(application,(message,transfer=[])=>f.receive(structuredClone(message,{transfer})));
 async function preview(id,name){
  const pending=app.localFiles.previewSound(id,name);
  await receive({data:f.messages.at(-1)});
  return pending;
 }
 try{
  for(const id of ['game:Catz/Bunny.cat','game:Dogz/Pig.dog','game:Catz/Maine Coon.cat']){
   assert.equal(await preview(id,'snd.txt'),list);
   assert.deepEqual(await preview(id,'call.wav'),wav);
  }
 }finally{await app.close();}
});

test('Debug geometry worker controls preserve boolean arguments, status and rejected commands',async()=>{
 const f=fixture({heldCommand:'debug'}),app=await f.factory(f.options),writes=[];let shown=false;
 const application={debugOptions:createBrowserDebugOptions({snapshot:()=>({state:'initialized',tick:17,loop:{running:false}}),start:()=>assert.fail('geometry must not resume'),stop:()=>assert.fail('geometry must not pause'),geometry:{shown:()=>shown,set:value=>{writes.push(value);shown=value;}}})};
 const workerSource=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const handler=workerSource.slice(workerSource.indexOf('const commands='),workerSource.indexOf("self.addEventListener('error'"));
 const receive=new Function('application','post','const create=()=>{},bridge=null,self={},publishSnapshot=()=>{},failure=e=>({m:e.message});'+handler+';return self.onmessage;')(application,message=>f.receive(structuredClone(message)));
 try{
  for(const value of [true,false]){
   const pending=app.debugOptions.setGeometry(value),message=f.messages.at(-1);
   assert.equal(message.name,'debug');assert.deepEqual(message.args,['setGeometry',value]);
   await receive({data:message});const result=await pending;
   assert.equal(result.geometry,value);assert.equal(result.paused,true);assert.equal(result.runtime.tick,17);
  }
  const pending=app.debugOptions.status(),message=f.messages.at(-1);assert.deepEqual(message.args,['status']);
  await receive({data:message});assert.equal((await pending).geometry,false);
  const unsupported=app.debugOptions.status(),rejection=assert.rejects(unsupported,/Unknown debug operation/);
  await receive({data:{...f.messages.at(-1),args:['unknownGeometryOperation']}});await rejection;
  const invalid=app.debugOptions.setGeometry('true'),invalidRejection=assert.rejects(invalid,/boolean/);
  await receive({data:f.messages.at(-1)});await invalidRejection;
  assert.deepEqual(writes,[true,false]);assert.deepEqual(f.reported,[]);
 }finally{await app.close();}
});

test('Debug geometry disposal tolerates the main window and shell already being retired',()=>{
 const applicationSource=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 const at=applicationSource.indexOf('const debugGeometry=createBrowserDebugGeometry('),end=applicationSource.indexOf('\nworld.nativeDebugGeometry=',at);assert.ok(at>=0&&end>at);
 const construct=new Function('createBrowserDebugGeometry','world','windows','presenter',applicationSource.slice(at,end)+';return debugGeometry;');
 for(const retired of ['window','shell']){
  let shell={field540:{},field2bc:0,field2c0:0},windowAlive=true;const records=[],painted=[],nodes=[],backing={width:1024,height:768};
  const client={ownerDocument:{createElement(){const node={dataset:{},style:{},setAttribute(){},remove(){this.removed=true;}};nodes.push(node);return node;}},appendChild(node){node.parentNode=this;}};
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),renderer=heap.registerStaticStorage(new Uint8Array(16)),front=heap.registerStaticStorage(new Uint8Array(0xa0)),bitmap={};
  heap.writePointer(renderer,12,front);heap.writePointer(front,0x9c,bitmap);
  const world={getShlGlobals:()=>shell,global66a820:null,global668e30:renderer},windows={clientElement:()=>client,canvas:()=>{assert.ok(shell,'a cleared shell cannot supply a canvas');return windowAlive?backing:null;}};
  const api=construct(createBrowserDebugGeometry,world,windows,{overlay:(target,record)=>records.push([target,record]),invalidate:target=>painted.push(target)});
  api.display(backing,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});api.set(true);assert.equal(records.length,1);assert.deepEqual(painted,[backing]);
  if(retired==='shell')shell=null;else windowAlive=false;
  assert.doesNotThrow(()=>api.dispose());assert.equal(api.shown(),false);assert.equal(nodes[0].removed,true);
  assert.equal(records.length,1,'retired native owners receive no new overlay record');assert.deepEqual(painted,[backing]);
 }
});

test('Apple touch desktop UA shares the page picture codec limit with the game worker before asset startup',async()=>{
 const {browserPictureKeepSlots}=await import('../../web/shared/browser-picture-keep.js');
 const workerSource=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 // Stop after synchronous worker setup, before any native assets are loaded.
 const prefix=workerSource.slice(workerSource.indexOf('async function create('),workerSource.indexOf(' bridge=connectBrowserWorkerPage('));
 const workerNavigator={platform:'MacIntel',hardwareConcurrency:8,userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1'};
 for(const [touch,expected] of [[0,2],[5,1]]){
  const navigator={...workerNavigator,maxTouchPoints:touch};
  assert.equal(browserPictureKeepSlots(navigator),expected);
  const f=fixture({slotPolicy:browserPictureKeepSlots,navigator}),app=await f.factory(f.options);
  const payload=f.messages.find(m=>m.name==='create').args[0];
  const workerPolicy=await import('../../web/shared/browser-picture-codec-slots.js?worker='+touch);
  assert.equal(workerPolicy.browserPictureKeepSlots(workerNavigator),2,'worker alone lacks touch points');
  const receive=new Function('limitBrowserPictureCodecSlots',prefix+'};return create;')(workerPolicy.limitBrowserPictureCodecSlots);
  await receive(payload);
  assert.equal(workerPolicy.browserPictureKeepSlots(workerNavigator),expected);
  await app.close();
 }
});

test('worker startup carries the page Save-Data preference for room downloads',async()=>{
 for(const connection of [undefined,{saveData:false},{saveData:true}]){
  const f=fixture({navigator:{connection},slotPolicy:()=>1}),app=await f.factory(f.options);
  try{assert.equal(f.messages.find(message=>message.name==='create').args[0].saveData,connection?.saveData===true);}
  finally{await app.close();}
 }
});

test('worker factory create rejection releases its owned worker and page subscription',async()=>{
 const f=fixture({createError:{m:'storage startup failed',n:'StartupFailure',s:'original startup stack',nativeCode:17}});
 await assert.rejects(f.factory(f.options),error=>error.message==='storage startup failed'&&error.name==='StartupFailure'&&error.stack==='original startup stack'&&error.nativeCode===17);
 assert.equal(f.worker.terminations,1);assert.equal(f.subscriptions,0);assert.equal(f.poseStops,1);
 assert.equal(f.worker.onmessage,null);assert.equal(f.worker.onerror,null);
 const before=f.messages.length;f.frameRate.set(40);await Promise.resolve();assert.equal(f.messages.length,before,'a failed factory has no later frame-rate commands');
 assert.deepEqual(f.reported,[],'command rejection remains owned by the awaiting caller');
});

test('worker startup error preserves its reason and releases the factory owner',async()=>{
 const reason=Error('worker module could not load'),f=fixture({workerError:reason});
 await assert.rejects(f.factory(f.options),error=>error===reason);
 assert.equal(f.worker.terminations,1);assert.equal(f.subscriptions,0);assert.equal(f.poseStops,1);assert.equal(f.prevented,1);assert.deepEqual(f.reported,[reason]);
});

// The worker's error report (its failure, as written) carries a Cheat Options refusal's record (browser-cheat-options.js),
// so that the page's window says it in its own words; another error crosses as before.
test('a Cheat Options refusal crosses from the worker with the record of its sentence; another error without one',async()=>{
 const workerSource=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8'),at=workerSource.indexOf('const failure=');
 const failure=new Function(workerSource.slice(at,workerSource.indexOf('\n',at))+';return failure;')();
 const {BrowserCheatRefusal}=await import('../../web/petz/browser-cheat-options.js');
 const f=fixture({heldCommand:'cheatApply'}),app=await f.factory(f.options);
 const answer=error=>{const pending=app.cheatOptions.apply({action:'heal',petId:'p'});f.receive({k:'result',i:f.messages.at(-1).i,e:structuredClone(failure(error))});return pending.then(()=>assert.fail('a refusal rejects'),reason=>reason);};
 try{
  const name=TEST_PETS.femaleCat.name+' <b>{name}</b>',refusal=new BrowserCheatRefusal('cheats.refusal.newbornNotOut',{name}),crossed=await answer(refusal);
  assert.deepEqual([crossed.name,crossed.message,crossed.said],['BrowserCheatRefusal',`${name}'s newborn is not out, so the game cannot take the picture.`,{message:{key:'cheats.refusal.newbornNotOut',values:{name}}}]);
  const other=await answer(Object.assign(Error('native failure'),{nativeCode:6}));
  assert.deepEqual([other.message,other.nativeCode,Object.hasOwn(other,'said')],['native failure',6,false]);
 }finally{await app.close();}
});

test('bridge construction failure terminates only the newly created worker',async()=>{
 const reason=Error('bridge construction failed'),f=fixture({bridgeError:reason});
 await assert.rejects(f.factory(f.options),error=>error===reason);
 assert.equal(f.worker.terminations,1);assert.equal(f.subscriptions,0);assert.equal(f.poseStops,0);
 assert.deepEqual(f.messages,[]);assert.deepEqual(f.reported,[]);
});

test('tick polling reads the published worker update without sending a command',async()=>{
 const f=fixture(),app=await f.factory(f.options),sent=f.messages.length;
 assert.equal(app.currentTick(),null);
 for(const tick of [0,0,129]){
  f.receive({k:'snapshot',v:{state:'initialized',tick}});
  assert.equal(app.currentTick(),tick);
 }
 f.receive({k:'snapshot',v:{state:'failed'}});assert.equal(app.currentTick(),null);
 assert.equal(f.messages.length,sent);
 await app.close();assert.equal(app.currentTick(),null);
});
test('healthy worker snapshots cross the message port once without JSON and preserve fault reporting',async t=>{
 const f=fixture(),app=await f.factory(f.options);
 const {port1,port2}=new MessageChannel();
 t.after(async()=>{port1.close();port2.close();await app.close();});
 const workerSource=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const body=workerSource.slice(workerSource.indexOf('function publishSnapshot('),workerSource.indexOf('let failureReported='));
 const calls={stringify:0,parse:0},countedJSON={
  stringify(value){calls.stringify++;return JSON.stringify(value);},
  parse(value){calls.parse++;return JSON.parse(value);}
 };
 let value={state:'initialized',tick:52,redToyCar:true,caseNull:{tick:20,scene:'Kitchen',stack:'g_Case cleared'},
  autosave:{state:'saved',error:null,lastCompletedAt:72.25},messages:{faulted:false},loop:{fault:null,faulted:false}};
 const publish=new Function('application','post','JSON',body+';return publishSnapshot;')(
  {snapshot:()=>value},message=>port1.postMessage(message),countedJSON);
 function receive(){
  publish();
  f.receive(receiveMessageOnPort(port2).message);
  return app.snapshot();
 }
 const healthy=receive();
 assert.deepEqual(healthy,value);
 assert.notEqual(healthy,value);
 assert.notEqual(healthy.autosave,value.autosave);
 value.autosave.state='saving';
 assert.equal(healthy.autosave.state,'saved');
 assert.equal(app.currentTick(),52);assert.equal(app.redToyCarOut(),true);
 assert.deepEqual(calls,{stringify:0,parse:0});
 const fault=Object.assign(Error('native dispatch'),{nativeCode:17});
 for(const overrides of [{state:'closing'},{state:'failed'},{loop:null},{messages:undefined},{loop:{faulted:false,fault}},{messages:{faulted:true}},{loop:{faulted:true,fault:null}}]){
  value={...healthy,...overrides,optional:undefined,number:Infinity};
  assert.deepEqual(receive(),JSON.parse(JSON.stringify(value)));
 }
 assert.deepEqual(calls,{stringify:7,parse:7});
});
test('touch car visibility uses the last published worker frame without requesting diagnostics',async()=>{
 const f=fixture(),app=await f.factory(f.options),sent=f.messages.length;
 assert.equal(app.redToyCarOut(),false);
 f.receive({k:'snapshot',v:{state:'initialized',redToyCar:true}});
 assert.equal(app.redToyCarOut(),true);assert.equal(app.redToyCarOut(),true);
 f.receive({k:'snapshot',v:{state:'initialized',redToyCar:false}});
 assert.equal(app.redToyCarOut(),false);
 f.receive({k:'snapshot',v:{state:'closing',redToyCar:true}});
 assert.equal(app.redToyCarOut(),false);
 f.receive({k:'snapshot',v:{state:'initialized',redToyCar:true}});
 assert.equal(f.messages.length,sent);
 await app.close();assert.equal(app.redToyCarOut(),false);
});

test('cancelled Close keeps the worker live; confirmed Close releases it exactly once',async()=>{
 const f=fixture({closeResults:[false,true]}),application=await f.factory(f.options);
 assert.equal(f.worker.terminations,0);assert.equal(f.subscriptions,1);
 assert.equal(await application.close(),false);assert.equal(f.worker.terminations,0);assert.equal(f.subscriptions,1);assert.equal(f.poseStops,0);
 f.frameRate.set(40);await Promise.resolve();assert.equal(f.messages.at(-1).name,'setFrameRate');
 assert.equal(await application.close(),true);assert.equal(f.worker.terminations,1);assert.equal(f.subscriptions,0);assert.equal(f.poseStops,1);
 const before=f.messages.length;f.frameRate.set(60);await Promise.resolve();assert.equal(f.messages.length,before);
 await assert.rejects(application.close(),/Worker Application has ended/);assert.equal(f.worker.terminations,1);assert.equal(f.poseStops,1);
});

test('cleanup failure does not replace the original constructor rejection',async()=>{
 const f=fixture({createError:{m:'original failure',n:'Error'},disposeError:Error('bridge cleanup failure')});
 await assert.rejects(f.factory(f.options),/original failure/);
 assert.equal(f.worker.terminations,1);assert.equal(f.subscriptions,0);assert.equal(f.poseStops,1);
});

test('confirmed Close settles pending commands and ignores later callbacks and file responses',async()=>{
 const f=fixture({heldCommand:'savePets'});let resolvePicture,resolveFile,resolveRehome;
 f.options.onPictureRequest=()=>new Promise(resolve=>{resolvePicture=resolve;});
 f.options.onOpenFileRequest=()=>new Promise(resolve=>{resolveFile=resolve;});
 f.options.onRehomeConfirm=()=>new Promise(resolve=>{resolveRehome=resolve;});
 const application=await f.factory(f.options),saved=assert.rejects(application.savePets(),/Worker Application has ended/);
 for(const [k,i]of [['pictureRequest',1],['openFileRequest',2],['rehomeConfirm',3]])f.receive({k,i});
 await Promise.resolve();assert.equal(await application.close(),true);await saved;
 const before=f.messages.length;resolvePicture(null);resolveFile(null);resolveRehome(true);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(f.messages.length,before);
 f.receive({k:'failure',e:{m:'late worker failure',n:'Error'}});application.start();await application.stop();
 assert.deepEqual(f.reported,[]);assert.equal(f.worker.terminations,1);
});

test('leave save crosses to the worker as one unawaited command and is not sent after Close',async()=>{
 const f=fixture(),app=await f.factory(f.options),calls=[];
 const workerSource=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const handler=workerSource.slice(workerSource.indexOf('const commands='),workerSource.indexOf("self.addEventListener('error'"));
 const receive=new Function('application','post','const create=()=>{},bridge=null,self={},publishSnapshot=()=>{},failure=e=>({m:e.message});'+handler+';return self.onmessage;')(
  {saveOnLeave:hidden=>{calls.push(hidden);return true;}},message=>f.receive(message));
 for(const [args,expected] of [[[],true],[[true],true],[[false],false]]){
  const sent=f.messages.length;assert.equal(app.saveOnLeave(...args),undefined);assert.equal(f.messages.length,sent+1);
  const message=f.messages.at(-1);assert.equal(message.k,'command');assert.equal(message.name,'saveOnLeave');assert.deepEqual(message.args,[expected]);
  await receive({data:message});
 }
 assert.deepEqual(calls,[true,true,false]);assert.deepEqual(f.reported,[]);
 assert.equal(await app.close(),true);const before=f.messages.length;app.saveOnLeave();app.saveOnLeave(false);assert.equal(f.messages.length,before);
});

test('page bridge disposal removes only its audio listener and terminates its pose worker once',()=>{
 const connectBody=source.slice(source.indexOf('export function connectBrowserPageWorker'),source.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export function','function');
 let ids=0,poseStops=0,writes=0,forwarded=0,poseSubmissions=0,poseListener;const listeners=new Set(),callerListener=()=>{};listeners.add(callerListener);
 const audio={state:'running',addEventListener(type,fn){assert.equal(type,'statechange');listeners.add(fn);},removeEventListener(type,fn){assert.equal(type,'statechange');listeners.delete(fn);},close(){assert.fail('AudioContext belongs to the caller');}};
 const pose={addEventListener(_type,listener){poseListener=listener;},postMessage(){},terminate(){poseStops++;}},worker={postMessage(){}},view={MessageChannel:class{constructor(){this.port1={};this.port2={};}}};
 const dependencies=['createBrowserRemoteChannelBuffer','createBrowserFrameDisplay','createBrowserBallzPoseWorker','createBrowserRemotePageObjects','createBrowserRemotePageChannel','createBrowserPageSound','mirrorBrowserAudioState','createBrowserRemoteSharedWord'];
 const connect=new Function(...dependencies,connectBody+';return connectBrowserPageWorker;')(()=>({}),()=>({submitPose(){poseSubmissions++;}}),()=>pose,()=>({register:()=>++ids}),()=>({drain(){},serve(){}}),()=>({}),mirrorBrowserAudioState,()=>({write(){writes++;}}));
 const bridge=connect({view,worker,roots:{audioContext:audio},poses:true,onMessage:()=>forwarded++});
 assert.equal(listeners.size,2);assert.equal(writes,1);worker.onmessage({data:{k:'poseWorker'}});
 const oldHandler=worker.onmessage;bridge.dispose();bridge.dispose();bridge.endPoseWorker();
 assert.deepEqual([...listeners],[callerListener]);assert.equal(poseStops,1);assert.equal(worker.onmessage,null);
 oldHandler({data:{k:'progress'}});oldHandler({data:{k:'poseWorker'}});poseListener({data:{k:'pose'}});assert.equal(forwarded,0);assert.equal(poseSubmissions,0);assert.equal(poseStops,1);
});
