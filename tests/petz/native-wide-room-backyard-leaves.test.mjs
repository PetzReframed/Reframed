import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {createNativeTextureDrawing} from '../../web/petz/native-texture-drawing.js';
import {registerNativeScenePropTables} from '../../web/petz/native-kitchen-prop-tables.js';

test('the restored right leaf keeps its daytime twig behind moving leaves without changing other props or Classic',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const sky=[220,180,80],leaf=[20,90,30],twig=[20,60,100],palette=new Uint8Array(1024);
 palette.set(sky,4);palette.set(leaf,8);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{},
  restoredRoomSet:{'Back Yard':{}},readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},
  getNativeBitmapDibPalette:()=>palette,getPaletteEntries:()=>0,nativeTextureSpritePalette:palette};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const x=1010,y=10,sourcePixels=heap.bytes(source.field94),sourceOffset=(767-y)*source.field1c+x*3;
 sourcePixels.set([...sky,...leaf,...leaf,...sky,...leaf],sourceOffset);
 for(let row=44;row<49;row++)for(let col=992;col<1024;col++)sourcePixels.set(sky,(767-row)*source.field1c+col*3);
 const before=sourcePixels.slice(),wide=createNativeWideRoom({world,heap,canvas:{width:1024,height:768},resizeWindow(){},notify(){}});
 Object.assign(world,wide.hostServices);
 const table={},host={};registerNativeScenePropTables('yardprop',table,host);
 const props=Array.from({length:4},()=>({execution:{field0:table}}));
 [world.global66a820.fieldc6c,world.global66a820.fieldc70,world.global66a820.fieldc74,world.global66a820.fieldc78]=props;
 const rightLeaf=props[3],alias={execution:rightLeaf.execution};
 const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setInt16(0,x,true);d.setInt16(2,y,true);d.setUint16(8,1,true);d.setUint16(10,5,true);d.setUint32(20,1,true);
 // Sky first stays still, then reveals a former leaf. A moving leaf covers the
 // twig at the fourth pixel. The fifth reveals clear sky without an old leaf ghost.
 const payload=Uint8Array.of(10,0,0,0,5,1,1,2,2,1),film={fieldc:1,field112:0,field148:{field84:[{field14:0,field1c:1,field18:descriptor,field8:payload}],field88:1}};
 const bitmap={},art=new Uint8Array(1920*1080*4),twigPixels=new Uint8Array(32*48*4);
 for(const col of [0,1,3]){
  art.set([twig[2],twig[1],twig[0],255],(y*1920+448+x+col)*4);
  twigPixels.set([twig[2],twig[1],twig[0],col===0?128:255],(y*32+x+col-992)*4);
 }
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\BackYard\\BackYard.bmp\0'),'Area/Back Yard.env');
 world.selectRoomBitmap(bitmap,source);assert.equal(wide.install('p4-backyard',art),false);
 assert.equal(wide.install('p4-backyard',art,undefined,new Uint8Array(4)),false);
 assert.equal(wide.install('p4-backyard',art,undefined,twigPixels),true);
 const shaded=world.shadeWideRoomFixture(rightLeaf,film,0);
 assert.notEqual(shaded,film);assert.equal(world.shadeWideRoomFixture(alias,film,0),shaded);
 for(const actor of props.slice(0,3))assert.equal(world.shadeWideRoomFixture(actor,film,0),film,'other leaves and blinds keep their daytime films');
 assert.equal(world.shadeWideRoomFixture({execution:{field0:{}}},film,0),film);
 const output=world.wideRoomBackground(),bounds={field0:x,field4:y,field8:x+5,fieldc:y+1};
 // Backdrop storage has no origin. Actor drawing uses the wide viewport's 448-pixel origin.
 const origin=output.fieldc;output.fieldc=448;
 createNativeTextureDrawing(world).draw(shaded,0,output,bounds,bounds,253,true);
 output.fieldc=origin;
 const offset=(1079-y)*output.field1c+(448+x)*3;
 const soft=sky.map((value,k)=>Math.round((twig[k]*128+value*127)/255));
 assert.deepEqual([...heap.bytes(output.field94).subarray(offset,offset+15)],[...soft,...twig,...leaf,...leaf,...sky],'both sky cases reveal the twig, foreground leaves survive, and clear sky has no old silhouette');
 assert.deepEqual(payload,Uint8Array.of(10,0,0,0,5,1,1,2,2,1));assert.equal(d.getUint32(20,true),1);
 assert.deepEqual(sourcePixels,before,'the original background remains unchanged');

 shell.field4fc=3;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(world.shadeWideRoomFixture(props[0],film,0),film,'pending night artwork retains the installed daytime scope');
 assert.equal(wide.install('p4-backyardn',art,undefined,twigPixels),true);
 for(const actor of props)assert.notEqual(world.shadeWideRoomFixture(actor,film,0),film,'night continues to relight all yard props');
 shell.field4fc=0;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.notEqual(world.shadeWideRoomFixture(props[0],film,0),film,'pending daylight artwork retains the installed night scope');
 assert.equal(wide.install('p4-backyard',art,undefined,twigPixels),true);
 for(const actor of props.slice(0,3))assert.equal(world.shadeWideRoomFixture(actor,film,0),film);
 wide.end();assert.equal(world.shadeWideRoomFixture(rightLeaf,film,0),film,'Classic keeps the original leaf sprite');
 wide.dispose();assert.equal(heap.stackDiagnostics().frames,0);
});
