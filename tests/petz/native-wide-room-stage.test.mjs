import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';

test('a ready stock backdrop expands the native drawing surfaces and restores classic dimensions',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const gdi=createBrowserSurfacePlatform(heap),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:null};
 const renderer=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);world.global668e30=renderer;
 const surfaces=createNativeWorldRendererSurfaces(world),bitmap={},canvas={width:1024,height:768},changes=[];
 const source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const wide=createNativeWideRoom({world,heap,canvas,resizeWindow:enable=>changes.push(enable),notify:()=>{}});
 Object.assign(world,wide.hostServices);
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 world.selectRoomBitmap(bitmap,source);
 const art=new Uint8Array(1920*1080*4);
 assert.equal(wide.install('backyard',art),false);
 assert.equal(wide.install('familyroom',art),true);
 assert.equal(world.wideRoomActive(),true);
 assert.deepEqual([shell.field2bc,canvas.width,renderer.field8.field14,renderer.field8.fieldc],[448,1920,1920,448]);
 assert.equal(renderer.field8.field1c%3,0);assert.equal(renderer.fieldc.field1c%3,0);
 assert.equal(world.global663500.fieldc,448);
 // Native selection replaces its centre before the new lighting strips arrive.
 const night={},oldBackground=world.wideRoomBackground();
 world.rememberRoomBitmap(night,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoomn.bmp\0'),'Area/Family Room.env');
 const nightSurface=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(nightSurface,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 heap.bytes(nightSurface.field94).set([1,2,3]);world.selectRoomBitmap(night,nightSurface);
 assert.equal(world.wideRoomBackground(),oldBackground);
 assert.deepEqual([...heap.bytes(oldBackground.field94).slice((312*1920+448)*3,(312*1920+448)*3+3)],[1,2,3]);
 art.set([12,13,14,255],1079*1920*4);
 art.set([25,26,27,255],(768*1920+448)*4);
 art.set([51,52,53,255],(767*1920+448)*4);
 renderer.flag10=0;assert.equal(wide.install('familyroomn',art),true);
 assert.deepEqual([...heap.bytes(oldBackground.field94).slice(0,3)],[14,13,12]);
 const native=heap.bytes(oldBackground.field94);
 const color=(x,y)=>[...native.slice(((1079-y)*1920+x)*3,((1079-y)*1920+x)*3+3)];
 assert.deepEqual(color(448,767),[1,2,3]);
 assert.deepEqual(color(448,768),[27,26,25]);
 assert.equal(canvas.height,1080);assert.equal(renderer.field8.field18,1080);
 assert.equal(renderer.flag10,1);
 assert.deepEqual(changes,[true]);
 wide.end();
 assert.equal(world.wideRoomActive(),false);assert.equal(world.wideRoomBackground(),null);
 assert.deepEqual([shell.field2bc,canvas.width,renderer.field8.field14,world.global663500.fieldc],[0,1024,1024,0]);
 assert.deepEqual(changes,[true,false]);
});

test('restored backdrops retain their edition across live switches, including renamed rooms',()=>{
 const world={},frames=[],wide=createNativeWideRoom({world,notify:key=>frames.push(key)});
 const {rememberRoomBitmap,selectRoomBitmap}=wide.hostServices;
 const source={field14:1024,field18:768},path=new TextEncoder().encode('\\Art\\Sprites\\Area\\Circus\\Circus.bmp\0');
 const original={},restored={};
 rememberRoomBitmap(original,path,'Area/Circus.env');
 world.restoredRoomSet={'Gypsy Circus':{}};
 rememberRoomBitmap(restored,path,'Area/Circus.env');
 world.restoredRoomSet=null;
 selectRoomBitmap(original,source);
 selectRoomBitmap(restored,source);
 assert.deepEqual(frames,['circus',null]);
 selectRoomBitmap(original,source);
 assert.equal(frames.at(-1),'circus');
 const family={};
 world.restoredFamilyRoom=true;
 rememberRoomBitmap(family,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 selectRoomBitmap(family,source);
 assert.equal(frames.at(-1),null);
});
