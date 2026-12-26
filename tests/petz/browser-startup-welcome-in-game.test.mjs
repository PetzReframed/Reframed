// Startup Welcome in Petz Reframed opens inside the loaded, live-updating game room after the first update builds and
// draws the room, rather than minimizing the main window before the room exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserNativeTaskDriver} from '../../web/petz/browser-native-task-driver.js';
import {createNativeApplicationIntroSequence,initializeNativeApplicationIntroGlobals,NATIVE_INTRO_DIALOG} from '../../web/petz/native-application-intro-sequence.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {runNativeTask,isNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';

const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');

test('runtime, worker bridge and page launch defer startup Welcome until the first room update runs',()=>{
 const game=read('browser-native-application.js');
 const host=read('browser-native-application-host.js');
 const worker=read('browser-native-application-worker.js');
 const page=read('native-application-page.js');

 assert.ok(game.includes('world.nativeDeferStartupIntro=true;'));
 assert.ok(game.includes('autoAdvance:()=>uiConfiguration.skipPregame===true&&(state===\'initializing\'||startupIntroActive)'));
 assert.ok(game.includes('initialize,start,startupIntro,stop'));
 assert.ok(host.includes("startupIntro:()=>command('startupIntro'),"));
 assert.ok(worker.includes('startupIntro:()=>application.startupIntro(),'));

 const launchSlice=page.slice(page.indexOf('const initialized=await application.initialize();'),page.indexOf('if(roomNotice)'));
 const startAt=launchSlice.indexOf('application.start();');
 const firstUpdateAt=launchSlice.indexOf('awaitFirstUpdate();');
 const introAt=launchSlice.indexOf('await application.startupIntro();');
 const playingAt=launchSlice.indexOf("phase='playing';");
 assert.ok(startAt>0&&firstUpdateAt>startAt&&introAt>firstUpdateAt&&playingAt>introAt,
  'launch starts the loop and first-scene progress watch, runs startupIntro inside the live room, then enters playing');
});

test('first-scene progress hides during initializing once the room tick advances while startup Welcome stays open',()=>{
 const source=read('native-application-page.js');
 const get=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 const frames=[],shown=[];
 const app={tick:0,currentTick(){return this.tick;},snapshot(){assert.fail('frame poll must not sample full snapshot');}};
 const view={requestAnimationFrame:fn=>frames.push(fn)};
 let firstSceneLoaded=false;
 const watch=Function('application','view','showProgress','hideProgress','t',
  `let phase='initializing';${get(' let building=',' function awaitFirstUpdate(')}\n${get(' function assetStatus(',' function startReached(')};return{awaitUpdate,assetStatus,setPhase:p=>{phase=p;}};`
 )(app,view,text=>shown.push(text),()=>{firstSceneLoaded=true;shown.push('hidden');},s=>s);

 watch.awaitUpdate('Adoption Center',0);
 assert.deepEqual(shown,['progress.buildScene']);
 frames.shift()();
 assert.equal(frames.length,1,'stays watching while initializing and tick is still 0');
 assert.equal(firstSceneLoaded,false);

 // On-demand room fetch finishing after tick 1 still hides the loading splash while Welcome is open in initializing.
 watch.assetStatus({state:'loading',room:'Adoption Center',percent:50});
 app.tick=1;
 frames.shift()();
 assert.equal(frames.length,0);
 assert.equal(firstSceneLoaded,false,'waits for roomWait to clear');
 watch.assetStatus({state:'ready',room:'Adoption Center'});
 assert.equal(firstSceneLoaded,true);
 assert.equal(shown.at(-1),'hidden');
});

test('queued startup intro task keeps WM_TIMER updating the room behind dialog 2006 until Play closes it',async()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const jobs=[],timers=new Map();
 let now=0,ticks=0,dialogResolve=null,openedDialog=null;
 const messages=createBrowserMessagePlatform(heap,{
  now:()=>now,
  getCursorPosition:()=>({x:0,y:0}),
  schedule:(fn,ms)=>{const id=Symbol();timers.set(id,{fn,due:now+ms});jobs.push(id);return id;},
  cancel:id=>{timers.delete(id);},
  periodic:true,
 });
 const mainWindow=messages.createWindow(msg=>{if(msg.message===0x113)ticks++;return 0;});
 messages.hostServices.setTimer(mainWindow,1003,50,null);

 const shell={field278:2,field540:mainWindow,field550:0};
 const options={field34:0,field5c:{intro:true}};
 const world={
  ...heap.hostServices,
  ...createNativeApplicationSplashCrt().hostServices,
  getShlGlobals:()=>shell,
  getNativeApplicationGlobals:()=>options,
  getNativeApplicationIntroStackBytes:n=>new Uint8Array(n),
  loadCursorA:()=>({}),
  setCursor:()=>null,
  findResourceA:()=>null,
  loadStringA:(_m,id,b)=>{
   const s=id===1000?'(c) 2002 Ubi Soft Entertainment, Inc.':id===1004?'2000':id===1007?'2006':'';
   b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));
   return s.length;
  },
 };
 initializeNativeApplicationIntroGlobals(world,heap);

 const container={inert:false};
 const boundary=createBrowserNativeSaveBoundary({
  container,
  messages,
  input:{suspend:()=>()=>{}},
  isRunning:()=>true,
  start(){},
  stop(){assert.fail('keepTimer modal task must not stop the native world timer');},
 });
 const persistence=await createBrowserNativePetPersistence({
  store:{loadFiles:async()=>[],commit:async()=>({id:1,key:'a.pet',path:'\\Adopted Petz\\a.pet',stat:{ctime:1,mtime:1}})},
  filesystem:{mountFile(){}},
  now:()=>1000,
 });
 const nativeTasks=createBrowserNativeTaskDriver({
  messages,
  boundary,
  persistence,
  resolveDialog:intent=>{
   openedDialog=intent;
   container.inert=false;
   return new Promise(resolve=>{dialogResolve=resolve;});
  },
  onFailure:error=>assert.fail(error),
 });

 const pumpNext=()=>{
  const next=[...timers.entries()].sort((a,b)=>a[1].due-b[1].due)[0];
  assert.ok(next,'expected scheduled message task');
  timers.delete(next[0]);
  now=Math.max(now,next[1].due);
  next[1].fn();
 };

 // Tick 1 runs before startup Welcome opens.
 pumpNext();
 assert.equal(ticks,1);

 const request=runNativeTask(createNativeApplicationIntroSequence(world,heap).task(1,1,0));
 assert.equal(isNativeTaskContinuation(request),true);
 assert.equal(nativeTasks.queue(request),true);
 const completion=nativeTasks.completion(request);

 // Start the queued Welcome task; dialog 2006 opens inside the live main window.
 pumpNext();
 await Promise.resolve();
 assert.equal(openedDialog?.id,2006);
 assert.equal(openedDialog?.procedure,NATIVE_INTRO_DIALOG);
 assert.equal(openedDialog?.parent,mainWindow);
 assert.equal(shell.field550,1);

 // While dialog 2006 remains open, enterModal keeps delivering 50 ms WM_TIMER updates to the room behind it.
 pumpNext();
 pumpNext();
 assert.equal(ticks,3);

 dialogResolve(10002);
 assert.equal(await completion,10002);
 assert.equal(shell.field550,0);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 messages.dispose();
});
