import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mirrorBrowserAudioState} from '../web/browser-remote-audio.js';
import {createBrowserFrameRateSetting} from '../web/browser-frame-rate-setting.js';

// Exercise the production page-side factory with inert transport/presenter
// boundaries. No browser, actual Worker, native application or resource load.
const source=readFileSync(new URL('../web/browser-native-application-host.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
function fixture({createError=null,workerError=null,bridgeError=null,disposeError=null,heldCommand=null,closeResults=[true]}={}){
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
 const factory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker',body+';return createBrowserNativeApplicationWorker;')(()=>true,connect);
 const options={container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),frameRate,onFailure:error=>reported.push(error)};
 return{factory,options,frameRate,messages,reported,get receive(){return receive;},get worker(){return worker;},get poseStops(){return poseStops;},get bridgeDisposals(){return bridgeDisposals;},get prevented(){return prevented;},get subscriptions(){return subscriptions;}};
}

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

test('bridge construction failure terminates only the newly created worker',async()=>{
 const reason=Error('bridge construction failed'),f=fixture({bridgeError:reason});
 await assert.rejects(f.factory(f.options),error=>error===reason);
 assert.equal(f.worker.terminations,1);assert.equal(f.subscriptions,0);assert.equal(f.poseStops,0);
 assert.deepEqual(f.messages,[]);assert.deepEqual(f.reported,[]);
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

test('page bridge disposal removes only its audio listener and terminates its pose worker once',()=>{
 const connectBody=source.slice(source.indexOf('export function connectBrowserPageWorker'),source.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export function','function');
 let ids=0,poseStops=0,writes=0,forwarded=0,poseSubmissions=0,poseListener;const listeners=new Set(),callerListener=()=>{};listeners.add(callerListener);
 const audio={state:'running',addEventListener(type,fn){assert.equal(type,'statechange');listeners.add(fn);},removeEventListener(type,fn){assert.equal(type,'statechange');listeners.delete(fn);},close(){assert.fail('AudioContext belongs to the caller');}};
 const pose={addEventListener(_type,listener){poseListener=listener;},postMessage(){},terminate(){poseStops++;}},worker={postMessage(){}},view={MessageChannel:class{constructor(){this.port1={};this.port2={};}}};
 const dependencies=['createBrowserRemoteChannelBuffer','createBrowserFramePresenter','createBrowserBallzPoseWorker','createBrowserRemotePageObjects','createBrowserRemotePageChannel','createBrowserPageSound','mirrorBrowserAudioState','createBrowserRemoteSharedWord'];
 const connect=new Function(...dependencies,connectBody+';return connectBrowserPageWorker;')(()=>({}),()=>({submitPose(){poseSubmissions++;}}),()=>pose,()=>({register:()=>++ids}),()=>({drain(){},serve(){}}),()=>({}),mirrorBrowserAudioState,()=>({write(){writes++;}}));
 const bridge=connect({view,worker,roots:{audioContext:audio},poses:true,onMessage:()=>forwarded++});
 assert.equal(listeners.size,2);assert.equal(writes,1);worker.onmessage({data:{k:'poseWorker'}});
 const oldHandler=worker.onmessage;bridge.dispose();bridge.dispose();bridge.endPoseWorker();
 assert.deepEqual([...listeners],[callerListener]);assert.equal(poseStops,1);assert.equal(worker.onmessage,null);
 oldHandler({data:{k:'progress'}});oldHandler({data:{k:'poseWorker'}});poseListener({data:{k:'pose'}});assert.equal(forwarded,0);assert.equal(poseSubmissions,0);assert.equal(poseStops,1);
});
