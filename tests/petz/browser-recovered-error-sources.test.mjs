// The errors the game recovers from that are caught in the game itself (port additions), and their way to the page's
// calm report window: Options > Game Speed's pause or resume refused, the pose drawing worker's own report of an
// exception while drawing, and an asset deferral plan that failed (native-asset-store.test.mjs has the loader's
// side). In the worker runtime the game worker sends them to the page in a message of their own; on the main thread
// they reach the page's reporter directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';

const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
const STACK='RangeError: no such pose\n    at receive (drawer.js:3:4)';

test('Options > Game Speed: a pause or resume the game refuses is kept in diagnostics and reported as recovered from',async()=>{
 const source=read('browser-native-application.js'),start=source.indexOf('function chooseGameSpeed(speed){'),end=source.indexOf('\n',start);assert.ok(start>0&&end>start);
 const make=new Function('debugOptions','gameSpeed','diagnostics','onRecoveredError',source.slice(start,end)+'\nreturn chooseGameSpeed;');
 const pauseRefused=new TypeError('pause refused'),resumeRefused=Error('resume refused');
 const run=(status,{pause=()=>Promise.reject(pauseRefused),resume=()=>Promise.reject(resumeRefused)}={},reporter=true)=>{
  const diagnostics=[],reported=[],speeds=[];
  return{diagnostics,reported,speeds,choose:make({status:()=>status,pause,resume},{set:value=>speeds.push(value)},diagnostics,reporter?(error,where)=>reported.push([error,where]):null)};
 };
 const running={paused:false,canPause:true,canResume:false},paused={paused:true,canPause:false,canResume:true};
 let f=run(running);await f.choose(0);
 assert.deepEqual([f.diagnostics,f.reported],[[['game-speed',pauseRefused]],[[pauseRefused,'Options > Game Speed']]]);
 f=run(paused);await f.choose(2);
 assert.deepEqual([f.speeds,f.diagnostics,f.reported],[[2],[['game-speed',resumeRefused]],[[resumeRefused,'Options > Game Speed']]],'a speed chosen while paused');
 f=run(running,{pause:async()=>{}});await f.choose(0);assert.deepEqual([f.diagnostics,f.reported],[[],[]],'an accepted pause reports nothing');
 f=run(running,{},false);await f.choose(0);assert.deepEqual(f.diagnostics,[['game-speed',pauseRefused]],'without a reporter it is still kept');
});

test('the pose drawing worker reports an exception while drawing with the error\'s message, name and stack',()=>{
 const line=read('browser-ballz-pose-worker.js').split(/\r?\n/).find(l=>l.startsWith('function fromGame('));assert.ok(line);
 const posted=[],error=Object.assign(new RangeError('no such pose'),{stack:STACK});
 const fromGame=new Function('drawer','game',line+'\nreturn fromGame;')({receive(){throw error;}},{postMessage:message=>posted.push(message)});
 fromGame({data:{k:'job'}});
 assert.deepEqual(posted,[{k:'failed',e:{m:'no such pose',n:'RangeError',s:STACK}}]);
});

test('the pose link ends at that report and passes it on once, rebuilt as an Error; its other ends are not reported',()=>{
 const port=()=>{const listeners={};return{addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn);},postMessage(){},emit:(type,data)=>{for(const fn of listeners[type]??[])fn({data});}};};
 const reported=[],ended=[],link=createBrowserBallzPoseLink({onRecoveredError:(error,where)=>reported.push([error,where])}),p=port();
 link.attach(p);link.listen(()=>{},()=>ended.push('ended'));p.emit('message',{k:'ready'});assert.equal(link.live(),true);
 p.emit('message',{k:'failed',e:{m:'no such pose',n:'RangeError',s:STACK}});
 assert.equal(link.live(),false);assert.deepEqual(ended,['ended'],'the game draws the in-between poses itself');
 assert.equal(reported.length,1);const [error,where]=reported[0];assert.ok(error instanceof Error);
 assert.deepEqual([error.name,error.message,error.stack,where],['RangeError','no such pose',STACK,'pose drawing worker']);
 p.emit('message',{k:'failed',e:{m:'again',n:'Error',s:''}});assert.equal(reported.length,1,'once: the link has ended');
 for(const end of [(l,q)=>q.emit('error'),(l,q)=>q.emit('messageerror'),l=>l.fail(),(l,q)=>{q.postMessage=()=>{throw Error('closed');};l.post({k:'job'});}]){
  const quiet=[],other=createBrowserBallzPoseLink({onRecoveredError:(...args)=>quiet.push(args)}),q=port();other.attach(q);q.emit('message',{k:'ready'});
  end(other,q);assert.equal(other.live(),false);assert.deepEqual(quiet,[]);
 }
});

test('the game worker sends what it recovered from to the page: message, name, stack and where, no game state',()=>{
 const worker=read('browser-native-application-worker.js'),start=worker.indexOf('const failure='),end=worker.indexOf('function publishSnapshot(');assert.ok(start>0&&end>start);
 const posted=[],recovered=new Function('post',worker.slice(start,end)+'\nreturn recovered;')(message=>posted.push(message));
 recovered(Object.assign(new RangeError('no such pose'),{stack:STACK}),'pose drawing worker');
 assert.deepEqual(posted,[{k:'recovered',e:{m:'no such pose',n:'RangeError',s:STACK},w:'pose drawing worker'}]);assert.deepEqual(structuredClone(posted[0]),posted[0]);
 // Its pose link, its asset loading and the game get it.
 assert.ok(worker.includes("const poseLink=createBrowserBallzPoseLink({request:()=>post({k:'poseWorker'}),onRecoveredError:recovered});"));
 assert.ok(worker.includes("onStatus:status=>post({k:'assetStatus',v:{state:status.state,room:status.room,percent:status.percent}}),onRecoveredError:recovered},async loading=>{"));
 assert.ok(worker.includes('onFailure:reportRuntimeFailure,'));assert.ok(worker.split(/\r?\n/).includes('  onRecoveredError:recovered,'));
});

test('the page side hears that message and gives its reporter the error rebuilt with its name and stack',async()=>{
 const host=read('browser-native-application-host.js'),body=host.slice(host.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 let receive;const factory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker','browserPictureKeepSlots',body+';return createBrowserNativeApplicationWorker;')(()=>true,({onMessage})=>{receive=onMessage;return{buffer:{},roots:{},presenter:{},endPoseWorker(){}};},()=>undefined);
 class Worker{postMessage(m){queueMicrotask(()=>receive({k:'result',i:m.i,v:true}));}terminate(){}}
 const options={container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({})},reported=[];
 const application=await factory({...options,onRecoveredError:(error,where)=>reported.push([error,where])});
 receive({k:'recovered',e:{m:'no such pose',n:'RangeError',s:STACK},w:'pose drawing worker'});
 assert.equal(reported.length,1);const [error,where]=reported[0];assert.ok(error instanceof Error);
 assert.deepEqual([error.name,error.message,error.stack,where],['RangeError','no such pose',STACK,'pose drawing worker']);
 assert.equal(application.snapshot().state,'prepared','the game goes on: no failure');
 await application.close();receive({k:'recovered',e:{m:'late',n:'Error',s:''},w:'Options > Game Speed'});assert.equal(reported.length,1,'nothing after the worker ended');
 await factory(options);assert.doesNotThrow(()=>receive({k:'recovered',e:{m:'unheard',n:'Error',s:''},w:'asset deferral plan'}),'a page without a reporter');
});

test('the page gives its reporter to the game in both runtimes and to the main thread\'s asset loading',()=>{
 const page=read('native-application-page.js'),application=read('browser-native-application.js');
 assert.ok(page.includes('const recovered=(reason,where)=>{view.console.error(reason);recoveredErrors.report(reason,where);};'));
 assert.ok(page.includes('onFailure:failed,onRecoveredError:recovered,'),'owners, which both runtimes get');
 assert.ok(page.includes('host.createBrowserNativeApplicationWorker({uiConfiguration:runtimeConfiguration,...owners})'));
 assert.ok(page.includes('createBrowserNativeApplication({uiConfiguration:runtimeConfiguration,payload,payloadOwned:true,assets,petStorage,playsceneStorage,photoStorage,uploadStorage,...owners})'));
 assert.ok(page.includes('withNativeApplicationAssets({delivery:runtimeConfiguration.assetDelivery,onProgress:loaderProgress,onStatus:assetStatus,onRecoveredError:recovered},'));
 assert.ok(application.includes('createBrowserFramePresenter(document.defaultView,{interpolation:uiConfiguration.frameInterpolation,gpuDrawing,onRecoveredError})'),'the main thread\'s pose link');
});
