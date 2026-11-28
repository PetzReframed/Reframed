import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeWorldBackdrop} from './native-world-backdrop.js';
import {createNativeApplicationSceneWindow} from './native-application-scene-window.js';
import {createNativeApplicationSplashDialog} from './native-application-splash-dialog.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {resizeFullscreenStage} from './native-world-renderer-surfaces.js';

// Standalone desktop showcase. The launcher owns the full-screen window and its
// input/exit lifecycle. The existing game canvas owns the stage's display surface.
export function invokeNativeScreenSaverArea(world,area,slot,...args){
 const shell=()=>world.getShlGlobals(),activation=()=>createNativeAreaActivation(world);
 const heap=nativeRuntimeMemoryFor(area);
 switch(slot){
  case 0x70:case 0x78:{ // RealGoToArea 4b3230, SetUpMyWindow 4b27c0
   const s=shell(),stage=world.global668e30;
   world.getCursorPos(heap.bytes(area,0xafc,8));
   heap.bytes(area,0xb10,16).set(heap.bytes(s,0x2ac,16));
   area.flagb24=0;
   s.flag29=0;
   const bytes=nativeRuntimeMemoryFor(stage).bytes(stage);
   bytes[0x11]=1; // XStage::FillStage(mode 4)
   bytes[0xb4]=1;
   if(world.resetNativeAlpoInputCursor)world.resetNativeAlpoInputCursor(world.global663238,-100,1);
   else createNativeWorldCursor(world).resetInput(world.global663238,-100,1);
   createNativeAreaRegistration(world).assign(area.fieldae8,world.global66a840);
   resizeFullscreenStage(world,true,'showcase');
   if(world.enterNativeArea4aefd0)world.enterNativeArea4aefd0(area);
   else activation().enter(area);
   shell().flag2b=1;
   shell().field370=0;
   createNativeApplicationSceneWindow(world).invoke(area,0x108);
   if(world.getNativeShellGlobalStorage().global668a84.flag10){
    if(world.nativeApplicationInitialize416980)world.nativeApplicationInitialize416980();
    else createNativeApplicationSplashDialog(world).destroy();
   }
   world.postMessageA(shell().field540,0x859,0x84a50000,0);
   return;
  }
  case 0x74:case 0x7c:{
   // The desktop saver exits its dedicated process. Retire the simulation's
   // active Area and release its stage before Oberon's teardown.
   nativeRuntimeMemoryFor(world.global668e30).bytes(world.global668e30)[0xb4]=0;
   shell().flag2b=0;
   if(world.exitNativeArea4af3c0)world.exitNativeArea4af3c0(area);
   else activation().exit(area);
   resizeFullscreenStage(world,false,'showcase');
   area.fieldb20=shell().field368;
   area.flagb24=1;
   return;
  }
  case 0x54:return 4; // 4b2690
  case 0x3c:case 0x40:case 0x44:return 0; // 4b2670
  case 0x58:case 0x80:case 0x8c:case 0x90:return; // 4ad580/4098f0
  case 0x5c:return activation().distribute(area);
  case 0x9c:return createNativeWorldBackdrop(world).clear(world.global668e30); // 4ae1b0, +fc returns zero
  case 0x48:case 0x50:{
   const [width,height]=args;
   width.field0=slot===0x48?shell().field2a4-shell().field29c:560;
   height.field0=slot===0x48?shell().field2a8-shell().field2a0:440;
   return;
  }
  default:throw Error('Unknown Screen Saver Area slot +'+slot.toString(16));
 }
}
