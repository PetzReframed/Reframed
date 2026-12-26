import {isNativeTaskContinuation,claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserNativeSaveBoundary} from '../../web/petz/browser-native-save-boundary.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserNativeTaskDriver} from '../../web/petz/browser-native-task-driver.js';
import test from 'node:test';import assert from 'node:assert/strict';import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeApplicationConstruction} from '../../web/petz/native-application-construction.js';import {createNativeShellStorage,createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';import {createNativeWorldControllerConstruction} from '../../web/petz/native-world-controller-construction.js';import {createNativeApplicationInitialization} from '../../web/petz/native-application-initialization.js';
import {initializeNativeApplicationRegistrationGlobals} from '../../web/petz/native-application-registration.js';
import {initializeNativeApplicationIntroGlobals} from '../../web/petz/native-application-intro-sequence.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {LEGACY_NAMES} from './test-pets.js';
// The pet the startup's rescan saves is a converted Petz II cat, named by the role petzII (tests/petz/test-pets.js).
const PETZ2=LEGACY_NAMES.petzII;
function setup(mode=0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},app=createNativeApplicationConstruction(world).construct(heap.registerStaticStorage(new Uint8Array(0x48))),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),options=createNativeShellOptionsStorage(heap.registerStaticStorage(new Uint8Array(0x18c))),screensaver={field10:0},module={},hwnd={},events=[],error={code:0};shell.field298=32;shell.field278=2;shell.field27c=2;shell.field358=7;shell.field540=hwnd;shell.field544=hwnd;shell.field13c.set(new TextEncoder().encode('C:\\Petz\\Petz 5.exe\0'));createNativeWorldControllerConstruction(world).bind(heap.registerStaticStorage(new Uint8Array(12)));
 Object.assign(world,{getNativeApplicationInitializationStackBytes:n=>new Uint8Array(n),getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeShellGlobalStorage:()=>({global668a84:screensaver}),getCurrentThreadId:()=>55,getAsyncKeyState:()=>0,stricmp:(a,b)=>new TextDecoder().decode(a).split('\0')[0].toLowerCase()===new TextDecoder().decode(b).split('\0')[0].toLowerCase()?0:1,getRawMemoryErrorState:()=>error,nativeApplicationDiagnostic:(...a)=>events.push(['diagnostic',...a]),loadMenuA:()=>({}),loadAcceleratorsA:()=>({}),getSubMenu:(_m,n)=>({index:n}),showWindow:(h,n)=>events.push(['show',h,n]),updateWindow:h=>events.push(['update',h]),bringWindowToTop:h=>events.push(['top',h]),global66aa04:0,global66a810:{},global66a820:{},dispatchNativeApplicationInitializeVirtual:(s,n)=>events.push(['virtual',n]),allocateNativePetConstruction:n=>{events.push(['allocate',n]);return heap.hostServices.allocateNativePetConstruction(n);},freeNativePetConstruction:p=>{events.push(['free',p]);heap.hostServices.freeNativePetConstruction(p);}});
 for(const address of[0x47aa60,0x47b1c0,0x405f20,0x43dee0,0x416110,0x47abb0,0x4795c0,0x47a3a0,0x47a5f0,0x405ff0,0x4f1e90,0x4f21e0,0x43e3a0,0x41bbe0,0x47aca0,0x416980,0x40c6e0,0x4ceb10,0x4daf00])world[`nativeApplicationInitialize${address.toString(16)}`]=(...a)=>events.push([address,...a]);world.nativeApplicationInitialize405d90=()=>mode;world.nativeApplicationInitialize406740=p=>{events.push([0x406740,p]);return p;};world.nativeApplicationInitialize4429c0=()=>true;world.nativeApplicationInitialize43e220=()=>false;
 return{heap,world,app,shell,options,screensaver,module,hwnd,events,error,api:createNativeApplicationInitialization(world)};}
test('NULL module returns native false without initializing anything',()=>{assert.equal(createNativeApplicationInitialization({}).initialize(null,null,null,null,1),false);});
test('complete outer keeps controller construction after Shell/UI/display and preserves launch modes',()=>{for(const mode of[0,1,2]){const f=setup(mode);assert.equal(f.api.initialize(f.app,f.module,null,new Uint8Array([0]),1),true);const e=f.events;assert.ok(e.findIndex(x=>x[0]===0x4795c0)<e.findIndex(x=>x[0]==='allocate'&&x[1]===4));assert.ok(e.findIndex(x=>x[0]===0x4f1e90)<e.findIndex(x=>x[0]==='allocate'&&x[1]===4));assert.equal(f.heap.readPointer(f.app.field1c,0).address,0x5bdcb4);assert.equal(f.world.global66a7c4,5);assert.equal(f.app.field18,55);assert.equal(f.app.fieldc,2);assert.equal(f.shell.flag2c,1);assert.equal(f.shell.field358,mode===1?7:8);assert.equal(e.find(x=>x[0]===0x4ceb10)[2],['Adoption Center','Screen Saver','Fullscreen'][mode]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.world.global66a138,0);}});
test('pre-render failure exits after initialized Shell state with no controller allocation',()=>{const f=setup();f.world.nativeApplicationInitialize4429c0=()=>false;assert.equal(f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),false);assert.equal(f.app.fieldc,1);assert.equal(f.app.field1c,null);assert.equal(f.events.some(e=>e[0]==='allocate'&&e[1]===4),false);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('constructor ErrorType frees only unpublished receiver and preserves prior published UI',()=>{const f=setup(),failure=Object.assign(Error('constructor'),{nativeCode:9});f.world.nativeApplicationInitialize4f1fe0=()=>{throw failure;};assert.throws(()=>f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),e=>e===failure);assert.equal(f.app.field1c,null);assert.ok(f.world.global658868);assert.equal(f.heap.bytes(f.world.global658868).length,0x84);const freed=f.events.filter(e=>e[0]==='free');assert.equal(freed.length,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('low color-depth and renamed executable errors occur at original ordered boundaries',()=>{for(const renamed of[false,true]){const f=setup();if(renamed){f.shell.field13c.fill(0);f.shell.field13c.set(new TextEncoder().encode('C:\\Other.exe\0'));}else f.shell.field298=4;assert.throws(()=>f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),e=>e.nativeCode===(renamed?53:35));assert.equal(f.error.parameter,renamed?'C:\\Other.exe':undefined);assert.equal(f.events.some(e=>e[0]===0x405f20),renamed);assert.equal(f.events.some(e=>e[0]===0x4795c0),false);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('screensaver mode suppresses settings even first run; a stored fullscreen startup option starts normally while the port cannot enter Desktop',()=>{const f=setup(1);f.shell.flag1d=1;assert.equal(f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),true);assert.equal(f.events.some(e=>e[0]==='show'&&e[2]===6),false);const g=setup(0);g.shell.flag3f3=1;g.api.initialize(g.app,g.module,null,Uint8Array.of(0),1);assert.equal(g.events.find(e=>e[0]===0x4ceb10)[2],'Adoption Center');assert.equal(g.shell.flag3f3,1);});
test('async startup retains native phase and frame while the first-run modal is pending',async()=>{const f=setup();f.shell.flag1d=1;let resolve;f.world.nativeApplicationInitialize419980=(...a)=>{assert.deepEqual(a,[1,0,0]);return new Promise(r=>{resolve=r;});};const pending=f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1);assert.equal(f.app.flag44,1);assert.equal(f.app.fieldc,1);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.events.some(e=>e[0]===0x40c6e0),false);resolve(10002);assert.equal(await pending,true);assert.equal(f.app.flag44,0);assert.equal(f.app.fieldc,2);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('rejected async first-run modal preserves prefix and retires only native-error automatic frames',async()=>{for(const native of[true,false]){const f=setup(),error=Error('dialog failure');if(native)error.nativeCode=9;f.shell.flag1d=1;f.world.nativeApplicationInitialize419980=()=>Promise.reject(error);await assert.rejects(f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1),e=>e===error);assert.equal(f.app.flag44,1);assert.equal(f.app.fieldc,1);assert.equal(f.events.some(e=>e[0]===0x40c6e0),false);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
test('Application default Intro continuation retains both frames across pages and unwinds a nested native failure',async()=>{
 for(const reject of[false,true]){
  const f=setup();initializeNativeApplicationRegistrationGlobals(f.world,f.heap);initializeNativeApplicationIntroGlobals(f.world,f.heap);f.shell.flag1d=1;f.shell.field30=1;f.options.field5c={intro:true};let firstAnswer,secondAnswer,secondReject,ready;const secondPage=new Promise(r=>{ready=r;}),pages=[];
  Object.assign(f.world,createNativeApplicationSplashCrt().hostServices,{getNativeApplicationIntroStackBytes:n=>new Uint8Array(n),loadCursorA:()=>({}),setCursor:()=>null,findResourceA:(_m,id)=>id===2000?{}:null,loadStringA:(_m,id,b)=>{const s=id===1000?'(c) 2002 Ubi Soft Entertainment, Inc.':id===1004?'2000':id===1007?'2006 2007 2000':'';b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));return s.length;},dialogBoxParamA:(_m,id)=>{pages.push(id);if(pages.length===1)return new Promise(r=>{firstAnswer=r;});ready();return new Promise((r,e)=>{secondAnswer=r;secondReject=e;});}});
  const pending=f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1);assert.deepEqual(pages,[2006]);assert.equal(f.heap.stackDiagnostics().frames,2);assert.equal(f.app.flag44,1);assert.equal(f.shell.field550,1);
  firstAnswer(10001);await secondPage;assert.deepEqual(pages,[2006,2000]);assert.equal(f.heap.stackDiagnostics().frames,2);assert.equal(f.events.some(e=>e[0]===0x40c6e0),false);
  if(reject){const error=Object.assign(Error('second page'),{nativeCode:9});secondReject(error);await assert.rejects(pending,e=>e===error);assert.equal(f.app.flag44,1);assert.equal(f.app.fieldc,1);assert.equal(f.shell.field550,1);}else{secondAnswer(10002);assert.equal(await pending,true);assert.equal(f.app.flag44,0);assert.equal(f.app.fieldc,2);assert.equal(f.shell.field550,0);}
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('selected readiness uses captured window import, captured scene before publication, and native refresh ordering',()=>{
 const f=setup(),first={},replacement={},events=[];let gate=1;f.world.global66a820=first;Object.defineProperty(f.world,'global66a138',{configurable:true,get:()=>gate,set:v=>{events.push('gate');gate=v;f.world.global66a820=replacement;}});
 f.world.dispatchNativeApplicationInitializeVirtual=(scene,slot)=>{assert.equal(scene,first);assert.equal(slot,0x108);assert.equal(f.app.fieldc,0);assert.equal(f.shell.flag2c,0);events.push('scene');};f.world.nativeApplicationInitialize4daf00=flag=>{assert.equal(flag,0);assert.equal(f.app.fieldc,2);assert.equal(f.shell.flag2c,1);events.push('refresh');};
 const before=f.heap.stackDiagnostics();assert.equal(f.api.finishReadiness(f.app,(window,mode)=>{assert.equal(window,f.shell.field540);assert.equal(mode,9);assert.equal(f.shell.field550,0);assert.equal(f.options.field34,0);events.push('show');}),true);assert.deepEqual(events,['show','gate','scene','refresh']);assert.deepEqual(f.heap.stackDiagnostics(),before);
});
test('readiness scene failure preserves prefix without publishing ready state or invoking refresh',()=>{
 const f=setup(),error={nativeCode:8};f.world.dispatchNativeApplicationInitializeVirtual=()=>{throw error;};assert.throws(()=>f.api.finishReadiness(f.app,()=>{}),e=>e===error);assert.equal(f.world.global66a138,0);assert.equal(f.app.fieldc,0);assert.equal(f.shell.flag2c,0);assert.ok(!f.events.some(e=>e[0]===0x4daf00));assert.equal(f.heap.stackDiagnostics().frames,0);
});

// Use the production persistence/task owners: the refresh's deletion write is
// pending while Application's native automatic frame remains registered.
test('startup refresh durable write resumes once before Application returns success',async()=>{
 const f=setup(),jobs=[],commits=[],mounted=[],container={inert:false};let refreshes=0,tails=0;
 const messages=createBrowserMessagePlatform(f.heap,{now:()=>0,getCursorPosition:()=>({x:0,y:0}),schedule:fn=>{jobs.push(fn);return jobs.length;},cancel:()=>{}});
 const boundary=createBrowserNativeSaveBoundary({container,messages,input:{suspend:()=>()=>{}},isRunning:()=>false,stop:()=>{},start:()=>assert.fail('startup timer must not start before readiness')});
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:request=>new Promise(resolve=>commits.push({request,resolve}))},filesystem:{mountFile:file=>mounted.push(file)},now:()=>1000});
 const driver=createBrowserNativeTaskDriver({messages,boundary,persistence,onFailure:error=>assert.fail(error)});
 f.world.nativeApplicationInitialize4daf00Task=function*(mark){refreshes++;assert.equal(mark,0);assert.equal(f.app.fieldc,2);assert.equal(f.shell.flag2c,1);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(yield {kind:'write',name:PETZ2,relativePath:`\\Adopted Petz\\${PETZ2}.pet`,bytes:Uint8Array.of(1,2)},true);tails++;};
 const request=await f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1);assert.ok(isNativeTaskContinuation(request));assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(refreshes,1);assert.equal(tails,0);assert.equal(f.events.some(e=>e[0]===0x4daf00),false);
 let ready=false;assert.equal(driver.queue(request),true);const completion=driver.completion(request).then(result=>{assert.equal(result,true);ready=true;});jobs.shift()();
 assert.equal(commits.length,1);assert.equal(ready,false);assert.equal(tails,0);assert.equal(container.inert,true);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(mounted.length,0);
 commits[0].resolve({id:1,key:PETZ2.toLowerCase()+'.pet',path:`\\Adopted Petz\\${PETZ2}.pet`,stat:{ctime:1,mtime:1}});await completion;
 assert.equal(ready,true);assert.equal(refreshes,1);assert.equal(tails,1);assert.equal(mounted.length,1);assert.equal(container.inert,false);assert.equal(f.heap.stackDiagnostics().frames,0);messages.dispose();
});
test('Shell startup re-ID save suspends the body at4795c0 until its durable write commits, then initialization continues',async()=>{
 const f=setup(),jobs=[],commits=[],mounted=[],container={inert:false};let tails=0;
 const messages=createBrowserMessagePlatform(f.heap,{now:()=>0,getCursorPosition:()=>({x:0,y:0}),schedule:fn=>{jobs.push(fn);return jobs.length;},cancel:()=>{}});
 const boundary=createBrowserNativeSaveBoundary({container,messages,input:{suspend:()=>()=>{}},isRunning:()=>false,stop:()=>{},start:()=>assert.fail('startup timer must not start before readiness')});
 const persistence=await createBrowserNativePetPersistence({store:{loadFiles:async()=>[],commit:request=>new Promise(resolve=>commits.push({request,resolve}))},filesystem:{mountFile:file=>mounted.push(file)},now:()=>1000});
 const driver=createBrowserNativeTaskDriver({messages,boundary,persistence,onFailure:error=>assert.fail(error)});
 delete f.world.nativeApplicationInitialize4795c0;f.world.completeNativeApplicationTask=request=>{assert.equal(driver.queue(request),true);return driver.completion(request);};
 f.world.nativeApplicationInitialize4795c0Task=function*(shell){assert.equal(shell,f.shell);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(yield {kind:'write',name:'Copy',relativePath:'\\Adopted Petz\\Copy.pet',bytes:Uint8Array.of(1,2)},true);tails++;};
 const pending=f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1);let settled=false;pending.then(()=>{settled=true;});await Promise.resolve();
 assert.equal(f.events.some(e=>e[0]===0x47a3a0),false);assert.equal(jobs.length,1);jobs.shift()();
 assert.equal(commits.length,1);assert.equal(commits[0].request.name,'Copy.pet');assert.equal(tails,0);assert.equal(container.inert,true);assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(f.events.some(e=>e[0]===0x47a3a0),false);await Promise.resolve();assert.equal(settled,false);
 commits[0].resolve({id:1,key:'copy.pet',path:'\\Adopted Petz\\Copy.pet',stat:{ctime:1,mtime:1}});assert.equal(await pending,true);
 assert.equal(tails,1);assert.equal(mounted.length,1);assert.equal(container.inert,false);const order=f.events.map(e=>e[0]);assert.ok(order.indexOf(0x47a3a0)>=0&&order.indexOf(0x47a3a0)<order.indexOf(0x4daf00));assert.equal(f.app.fieldc,2);assert.equal(f.heap.stackDiagnostics().frames,0);messages.dispose();
});
test('refresh continuation errors preserve native published prefix and unwind only ErrorType frames',async()=>{
 for(const native of[true,false]){const f=setup(),error=Error('refresh deletion failed');if(native)error.nativeCode=9;let tails=0;
  f.world.nativeApplicationInitialize4daf00Task=function*(){yield {kind:'write'};tails++;};
  const request=await f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1),task=claimNativeTaskContinuation(request);assert.equal(task.next().value.kind,'write');assert.throws(()=>task.throw(error),e=>e===error);
  assert.equal(tails,0);assert.equal(f.app.fieldc,2);assert.equal(f.shell.flag2c,1);assert.equal(f.world.global66a138,0);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});
test('Intro completion may enter a pending refresh without releasing the Application frame',async()=>{
 const f=setup();f.shell.flag1d=1;let resolve,refreshes=0;f.world.nativeApplicationInitialize419980=()=>new Promise(r=>{resolve=r;});
 f.world.nativeApplicationInitialize4daf00Task=function*(){refreshes++;yield {kind:'write'};};
 const pending=f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1);assert.equal(refreshes,0);assert.equal(f.app.flag44,1);resolve(10002);
 const request=await pending;assert.equal(f.app.flag44,0);assert.equal(refreshes,1);assert.equal(f.heap.stackDiagnostics().frames,1);const task=claimNativeTaskContinuation(request);assert.equal(task.next().value.kind,'write');assert.deepEqual(task.next(true),{value:true,done:true});assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('synchronous startup rejection exposes the whole resumable Application lifetime',()=>{
 const f=setup();let request;f.world.nativeApplicationInitialize4daf00Task=function*(){yield {kind:'write'};};
 assert.throws(()=>f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),error=>{request=error.continuation;return isNativeTaskContinuation(request);});
 assert.equal(f.heap.stackDiagnostics().frames,1);const task=claimNativeTaskContinuation(request);assert.equal(task.next().value.kind,'write');assert.deepEqual(task.next(true),{value:true,done:true});assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const backend of ['native','service','override'])test(`single-species menu uses recovered GetPetzString through ${backend}`,()=>{
 for(const species of [0,1]){
  const f=setup(1),module={},events=[],decode=b=>new TextDecoder().decode(b).split('\0')[0],text='About %s';
  f.shell.field278=species;f.shell.field518=module;
  const write=(id,out,size)=>{assert.equal(id,0x1c01);assert.equal(size,50);assert.equal(out.length,50);out.set(new TextEncoder().encode(text+'\0'));events.push('load');return text.length;};
  if(backend==='override'){f.world.nativeApplicationInitialize441950=write;f.world.loadNativeShellString441950=()=>assert.fail('address override takes precedence');}
  else if(backend==='service')f.world.loadNativeShellString441950=(m,...args)=>{assert.equal(m,module);return write(...args);};
  else{
   const block=new Uint8Array(32+text.length*2),dv=new DataView(block.buffer);dv.setUint16(2,text.length,true);for(let i=0;i<text.length;i++)dv.setUint16(4+i*2,text.charCodeAt(i),true);
   f.world.findResource=(m,id,kind)=>{assert.equal(m,module);assert.equal(id,0x1c1);assert.equal(kind,6);events.push('load');return block;};f.world.loadResource=(m,r)=>{assert.equal(m,module);return r;};f.world.lockResource=r=>r;f.world.freeResource=()=>events.push('release');
  }
  f.world.sprintf=(out,format,arg)=>{assert.equal(out.length,52);assert.equal(decode(format),text);assert.equal(decode(arg),species?'Dogz':'Catz');out.set(new TextEncoder().encode(text.replace('%s',decode(arg))+'\0'));events.push('format');};
  f.world.modifyMenuA=(menu,id,flags,replacement,out)=>{assert.equal(menu,f.app.field38);assert.deepEqual([id,flags,replacement],[0x4e46,0,0x4e46]);assert.equal(decode(out),'About '+(species?'Dogz':'Catz'));events.push('menu');return true;};
  assert.equal(f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),true);assert.deepEqual(events,backend==='native'?['load','release','format','menu']:['load','format','menu']);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('display acquisition failure uses the same recovered string service and preserves failure prefix',()=>{
 const f=setup(),module={};f.shell.field518=module;f.world.nativeApplicationInitialize43e220=()=>true;
 f.world.loadNativeShellString441950=(m,id,out,size)=>{assert.equal(m,module);assert.equal(id,0x20b8);assert.equal(size,512);assert.equal(out.length,512);out.set(new TextEncoder().encode('display failure\0'));return 15;};
 f.world.messageBoxA=(window,out,title,flags)=>{assert.equal(window,f.shell.field544);assert.equal(new TextDecoder().decode(out).split('\0')[0],'display failure');assert.equal(title,null);assert.equal(flags,48);return 1;};
 assert.equal(f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),false);assert.equal(f.app.field1c,null);assert.equal(f.app.fieldc,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
// Control and Shift held while the game starts (port decision). The original asks to restart the Petz
// Registry (MessageBoxA 0x2131, ZapKeys 477aa0 on OK); the port answers Cancel without a box, so start-up goes on as
// with no keys held. Before, no host had messageBoxA: "Native application initialization requires messageBoxA."
test('Control and Shift held at start-up start the game without the registry question or ZapKeys',()=>{
 const f=setup(),strings=[];f.world.getAsyncKeyState=n=>n===16||n===17?-32768:0;
 f.world.loadStringA=(module,id,out,size)=>{assert.equal(size,256);assert.equal(out.length,256);strings.push(id);return 0;};
 f.world.nativeApplicationInitialize477aa0=()=>assert.fail('ZapKeys');assert.equal(f.world.messageBoxA,undefined);
 assert.equal(f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),true);assert.deepEqual(strings,[0x1591,0x1592]);
 assert.equal(f.app.fieldc,2);assert.equal(f.world.global66a7c4,5);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('restoring Desktop refreshes the transparent stage before application readiness',async()=>{
 const f=setup(),stage=f.heap.registerStaticStorage(new Uint8Array(0x20)),display=[];
 f.world.desktopSceneAvailable=true;
 f.world.global668e30=stage;
 f.world.nativeApplicationInitialize4f21e0=()=>{f.shell.field274=3;f.world.global66aa04=1;};
 f.world.nativeApplicationInitialize43e220=()=>{display.push('acquire');return false;};
 f.world.nativeApplicationInitialize43e3a0=()=>display.push(['release',stage[0x10],stage[0x11]]);
 assert.equal(await f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1),true);
 assert.deepEqual(display,['acquire',['release',0,0],'acquire',['release',1,1]]);
 assert.equal(f.app.fieldc,2);
 assert.equal(f.shell.flag2c,1);
 assert.equal(f.events.some(e=>e[0]===0x4ceb10),false);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Desktop startup preserves explicit window and stage operations in display order',()=>{
 const f=setup(),stage={},events=[];
 f.world.global668e30=stage;
 f.world.nativeApplicationInitialize4f21e0=()=>{f.shell.field274=3;events.length=0;};
 f.world.nativeApplicationInitialize4b2190=flag=>events.push(['windows',flag]);
 f.world.nativeApplicationInitialize43e220=()=>{events.push('acquire');return false;};
 f.world.nativeApplicationInitialize48df00=(target,mode)=>events.push(['refresh',target,mode]);
 f.world.nativeApplicationInitialize43e3a0=()=>events.push('release');
 assert.equal(f.api.initialize(f.app,f.module,null,Uint8Array.of(0),1),true);
 assert.deepEqual(events,['release',['windows',0],'acquire',['refresh',stage,3],'release']);
});

test('deferred startup intro records the pending first-button flag without minimizing or blocking initialization',async()=>{
 for(const field30 of [0,1]){
  const f=setup();
  f.world.nativeDeferStartupIntro=true;
  f.shell.flag1d=1;
  f.shell.field30=field30;
  f.world.nativeApplicationInitialize419980=()=>assert.fail('deferred startup intro must not run before the first room');
  assert.equal(await f.api.initializeAsync(f.app,f.module,null,Uint8Array.of(0),1),true);
  assert.equal(f.world.nativePendingStartupIntro,field30);
  assert.equal(f.app.flag44,0);
  assert.equal(f.app.fieldc,2);
  assert.equal(f.events.some(e=>e[0]==='show'&&e[2]===6),false);
  assert.equal(f.events.find(e=>e[0]===0x4ceb10)[2],'Adoption Center');
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
 const skipped=setup();
 skipped.world.nativeDeferStartupIntro=true;
 skipped.world.nativeIntroSkipped=true;
 skipped.shell.flag1d=1;
 assert.equal(await skipped.api.initializeAsync(skipped.app,skipped.module,null,Uint8Array.of(0),1),true);
 assert.equal(skipped.world.nativePendingStartupIntro,null);
});
