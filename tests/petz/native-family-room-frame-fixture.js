import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {installNativeWorldFrameScratch} from './native-world-frame-fixture.js';

// The same original room, Case and admitted pet execute all three world phases
// and native dirty-region publication in Node or a caller-owned browser Canvas.
export async function runNativeFamilyRoomFrameFixture({tickCount=1,createDisplayContext,...options}) {
 const {assert}=options;let frames=0,coloredPixels=0,petTicks=0;
 const result=await runNativeFamilyRoomFixture({...options,createDisplayContext:publish=>{
  const observe=(image,x,y)=>{assert.equal(image.data.length,image.width*image.height*4);if(frames===0)assert.deepEqual([image.width,image.height],[640,480]);publish(image,x,y);frames++;let count=0;for(let i=0;i<image.data.length;i+=4)if(image.data[i]||image.data[i+1]||image.data[i+2])count++;coloredPixels=Math.max(coloredPixels,count);};
  return createDisplayContext?createDisplayContext(observe):{canvas:{width:640,height:480},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:observe};
 },afterEnter:({world,heap,shell,actor})=>{
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));
  world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);
  createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));
  Object.assign(world,createNativeBallzDrawing(world).hostServices);
  installNativeWorldFrameScratch(world);
  world.getNativeDoorChildrenStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativeBrushUpdateStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativeFamilyRoomWatchFireStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativePickUpPlanStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativeCaptureSpritePlanStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativePetPickupApproachStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativeBounceDockStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativePickupStateStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativePickupAttachmentStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  for(const name of ['AlpoPhysics','AlpoPhysicsArea','AlpoPhysicsOrder'])world[`getNative${name}StackBytes`]=(_receiver,size)=>new Uint8Array(size).fill(0xa5);
  const before=actor.execution.field3e1c,beforeWorld=shell.field368,update=createNativeWorldUpdate(shell,world),stackBefore=heap.stackDiagnostics().frames;
  for(let i=0;i<tickCount;i++){
   try{update.update();}catch(error){error.message=`Family Room tick ${i+1}: ${error.message}`;throw error;}
   assert.equal(actor.execution.field3e1c,before+i+1,'Restored pet remains active in the Family Room');
   assert.equal(heap.stackDiagnostics().frames,stackBefore,'Each world update retires its automatic storage');
  }
  petTicks=actor.execution.field3e1c-before;assert.equal(shell.field368,beforeWorld+tickCount);
  assert.ok(frames>0);assert.ok(coloredPixels>0);
 }});
 return {...result,ticks:tickCount,petTicks,publications:frames,coloredPixels};
}
