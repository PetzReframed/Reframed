import test from 'node:test';
import assert from 'node:assert/strict';
import {createWideCircusFixtures} from '../../web/petz/native-wide-circus-fixtures.js';
import {wideCircusFixtures} from '../../web/petz/wide-room-geometry.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';

function fixture(){
 const mask=new Uint8Array(640*384*4),descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setInt16(0,78,true);d.setInt16(2,74,true);d.setUint16(8,1,true);d.setUint16(10,4,true);d.setUint32(20,1,true);
 const source=Uint8Array.from([9,0,0,0,3,10,20,30,129]);
 const sprite={field14:0,field1c:1,field18:descriptor,field8:source};
 return{mask,descriptor,source,film:{fieldc:1,field148:{field84:[sprite],field88:1}}};
}
test('authored fixture masks keep machine colours and native skips without rewriting source frames',()=>{
 const f=fixture();for(const x of [9,11])f.mask[(8*640+x)*4]=255;
 const shade=createWideCircusFixtures(f.mask),result=shade(f.film,0,0),sprite=result.field148.field84[0];
 assert.deepEqual([...sprite.field8],[8,0,0,0,129,1,20,130]);
 assert.deepEqual([...f.source],[9,0,0,0,3,10,20,30,129]);
 assert.deepEqual(sprite.field18,f.descriptor);
 assert.equal(shade(f.film,0,0),result,'frames are prepared once');
 assert.notEqual(shade(f.film,0,1),result,'each dial uses its own mask row');
 assert.equal(shade(f.film,5,0),f.film);assert.equal(shade({fieldc:2},0,0).fieldc,2);
});
test('the Circus matte follows its machine controls through lighting changes, room travel and Classic mode',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const parts=Array.from({length:3},()=>({execution:{}}));
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,nextRandom:()=>0,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{field0:nativeCircusAreaTables({container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256}).root,fieldc8c:parts[0],fieldc90:parts[1],fieldc94:parts[2]},restoredRoomSet:{'Gypsy Circus':{},'Family Room':{}},
  readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},getNativeBitmapDibPalette:()=>new Uint8Array(1024),getPaletteEntries:()=>0};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const wide=createNativeWideRoom({world,heap,canvas:{width:1024,height:768},resizeWindow(){},notify(){}});Object.assign(world,wide.hostServices);
 const f=fixture(),art=new Uint8Array(1920*1080*4),bitmap={};
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\Circus\\Circus.bmp\0'),'Area/Circus.env');world.selectRoomBitmap(bitmap,source);
 assert.equal(wide.install('p4-circus',art),false,'the room waits for its mask');
 for(const [key,time]of [['p4-circus',0],['p4-circusn',3]]){
  shell.field4fc=time;world.updateRestoredWideRoomLighting(world.global66a820);
  assert.equal(wide.install(key,art,undefined,f.mask),true);
  for(const part of parts)assert.notEqual(world.shadeWideRoomFixture(part,f.film,0),f.film);
  assert.equal(world.shadeWideRoomFixture({execution:{}},f.film,0),f.film,'the band and body are unchanged');
 }
 const circus=world.global66a820,held=world.wideRoomBackground();
 world.leaveWideRoom();
 assert.equal(world.shadeWideRoomFixture(parts[0],f.film,0),f.film,'travel retires the outgoing controls');
 const family=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xc8c),'familyRoom');
 family.field0={module:{container:'Area/Family Room.env'}};
 world.global66a820=family;
 world.enteringWideRoom(family);
 assert.equal(world.wideRoomBackground(),held);
 assert.equal(world.shadeWideRoomFixture({execution:{}},f.film,0),f.film,'incoming sprites use no Circus fields');
 const next={};
 world.rememberRoomBitmap(next,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 world.selectRoomBitmap(next,source);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.equal(world.shadeWideRoomFixture(parts[0],f.film,0),f.film,'the pending backdrop cannot shade another room');
 world.leaveWideRoom();
 world.global66a820=circus;
 world.selectRoomBitmap(bitmap,source);
 assert.equal(wide.install('p4-circus',art,undefined,f.mask),true);
 assert.notEqual(world.shadeWideRoomFixture(parts[0],f.film,0),f.film,'returning restores the machine controls');
 world.global66a820=family;
 assert.equal(wide.install('p4-circus',art,undefined,f.mask),true);
 assert.equal(world.shadeWideRoomFixture(parts[0],f.film,0),f.film,'a late Circus backdrop cannot turn a smaller room into a Circus');
 wide.end();assert.equal(world.shadeWideRoomFixture(parts[0],f.film,0),f.film);wide.dispose();
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 assert.equal(wideCircusFixtures('circus'),null);assert.equal(wideCircusFixtures('p4-circustrn'),null);
});
