import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeAreaSavedPets} from './native-area-saved-pets.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativeApplicationSceneWindow} from './native-application-scene-window.js';
import {createNativeWorldBackdrop} from './native-world-backdrop.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';

// The display turns this BGR color into transparent pixels on the desktop.
// Actors and the Carrying Case are still drawn by the native Area and stage.
function desktopBackdrop(world) {
 const stage=world.global668e30,heap=nativeRuntimeMemoryFor(stage),shell=world.getShlGlobals();
 const bounds={field0:0,field4:0,field8:shell.field290-shell.field288,fieldc:shell.field294-shell.field28c};
 createNativeWorldBackdrop(world).clear(stage);
 const surfaces=createNativeWorldRendererSurfaces(world);
 const backdrop=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 heap.writePointer(stage,4,backdrop);
 surfaces.initializeSurface(backdrop,bounds,24,0,1,0);
 const pixels=heap.bytes(backdrop.field94),stride=backdrop.field1c;
 for(let y=0;y<bounds.fieldc;y++){
  for(let p=y*stride,end=p+bounds.field8*3;p<end;p+=3){
   pixels[p]=3;pixels[p+1]=254;pixels[p+2]=1;
  }
 }
 heap.bytes(stage)[0x10]=1;
}

function resizeDesktopStage(world, active) {
 const shell = world.getShlGlobals();
 const width = shell.field290 - shell.field288, height = shell.field294 - shell.field28c;
 world.setDesktopSceneViewport?.(active);
 if (width === shell.field290 - shell.field288 && height === shell.field294 - shell.field28c) return;
 const renderer = world.global668e30;
 createNativeWorldRendererSurfaces(world).initialize(renderer, !shell.flag2a, true);
}

export function invokeNativeDesktopArea(world,area,slot,...args){
 const shell=()=>world.getShlGlobals(),activation=()=>createNativeAreaActivation(world);
 switch(slot){
  case 0x70:case 0x78: // Area_Fullscreen::RealGoToArea 4b2250
   createNativeAreaRegistration(world).assign(area.fieldae8,world.global66a840);
   nativeRuntimeMemoryFor(world.global668e30).bytes(world.global668e30)[0x11]=1;
   resizeDesktopStage(world,true);
   world.desktopSpriteCoverage=true;
   activation().enter(area);
   createNativeAlpoDestruction(world).notify(0x32,world.getNativeNullSprite?.()??world.global66acf8,world.global66a338,0);
   world.setDesktopSceneWindow(true);
   return;
  case 0x74:case 0x7c: // Area_Transitory::RealExitArea 4b2040
   world.setDesktopSceneWindow(false);
   activation().exit(area);
   world.desktopSpriteCoverage=false;
   resizeDesktopStage(world,false);
   return;
  case 0x54:return 3;
  case 0x3c:case 0x40:return 1;
  case 0x44:return Number(Boolean(shell().flag2c));
  case 0x58:case 0x8c:return;
  case 0x90:return createNativeWorldBackdrop(world).clear(world.global668e30);
  case 0x5c:return activation().distribute(area);
  case 0x80:return createNativeAreaSavedPets(world).save(area);
  case 0x84:return createNativeAreaRestoredPets(world).restore(area);
  case 0x9c:return desktopBackdrop(world);
  case 0x108:return createNativeApplicationSceneWindow(world).invoke(area,slot);
  case 0x48:case 0x50:{
   const [width,height]=args;
   width.field0=slot===0x48?shell().field2a4-shell().field29c:560;
   height.field0=slot===0x48?shell().field2a8-shell().field2a0:440;
   return;
  }
  default:throw Error('Unknown Desktop Area slot +'+slot.toString(16));
 }
}
