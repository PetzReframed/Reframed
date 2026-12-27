import {runNativeTask,runNativeSynchronousTask,isNativeTaskContinuation,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeDeviceControl} from './native-device-control.js';
import {createNativeApplicationSceneWindow} from './native-application-scene-window.js';
import {createNativePetRegistryRefresh} from './native-pet-registry-refresh.js';
import {createNativeShellProgress} from './native-shell-progress.js';
import {createNativeApplicationRegistration} from './native-application-registration.js';
import {createNativeApplicationIntroSequence} from './native-application-intro-sequence.js';
import {createNativeDirectoryWatchers} from './native-directory-watchers.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativeApplicationWorldInitialization} from './native-application-world-initialization.js';
import {createNativeApplicationGraphicsInitialization} from './native-application-graphics-initialization.js';
import {createNativeApplicationCodecCheck} from './native-application-codec-check.js';
import {createNativeApplicationStartupOptions} from './native-application-startup-options.js';
import {createNativeApplicationSplash} from './native-application-splash.js';
import {createNativeApplicationSplashDialog} from './native-application-splash-dialog.js';
import {createNativeApplicationInterfaceConstruction} from './native-application-interface-construction.js';
import {createNativeApplicationMainWindow} from './native-application-main-window.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeShellConstruction} from './native-shell-construction.js';
import {createNativeShellTranslation} from './native-shell-translation.js';
import {createNativeApplicationCommandLine} from './native-application-command-line.js';
import {createNativeApplicationHiddenWindow} from './native-application-hidden-window.js';
import {createNativeShellStartup} from './native-shell-startup.js';
import {createNativePaletteState} from './native-palette-state.js';
import {refreshDesktopStage} from './native-desktop-area.js';
import {createNativeApplicationUpdate} from './native-application-update.js';
import {createNativeWorldControllerConstruction} from './native-world-controller-construction.js';
// Entire402570..402b5e outer. Controller construction is deliberately late:
// after Shell options/catalog/UI and display acquisition, at original402913.
// Each still-unrecovered child is an explicit address-named dependency.
export function createNativeApplicationInitialization(world){
 const fail=n=>{throw Error(`Native application initialization requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals'),screensaver=()=>call('getNativeShellGlobalStorage').global668a84;
 const invoke=(address,...args)=>call(`nativeApplicationInitialize${address.toString(16)}`,...args),use=(address,f,...args)=>world[`nativeApplicationInitialize${address.toString(16)}`]===undefined?f(...args):invoke(address,...args);
 // GetPetzString441950 reads the current Shell module, preserving address overrides.
 const loadPetzString=(id,out,size)=>use(0x441950,(id,out,size)=>world.loadNativeShellString441950===undefined?createNativeLoadStringA(world).loadStringA(shell().field518,id,out,size):call('loadNativeShellString441950',shell().field518,id,out,size),id,out,size);
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 //402af1..402b43: selected final readiness phase, with the original captured
 // ShowWindow import passed by the enclosing initialization continuation.
 function* finishReadinessTask(app,showWindow){
  shell().field550=null;options().field34=0;showWindow(shell().field540,9);
  const scene=global('global66a820');world.global66a138=0;
  (world.dispatchNativeApplicationInitializeVirtual===undefined?createNativeApplicationSceneWindow(world).invoke:(...args)=>call('dispatchNativeApplicationInitializeVirtual',...args))(scene,0x108);
  app.fieldc=2;shell().flag2c=1;
  const refresh=world.nativeApplicationInitialize4daf00Task!==undefined?call('nativeApplicationInitialize4daf00Task',0):use(0x4daf00,flag=>createNativePetRegistryRefresh(world).runTask(flag),0);
  yield* resolveNativeTaskResultTask(refresh);return true;
 }
 const finishReadiness=(...args)=>runNativeSynchronousTask(finishReadinessTask(...args));
 function initialize(app,module,previousInstance,commandLine,showCommand,asyncModal=false){
  if(nil(module))return false;const heap=nativeRuntimeMemoryFor(app);if(!heap)fail('shared Application owner');
  const bytes=call('getNativeApplicationInitializationStackBytes',0x474);if(!(bytes instanceof Uint8Array)||bytes.length!==0x474)fail('actual0x474-byte scratch');const stack=heap.registerStackStorage(bytes),at=(o,n)=>heap.bytes(stack,o,n);let temporary=null,constructing=false;
  const allocate=size=>{const p=call('allocateNativePetConstruction',Math.max(size,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const s=call('getRawMemoryErrorState');s.parameter=String(size);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native application allocation failed'),{nativeCode:s.code});};
  const error=(code,line)=>{const state=call('getRawMemoryErrorState');state.code=code;call('nativeApplicationDiagnostic',0x63ac58,0x63ac7c,line,code);throw Object.assign(Error('Native application initialization failed'),{nativeCode:state.code});};
  const text=b=>{const h=nativeRuntimeMemoryFor(b),raw=h?h.bytes(b):b;if(!(raw instanceof Uint8Array)||raw.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...raw.subarray(0,raw.indexOf(0)));};
  function body(){
   app.field18=call('getCurrentThreadId');use(0x47aa60,m=>createNativeShellConstruction(world).initialize(m),module);if(shell().field298<8)error(35,0xc2);
   use(0x47b1c0,(s,n)=>createNativeShellTranslation(world).initialize(s,n),shell(),1);
   let mode=use(0x405d90,(a,c)=>createNativeApplicationCommandLine(world).parse(a,c),app,commandLine);use(0x405f20,a=>createNativeApplicationHiddenWindow(world).initialize(a),app);
   const executable=text(shell().field13c),base=executable.slice(executable.lastIndexOf('\\')+1),name=at(0x70,260);if(base.length>=name.length)fail('native executable basename buffer');name.set(ansi(base));
   if(call('stricmp',name,ansi('Petz 5.exe'))!==0){call('getRawMemoryErrorState').parameter=text(shell().field13c);error(53,0x8f9);}
   use(0x43dee0,()=>createNativePaletteState(world,world).ensurePalette());if(screensaver().field10)shell().flag755=1;use(0x416110,()=>createNativeApplicationSplash(world).initialize());
   const keys=world.getAsyncKeyState;if(typeof keys!=='function')fail('getAsyncKeyState');const key=n=>{const r=keys.call(world,n);if(r?.then)fail('synchronous getAsyncKeyState');return r;};
   // Port decision: Control and Shift held at start-up ask the original to restart the Petz Registry
   // (strings 0x1591/0x1592, MessageBoxA style 0x2131: OK and Cancel, Cancel the default; CDataFile::ZapKeys 477aa0
   // on OK). The port answers Cancel without showing it, so the game starts normally; no other message box is answered.
   if((key(17)&0x8000)&&(key(16)&0x8000)){call('loadStringA',shell().field518,0x1591,at(0x174,256),256);call('loadStringA',shell().field518,0x1592,at(0x70,256),256);}
   use(0x47abb0,()=>createNativeApplicationStartupOptions(world).initializeProgress(),shell());const menu=call('loadMenuA',module,120);shell().field538=menu;
   temporary=allocate(0x84);constructing=true;const ui=nil(temporary)?null:use(0x406740,(p,m)=>createNativeApplicationInterfaceConstruction(world).construct(p,m),temporary,module);constructing=false;world.global658868=ui;
   //4795c0 suspends when startup loading (4d93d0) saves a re-ID'd duplicate (4d9d20);
   // the asynchronous owner completes that durable write, then this body continues.
   const startupTask=()=>world.nativeApplicationInitialize4795c0Task!==undefined?call('nativeApplicationInitialize4795c0Task',shell()):createNativeShellStartup(world).initializeTask(shell());
   const startup=world.nativeApplicationInitialize4795c0!==undefined?invoke(0x4795c0,shell()):asyncModal?runNativeTask(startupTask()):runNativeSynchronousTask(startupTask());
   if(isNativeTaskContinuation(startup)){const complete=world.completeNativeApplicationTask;if(typeof complete!=='function')fail('completeNativeApplicationTask');return complete.call(world,startup).then(afterStartup);}
   return afterStartup();
   function afterStartup(){
   use(0x47a3a0,p=>createNativeApplicationStartupOptions(world).initializeScreensaver(p),screensaver());use(0x47a5f0,p=>createNativeApplicationStartupOptions(world).initializeApplication(p),options());app.fieldc=1;
   if(!use(0x4429c0,()=>createNativeApplicationCodecCheck(world).check()))return false;if(shell().flag3f3&&mode===0&&world.desktopSceneAvailable===true)mode=2;
   app.field40=call('loadAcceleratorsA',module,125);use(0x405ff0,a=>createNativeApplicationMainWindow(world).initialize(a),app);
   const subMenu=world.getSubMenu;if(typeof subMenu!=='function')fail('getSubMenu');const sub=n=>{const r=subMenu.call(world,shell().field538,n);if(r?.then)fail('synchronous getSubMenu');return r;};app.field30=sub(0);app.field34=sub(1);app.field38=sub(2);
   if(shell().field278!==2){loadPetzString(0x1c01,at(0x3c,50),50);call('sprintf',at(8,52),at(0x3c,50),ansi(shell().field278===1?'Dogz':'Catz'));call('modifyMenuA',app.field38,0x4e46,0,0x4e46,at(8,52));}
   if(use(0x43e220,()=>createNativeApplicationUpdate(world).acquireDisplay())){loadPetzString(0x20b8,at(0x274,512),512);call('messageBoxA',shell().field544,at(0x274,512),null,48);return false;}
   use(0x4f1e90,()=>createNativeApplicationGraphicsInitialization(world).initialize());temporary=allocate(4);constructing=true;const controller=nil(temporary)?null:use(0x4f1fe0,p=>createNativeWorldControllerConstruction(world).construct(p),temporary);constructing=false;app.field1c=controller;use(0x4f21e0,p=>createNativeApplicationWorldInitialization(world).initialize(p),controller);
   use(0x43e3a0,()=>createNativeApplicationUpdate(world).releaseDisplay());use(0x41bbe0,()=>createNativeDirectoryWatchers(world,heap).initialize());if(!nil(shell().field2cc))use(0x52e520,(owner,name)=>createNativeDeviceControl(world).initialize(owner,name),shell().field2cc,0);use(0x47aca0,()=>createNativeShellProgress(world).finish(),shell());if(!screensaver().field10)use(0x416980,()=>createNativeApplicationSplashDialog(world).destroy());
   if(shell().field274===3){
    // Desktop entry already opened the transparent overlay. The original
    // enumerated other windows and slept 200 ms before copying the screen.
    if(world.nativeApplicationInitialize4b2190!==undefined)invoke(0x4b2190,0);
    use(0x43e220,()=>createNativeApplicationUpdate(world).acquireDisplay());
    try{use(0x48df00,refreshDesktopStage,global('global668e30'),3);}
    finally{use(0x43e3a0,()=>createNativeApplicationUpdate(world).releaseDisplay());}
   }
   const show=world.showWindow;if(typeof show!=='function')fail('showWindow');const showWindow=(h,n)=>{const r=show.call(world,h,n);if(r?.then)fail('synchronous showWindow');return r;};world.global66a138=1;if(world.nativeDeferStartupIntro===true)world.nativePendingStartupIntro=null;
   if(mode!==1){let displayOptions=Boolean(shell().flag1d)||world.nativeIntroAlways===true; //port addition (PETZ_INTRO_ALWAYS, testing aid): the Intro pages at every start; First Time Run itself is untouched
   if(!displayOptions){const s=shell(),species=shell().field278;displayOptions=species!==s.field27c;}if(world.nativeIntroSkipped===true)displayOptions=false; /*port addition (General Options > Skip the intro, the player's choice): no Intro pages at the start, whatever First Time Run, PETZ_INTRO_ALWAYS and the species say; the start goes on as a later start does*/if(displayOptions){const present=shell();const nonzero=nil(present)||shell().field30!==0;
    if(world.nativeDeferStartupIntro===true){world.nativePendingStartupIntro=nonzero?1:0;return finish();}
    showWindow(shell().field544,6);app.flag44=1;
    if(asyncModal){const pending=world.nativeApplicationInitialize419980===undefined?createNativeApplicationIntroSequence(world,heap).runAsync(1,nonzero?1:0,0):world.nativeApplicationInitialize419980(1,nonzero?1:0,0);return Promise.resolve(pending).then(()=>{app.flag44=0;return finish();});}
    use(0x419980,(...args)=>createNativeApplicationIntroSequence(world,heap).run(...args),1,nonzero?1:0,0);app.flag44=0;
   }}
   return finish();
   function finish(){
   use(0x40c6e0,()=>createNativeApplicationRegistration(world).initialize());const s=shell();s.field358=(s.field358+1)|0;
   const request=name=>use(0x4ceb10,(manager,name)=>createNativeOberonInitialization(world).request(manager,name),global('global66a810'),name);
   if(mode===0){if(global('global66aa04')===0)request('Adoption Center');}else if(mode===1){const current=shell();current.field358=(current.field358-1)|0;request('Screen Saver');}else if(mode===2)request('Fullscreen');
   const owner=shell(),main=shell().field540;if(main===owner.field544){showWindow(shell().field544,showCommand);call('updateWindow',shell().field544);call('bringWindowToTop',shell().field544);}
   return runNativeTask(finishReadinessTask(app,showWindow));
   }
   }
  }
  const done=result=>{heap.releaseStackStorage(stack);return result;},failed=error=>{if(Number.isInteger(error?.nativeCode)){if(constructing&&!nil(temporary))call('freeNativePetConstruction',temporary);heap.releaseStackStorage(stack);}throw error;};
  const settled=result=>{const resumed=isNativeTaskContinuation(result)?runNativeTask((function*(){try{return done(yield* resolveNativeTaskResultTask(result));}catch(error){return failed(error);}})()):done(result);return asyncModal?resumed:runNativeSynchronousTask(resolveNativeTaskResultTask(resumed));};
  try{const result=body();return result?.then?result.then(settled,failed):settled(result);}catch(error){return failed(error);}
 }
 const initializeAsync=async(app,module,previousInstance,commandLine,showCommand)=>initialize(app,module,previousInstance,commandLine,showCommand,true);
 return{initialize,initializeAsync,finishReadiness,finishReadinessTask,hostServices:{initializeNativeApplication402570:initialize}};
}
