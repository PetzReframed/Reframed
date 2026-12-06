import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:{},restoredRoomSet:{'South Seas Island':{}},
  readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 heap.bytes(source.field94).fill(97);
 const canvas={width:1024,height:768},notifications=[];
 const wide=createNativeWideRoom({world,heap,canvas,resizeWindow(){},notify:(...args)=>notifications.push(args)});
 Object.assign(world,wide.hostServices);
 const bitmap={};world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\SouthSeas\\SOUTHSEAS.bmp\0'),'Area/South Seas.env');
 world.selectRoomBitmap(bitmap,source);
 const art=new Uint8Array(1920*1080*4),dry=Uint8Array.of(90,100,110,255);
 for(let at=0;at<art.length;at+=4)art.set(dry,at);
 for(let y=0;y<600;y++)for(let x=448;x<1472;x++)art[(y*1920+x)*4+3]=0;
 const water=new Uint8Array(1920*1040*4);
 function waterColor(color){const rgba=Uint8Array.of(...color,255);for(let at=160*1920*4;at<1920*520*4;at+=4)water.set(rgba,at);}
 function pixel(x,y){
  const surface=world.wideRoomBackground(),at=(1079-y)*surface.field1c+x*3;
  return [...heap.bytes(surface.field94).subarray(at,at+3)];
 }
 function update(){const dirty=[];world.updateWideRoomAnimation(rect=>dirty.push(rect));return dirty;}
 return{heap,world,shell,wide,canvas,notifications,art,water,waterColor,pixel,update};
}

test('South Seas water requires complete fixtures and replaces frozen lighting states without retaining stale animation',()=>{
 const f=fixture(),wash={field0:-448,field4:560,field8:1472,fieldc:1080};
 assert.equal(f.notifications.at(-1)[0],'p4-southseas');
 assert.equal(f.wide.install('p4-southseas',f.art),false);
 assert.equal(f.wide.install('p4-southseas',f.art,undefined,new Uint8Array(4)),false);
 assert.equal(f.world.wideRoomActive(),false);assert.deepEqual(f.update(),[]);
 f.waterColor([12,34,56]);assert.equal(f.wide.install('p4-southseas',f.art,undefined,f.water),true);
 assert.deepEqual(f.canvas,{width:1920,height:1080});
 assert.deepEqual(f.pixel(700,550),[97,97,97],'the protected native center stays in the dry portion');
 assert.deepEqual(f.pixel(700,650),[110,100,90],'the authored dry underlay replaces the native image');
 assert.deepEqual(f.pixel(700,800),[56,34,12],'direct background reads see water before the first publication');
 assert.deepEqual(f.pixel(700,1079),[56,34,12]);assert.equal(f.world.global668e30.flag10,1);
 assert.deepEqual(f.update(),[],'installation has already painted the current tick');
 f.shell.field368=1;assert.deepEqual(f.update(),[wash]);
 assert.deepEqual(f.update(),[],'a second presentation of the same tick adds no damage');
 f.shell.field368=48;assert.deepEqual(f.update(),[wash]);
 assert.deepEqual(f.pixel(0,700),[56,34,12],'the advancing shore reaches newly exposed sand');
 f.shell.field4fc=3;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
 assert.equal(f.notifications.at(-1)[0],'p4-southseasn');assert.equal(f.world.holdWideRoomFrame(),true);
 f.shell.field368=160;assert.deepEqual(f.update(),[]);
 assert.deepEqual(f.pixel(0,700),[56,34,12],'pending lighting leaves the installed water frame frozen');
 assert.equal(f.wide.install('p4-southseasn',f.art,undefined,new Uint8Array(4)),false);
 assert.deepEqual(f.update(),[]);
 f.world.global668e30.flag10=0;
 f.waterColor([4,8,20]);assert.equal(f.wide.install('p4-southseasn',f.art,undefined,f.water),true);
 assert.equal(f.world.holdWideRoomFrame(),false);assert.equal(f.world.global668e30.flag10,1);
 assert.deepEqual(f.pixel(700,1079),[20,8,4],'night is already composed when its installation returns');
 assert.deepEqual(f.pixel(0,700),[110,100,90],'retreat reveals the replacement state underlay');
 assert.deepEqual(f.update(),[]);
 f.shell.field368=161;assert.deepEqual(f.update(),[wash]);assert.deepEqual(f.update(),[]);
 f.shell.field4fc=0;f.world.global66a820.field9b8=f.heap.registerStaticStorage(new Uint8Array(14));
 f.heap.bytes(f.world.global66a820.field9b8)[12]=1;f.world.updateRestoredWideRoomLighting(f.world.global66a820);
 assert.equal(f.notifications.at(-1)[0],'p4-southseasr');assert.deepEqual(f.update(),[]);
 f.world.global668e30.flag10=0;
 f.waterColor([30,40,50]);assert.equal(f.wide.install('p4-southseasr',f.art,undefined,f.water),true);
 assert.deepEqual(f.pixel(700,1079),[50,40,30],'weather replaces the previous water immediately at the same tick');
 assert.equal(f.world.global668e30.flag10,1);assert.deepEqual(f.update(),[]);
 f.shell.field368=162;assert.deepEqual(f.update(),[wash]);assert.deepEqual(f.update(),[]);
 f.world.leaveWideRoom();assert.equal(f.world.holdWideRoomFrame(),true);
 f.shell.field368=48;assert.deepEqual(f.update(),[],'a room transition does not advance the old foreground');
 assert.deepEqual(f.pixel(0,700),[110,100,90]);
 f.wide.end();assert.equal(f.world.wideRoomBackground(),null);assert.equal(f.world.wideRoomActive(),false);
 assert.deepEqual(f.canvas,{width:1024,height:768});assert.deepEqual(f.update(),[]);
 assert.equal(f.world.holdWideRoomFrame(),false);
 f.wide.dispose();assert.equal(f.heap.stackDiagnostics().frames,0);
});
