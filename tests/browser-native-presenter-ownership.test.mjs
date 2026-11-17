import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mirrorBrowserAudioState} from '../web/browser-remote-audio.js';
const read=name=>readFileSync(new URL('../web/'+name,import.meta.url),'utf8');
const applicationSource=read('browser-native-application.js'),hostSource=read('browser-native-application-host.js');
const closeBody=applicationSource.slice(applicationSource.indexOf('function closeReady('),applicationSource.indexOf('// The requested (else current) scene name'));

// The production close body runs against inert native/platform boundaries. This
// tests confirmed-close ownership, not native initialization or native cleanup.
function closeFixture(ownsPresenter,{cleanupError=null}={}){
 let confirmed=false,unsubscribed=0,disposed=0;const events=[],owner=name=>({dispose:()=>events.push(name)});
 const dependencies={
  ownsPresenter,presenter:{dispose(){disposed++;events.push('presenter');}},unsubscribeFrameRate:()=>{unsubscribed++;events.push('unsubscribe');},
  messages:{pendingCloseContinuation:()=>null,dispose:()=>events.push('messages')},persistence:{save:async()=>events.push('saved')},
  saveBoundary:{run:body=>body()},runBrowserNativeCloseConfirmation:async()=>confirmed,world:{nativeNeglectProtection:{close:()=>events.push('neglect')}},app:{},errorDialog:{},
  petAutosaveController:null,neglectSubscriptions:[],optionCheckpoint:{transactionAsync:body=>body(),commit:()=>events.push('committed')},
  watchPlatform:owner('watch'),worldCheckpoint:{duringConfirmedClose:body=>body()},createNativeApplicationCleanup:()=>({cleanup(){events.push('native');if(cleanupError)throw cleanupError;return{};}}),
  exits:[],pictures:null,photos:null,uploadsKept:null,hostAbout:owner('about'),clientInput:owner('client'),input:owner('input'),loop:owner('loop'),soundOutput:owner('sound'),jukebox:owner('jukebox'),icons:owner('icons'),cursorUrls:[],URL:{revokeObjectURL(){assert.fail('no URLs in fixture');}},
  surface:{unbindWindow:()=>events.push('unbind')},hwnd:{},container:{replaceChildren:()=>events.push('container')},assets:owner('assets'),diagnostics:[]
 };
 const api=new Function(...Object.keys(dependencies),"let state='initialized',closingOperation=null,closingRequest=null;"+closeBody+';return{closeReady,state:()=>state};')(...Object.values(dependencies));
 return{...api,events,setConfirmed:value=>{confirmed=value;},get unsubscribed(){return unsubscribed;},get disposed(){return disposed;}};
}
for(const owned of[true,false])test(`confirmed native Close releases frame-rate subscription and ${owned?'owned':'borrowed'} presenter correctly`,async()=>{
 const f=closeFixture(owned);
 assert.equal(await f.closeReady(),false);assert.equal(f.state(),'initialized');assert.equal(f.unsubscribed,0);assert.equal(f.disposed,0);assert.deepEqual(f.events,[]);
 f.setConfirmed(true);assert.equal(await f.closeReady(),true);assert.equal(f.state(),'closed');assert.equal(f.unsubscribed,1);assert.equal(f.disposed,Number(owned));
 assert.ok(f.events.indexOf('native')<f.events.indexOf('unbind'));
 if(owned)assert.ok(f.events.indexOf('unbind')<f.events.indexOf('presenter'));
 assert.throws(()=>f.closeReady(),/initialized durable storage/);assert.equal(f.disposed,Number(owned));
});
test('a failed native Close preserves its original failure without invoking successful-close presenter cleanup',async()=>{
 const reason=Error('native cleanup failed'),f=closeFixture(true,{cleanupError:reason});f.setConfirmed(true);
 await assert.rejects(f.closeReady(),error=>error===reason);assert.equal(f.state(),'failed');assert.equal(f.unsubscribed,0);assert.equal(f.disposed,0);
});

const connectBody=hostSource.slice(hostSource.indexOf('export function connectBrowserPageWorker'),hostSource.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export function','function');
function bridgeFixture({setupError=null,disposeError=null}={}){
 let disposed=0,ids=0,closedBitmaps=0;const listeners=new Set(),audio={state:'running',addEventListener:(_type,listener)=>listeners.add(listener),removeEventListener:(_type,listener)=>listeners.delete(listener),close(){assert.fail('caller-owned audio');}};
 const presenter={dispose(){disposed++;if(disposeError)throw disposeError;}},worker={postMessage(){},terminate(){assert.fail('connector does not own the application worker');}},view={};
 const names=['createBrowserRemoteChannelBuffer','createBrowserFramePresenter','createBrowserBallzPoseWorker','createBrowserRemotePageObjects','createBrowserRemotePageChannel','createBrowserPageSound','mirrorBrowserAudioState','createBrowserRemoteSharedWord'];
 const connect=new Function(...names,connectBody+';return connectBrowserPageWorker;')(()=>({}),()=>presenter,()=>assert.fail('poses disabled'),()=>({register(){if(setupError)throw setupError;return++ids;}}),()=>({drain(){}}),()=>({}),mirrorBrowserAudioState,()=>({write(){}}));
 return{connect:()=>connect({view,worker,roots:{audioContext:audio}}),worker,listeners,bitmap:{close(){closedBitmaps++;}},get disposed(){return disposed;},get closedBitmaps(){return closedBitmaps;}};
}
test('page bridge disposes its own presenter and closes an already-queued transferred frame',()=>{
 const f=bridgeFixture(),bridge=f.connect(),queued=f.worker.onmessage;assert.equal(f.listeners.size,1);
 bridge.dispose();bridge.dispose();assert.equal(f.disposed,1);assert.equal(f.listeners.size,0);
 queued({data:{k:'frame',b:f.bitmap}});assert.equal(f.closedBitmaps,1);
});
test('page bridge setup failure releases its created presenter and preserves the setup error',()=>{
 for(const disposeError of[null,Error('presenter cleanup failed')]){
  const reason=Error('root registration failed'),f=bridgeFixture({setupError:reason,disposeError});
  assert.throws(f.connect,error=>error===reason);assert.equal(f.disposed,1);assert.equal(f.worker.onmessage,null);assert.equal(f.listeners.size,0);
 }
});
