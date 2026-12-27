import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mirrorBrowserAudioState} from '../../web/petz/browser-remote-audio.js';
import {createBrowserBallzPoseFrames} from '../../web/petz/browser-ballz-pose-frames.js';
import {createBrowserFrameMotionCapture} from '../../web/petz/browser-frame-motion.js';
const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const applicationSource=read('browser-native-application.js'),hostSource=read('browser-native-application-host.js');
const closeBody=applicationSource.match(/^function closeReady\([^]*?^\}/m)?.[0];
assert.ok(closeBody,'Expected the application close routine');

// The production close body runs against inert native/platform boundaries. This
// tests confirmed-close ownership, not native initialization or native cleanup.
function closeFixture(ownsPresenter,{cleanupError=null,poseCapture=false,motionCapture=false}={}){
 let confirmed=false,unsubscribed=0,disposed=0;const events=[],owner=name=>({dispose:()=>events.push(name)});
 const dependencies={
  ownsPresenter,wideRoom:owner('wide-room'),debugGeometry:owner('geometry'),presenter:{dispose(){disposed++;events.push('presenter');}},unsubscribeFrameRate:()=>{unsubscribed++;events.push('unsubscribe');},
  messages:{pendingCloseContinuation:()=>null,dispose:()=>events.push('messages')},persistence:{save:async()=>events.push('saved')},
  saveBoundary:{run:body=>body()},runBrowserNativeCloseConfirmation:async()=>confirmed,world:{nativeRareWeather:{reset:()=>events.push('weather')},nativeSandstorm:owner('sandstorm'),nativeBackyardAnts:owner('ants'),nativeNeglectProtection:{close:()=>events.push('neglect')}},app:{},errorDialog:{},
  petAutosaveController:null,neglectSubscriptions:[],optionCheckpoint:{transactionAsync:body=>body(),commit:()=>events.push('committed')},
  watchPlatform:owner('watch'),worldCheckpoint:{duringConfirmedClose:body=>body()},createNativeApplicationCleanup:()=>({cleanup(){events.push('native');if(cleanupError)throw cleanupError;return{};}}),
  exits:[],pictures:null,photos:null,uploadsKept:null,hostAbout:owner('about'),clientInput:owner('client'),input:owner('input'),loop:owner('loop'),soundOutput:owner('sound'),jukebox:owner('jukebox'),icons:owner('icons'),cursorUrls:[],URL:{revokeObjectURL(){assert.fail('no URLs in fixture');}},
  surface:{unbindWindow:()=>events.push('unbind')},hwnd:{},container:{replaceChildren:()=>events.push('container')},assets:owner('assets'),diagnostics:[]
 };
 let captured=null,motion=null;
 if(poseCapture){
  const raw=n=>new Uint8Array(n),actor={execution:{field302c:1}},ballz={raw:raw(64),field150:1,field10c0:0,field184:{raw:raw(16)}},frame={bytes:raw(0x550),field544:raw(10)},state={raw:raw(0x134)},destination={raw:raw(32)},bitmap={},pixels=raw(4*4*3);
  const heap={bytes:value=>value.raw??value,owner:value=>value.raw??value,readPointer:()=>null,resolvePointer(){throw Error('no pointer');}};
  const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:4,height:4,stride:12,topDown:true}),bitmapPixels:()=>pixels};
  dependencies.world.nextRandom=()=>7;
  const poses=createBrowserBallzPoseFrames({world:dependencies.world,heap,surface});dependencies.world.nativeBallzPoseFrames=poses;
  poses.observe(actor,ballz,frame,{field0:0,field4:0,field8:2,fieldc:2},state,destination);pixels[0]=99;dependencies.world.nextRandom();poses.drawn(actor);
  captured={poses,actor,snapshot:poses.snapshots(actor).current};
 }
 if(motionCapture){
  const bitmap={},canvas={},destination={},actor={},pixels=new Uint8Array(4*4*3);
  const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:4,height:4,stride:12,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:0,y:0})};
  const capture=createBrowserFrameMotionCapture({surface,wasm:null});dependencies.world.nativeFrameMotion=capture;
  const paint=(x,value)=>{const r={field0:x,field4:0,field8:x+2,fieldc:2};capture.before(actor,destination,r);pixels[x*3]=value;capture.after(actor,destination,r,r);capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});return capture.take(canvas);};
  assert.equal(paint(0,88),null);const patch=paint(1,99);assert.ok(patch?.layers.length);
  motion={capture,canvas,bitmap,patch,offset:capture.offset(canvas)};
 }
 const api=new Function(...Object.keys(dependencies),"let state='initialized',closingOperation=null,closingRequest=null;"+closeBody+';return{closeReady,state:()=>state};')(...Object.values(dependencies));
 return{...api,events,captured,motion,world:dependencies.world,setConfirmed:value=>{confirmed=value;},get unsubscribed(){return unsubscribed;},get disposed(){return disposed;}};
}
test('normal Close waits for final portrait storage before worker teardown',async()=>{
 const f=closeFixture(true);f.setConfirmed(true);
 let started,finish;const waiting=new Promise(resolve=>started=resolve),pending=new Promise(resolve=>finish=resolve);
 f.world.flushPetPortraitCoverage=()=>{started();return pending;};
 const closing=f.closeReady();await waiting;
 assert.ok(f.events.includes('committed'));assert.equal(f.disposed,0);
 finish();assert.equal(await closing,true);assert.equal(f.disposed,1);
});
test('skipConfirmation resolves direct close confirmation with Yes without opening the quit dialog',async()=>{
 const resolvers=[],messageBoxes=[];
 const dependencies={
  ownsPresenter:true,wideRoom:{dispose(){}},debugGeometry:{dispose(){}},presenter:{dispose(){}},unsubscribeFrameRate:null,
  messages:{pendingCloseContinuation:()=>null,claimCloseContinuation(){},retireCloseContinuation(){},runCloseContinuation:(_r,cb)=>cb(),dispose(){}},
  persistence:{save:async()=>{}},saveBoundary:{run:body=>body()},
  runBrowserNativeCloseConfirmation:async({resolveMessageBox})=>{resolvers.push(resolveMessageBox);return await resolveMessageBox({kind:'message-box',flags:0x24})===6;},
  world:{nativeRareWeather:{reset(){}},nativeSandstorm:{dispose(){}},nativeBackyardAnts:{dispose(){}},nativeNeglectProtection:{close(){}}},app:{},
  errorDialog:{messageBox:async()=>{messageBoxes.push('dialog');return 7;},resolveRetry:async()=>2},
  petAutosaveController:null,neglectSubscriptions:[],optionCheckpoint:{transactionAsync:body=>body(),commit(){}},
  watchPlatform:{dispose(){}},worldCheckpoint:{duringConfirmedClose:body=>body()},createNativeApplicationCleanup:()=>({cleanup:()=>({})}),
  exits:[],pictures:null,photos:null,uploadsKept:null,hostAbout:{dispose(){}},clientInput:{dispose(){}},input:{dispose(){}},loop:{dispose(){}},soundOutput:{dispose(){}},jukebox:{dispose(){}},icons:{dispose(){}},cursorUrls:[],URL:{revokeObjectURL(){}},
  surface:{unbindWindow(){}},hwnd:{},container:{replaceChildren(){}},assets:{dispose(){}},diagnostics:[]
 };
 const make=()=>new Function(...Object.keys(dependencies),"let state='initialized',closingOperation=null,closingRequest=null;"+closeBody+';return{closeReady,state:()=>state};')(...Object.values(dependencies));

 const ordinary=make();
 assert.equal(await ordinary.closeReady(),false);
 assert.equal(messageBoxes.length,1);
 assert.equal(resolvers.at(-1),dependencies.errorDialog.messageBox);

 const direct=make();
 assert.equal(await direct.closeReady(null,{skipConfirmation:true}),true);
 assert.equal(direct.state(),'closed');
 assert.equal(messageBoxes.length,1,'direct update close never opens the quit dialog');

 const nativeExit=make();
 assert.equal(await nativeExit.closeReady({id:1},{skipConfirmation:true}),false);
 assert.equal(messageBoxes.length,2,'an active native exit continuation still shows its dialog');
});
for(const owned of[true,false])test(`confirmed native Close releases frame-rate subscription and ${owned?'owned':'borrowed'} presenter correctly`,async()=>{
 const f=closeFixture(owned);
 assert.equal(await f.closeReady(),false);assert.equal(f.state(),'initialized');assert.equal(f.unsubscribed,0);assert.equal(f.disposed,0);assert.deepEqual(f.events,[]);
 f.setConfirmed(true);assert.equal(await f.closeReady(),true);assert.equal(f.state(),'closed');assert.equal(f.unsubscribed,1);assert.equal(f.disposed,Number(owned));
 assert.equal(f.events.filter(event=>event==='weather').length,1,'confirmed Close stops thunder exactly once');
 assert.ok(f.events.indexOf('weather')<f.events.indexOf('sound'));
 assert.equal(f.events.filter(event=>event==='sandstorm').length,1,'confirmed Close releases the storm pool exactly once');
 assert.ok(f.events.indexOf('sandstorm')<f.events.indexOf('native'),'weather stops before native scene storage is destroyed');
 assert.ok(f.events.indexOf('native')<f.events.indexOf('unbind'));
 if(owned)assert.ok(f.events.indexOf('unbind')<f.events.indexOf('presenter'));
 assert.throws(()=>f.closeReady(),/initialized durable storage/);assert.equal(f.disposed,Number(owned));
});
test('a failed native Close preserves its original failure without invoking successful-close presenter cleanup',async()=>{
 const reason=Error('native cleanup failed'),f=closeFixture(true,{cleanupError:reason});f.setConfirmed(true);
 await assert.rejects(f.closeReady(),error=>error===reason);assert.equal(f.state(),'failed');assert.equal(f.unsubscribed,0);assert.equal(f.disposed,0);
 assert.equal(f.events.filter(event=>event==='sandstorm').length,1,'weather is already stopped when native cleanup fails');
});

for(const owned of[true,false])test(`confirmed native Close drops its pose-capture hook with ${owned?'owned':'borrowed'} presenter`,async()=>{
 const f=closeFixture(owned,{poseCapture:true}),{poses,actor,snapshot}=f.captured;
 assert.equal(f.world.nativeBallzPoseFrames,poses);assert.equal(snapshot.native[0],99);assert.deepEqual(snapshot.draws,[7]);
 assert.equal(await f.closeReady(),false);assert.equal(f.world.nativeBallzPoseFrames,poses,'cancelled Close keeps capturing ownership');assert.equal(poses.snapshots(actor).current,snapshot);
 f.setConfirmed(true);assert.equal(await f.closeReady(),true);assert.equal(f.world.nativeBallzPoseFrames,null,'the retained closed application stops rooting its pose capture state');
 assert.equal(f.disposed,Number(owned));assert.equal(poses.snapshots(actor).current,snapshot,'an independently held pose owner is not disposed or mutated');
});

test('failed native Close keeps its pose-capture hook for the failed runtime',async()=>{
 const reason=Error('native cleanup failed'),f=closeFixture(true,{cleanupError:reason,poseCapture:true});f.setConfirmed(true);
 await assert.rejects(f.closeReady(),error=>error===reason);assert.equal(f.world.nativeBallzPoseFrames,f.captured.poses);assert.equal(f.disposed,0);
});

for(const owned of[true,false])test(`confirmed native Close drops its motion-capture hook with ${owned?'owned':'borrowed'} presenter`,async()=>{
 const f=closeFixture(owned,{motionCapture:true}),{capture,canvas,bitmap,offset}=f.motion;
 assert.equal(f.world.nativeFrameMotion,capture);assert.equal(offset.source,bitmap);
 assert.equal(await f.closeReady(),false);assert.equal(f.world.nativeFrameMotion,capture,'cancelled Close keeps motion capture');assert.equal(capture.offset(canvas),offset);
 f.setConfirmed(true);assert.equal(await f.closeReady(),true);assert.equal(f.world.nativeFrameMotion,null,'the retained closed application stops rooting bitmap ownership maps');
 assert.equal(f.disposed,Number(owned));assert.equal(capture.offset(canvas),offset,'an independently held motion owner remains untouched');
});

test('failed native Close keeps its motion-capture hook for the failed runtime',async()=>{
 const reason=Error('native cleanup failed'),f=closeFixture(true,{cleanupError:reason,motionCapture:true});f.setConfirmed(true);
 await assert.rejects(f.closeReady(),error=>error===reason);assert.equal(f.world.nativeFrameMotion,f.motion.capture);assert.equal(f.disposed,0);
});

const connectBody=hostSource.slice(hostSource.indexOf('export function connectBrowserPageWorker'),hostSource.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export function','function');
function bridgeFixture({setupError=null,disposeError=null}={}){
 let disposed=0,ids=0,closedBitmaps=0;const listeners=new Set(),audio={state:'running',addEventListener:(_type,listener)=>listeners.add(listener),removeEventListener:(_type,listener)=>listeners.delete(listener),close(){assert.fail('caller-owned audio');}};
 const presenter={dispose(){disposed++;if(disposeError)throw disposeError;}},worker={postMessage(){},terminate(){assert.fail('connector does not own the application worker');}},view={};
 const names=['createBrowserRemoteChannelBuffer','createBrowserFrameDisplay','createBrowserBallzPoseWorker','createBrowserRemotePageObjects','createBrowserRemotePageChannel','createBrowserPageSound','mirrorBrowserAudioState','createBrowserRemoteSharedWord'];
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
