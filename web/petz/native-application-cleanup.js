import {createNativeWorldControllerDestruction} from './native-world-controller-destruction.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeShellMediaRetirement} from './native-shell-media-retirement.js';
import {createNativeApplicationSceneRetirement} from './native-application-scene-retirement.js';
import {createNativePetSaveAll} from './native-pet-save-all.js';
import {createNativeApplicationGraphicsDestruction} from './native-application-graphics-destruction.js';
import {createNativeApplicationSettingsSave} from './native-application-settings-save.js';
import {createNativeApplicationSplashDialog} from './native-application-splash-dialog.js';
import {createNativeModuleUnloading} from './native-module-unloading.js';

// Complete402b60..402e68. This is Application cleanup, distinct from its CRT
// static destructor and from close confirmation. Missing save/destructor bodies
// remain explicit native dependencies; no failure is converted into success.
export function createNativeApplicationCleanup(world){
 const nil=x=>x===null||x===0;
 const capture=name=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native application cleanup requires ${name}.`);return(...args)=>{const r=fn.call(world,...args);if(r?.then)throw Error(`Native application cleanup requires synchronous ${name}.`);return r;};};
 const call=(name,...args)=>capture(name)(...args),child=(address,...args)=>address===0x4098f0&&world.nativeApplicationCleanup4098f0===undefined?undefined:call(`nativeApplicationCleanup${address.toString(16)}`,...args),global=name=>{if(world[name]===undefined)throw Error(`Native application cleanup requires ${name}.`);return world[name];};
 const shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals'),screen=()=>call('getNativeShellGlobalStorage').global668a84;
 function* cleanup(app){
  app.flag11=1;const error=global('global6696c0');if(error!==app.field14&&error!==0)app.field14=error;
  child(0x4098f0,'Cleanup: CurError() == %ld',app.field14);
  if(!nil(shell())&&call('isWindow',shell().field544))call('killTimer',shell().field544,1003);
  const reset=capture('resetEvent');
  for(const name of ['global6597f0','global6597f4','global6597e8','global6597ec','global6597e4','global6597f8']){
   const watcher=global(name);if(nil(watcher))continue;
   // Three instructions load the event handle before setting the stop byte.
   if(['global6597f4','global6597e8','global6597e4','global6597f8'].includes(name)){const event=watcher.field0;watcher.flag14=1;reset(event);}
   else{watcher.flag14=1;reset(watcher.field0);}
  }
  const event=global('global6597e0');if(!nil(event))call('setEvent',event);
  if(world.nativeApplicationCleanup416980===undefined)createNativeApplicationSplashDialog(world).destroy();else child(0x416980);
  const tick=capture('getTickCount'),deadline=((tick()>>>0)+250)>>>0;
  while(app.flag10){if(deadline<=(tick()>>>0))break;child(0x4098f0,'##### Waiting for re-enterant call to DoWM_TIMER to finish up');}
  if(!nil(screen())&&!app.flag10&&!screen().flag10){
   if(app.fieldc===2){
    if(!nil(shell())){if(world.nativeApplicationCleanup479ed0===undefined)createNativeApplicationSettingsSave(world).saveShell(shell());else child(0x479ed0,shell());const saves=world.nativeApplicationCleanup4da0f0===undefined?createNativePetSaveAll(world).saveAll():call('nativeApplicationCleanup4da0f0');if(!saves||typeof saves.next!=='function')throw Error('Native application cleanup requires save-all generator.');yield* saves;if(world.nativeApplicationCleanup4056e0===undefined)createNativeApplicationSceneRetirement(world).mark(app);else child(0x4056e0,app);}
    if(world.nativeApplicationCleanup47a420===undefined)createNativeApplicationSettingsSave(world).saveScreensaver(screen());else child(0x47a420,screen());
   }
   if(!nil(options())&&app.fieldc>=1){if(world.nativeApplicationCleanup47a8a0===undefined)createNativeApplicationSettingsSave(world).saveOptions(options());else child(0x47a8a0,options());}
  }
  if(!nil(shell()))shell().flag2d=1;
  const controller=app.field1c;if(!nil(controller)){if(world.invokeNativeApplicationCleanupVirtual===undefined)createNativeWorldControllerDestruction(world).deleteController(controller,1);else call('invokeNativeApplicationCleanupVirtual',controller,controller.field0??nativeRuntimeMemoryFor(controller)?.readPointer(controller,0),0,1);app.field1c=null;}
  if(world.nativeApplicationCleanup4f1f90===undefined)createNativeApplicationGraphicsDestruction(world).destroy();else child(0x4f1f90);if(world.nativeApplicationCleanup4d7000===undefined)createNativeShellMediaRetirement(world).destroy(global('global66a968'));else child(0x4d7000,global('global66a968'));
  //405ce0(global66a948) is the original bare RET and has no effects.
  if(global('global6656e4')>0){if(world.nativeApplicationCleanup46d170===undefined)createNativeModuleUnloading(world).flush();else child(0x46d170);}
  const show=capture('showWindow');
  if(app.field14!==0){if(!nil(shell().field544))show(shell().field544,0);call('invalidateRect',null,null,1);const dialog=world.nativeApplicationCleanup4011c0===undefined?createNativeErrorMessage(world).shutdown():call('nativeApplicationCleanup4011c0');if(!dialog||typeof dialog.next!=='function')throw Error('Native application cleanup requires shutdown-dialog generator.');yield* dialog;}
  const destroy=capture('destroyWindow');
  if(!nil(shell())){
   if(!nil(shell().field544))show(shell().field544,0);
   if(!nil(shell().field534)){call('destroyIcon',shell().field534);shell().field534=null;}
   if(!nil(shell().field538)){call('destroyMenu',shell().field538);shell().field538=null;}
   if(!nil(shell().field544)){destroy(shell().field544);shell().field544=null;}
  }
  const auxiliary=app.field3c;if(!nil(auxiliary)){destroy(auxiliary);app.field3c=null;if(!nil(shell())&&!nil(shell().field518))call('unregisterClassA','Petz 5 Shell Window Class by PF.Magic',shell().field518);}
  child(0x4098f0,0,"Tha... tha... tha... that's all, folks!");
 }
 return{cleanup};
}
