import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserNativeStage} from '../../web/petz/browser-native-stage.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {wideFamilyWindow} from '../../web/petz/wide-room-geometry.js';
import {wideRoomArtBase} from '../../web/petz/wide-room-art.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';

function drawingSurfaces(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const gdi=createBrowserSurfacePlatform(heap),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  initializeNativeScreenSurface464790(){},global663500:{},global66a820:null};
 const renderer=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);world.global668e30=renderer;
 const surfaces=createNativeWorldRendererSurfaces(world),canvas={width:1024,height:768};
 const source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 return {world,heap,shell,canvas,renderer,surfaces,source};
}

test('the Test Pen keeps Family Room lighting and window updates on the home drawing surfaces',async()=>{
 const {world,heap,shell,canvas,renderer,source}=drawingSurfaces();
 const home=world.global66a820=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xc8c),'familyRoom');
 world.restoredFamilyRoom=true;
 world.readNativeAreaHelpOption=(_registry,_key,out)=>{out[0]=3;};
 shell.field540={};
 world.isWindow=()=>true;
 const requests=[],wide=createNativeWideRoom({world,heap,canvas,resizeWindow(){},
  notify:(key,_revision,_transition,presented)=>requests.push([key,!!presented])});
 Object.assign(world,wide.hostServices);
 const bitmap={},art=new Uint8Array(1920*1080*4),{width,height,states}=wideFamilyWindow('p4-familyroom');
 const fixture=new Uint8Array(width*height*states*4);
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 world.selectRoomBitmap(bitmap,source);
 assert.equal(wide.install('p4-familyroomn',art,undefined,fixture),true);
 const original=world.wideRoomBackground(),buffer=renderer.field8,screen=renderer.fieldc;
 const stage=createBrowserNativeStage({world,canvas,windows:{setWideRoom(){}},placement:{setDesktopBounds(){}},
  readViewport:()=>({left:0,top:0,right:724,bottom:768})});
 const pen=world.global66a820=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4));
 const restore=stage.openTrial();
 // The pen has no Family Room window. Its update must not request a replacement backdrop.
 shell.field4fc=0;
 world.updateRestoredWideRoomLighting(pen);
 world.wideRoomFrameComposed();
 assert.deepEqual(requests,[['p4-familyroomn',false]]);
 assert.equal(world.holdWideRoomFrame(),false);
 assert.equal(world.wideRoomBackground(),null);
 restore();
 world.global66a820=home;
 assert.equal(world.wideRoomBackground(),original);
 assert.equal(renderer.field8,buffer);
 assert.equal(renderer.fieldc,screen);
 assert.deepEqual([shell.field2bc,world.global663500.fieldc,buffer.fieldc],[448,448,448]);
 world.wideRoomFrameComposed();
 world.updateRestoredWideRoomLighting(home);
 assert.deepEqual(requests.slice(1),[['p4-familyroomn',true],['p4-familyroom',false]]);
 assert.equal(wide.install('p4-familyroom',art,undefined,fixture),true);
 // A lighting request can start between the editor's readiness check and the actual swap.
 shell.field4fc=3;
 world.updateRestoredWideRoomLighting(home);
 assert.equal(world.holdWideRoomFrame(),true);
 world.global66a820=pen;
 const close=stage.openTrial();
 const fallback=stage.afterTrial(()=>{
  assert.equal(world.global66a820,home);
  return wide.install('p4-familyroomn',null);
 });
 assert.equal(world.holdWideRoomFrame(),false);
 assert.equal(renderer.field8.field14,1024);
 close();
 world.global66a820=home;
 assert.equal(await fallback,false);
 assert.equal(world.wideRoomActive(),false);
 assert.deepEqual([shell.field2bc,world.global663500.fieldc,renderer.field8.fieldc,renderer.field8.field14],[0,0,0,1024]);
});

test('a ready stock backdrop expands the native drawing surfaces and restores classic dimensions',()=>{
 const {world,heap,shell,canvas,renderer,surfaces,source}=drawingSurfaces(),bitmap={},changes=[];
 const notices=[];let windowAlive=true;
 // The game offers only the restored rooms for now. Offering every room with artwork keeps the stock rooms checked.
 const wide=createNativeWideRoom({world,heap,canvas,resizeWindow:enable=>{assert.ok(windowAlive,'a retired window cannot be resized');changes.push(enable);
  // The window's WM_SIZE (479140) gives the room its new client: the whole wide room, or the 900 by 700 classic window.
  Object.assign(shell.field2ac,enable?{left:-448,top:0,right:1472,bottom:1080}:{left:0,top:0,right:900,bottom:700});},notify:(...event)=>notices.push(event),offered:wideRoomArtBase});
 Object.assign(world,wide.hostServices);
 const roomArea=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xc8c),'familyRoom');roomArea.field0=NATIVE_AREA_TABLES.root;
 const hidden=createNativeFamilyRoomLair(world).construct(world.allocateNativePetConstruction(0x3c6c));
 Object.assign(hidden.execution,{field140:1100,field144:275,field148:1101,field14c:276,field3b64:roomArea});
 roomArea.field680=world.allocateNativePetConstruction(4);roomArea.field684=1;roomArea.field688=1;
 heap.writePointer(roomArea.field680,0,hidden);world.global66a820=roomArea;
 const entrance=()=>[hidden.execution.field140,hidden.execution.field148];
 assert.equal(world.wideWeatherClassicSize(),null);
 assert.equal(world.wideAdoptionFacadeActive(),false);
 Object.assign(shell.field2ac,{left:0,top:0,right:900,bottom:700});
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 world.selectRoomBitmap(bitmap,source);
 const art=new Uint8Array(1920*1080*4);
 const {width,height,states}=wideFamilyWindow('familyroom');
 const stockWindowPixels=new Uint8Array(width*height*states*4);
 assert.equal(wide.install('backyard',art),false);
 assert.equal(wide.install('familyroom',art),false);
 assert.deepEqual(entrance(),[1100,1101]);
 assert.equal(wide.install('familyroom',art,undefined,stockWindowPixels),true);
 assert.deepEqual(entrance(),[1548,1549]);
 assert.equal(world.wideRoomActive(),true);
 assert.deepEqual(world.wideWeatherClassicSize(),{width:900,height:700});
 assert.deepEqual([shell.field2bc,canvas.width,renderer.field8.field14,renderer.field8.fieldc],[448,1920,1920,448]);
 assert.equal(renderer.field8.field1c%3,0);assert.equal(renderer.fieldc.field1c%3,0);
 assert.equal(world.global663500.fieldc,448);
 // The previous complete backdrop stays intact while the new centre and wings load.
 const night={},oldBackground=world.wideRoomBackground();
 world.rememberRoomBitmap(night,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoomn.bmp\0'),'Area/Family Room.env');
 const nightSurface=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(nightSurface,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 heap.bytes(nightSurface.field94).set([1,2,3]);world.selectRoomBitmap(night,nightSurface);
 assert.equal(world.wideRoomBackground(),oldBackground);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.deepEqual([...heap.bytes(oldBackground.field94).slice((312*1920+448)*3,(312*1920+448)*3+3)],[0,0,0]);
 art.set([12,13,14,255],1079*1920*4);
 art.set([25,26,27,255],(768*1920+448)*4);
 art.set([51,52,53,255],(767*1920+448)*4);
 renderer.flag10=0;
 assert.equal(wide.install('familyroomn',art),false);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.equal(wide.install('familyroomn',art,undefined,stockWindowPixels),true);
 assert.deepEqual(entrance(),[1548,1549]);
 assert.equal(world.holdWideRoomFrame(),false);
 world.wideRoomFrameComposed();
 assert.deepEqual(notices.at(-1),['familyroomn',2,false,true]);
 assert.deepEqual([...heap.bytes(oldBackground.field94).slice(0,3)],[14,13,12]);
 const native=heap.bytes(oldBackground.field94);
 const color=(x,y)=>[...native.slice(((1079-y)*1920+x)*3,((1079-y)*1920+x)*3+3)];
 assert.deepEqual(color(448,767),[1,2,3]);
 assert.deepEqual(color(448,768),[27,26,25]);
 assert.equal(canvas.height,1080);assert.equal(renderer.field8.field18,1080);
 assert.equal(renderer.flag10,1);
 assert.deepEqual(changes,[true]);
 world.leaveWideRoom();
 assert.deepEqual(entrance(),[1100,1101]);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.deepEqual(notices.at(-1),[null,3,true]);
 world.enteringWideRoom({field0:{module:{container:'Area/Family Room.env'}}});
 assert.deepEqual(world.wideWeatherClassicSize(),{width:900,height:700});
 world.selectRoomBitmap(night,nightSurface);
 assert.equal(wide.install('familyroomn',null,2),false);
 assert.equal(wide.install(null,null,3),false);
 assert.equal(wide.install('familyroomn',art,2),false);
 assert.deepEqual(entrance(),[1100,1101]);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.equal(world.wideRoomBackground(),oldBackground);
 assert.deepEqual(changes,[true]);
 assert.equal(wide.install('familyroomn',art,4,stockWindowPixels),true);
 assert.deepEqual(entrance(),[1548,1549]);
 world.leaveWideRoom();
 assert.deepEqual(entrance(),[1100,1101]);
 world.enteringWideRoom({field0:{}});
 assert.equal(world.wideRoomActive(),false);assert.equal(world.wideRoomBackground(),null);
 assert.equal(world.wideWeatherClassicSize(),null);
 assert.deepEqual([shell.field2bc,canvas.width,renderer.field8.field14,world.global663500.fieldc],[0,1024,1024,0]);
 assert.deepEqual(changes,[true,false]);
 world.restoredFamilyRoom=true;
 world.global66a820={};
 world.readNativeAreaHelpOption=(_registry,_key,out)=>{out[0]=3;};
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 world.selectRoomBitmap(bitmap,nightSurface);
 const fixture=new Uint8Array(409*264*2*4);
 fixture.set([30,40,50,255],151*4);
 fixture.set([60,70,80,255],409*264*4);
 fixture.set([90,100,110,255],(409*264+151)*4);
 world.global66a820.fieldc70={execution:{flag3c60:0}};
 assert.equal(wide.install('p4-familyroomn',art,undefined,fixture),true);
 const relit=heap.bytes(world.wideRoomBackground().field94),middle=(312*1920+448)*3;
 assert.deepEqual([...relit.slice(middle,middle+3)],[53,52,51]);
 const initial=1079*1920+1303,pixel=x=>[...relit.subarray((initial+x)*3,(initial+x)*3+3)];
 assert.deepEqual(pixel(151),[50,40,30]);assert.deepEqual(pixel(0),[0,0,0]);
 world.global66a820.fieldc70.execution.flag3c60=1;world.refreshWideFamilyWindow();
 assert.deepEqual(pixel(0),[80,70,60]);assert.deepEqual(pixel(151),[110,100,90]);
 world.global66a820.fieldc70.execution.flag3c60=0;world.refreshWideFamilyWindow();
 assert.deepEqual(pixel(0),[0,0,0]);assert.deepEqual(pixel(151),[50,40,30]);
 shell.field4fc=0;
 world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(world.holdWideRoomFrame(),true);
 assert.deepEqual([...relit.slice(middle,middle+3)],[53,52,51]);
 assert.equal(wide.install('p4-familyroom',art,undefined,fixture),true);
 assert.deepEqual([...relit.slice(middle,middle+3)],[1,2,3]);
 wide.install(null,null);
 assert.equal(world.wideRoomActive(),false);
 // The stock cabinet may be created after its backdrop. Its identity is resolved on first draw.
 const kitchen={},cabinet=world.allocateNativePetConstruction(0x3cd4);
 world.restoredFamilyRoom=false;world.global66a820={fieldc6c:null};
 world.rememberRoomBitmap(kitchen,new TextEncoder().encode('\\Art\\Sprites\\Area\\Kitchen\\Kitchen.bmp\0'),'Area/Kitchen.env');
 world.selectRoomBitmap(kitchen,source);
 assert.equal(wide.install('kitchen',art),false);
 assert.equal(wide.install('kitchen',art,undefined,new Uint8Array(261*366*4)),true);
 assert.equal(world.wideKitchenDoorFor(cabinet),null);
 world.global66a820.fieldc6c=cabinet;
 assert.equal(world.wideKitchenDoorFor(cabinet).left,25);
 assert.equal(world.wideKitchenDoorFor(world.allocateNativePetConstruction(16)),null);
 wide.end();
 assert.equal(world.wideKitchenDoorFor(cabinet),null);
 // The restored Kitchen's open fridge has its own size and reach in both lighting states.
 // Its night picture lights the knob and window sprites, which reads the game palette.
 world.getNativeBitmapDibPalette=()=>new Uint8Array(1024);
 world.restoredRoomSet={Kitchen:{}};
 world.rememberRoomBitmap(kitchen,new TextEncoder().encode('\\Art\\Sprites\\Area\\Kitchen\\Kitchen.bmp\0'),'Area/Kitchen.env');
 world.selectRoomBitmap(kitchen,source);
 assert.equal(wide.install('p4-kitchenn',art,undefined,new Uint8Array(261*366*4)),false);
 assert.equal(wide.install('p4-kitchenn',art,undefined,new Uint8Array(236*397*4)),true);
 assert.equal(world.wideKitchenDoorFor(cabinet).left,14);
 shell.field4fc=0;world.updateRestoredWideRoomLighting(world.global66a820);
 assert.equal(wide.install('p4-kitchen',art,undefined,new Uint8Array(236*397*4)),true);
 assert.equal(world.wideKitchenDoorFor(cabinet).left,14);
 wide.end();
 assert.equal(world.wideKitchenDoorFor(cabinet),null);

 // The restored building sprite contains an opaque rectangle of sky. Its separate
 // door and lock match the complete painting in daylight as well as other lighting.
 world.restoredRoomSet={'Adoption Center':{}};
 const adoptionBitmap={},door={},building={execution:{field3d1c:door}};
 const adoptionRegions=heap.hostServices.allocateNativePetConstruction(31*52),adoptionRows=heap.hostServices.allocateNativePetConstruction(16),adoptionWeights=heap.hostServices.allocateNativePetConstruction(4);
 const regionBytes=heap.bytes(adoptionRegions),regionData=new DataView(regionBytes.buffer,regionBytes.byteOffset,regionBytes.length);
 const rowBytes=heap.bytes(adoptionRows),rowData=new DataView(rowBytes.buffer,rowBytes.byteOffset,rowBytes.length);
 [0,320,1024,768].forEach((value,index)=>rowData.setInt32(index*4,value,true));
 heap.writePointer(adoptionRegions,2*52,adoptionRows);heap.writePointer(adoptionRegions,2*52+12,adoptionWeights);
 for(const [offset,value] of [[4,1],[8,1],[16,1],[20,1],[28,0],[32,320],[36,1024],[40,768]])regionData.setInt32(2*52+offset,value,true);
 const classicRegions=regionBytes.slice();
 const adoptionArea={field668:adoptionRegions,field66c:31};world.global66a820=adoptionArea;
 world.global66aacc=building;
 world.rememberRoomBitmap(adoptionBitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\AdoptionCenter\\AdoptionCenter.bmp\0'),'Area/Adoption Center.env');
 world.selectRoomBitmap(adoptionBitmap,source);
 const descriptor=new Uint8Array(24),d=new DataView(descriptor.buffer);
 d.setUint16(8,1,true);d.setUint16(10,1,true);d.setUint32(20,1,true);
 const entry={field14:0,field1c:1,field18:descriptor,field8:Uint8Array.of(6,0,0,0,1,0)};
 const film={fieldc:1,field148:{field84:[entry],field88:1}};
 for(const [key,tint] of [['p4-adoptioncentern',24],['p4-adoptioncenterr',90]]){
  art.set([tint,32,16,255],448*4);
  assert.equal(wide.install(key,art),true);
  assert.notEqual(heap.readPointer(adoptionRegions,2*52),adoptionRows,'a successful restored install publishes expanded native regions');
  assert.equal(regionData.getInt32(2*52+28,true),-448);assert.equal(regionData.getInt32(2*52+40,true),1080);
  assert.equal(world.wideAdoptionFacadeActive(),true);
  assert.equal(world.shadeWideRoomFixture(building,film,0),film);
  {
   const shaded=world.shadeWideRoomFixture(door,film,0);
   assert.deepEqual([...shaded.field148.field84[0].field8.slice(-3)],[16,32,tint]);
  }
  assert.equal(world.shadeWideRoomFixture({},film,0),film);
  shell.field4fc=0;
  world.global66a820.field9b8=heap.registerStaticStorage(new Uint8Array(16));
  heap.bytes(world.global66a820.field9b8)[12]=Number(key.endsWith('n'));
  world.updateRestoredWideRoomLighting(world.global66a820);
 }
 assert.equal(wide.install('p4-adoptioncenter',art),true);
 assert.equal(world.wideAdoptionFacadeActive(),true);
 assert.equal(world.shadeWideRoomFixture(building,film,0),film);
 {
  const shaded=world.shadeWideRoomFixture(door,film,0);
  assert.deepEqual([...shaded.field148.field84[0].field8.slice(-3)],[16,32,90]);
 }
 assert.equal(world.shadeWideRoomFixture({},film,0),film);
 const enlargedRows=heap.readPointer(adoptionRegions,2*52);
 assert.equal(wide.install('p4-adoptioncenter',art,-1),false);
 assert.ok(heap.readPointer(adoptionRegions,2*52)===enlargedRows,'stale artwork cannot replace live regions');
 assert.equal(wide.install('p4-adoptioncenter',art),true);
 assert.ok(heap.readPointer(adoptionRegions,2*52)===enlargedRows,'lighting installs do not expand twice');
 world.leaveWideRoom();
 assert.deepEqual(regionBytes,classicRegions,'travel restores regions while the old wide backdrop remains');
 assert.equal(world.wideRoomActive(),true);
 world.selectRoomBitmap(adoptionBitmap,source);
 assert.equal(wide.install(notices.at(-1)[0],art),true);
 assert.notEqual(heap.readPointer(adoptionRegions,2*52),adoptionRows);
 wide.end();
 assert.deepEqual(regionBytes,classicRegions,'Classic restores the exact original region record');
 assert.equal(world.wideAdoptionFacadeActive(),false);
 assert.equal(world.shadeWideRoomFixture(building,film,0),film);
 // Confirmed native Close retires the window before the wide-room owner.
 // Its display surfaces stay owned by the subsequent native cleanup.
 assert.equal(wide.install(notices.at(-1)[0],art),true);
 const front=renderer.field8,back=renderer.fieldc,displayChanges=changes.length;
 const beforeDispose=heap.diagnostics().heapAllocations;
 windowAlive=false;
 world.initializeNativeScreenSurface464790=()=>assert.fail('Close cannot rebuild a retired display');
 wide.dispose();
 assert.equal(world.wideRoomActive(),false);
 assert.deepEqual(regionBytes,classicRegions,'Close restores region storage before native cleanup');
 assert.equal(changes.length,displayChanges,'Close does not resize the retired window');
 assert.equal(renderer.field8,front);assert.equal(renderer.fieldc,back);
 assert.ok(heap.diagnostics().heapAllocations<beforeDispose,'the wide backdrop and region allocations are released');
 assert.deepEqual([canvas.width,canvas.height],[1024,768]);
 const disposed=heap.diagnostics();wide.dispose();assert.deepEqual(heap.diagnostics(),disposed);
});

test('restored backdrops retain their edition across live switches, including renamed rooms',()=>{
 const world={},frames=[],wide=createNativeWideRoom({world,notify:key=>frames.push(key),offered:wideRoomArtBase});
 const {rememberRoomBitmap,selectRoomBitmap}=wide.hostServices;
 const source={field14:1024,field18:768},path=new TextEncoder().encode('\\Art\\Sprites\\Area\\Circus\\Circus.bmp\0');
 const original={},restored={};
 rememberRoomBitmap(original,path,'Area/Circus.env');
 world.restoredRoomSet={'Gypsy Circus':{}};
 rememberRoomBitmap(restored,path,'Area/Circus.env');
 world.restoredRoomSet=null;
 selectRoomBitmap(original,source);
 selectRoomBitmap(restored,source);
 assert.deepEqual(frames,['circus','p4-circus']);
 selectRoomBitmap(original,source);
 assert.equal(frames.at(-1),'circus');
 const family={};
 world.restoredFamilyRoom=true;
 rememberRoomBitmap(family,new TextEncoder().encode('\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom.bmp\0'),'Area/Family Room.env');
 selectRoomBitmap(family,source);
 assert.equal(frames.at(-1),'p4-familyroom');
 const travel={};
 world.restoredRoomSet={'South Seas IslandTrn':{}};
 rememberRoomBitmap(travel,new TextEncoder().encode('\\Art\\Sprites\\Area\\SouthSeasTrn\\SouthSeasTrn.bmp\0'),'Area/South Seas IslandTrn.env');
 selectRoomBitmap(travel,source);
 assert.equal(frames.at(-1),'p4-southseastrn');


});

test('by default a stock room stays classic and its restored counterpart opens the wider view',()=>{
 const world={},frames=[],wide=createNativeWideRoom({world,notify:key=>frames.push(key)});
 const {rememberRoomBitmap,selectRoomBitmap}=wide.hostServices;
 const source={field14:1024,field18:768},path=new TextEncoder().encode('\\Art\\Sprites\\Area\\Kitchen\\Kitchen.bmp\0');
 const stock={},restored={};
 rememberRoomBitmap(stock,path,'Area/Kitchen.env');
 world.restoredRoomSet={Kitchen:{}};
 rememberRoomBitmap(restored,path,'Area/Kitchen.env');
 selectRoomBitmap(stock,source);
 assert.deepEqual(frames,[null]);
 // The stock room's own artwork is refused, so the classic room stays.
 assert.equal(wide.install('kitchen',new Uint8Array(1920*1080*4),undefined,new Uint8Array(261*366*4)),false);
 assert.equal(wide.hostServices.wideRoomActive(),false);
 selectRoomBitmap(restored,source);
 assert.equal(frames.at(-1),'p4-kitchen');
 selectRoomBitmap(stock,source);
 assert.equal(frames.at(-1),null);
});
