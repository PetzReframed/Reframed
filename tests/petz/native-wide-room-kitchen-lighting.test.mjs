import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {createNativeKitchenSink,createNativeKitchenWindow} from '../../web/petz/native-kitchen-props.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeTextureDrawing} from '../../web/petz/native-texture-drawing.js';

test('restored Kitchen knobs, water and windows use the installed night backdrop while day and Classic keep their original frames',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const sill=[160,160,160],leaves=[20,80,10],nightSill=[80,65,95],nightLeaves=[10,20,5],palette=new Uint8Array(1024);
 palette.set(sill,4);palette.set(leaves,8);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,nextRandom:()=>0,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{},restoredRoomSet:{Kitchen:{}},
  readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},getNativeBitmapDibPalette:()=>palette,
  getPaletteEntries:()=>0,nativeTextureSpritePalette:palette,getNativeKitchenPropsStackBytes:(_actor,n)=>new Uint8Array(n)};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const x=100,y=100,sourcePixels=heap.bytes(source.field94);
 sourcePixels.set([...sill,...leaves,...sill,...sill,...sill],(767-y)*source.field1c+x*3);
 const sourceBefore=sourcePixels.slice(),wide=createNativeWideRoom({world,heap,canvas:{width:1024,height:768},resizeWindow(){},notify(){}});
 Object.assign(world,wide.hostServices);
 const module={container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256};
 const sink=createNativeKitchenSink(world).construct(world.allocateNativePetConstruction(0x3c9c),module);
 const window=createNativeKitchenWindow(world).construct(world.allocateNativePetConstruction(0x3c7c),module);
 function entry(name,index,left,width,payload){
  const descriptor=new Uint8Array(24),view=new DataView(descriptor.buffer);
  view.setInt16(0,left,true);view.setInt16(2,y,true);view.setUint16(8,1,true);view.setUint16(10,width,true);view.setUint32(20,1,true);
  return{field10:new TextEncoder().encode(name+'\0'),field14:index,field1c:1,field18:descriptor,field8:Uint8Array.from(payload)};
 }
 const sprites=[entry('SinkA',0,x,5,[10,0,0,0,5,1,2,1,1,1]),entry('KnobA',1,x,3,[8,0,0,0,2,1,2,129]),entry('PourB',2,x+4,1,[6,0,0,0,1,2])];
 const film={fieldc:1,field112:0,field148:{field84:sprites,field88:sprites.length}};
 Object.assign(sink.execution,{field3c24:film,field140:x,field144:y,field148:x+5,field14c:y+1,flag3c60:1,field3c68:window});
 const bitmap={},art=new Uint8Array(1920*1080*4),door=new Uint8Array(236*397*4);
 for(const [column,color]of [nightSill,nightLeaves,nightSill,nightSill,nightSill].entries())art.set([color[2],color[1],color[0],255],(y*1920+448+x+column)*4);
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\Kitchen\\Kitchen.bmp\0'),'Area/Kitchen.env');
 world.selectRoomBitmap(bitmap,source);assert.equal(wide.install('p4-kitchen',art,undefined,door),true);
 assert.equal(world.shadeWideRoomFixture(sink,film,1),film);assert.equal(world.shadeWideRoomFixture(window,film,1),film);
 shell.field4fc=3;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(world.shadeWideRoomFixture(sink,film,1),film,'pending night keeps installed daylight');
 assert.equal(wide.install('p4-kitchenn',art,undefined,door),true);
 const shaded=world.shadeWideRoomFixture(sink,film,1);
 assert.notEqual(shaded,film);assert.equal(world.shadeWideRoomFixture(window,film,1),shaded);
 assert.equal(world.shadeWideRoomFixture({execution:{field0:{}}},film,1),film);
 const output=world.wideRoomBackground(),origin=output.fieldc;output.fieldc=448;
 createNativeKitchenPropPhases(world).invoke(sink,sink.execution.field0,0x74,{}, {},output,0);
 const at=(1079-y)*output.field1c+(448+x)*3,pixels=heap.bytes(output.field94);
 assert.deepEqual([...pixels.subarray(at,at+9)],[...nightSill,...nightLeaves,...nightSill],'actual direct knob draw keeps the night sill and skipped background');
 const water=world.shadeWideRoomFixture(sink,film,2),bounds={field0:x+4,field4:y,field8:x+5,fieldc:y+1};
 createNativeTextureDrawing(world).draw(water,2,output,bounds,bounds,253,true);
 assert.deepEqual([...pixels.subarray(at+12,at+15)],nightLeaves,'moving frame material uses the same light as the rest of the sink');
 output.fieldc=origin;
 assert.deepEqual(sourcePixels,sourceBefore);assert.deepEqual([...sprites[1].field8],[8,0,0,0,2,1,2,129]);
 shell.field4fc=0;world.updateRestoredWideRoomLighting(world.global66a820);assert.equal(wide.install('p4-kitchen',art,undefined,door),true);
 assert.equal(world.shadeWideRoomFixture(sink,film,1),film);assert.equal(world.shadeWideRoomFixture(window,film,1),film);
 wide.end();assert.equal(world.shadeWideRoomFixture(sink,film,1),film,'Classic keeps original fixture pixels');
 wide.dispose();assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
