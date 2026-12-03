import {createNativeAreaLookup} from '../../web/petz/native-area-lookup.js';
import {isNativeSnowSceneAreaTable} from '../../web/petz/native-snow-scene-construction.js';
import {isNativeCircusAreaTable} from '../../web/petz/native-circus-area-construction.js';
import {createBrowserNativeApplication} from '../../web/petz/browser-native-application.js';
import {createNativeApplicationUpdate} from '../../web/petz/native-application-update.js';
import {createNativeWorldFramePublication} from '../../web/petz/native-world-frame-publication.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {resolveNativeStack} from '../../web/petz/native-stack-storage.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
// Regression observations stay outside production Application composition.
// virtualTime: the monotonic clock advances only to each armed timer deadline and
// system time is a fixed date plus that clock, so frames do not depend on host speed.
// optionStorage, audioContext and framePresenter default to this page's own;
// the worker variant passes its page-bridge proxies and worker presenter.
// travel {at, scene, report, then}: after update at, the scene is queued as Go To queues it
// (4ceb10); report gives the Application an onSceneLoad (as the page does), which on the
// main thread lets one animation frame pass before the timer that builds the scene;
// then [{at, scene}] queues further scenes the same way. trace: true, or a number (the
// per-actor rows and the table census every that many updates; the hashes every update).
// answerDialogs (main thread): an intro page is answered here (Next, else Finish; 176 by its
// button 1) and a message box by its OK, by a click without a pointer, after the update in
// which it is seen (before the loop starts: from a poll), one at a time, so the answer comes
// at the same update in every run and the cursor is not moved; returned as dialogs (the
// pages) and warnings (the message texts).
// seededUuids: UuidCreate (the GUID of a pet made in the session) draws from a fixed byte
// sequence instead of the browser's random source, so two runs make the same GUIDs.
export async function runApplicationStartupCase(payload,container,{updateCount=0,virtualTime=false,speed=1,deferredRefresh=false,optionStorage=globalThis.sessionStorage,audioContext=null,framePresenter=null,travel=null,closeAfterRun=false,trace=false,assets=null,petStore=false,answerDialogs=false,seededUuids=false,replayFiles=null,replayWorkload='family',restoredRoomSet=null,firstMeasured=112,allocationPort=null,replayEndpointsOnly=false}={}){
 if(!Number.isInteger(updateCount)||updateCount<0||updateCount>20000)throw Error('Bounded Application update count required.');
 let virtual=0;const clocks=virtualTime?{monotonicMilliseconds:()=>virtual,unixMilliseconds:()=>Date.UTC(2026,9,26,12)+(speed===1?virtual:Math.round(virtual*speed)),scheduleTimeout:(fn,ms)=>{const due=virtual+ms;return setTimeout(()=>{virtual=Math.max(virtual,due);fn();},0);}}:{};
 const replay=replayFiles?(await import('./controlled-room-replay.mjs')).controlledRoomReplay(replayFiles,firstMeasured,replayWorkload):null;
 let allocationHold=null;
 function allocationBoundary(phase,update,tick){
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Replay allocation boundary timed out: '+phase)),30000);
   allocationPort.onmessage=({data})=>{
    clearTimeout(timeout);allocationPort.onmessage=null;
    if(data.phase===phase&&data.update===update)resolve();else reject(Error('Unexpected replay allocation acknowledgement.'));
   };
   allocationPort.postMessage({phase,update,tick});
  });
 }
 if(allocationPort){
  if(!virtualTime||!replay||replayWorkload!=='restored-yard-12'||updateCount!==firstMeasured+60)throw Error('Unexpected allocation replay scope.');
  clocks.scheduleTimeout=(fn,ms)=>{
   const due=virtual+ms,fire=()=>{virtual=Math.max(virtual,due);fn();};
   return setTimeout(()=>{if(allocationHold)allocationHold.then(fire,()=>{});else fire();},0);
  };
 }
 const refresh={calls:0,tails:0,commits:0,pending:null};
 // Synthetic write intent isolates browser startup continuation plumbing; it
 // does not stand in for a converted legacy pet or native deletion coverage.
 const petStorage=deferredRefresh?{loadFiles:async()=>[],commit:request=>new Promise((resolve,reject)=>setTimeout(()=>{try{
  refresh.commits++;const snapshot=runtime.snapshot();refresh.pending={state:snapshot.state,phase:snapshot.phase,frames:snapshot.stack.frames,inert:container.inert,gate:world.getShlGlobals().flag2c};
  if(snapshot.state!=='initializing'||snapshot.phase!==2||snapshot.stack.frames!==1||!container.inert||world.getShlGlobals().flag2c!==1)throw Error('Startup published readiness before its durable refresh: '+JSON.stringify(refresh));
  let blocked=false;try{runtime.start();}catch(error){blocked=/successful initialization/.test(error.message);}if(!blocked)throw Error('Startup timer admitted before refresh committed.');
  resolve({id:1,key:'refresh-probe.pet',path:'C:\\Petz\\Adopted Petz\\Refresh-Probe.pet',stat:request.stat});
 }catch(error){reject(error);}},0))}:closeAfterRun||petStore?{loadFiles:async()=>[],commit:async()=>{throw Error('Empty-roster Close fixture must not write pets.');}}:undefined; // petStore: the task driver's owner for an asset wait (native-asset-store.js)
 const travelled={requested:null,loads:[],framesBeforeBuild:null};let animationFrames=0;
 const dialogs=[],warnings=[],answeredBoxes=new WeakSet();let answeredDialog=null;
 const answerDialog=()=>{const box=[...document.querySelectorAll('dialog[role=alertdialog][open]')].at(-1);if(box){if(answeredBoxes.has(box))return;const ok=[...box.querySelectorAll('button')].find(node=>node.textContent.trim()==='OK');if(!ok)throw Error('Unexpected native dialog choice: '+box.innerText);answeredBoxes.add(box);warnings.push(box.innerText);ok.click();return;}
  const pages=[...document.querySelectorAll('[role=dialog][data-native-dialog-id]')];if(answeredDialog!==null){if(pages.some(page=>page.dataset.nativeDialogId===answeredDialog))return;answeredDialog=null;}const page=pages.at(-1);if(!page)return;const id=page.dataset.nativeDialogId,button=(id==='176'?['1']:['10001','10002']).map(control=>page.querySelector(`[data-native-control-id="${control}"]`)).find(node=>node&&!node.disabled);if(!button)throw Error('Intro page needs unsupported input: '+id);dialogs.push(id);answeredDialog=id;button.click();};
 const dialogPoll=answerDialogs?setInterval(answerDialog,50):null;
 if(travel?.report)(function count(){animationFrames++;globalThis.requestAnimationFrame?.(count);})();
 const runtime=await createBrowserNativeApplication({payload,assets,container,optionStorage,petStorage:replay?.store??petStorage,storageNamespace:'application-startup',audioContext:audioContext??new AudioContext(),framePresenter,...clocks,...(replay?{frameRate:{fps:20,subscribe:()=>{}},uiConfiguration:{skipPregame:true,...(restoredRoomSet?{maxPets:replayFiles.length,maxPetsCap:replayFiles.length,restoredRoomSet}:{})}}:{}),...(travel?.report?{onSceneLoad:load=>travelled.loads.push(load)}:{})}),{world,heap,application:app,windows,desktopWindow:hwnd,desktopCanvas:canvas}=runtime.owners;
if(seededUuids){let state=0x9e3779b9;Object.assign(world,createBrowserUuidPlatform({crypto:{getRandomValues(bytes){for(let i=0;i<bytes.length;i++){state=(Math.imul(state^(state>>>15),0x2c1b3c6d)+0x9e3779b9)|0;bytes[i]=state>>>24;}return bytes;}}}).hostServices);}
// Options > Game Speed for the whole run. The calendar clock is an input: virtual time gives it the value it has after the same updates at Normal.
if(speed!==1)runtime.gameSpeed.choose(speed);
const random={draws:0,hash:2166136261};{const next=world.nextRandom;world.nextRandom=function(...a){const v=next.apply(this,a);random.draws++;random.hash=Math.imul(random.hash^v,16777619)>>>0;return v;};}
if(deferredRefresh)world.nativeApplicationInitialize4daf00Task=function*(mark){refresh.calls++;if(mark!==0)throw Error('Startup refresh mark must be zero.');if(!(yield {kind:'write',name:'Refresh-Probe',relativePath:'\\Adopted Petz\\Refresh-Probe.pet',bytes:Uint8Array.of(1,2)}))throw Error('Synthetic startup refresh write failed.');refresh.tails++;};
const scriptResets=[],resetScriptInitialization=world.resetScriptInitialization;
world.resetScriptInitialization=(actor)=>{
 const result=resetScriptInitialization(actor),kind=nativeStarterToyKind(actor.execution.field0);
 if(kind){const s=actor.execution,stack=resolveNativeStack(actor.stackReset,actor.stackReset.activeStack);
  scriptResets.push({kind,module:s.field0.module.container,ownLnz:s.field3080.fieldc.field184===s.field3c9c,
   cursor:stack.field98,length:stack.field90,frame:s.field304c});}
 return result;
};
try{if(await runtime.initialize()!==true)throw Error('Original Application initialization did not return success.');}catch(error){error.message+=' Startup owners: '+JSON.stringify({...runtime.snapshot(),scriptResets});throw error;}
const snow=createNativeAreaLookup(world).find(runtime.owners.manager,'Snow Scene');
if(!snow||!isNativeSnowSceneAreaTable(snow.field0))throw Error('Original Snow Scene missing from bounded startup catalog.');
const circus=createNativeAreaLookup(world).find(runtime.owners.manager,'Circus');
if(!circus||!isNativeCircusAreaTable(circus.field0))throw Error('Original Circus missing from bounded startup catalog.');
if(deferredRefresh&&(refresh.calls!==1||refresh.tails!==1||refresh.commits!==1||runtime.snapshot().state!=='initialized'))throw Error('Startup refresh did not resume exactly once: '+JSON.stringify(refresh));
const actorTableCensus=()=>{const counts={},manager=world.global66a810;for(let i=0;i<manager.actorCount;i++){const t=manager.actors[i].execution.field0,key=(t.module?.container??'EXE')+':'+(t.rva===undefined?'0x'+Number(t.address).toString(16):'rva0x'+t.rva.toString(16));counts[key]=(counts[key]??0)+1;}return counts;};
let updates=0,publications=0,loopElapsedMilliseconds=0;const updateDurationsMilliseconds=[];
const displayCanvas=windows.canvas(world.getShlGlobals().field540)??(world.getShlGlobals().field540===hwnd?canvas:null);
if(!displayCanvas)throw Error('Application display HWND has no owned Canvas.');
const displaySnapshot=()=>{const pixels=displayCanvas.getContext('2d').getImageData(0,0,displayCanvas.width,displayCanvas.height).data;let hash=2166136261;const colors=new Set();for(let i=0;i<pixels.length;i+=4){colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);for(let j=0;j<4;j++)hash=Math.imul(hash^pixels[i+j],16777619);}return{width:displayCanvas.width,height:displayCanvas.height,colors:colors.size,hash:hash>>>0};};
const initialDisplay=displaySnapshot(),publication=createNativeWorldFramePublication(world).hostServices.publishWorldFrameOutput;
world.publishWorldFrameOutput=vector=>{const result=publication(vector);publications++;return result;};
const functionalTrace=[],replayTicks=replayEndpointsOnly?[]:null;
const observe=()=>{let hash=2166136261,bytes=0,canonical=2166136261;const each=[],renamed=new Map();for(const actor of runtime.owners.manager.actors.slice(0,runtime.owners.manager.actorCount)){if(!actor)continue;const raw=heap.bytes(actor),t=actor.execution.field0;bytes+=raw.length;let own=2166136261;for(let i=0,n=raw.length;i<n;i++){const value=raw[i];hash=Math.imul(hash^value,16777619)>>>0;own=Math.imul(own^value,16777619)>>>0;}/*pointer tokens (0x80000000 up) renamed by first appearance: equal for two runs that differ only in pointer numbering*/{const words=new DataView(raw.buffer,raw.byteOffset,raw.length&~3);for(let i=0;i<words.byteLength;i+=4){let word=words.getUint32(i,true);if(word>=0x80000000&&word<0x90000000){let name=renamed.get(word);if(name===undefined){name=0x80000000+renamed.size;renamed.set(word,name);}word=name;}canonical=Math.imul(canonical^word,16777619)>>>0;}for(let i=raw.length&~3;i<raw.length;i++)canonical=Math.imul(canonical^raw[i],16777619)>>>0;}each.push((t.module?.container??'EXE')+':'+(t.rva===undefined?'0x'+Number(t.address).toString(16):'rva0x'+t.rva.toString(16))+'='+own);}return{update:updates,tick:world.getShlGlobals().field368,random:{...random},actors:{hash,canonical,bytes,...(typeof trace!=='number'||updates%trace===0?{tables:actorTableCensus(),each}:{})},display:displaySnapshot()};};
if(trace&&!replay)functionalTrace.push(observe());
const initialTick=world.getShlGlobals().field368;if(updateCount){const loopStarted=performance.now();const applicationUpdate=createNativeApplicationUpdate(world);
try{await new Promise((resolve,reject)=>{const failed=event=>{clearTimeout(timeout);globalThis.removeEventListener('error',failed);reject(event.error??Error(event.message));};globalThis.addEventListener('error',failed);const timeout=setTimeout(()=>{globalThis.removeEventListener('error',failed);reject(Error('Application timer did not complete'+updateCount+'updates.'));},Math.max(180000,updateCount*600));world.updateNativeApplication402f30Task=function*(owner){try{if(travelled.requested!==null&&travelled.framesBeforeBuild===null)travelled.framesBeforeBuild=animationFrames-travelled.requested;if(allocationHold)throw Error('Replay update ran before profiler acknowledgement.');const began=performance.now();yield* applicationUpdate.updateNativeApplication402f30Task(owner);updateDurationsMilliseconds.push(performance.now()-began);updates++;
// The native update timer stops above. Replay boundary checks, actor hashing,
// canvas readback and pixel hashing below are outside the measured duration.
if(replay)replay.boundary(runtime,world,updates,()=>virtual)?.catch(reject);
if(trace&&(!replay||updates>=firstMeasured)){
 if(replayTicks)replayTicks.push({update:updates,tick:world.getShlGlobals().field368,random:{...random}});
 if(!replayTicks||updates===firstMeasured||updates===updateCount)functionalTrace.push(observe());
}
if(answerDialogs)answerDialog();
if(allocationPort&&updates===firstMeasured){
 allocationHold=allocationBoundary('start',updates,world.getShlGlobals().field368);
 allocationHold.then(()=>{allocationHold=null;},reject);
}
if(travel&&updates===travel.at){travelled.requested=animationFrames;createNativeOberonInitialization(world).request(runtime.owners.manager,travel.scene);}for(const step of travel?.then??[])if(updates===step.at)createNativeOberonInitialization(world).request(runtime.owners.manager,step.scene);if(updates===updateCount){runtime.stop();clearTimeout(timeout);globalThis.removeEventListener('error',failed);resolve();}}catch(error){clearTimeout(timeout);globalThis.removeEventListener('error',failed);reject(error);throw error;}};clearInterval(dialogPoll);runtime.start();});}catch(error){error.message+=' Application loop owners: '+JSON.stringify({phase:app.fieldc,updates,actorTables:actorTableCensus(),tick:world.getShlGlobals().field368,scene:world.global66a820?.field0?.module?.container??world.global66a820?.field0?.address,actors:world.global66a810.actorCount,stack:heap.stackDiagnostics(),updateDurationsMilliseconds});throw error;}loopElapsedMilliseconds=performance.now()-loopStarted;}
if(allocationPort){await allocationBoundary('stop',updates,world.getShlGlobals().field368);allocationPort.close();}
const result={...runtime.snapshot(),assets:assets?assets.diagnostics():null,speed:runtime.gameSpeed.rate,random,travel:travel?{...travelled,scene:runtime.owners.manager.field4?.fieldc?.field32a?String.fromCharCode(...runtime.owners.manager.field4.fieldc.field32a.subarray(0,runtime.owners.manager.field4.fieldc.field32a.indexOf(0))):null}:null,resourcePackets:Object.keys(payload).length,snowSceneRegistered:true,circusRegistered:true,deferredRefresh:deferredRefresh?refresh:null,updates,publications,loopElapsedMilliseconds,updateDurationsMilliseconds,initialDisplay,finalDisplay:displaySnapshot(),initialTick,finalTick:world.getShlGlobals().field368,scriptResets,diagnostics:runtime.diagnostics};
if(trace)result.functionalTrace=functionalTrace;
if(replayTicks)result.replayTicks=replayTicks;
clearInterval(dialogPoll);if(answerDialogs){result.dialogs=dialogs;result.warnings=warnings;}
if(closeAfterRun){
 if(replay)await runtime.savePets();
 if(!await runtime.close())throw Error('Native Close cancelled');
 const closed=runtime.snapshot();result.closed=closed;
 for(const group of ['heap','stack','audio','watchers','windows','display','graphics'])for(const [name,value] of Object.entries(closed[group]))if(typeof value==='number'&&value!==0)throw Error('Close retained '+group+'.'+name+':'+value);
 if(closed.state!=='closed'||closed.mixers!==0||closed.messages.timers!==0||closed.messages.queued!==0||closed.messages.scheduled||closed.messages.faulted||!closed.input.disposed)throw Error('Close retained runtime owners');
}
if(replay)result.replay={effective:replay.effective,admissions:replay.admissions,saved:await replay.saved(),virtual};
return result;
}
