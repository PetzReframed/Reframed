import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {registerNativeScenePropTables} from '../../web/petz/native-kitchen-prop-tables.js';

test('restored Wild West props and portrait use night lighting while day, unrelated props and Classic keep native art',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{},restoredRoomSet:{'Wild West':{}},
  readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const wide=createNativeWideRoom({world,heap,canvas:{width:1024,height:768},resizeWindow(){},notify(){}});
 Object.assign(world,wide.hostServices);
 const actors=['westprop','westpump','westhandle','westtrough','westwater','westdoor','westposter','yardprop'].map(kind=>{const table={};registerNativeScenePropTables(kind,table,{});return{execution:{field0:table}};});
 const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setInt16(0,-5,true);d.setInt16(2,-3,true);d.setUint16(8,1,true);d.setUint16(10,1,true);d.setUint32(20,1,true);
 const film={fieldc:1,field112:0,field148:{field84:[{field14:0,field1c:1,field18:descriptor,field8:Uint8Array.of(6,0,0,0,1,7)}],field88:1}};
 const art=new Uint8Array(1920*1080*4),night=new Uint8Array(1024);
 night.set([10,20,30,255],28);
 const bitmap={};world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\WildWest\\WildWest.bmp\0'),'Area/Wild West.env');
 world.selectRoomBitmap(bitmap,source);assert.equal(wide.install('p4-wildwest',art),true);
 for(const actor of actors)assert.equal(world.shadeWideRoomFixture(actor,film,0),film);
 shell.field4fc=3;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(world.shadeWideRoomFixture(actors[0],film,0),film,'pending night retains the installed daylight frame');
 assert.equal(wide.install('p4-wildwestn',art),false);assert.equal(wide.install('p4-wildwestn',art,undefined,new Uint8Array(4)),false);
 assert.equal(wide.install('p4-wildwestn',art,undefined,night),true);
 const shaded=()=>world.shadeWideRoomFixture(actors[0],film,0);
 const colors=frame=>[...frame.field148.field84[0].field8.subarray(5,8)];
 for(const actor of actors.slice(0,7))assert.deepEqual(colors(world.shadeWideRoomFixture(actor,film,0)),[30,20,10]);
 assert.equal(world.shadeWideRoomFixture(actors[7],film,0),film);
 const atNight=shaded();
 const portrait={fieldc:2,field112:0,field11c:{field0:1,field4:1,field8:24,field20:1,fieldc:Uint8Array.of(30,40,50)}};
 assert.notEqual(world.shadeWideRoomFixture(actors[6],portrait,0),portrait);
 assert.equal(world.shadeWideRoomFixture(actors[7],portrait,0),portrait,'unrelated photos retain their pixels');
 shell.field4fc=0;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(shaded(),atNight,'pending daylight retains installed night colours');
 assert.equal(wide.install('p4-wildwest',art),true);for(const actor of actors)assert.equal(world.shadeWideRoomFixture(actor,film,0),film);
 assert.equal(world.shadeWideRoomFixture(actors[6],portrait,0),portrait,'daylight restores the original portrait');
 shell.field4fc=3;world.updateRestoredWideRoomLighting(world.global66a820);assert.equal(wide.install('p4-wildwestn',art,undefined,night),true);
 wide.end();assert.equal(shaded(),film,'Classic does not retain the widescreen lighting lookup');
 world.restoredRoomSet={};const stock={};world.rememberRoomBitmap(stock,new TextEncoder().encode('\\Art\\Sprites\\Area\\WildWest\\WildWestN.bmp\0'),'Area/Wild West.env');
 world.selectRoomBitmap(stock,source);assert.equal(wide.install('wildwestn',art),true,'stock rooms offer their own widescreen artwork');
 assert.equal(shaded(),film,'the stock Wild West keeps its original rendering');
 wide.dispose();assert.equal(heap.stackDiagnostics().frames,0);
});
