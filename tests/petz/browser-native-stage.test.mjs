import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserNativeStage,NATIVE_ROOM_STAGE} from '../../web/petz/browser-native-stage.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createNativeShellTimer} from '../../web/petz/native-shell-timer.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {registerNativeExeFamilyRoomToy} from '../../web/petz/native-family-room-toy-construction.js';
import {nativePictureFrameTables,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from '../../web/petz/native-alpo-construction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';

// The logical desktop's size in every mode (docs interface/page-and-windows.md#the-stage): Desktop mode, the
// showcase and the Playpen through one service.
const METRICS=['field288','field28c','field290','field294','field29c','field2a0','field2a4','field2a8'];
const ROOM={left:0,top:0,right:1024,bottom:768};
// live: the game's windows (IsWindow), the main window 7 among them; gone: what the service said it found no window for.
function fixture(page={left:0,top:0,right:1280,bottom:746}){
 const events=[],gone=[],live=new Set([7]),shell={field288:0,field28c:0,field290:1024,field294:768,field29c:0,field2a0:0,field2a4:1024,field2a8:768,field540:7,flag2a:0};
 const world={getShlGlobals:()=>shell,isWindow:hwnd=>live.has(hwnd),global668e30:{renderer:true},initializeNativeRendererSurfaces48dd40:(...args)=>events.push(['surfaces',...args])};
 const canvas={width:1024,height:768},f={events,gone,live,shell,world,canvas,page};
 const windows={setDesktopBounds:(hwnd,bounds)=>events.push(['borderless',hwnd,bounds]),setWideRoom:(hwnd,active)=>events.push(['wide',hwnd,active])};
 const placement={setDesktopBounds:(hwnd,bounds)=>events.push(['window',hwnd,bounds,world.nativePlaypenResize===true,world.nativePlaypenLeave===true])};
 const readViewport=mode=>{events.push(['read',mode]);return mode==='room'?f.room??null:mode==='playpen'||mode==='trial'?f.page:mode==='monitor'?{left:0,top:0,right:1920,bottom:1080}:mode==='showcase'?{left:0,top:0,right:1280,bottom:720}:{left:0,top:0,right:0,bottom:0};};
 f.stage=createBrowserNativeStage({world,canvas,windows,placement,readViewport,roomViewport:()=>ROOM,onStage:value=>events.push(['stage',value]),onWindowGone:when=>gone.push(when)});
 f.metrics=()=>METRICS.map(key=>shell[key]);
 return f;
}
test('entering the Playpen applies the stage the page asks for at once: the work area and the window are the stage, the screen no smaller than 1024 by 768',()=>{
 const f=fixture({left:0,top:0,right:800,bottom:626});
 f.stage.setPlaypen(true);
 // An 800 by 600 page: the logical desktop is 800 by 626 (the page crops the 26 rows above the menu bar).
 assert.deepEqual(f.events,[['read','playpen'],['window',7,{left:0,top:0,right:800,bottom:626},true,false],['stage',{mode:'playpen',width:800,height:626}]]);
 assert.deepEqual(f.metrics(),[0,0,1024,768,0,0,800,626],'the screen keeps the room size: Petz 5 makes its screen draw port for no smaller one');
 assert.deepEqual([f.canvas.width,f.canvas.height],[NATIVE_ROOM_STAGE.width,NATIVE_ROOM_STAGE.height]);
 assert.deepEqual(f.stage.viewport(),{left:0,top:0,right:800,bottom:626},'SPI_GETWORKAREA answers the stage');
 assert.equal(f.world.nativePlaypenResize,false,'the pull-back holds toys and pets to the client during the resize only');
 // Leaving puts the room back at once, before the next room is entered: the window's placement from before the Playpen,
 // with the Playpen's own sprites left where they are by that WM_SIZE (nativePlaypenLeave, during the restore only).
 f.events.length=0;f.stage.setPlaypen(false);
 assert.deepEqual(f.events,[['window',7,null,false,true],['stage',{mode:'room'}]]);assert.equal(f.world.nativePlaypenLeave,false);
 assert.deepEqual([f.metrics(),f.canvas.width,f.canvas.height,f.stage.viewport()],[[0,0,1024,768,0,0,1024,768],1024,768,ROOM]);
 // In a room the page's notices change nothing.
 f.events.length=0;f.stage.changed();assert.equal(f.stage.apply(),false);f.stage.setPlaypen(false);assert.deepEqual(f.events,[]);
});
test('the hidden Test Pen follows the page and restores the original Playpen or room and its draw ports',()=>{
 for(const mode of ['room','wide','playpen']){
  const f=fixture(),{world,shell,stage,canvas,events}=f;
  if(mode==='playpen')stage.setPlaypen(true);
  const wide=mode==='wide',x=wide?448:0;
  world.wideRoomActive=()=>wide&&!world.nativeAssetTrial;
  shell.field2ac={left:20,top:0,right:1000,bottom:645};
  shell.field2bc=x;shell.field2c0=0;
  world.global663500={fieldc:x,field10:0};
  const buffer={fieldc:x},screen={},renderer=world.global668e30;
  renderer.field8=buffer;renderer.fieldc=screen;
  world.initializeNativeRendererSurfaces48dd40=(r,buffered,active)=>{
   if(!world.nativeAssetTrial)return;
   assert.notEqual(r.field8,buffer);
   assert.notEqual(r.fieldc,screen);
   r.field8=buffered?{}:null;r.fieldc=active?{}:null;
  };
  const viewport=stage.viewport(),before={...shell.field2ac},size=f.metrics(),state=stage.snapshot();
  events.length=0;
  const restore=stage.openTrial();
  assert.deepEqual(stage.viewport(),f.page);
  assert.deepEqual(events[0],['read','trial']);
  assert.deepEqual(events.at(-1),['stage',{mode:'trial',width:1280,height:746}]);
  assert.equal(world.nativeAssetTrial,true);
  assert.equal(world.nativePlaypenResize,true);
  assert.equal(shell.field2bc,0);
  assert.equal(world.global663500.fieldc,0);
  const first=renderer.field8;
  f.page={left:0,top:0,right:1500,bottom:960};
  stage.changed();assert.equal(stage.apply(),true);
  assert.deepEqual([canvas.width,canvas.height],[1500,960]);
  assert.notEqual(renderer.field8,first);
  assert.equal(world.nativePlaypenResize,true);
  assert.deepEqual(events.at(-1),['stage',{mode:'trial',width:1500,height:960}]);
  shell.field2ac.right=1496;
  restore();
  assert.equal(world.nativeAssetTrial,false);
  assert.equal(stage.snapshot().mode,state.mode);
  assert.deepEqual(events.at(-1),['stage',{mode:state.mode,...state.stage}]);
  assert.deepEqual(stage.viewport(),viewport);
  assert.deepEqual(f.metrics(),size);
  assert.deepEqual(shell.field2ac,before);
  assert.equal(shell.field2bc,x);
  assert.equal(world.global663500.fieldc,x);
  assert.equal(renderer.field8,buffer);assert.equal(renderer.fieldc,screen);
  if(wide)assert.deepEqual(events.at(-2),['wide',7,true]);
  if(mode==='playpen'){
   stage.setPlaypen(false);
   assert.deepEqual(stage.viewport(),ROOM);
   assert.deepEqual([canvas.width,canvas.height],[1024,768]);
  }
 }
});

test('a page larger than the room grows the screen, and the resizes asked for between two updates are applied once, at the next one',()=>{
 const f=fixture();
 f.stage.setPlaypen(true);
 assert.deepEqual(f.metrics(),[0,0,1280,768,0,0,1280,746]);assert.deepEqual([f.canvas.width,f.canvas.height],[1280,768]);
 assert.deepEqual(f.events.filter(e=>e[0]==='surfaces'),[['surfaces',f.world.global668e30,true,true]],'the stage surfaces follow the larger screen');
 f.events.length=0;
 // The page is dragged larger: three notices before the next update, the page asked only when the update applies them.
 f.page={left:0,top:0,right:1920,bottom:1106};
 for(let i=0;i<3;i++)f.stage.changed();
 assert.deepEqual(f.events,[]);
 assert.equal(f.stage.apply(),true);
 assert.deepEqual(f.events,[['read','playpen'],['window',7,{left:0,top:0,right:1920,bottom:1106},true,false],['surfaces',f.world.global668e30,true,true],['stage',{mode:'playpen',width:1920,height:1106}]]);
 assert.deepEqual(f.metrics(),[0,0,1920,1106,0,0,1920,1106]);
 // Nothing asked, or the same size asked again: nothing to apply.
 f.events.length=0;assert.equal(f.stage.apply(),false);assert.deepEqual(f.events,[]);
 f.stage.changed();assert.equal(f.stage.apply(),false);assert.deepEqual(f.events,[['read','playpen']]);
 // Smaller again: below 1024 by 768 the screen is the room's once more.
 f.events.length=0;f.page={left:0,top:0,right:560,bottom:440};f.stage.changed();f.stage.apply();
 assert.deepEqual(f.metrics(),[0,0,1024,768,0,0,560,440]);
 assert.deepEqual(f.events.map(e=>e[0]),['read','window','surfaces','stage']);
 f.events.length=0;f.stage.setPlaypen(false);
 assert.deepEqual(f.events.map(e=>e[0]),['window','stage'],'the room size was the screen already: no new surfaces');
 assert.deepEqual(f.stage.snapshot(),{mode:'room',pending:false,stage:null});
});
test('Desktop mode and the showcase keep their whole-desktop size, taken once, with the borderless window',()=>{
 const f=fixture();
 f.stage.setDesktop(true,'monitor');
 assert.deepEqual(f.events,[['read','monitor'],['borderless',7,{left:0,top:0,right:1920,bottom:1080}]]);
 assert.deepEqual([f.metrics(),f.canvas.width,f.canvas.height],[[0,0,1920,1080,0,0,1920,1080],1920,1080]);
 f.events.length=0;f.stage.setDesktop(true,'monitor');f.stage.changed();assert.equal(f.stage.apply(),false);assert.deepEqual(f.events,[]);
 f.stage.setDesktop(false);
 assert.deepEqual(f.events,[['borderless',7,null]]);assert.deepEqual([f.metrics(),f.stage.viewport()],[[0,0,1024,768,0,0,1024,768],ROOM]);
 f.events.length=0;f.stage.setDesktop(true,'showcase');assert.deepEqual(f.events[0],['read','showcase']);f.stage.setDesktop(false,'showcase');
 assert.throws(()=>fixture().stage.setDesktop(true,'other'),/positive monitor size/);
});
// A room's game window: the "DownloadArea's AreaRect" a first start makes, the room's largest window placed at the work
// area's corner (DownloadArea's init and 4aeb10: each side at most the work area), 1024 by 768 with a 1020 by 718 client.
// Its placement is a normal window's (showCmd 1), as MoveMyWindow (4b0bb0) gives it.
function roomWindow(){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserWindowPlatform(memory),sizes=[],places=[];
 const element={style:{},setAttribute(){}},f={platform,element,sizes,places,viewport:{...ROOM}};
 platform.bindWindow(5,{element,rect:{...ROOM},viewport:()=>f.viewport,repaint(){},resized:(kind,width,height)=>sizes.push([kind,width,height]),positionChanged:pos=>places.push(pos),clientInsets:()=>({left:2,top:48,right:2,bottom:2})});
 platform.hostServices.showWindow(5,1);
 // What the page shows of the window, its client (GetClientRect) and its placement (GetWindowPlacement).
 f.read=()=>{const client={},placement=memory.registerStaticStorage(new Uint8Array(44));new DataView(placement.buffer,placement.byteOffset,44).setUint32(0,44,true);
  platform.hostServices.getClientRect(5,client);platform.hostServices.getWindowPlacement(5,placement);
  const words=new Int32Array(placement.buffer.slice(placement.byteOffset,placement.byteOffset+44));
  return{style:[element.style.left,element.style.top,element.style.width,element.style.height,element.style.display],client:[client.right,client.bottom],showCmd:words[2],normal:[...words.slice(7,11)]};};
 return f;
}
test('the Playpen window keeps its border, caption and menu bar: its client, which WM_SIZE gives the game, is the stage less them',()=>{
 const f=roomWindow(),room=f.read();
 assert.deepEqual(room,{style:['0px','0px','1024px','768px',''],client:[1020,718],showCmd:1,normal:[0,0,1024,768]});
 f.sizes.length=0;f.places.length=0;
 f.viewport={left:0,top:0,right:1280,bottom:746};f.platform.setDesktopBounds(5,f.viewport);
 assert.deepEqual(f.sizes,[[0,1276,696]]);assert.deepEqual([f.element.style.width,f.element.style.height,f.element.style.left],['1280px','746px','0px']);
 assert.deepEqual(f.places.map(p=>[p.x,p.y,p.cx,p.cy]),[[0,0,1280,746]]);
 assert.deepEqual(f.read().normal,[0,0,1024,768],'GetWindowPlacement keeps the room\'s placement meanwhile');
 // Leaving: the room's window comes back exactly, with its 1020 by 718 client and its placement.
 f.platform.setDesktopBounds(5,null);
 assert.deepEqual(f.sizes.at(-1),[0,1020,718]);assert.deepEqual(f.read(),room);
});
test('leaving the Playpen before Desktop mode leaves Desktop mode a room to start from and to come back to',()=>{
 const f=fixture();
 f.stage.setPlaypen(true);f.stage.setPlaypen(false);f.events.length=0;
 f.stage.setDesktop(true,'monitor');
 assert.deepEqual(f.events,[['read','monitor'],['borderless',7,{left:0,top:0,right:1920,bottom:1080}]]);
 f.stage.setDesktop(false);
 assert.deepEqual([f.metrics(),f.canvas.width,f.canvas.height,f.stage.viewport()],[[0,0,1024,768,0,0,1024,768],1024,768,ROOM]);
 // And the Playpen after Desktop mode starts from the room as well.
 f.events.length=0;f.stage.setPlaypen(true);assert.deepEqual(f.metrics(),[0,0,1280,768,0,0,1280,746]);
 f.stage.setPlaypen(false);assert.deepEqual([f.metrics(),f.canvas.width,f.canvas.height],[[0,0,1024,768,0,0,1024,768],1024,768]);
});
// A Close in the Playpen: Yes destroys the main window (native-application-close.js), and the world is taken down after
// it (native-application-cleanup.js), so the Playpen's exit comes when Shell +540 is no window any more.
test('leaving the Playpen at a Close, after the game window is gone, touches no window and puts the sizes back',()=>{
 const f=fixture();f.stage.setPlaypen(true);f.events.length=0;
 f.live.delete(7);f.stage.setPlaypen(false);
 assert.deepEqual(f.events,[['surfaces',f.world.global668e30,true,true],['stage',{mode:'room'}]]);
 assert.deepEqual([f.metrics(),f.canvas.width,f.canvas.height,f.stage.viewport(),f.gone],[[0,0,1024,768,0,0,1024,768],1024,768,ROOM,[]]);
 // Desktop mode's exit at a Close is the same.
 const d=fixture();d.stage.setDesktop(true,'monitor');d.events.length=0;d.live.delete(7);d.stage.setDesktop(false);
 assert.deepEqual([d.events,d.metrics()],[[],[0,0,1024,768,0,0,1024,768]]);
});
test('a stage asked for while the game window is gone applies nothing; the next ask goes to the window there then, across a screen change',()=>{
 const f=fixture();f.stage.setPlaypen(true);f.events.length=0;
 f.live.delete(7);f.page={left:0,top:0,right:800,bottom:626};f.stage.changed();
 assert.equal(f.stage.apply(),false);assert.deepEqual([f.events,f.gone],[[],['apply']]);
 assert.deepEqual(f.metrics(),[0,0,1280,768,0,0,1280,746],'nothing is applied');
 // A window made again (a new handle in +540): the ask is read when it is applied and goes to that window, with the
 // screen back to 1024 by 768 and new stage surfaces.
 f.shell.field540=8;f.live.add(8);f.stage.changed();assert.equal(f.stage.apply(),true);
 assert.deepEqual(f.events,[['read','playpen'],['window',8,{left:0,top:0,right:800,bottom:626},true,false],['surfaces',f.world.global668e30,true,true],['stage',{mode:'playpen',width:800,height:626}]]);
 assert.deepEqual(f.metrics(),[0,0,1024,768,0,0,800,626]);
 // The same size for another window than the one it was applied to still goes to that window.
 f.events.length=0;f.shell.field540=9;f.live.add(9);f.stage.changed();assert.equal(f.stage.apply(),true);
 assert.deepEqual(f.events.map(e=>e.slice(0,3)),[['read','playpen'],['window',9,{left:0,top:0,right:800,bottom:626}],['stage',{mode:'playpen',width:800,height:626}]]);
});
test('with the real window platform: a resize across the screen change, a window destroyed and one made again, and a Close',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),placement=createBrowserWindowPlatform(memory),elements=new Map();
 const shell={field288:0,field28c:0,field290:1024,field294:768,field29c:0,field2a0:0,field2a4:1024,field2a8:768,field540:null,flag2a:0};
 let page={left:0,top:0,right:1280,bottom:746},rebuilt=0;
 const world={getShlGlobals:()=>shell,isWindow:hwnd=>elements.has(hwnd),global668e30:{},initializeNativeRendererSurfaces48dd40:()=>rebuilt++};
 const stage=createBrowserNativeStage({world,canvas:{width:1024,height:768},windows:null,placement,readViewport:()=>page,roomViewport:()=>ROOM});
 const make=hwnd=>{const element={style:{},setAttribute(){}};elements.set(hwnd,element);placement.bindWindow(hwnd,{element,rect:{...ROOM},viewport:()=>stage.viewport(),repaint(){},clientInsets:()=>({left:2,top:48,right:2,bottom:2})});shell.field540=hwnd;};
 const destroy=hwnd=>{placement.unbindWindow(hwnd);elements.delete(hwnd);};
 const size=hwnd=>[elements.get(hwnd).style.width,elements.get(hwnd).style.height];
 make('first');stage.setPlaypen(true);assert.deepEqual([size('first'),rebuilt],[['1280px','746px'],1]);
 // 800 by 600: the screen goes back to 1024 by 768 and the surfaces are made again; the window follows.
 page={left:0,top:0,right:800,bottom:626};stage.changed();stage.apply();assert.deepEqual([size('first'),rebuilt],[['800px','626px'],2]);
 // The window destroyed, then a stage asked for: no window is touched (the window platform has no such window).
 destroy('first');page={left:0,top:0,right:1280,bottom:746};stage.changed();assert.equal(stage.apply(),false);
 // A new window: the next ask goes to it, at the size asked then.
 make('second');stage.changed();assert.equal(stage.apply(),true);assert.deepEqual([size('second'),rebuilt],[['1280px','746px'],3]);
 // A Close: the window destroyed first, then the Playpen's exit.
 destroy('second');stage.setPlaypen(false);
 assert.deepEqual([shell.field290,shell.field294,shell.field2a4,shell.field2a8,rebuilt],[1024,768,1024,768,4]);
});
test('the shell timer applies what was asked before the update it starts (404310, then 402f30)',()=>{
 const order=[],options={field34:0,flag29:0,flag28:0},shell={flag29:0,flagb:0,flag3e6:0};
 const world={getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>options,applyNativeStage:()=>{order.push('stage');return false;},updateNativeApplication402f30:()=>order.push('update')};
 createNativeShellTimer(world).dispatch({flag11:0,field4:0,field24:0,field0:[]});
 assert.deepEqual(order,['stage','update']);
});
// A sprite's record for AlpoSprite::ClipToPlaypen 4a83a0 (as tests/petz/native-area-world-boundary.test.mjs builds it)
// in a room whose client the Playpen's stage has just made 796 by 576: a 32 by 32 toy (the AlpoSprite table), or a pet
// (the exe's Pet table, which the clip takes as it takes a breed's) of a given rectangle.
function clipped(table,{sprite=NATIVE_ALPO_CONSTRUCTION_VTABLES.root,resizing=false,roomResizing=false,leaving=false,cropped=false,physical=true,mounted=false,held=false,rect}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field2ac:{left:0,top:0,right:796,bottom:576}};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,global66ab54:null,nativePlaypenResize:resizing,nativeRoomResize:roomResizing,nativePlaypenLeave:leaving};
 world.nativeRoomViewportCropped=cropped;
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4),'area');area.field0=table;world.global66a820=area;
 const [left,top,right,bottom]=rect;
 const s={field0:sprite,field3b64:area,flag13c:0,flag137:0,flag3665:1,field3bb0:0,field3bb4:0,field3bb8:0,field3bbc:0,field140:left,field144:top,field148:right,field14c:bottom};
 Object.assign(s,{flag3669:Number(physical),field367c:mounted?{}:null,field3c38:held?{}:null});
 createNativeAlpoDrawPoint({execution:s},world).clip();
 return[s.field140,s.field144,s.field148,s.field14c];
}
const toyIn=(table,{left,top,...options})=>clipped(table,{...options,rect:[left,top,left+32,top+32]});
const petIn=(table,rect,options={})=>clipped(table,{...options,sprite:NATIVE_PET_CONSTRUCTION_VTABLES.root,rect});
test("a smaller Playpen pulls every toy back inside its client; ordinary play and every other room keep the world boundary 200 pixels around it",()=>{
 const P=NATIVE_PLAYPEN_AREA_TABLES.root;
 // A toy left near the old right and bottom edges (1200 by 700 before the stage shrank) comes back inside.
 assert.deepEqual(toyIn(P,{resizing:true,left:1100,top:650}),[764,544,796,576]);
 assert.deepEqual(toyIn(P,{resizing:true,left:-5000,top:-5000}),[0,0,32,32]);
 // Without the resize (a toy thrown or put there in play) the original's boundary stands: up to 200 pixels outside.
 assert.deepEqual(toyIn(P,{resizing:false,left:900,top:600}),[900,600,932,632]);
 assert.deepEqual(toyIn(P,{resizing:false,left:5000,top:5000}),[964,744,996,776]);
 // Another room is never clipped to its client.
 assert.deepEqual(toyIn(NATIVE_AREA_TABLES.root,{resizing:true,left:900,top:600}),[900,600,932,632]);
});
test("the WM_SIZE that gives the room its window back leaves the Playpen's toys where they are, for the next visit",()=>{
 const P=NATIVE_PLAYPEN_AREA_TABLES.root;
 // A toy at the far right of a large Playpen, outside the room's boundary, is kept where it was.
 assert.deepEqual(toyIn(P,{leaving:true,left:1800,top:1000}),[1800,1000,1832,1032]);
 // Without the flag the room's boundary would have moved it; another room's clip is not changed by the flag.
 assert.deepEqual(toyIn(P,{left:1800,top:1000}),[964,744,996,776]);
 assert.deepEqual(toyIn(NATIVE_AREA_TABLES.root,{leaving:true,left:1800,top:1000}),[964,744,996,776]);
});
// Two pets seen standing against the outside of a 796 by 576 client's lower right corner after a shrink, beside the toy
// the pull-back had put in that corner: their rectangles started at the client's right edge and ran below its bottom.
test('a pet in the Playpen comes wholly inside the client at the pull-back; its other clips keep the room\'s boundary, as every other room does',()=>{
 const P=NATIVE_PLAYPEN_AREA_TABLES.root,seen=[[796,516,925,660],[796,522,896,638]];
 // The pull-back of a shrink or an entry (world.nativePlaypenResize): each rectangle moves by its overflow on each
 // edge, the rule the clip has for every sprite, so the pet ends wholly inside, as a toy does.
 assert.deepEqual(seen.map(rect=>petIn(P,rect,{resizing:true})),[[667,432,796,576],[696,460,796,576]]);
 assert.deepEqual(petIn(P,[-5000,-5000,-4871,-4856],{resizing:true}),[0,0,129,144]);
 // An ordinary clip afterwards (the pet's own steps): the original's world boundary, 200 pixels around the client. A
 // pet beyond the edge but within it stays there, and one farther out comes back to the boundary only.
 assert.deepEqual(seen.map(rect=>petIn(P,rect)),seen);
 assert.deepEqual(petIn(P,[2000,300,2129,444]),[867,300,996,444]);
 assert.deepEqual(petIn(P,[-5000,-5000,-4871,-4856]),[-200,-200,-71,-56]);
 // At an edge and inside: not moved, with or without the pull-back.
 for(const resizing of [false,true])assert.deepEqual(petIn(P,[667,432,796,576],{resizing}),[667,432,796,576]);
 // Another room keeps the boundary for a pet, with or without the flag.
 for(const resizing of [false,true])assert.deepEqual(seen.map(rect=>petIn(NATIVE_AREA_TABLES.root,rect,{resizing})),seen);
 // A toy in the Playpen outside a resize keeps the boundary too (a thrown toy may cross an edge).
 assert.deepEqual(clipped(P,{rect:[796,516,925,660]}),[796,516,925,660]);
});
// Both runtimes: the page tells the game (main thread: the Application's stageChanged; worker: a command that the
// worker's table hands to its Application, as tests/petz/browser-native-application-host-lifetime.test.mjs does).
test('the worker runtime carries the page\'s notice to the game without waiting for it',async()=>{
 const source=readFileSync(new URL('../../web/petz/browser-native-application-host.js',import.meta.url),'utf8'),messages=[];let receive;
 const body=source.slice(source.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 class Worker{postMessage(message){messages.push(message);queueMicrotask(()=>receive({k:'result',i:message.i,v:true}));}terminate(){}}
 const bridge={buffer:{},roots:{},presenter:{setFrameRate(){},setGameSpeed(){}},endPoseWorker(){},dispose(){}};
 const connect=options=>{receive=options.onMessage;options.worker.onmessage=()=>{};return bridge;};
 const factory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker','browserPictureKeepSlots',body+';return createBrowserNativeApplicationWorker;')(()=>true,connect,undefined);
 const app=await factory({container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),onFailure:error=>{throw error;}});
 assert.equal(app.stageChanged(),undefined,'nothing waits for the answer');
 const sent=messages.at(-1);assert.deepEqual([sent.k,sent.name,sent.args],['command','stageChanged',[]]);
 const worker=readFileSync(new URL('../../web/petz/browser-native-application-worker.js',import.meta.url),'utf8');
 const handler=worker.slice(worker.indexOf('const commands='),worker.indexOf("self.addEventListener('error'"));
 let notices=0;const replies=[];
 const onmessage=new Function('application','post','const create=()=>{},bridge=null,self={},publishSnapshot=()=>{},failure=e=>({m:e.message});'+handler+';return self.onmessage;')({stageChanged(){notices++;}},message=>replies.push(message));
 await onmessage({data:sent});
 assert.equal(notices,1);
});

for(const wide of [false,true])test(`a cropped ${wide?'wide':'classic'} room updates physical bounds without resizing the drawing surfaces`,()=>{
 const f=fixture(),left=wide?-448:0,full={left,top:0,right:left+(wide?1920:1020),bottom:wide?1080:718};
 f.shell.field2ac={...full};f.world.wideRoomActive=()=>wide;
 f.world.global66a820={};f.world.global66a810={};const clips=[];
 f.world.finalizeNativeAreaScene4ce3a0=manager=>{assert.equal(manager,f.world.global66a810);assert.equal(f.world.nativeRoomResize,true);clips.push({...f.shell.field2ac});};
 f.room={left:110,top:0,right:910,bottom:500,wide};
 assert.deepEqual(f.stage.clientRectangle(full),{left:left+110,top:0,right:left+910,bottom:500});
 assert.equal(f.stage.apply(),true);assert.equal(clips.length,1);
 assert.equal(f.world.nativeRoomViewportCropped,true);
 assert.deepEqual(f.shell.field2ac,{left:left+110,top:0,right:left+910,bottom:500});
 assert.equal(f.world.nativeRoomResize,false);
 f.stage.changed();assert.equal(f.stage.apply(),false);assert.equal(clips.length,1);
 // Coalesce changes, including a menu becoming hidden, at the next simulation update.
 f.room.bottom=522;f.stage.changed();f.room.right=1000;f.stage.changed();
 assert.equal(f.shell.field2ac.bottom,500);assert.equal(f.stage.apply(),true);
 assert.deepEqual(f.shell.field2ac,{left:left+110,top:0,right:left+1000,bottom:522});
 f.room=null;f.stage.changed();assert.equal(f.stage.apply(),true);assert.deepEqual(f.shell.field2ac,full);
 assert.equal(f.world.nativeRoomViewportCropped,false);
 assert.deepEqual([f.canvas.width,f.canvas.height],[1024,768]);
 assert.equal(f.events.some(e=>e[0]==='surfaces'||e[0]==='window'),false);
 const count=clips.length;f.world.global66a820={};f.stage.clientRectangle(full);assert.equal(f.stage.apply(),true);assert.equal(clips.length,count+1,'a new room applies its own pull-back even with identical bounds');
});

test('a room resize pulls pets and toys inside the visible edges while ordinary clips keep their native margin',()=>{
 const table=NATIVE_AREA_TABLES.root,rect=[900,600,932,632];
 assert.deepEqual(clipped(table,{rect,roomResizing:true}),[764,544,796,576]);
 assert.deepEqual(petIn(table,[796,516,925,660],{roomResizing:true}),[667,432,796,576]);
 assert.deepEqual(clipped(table,{rect}),rect);
});

test('a room crop fits the widescreen activity regions to the visible bounds at the update that applies it',()=>{
 const f=fixture(),full={left:-448,top:0,right:1472,bottom:1080},fits=[];
 f.shell.field2ac={...full};f.world.wideRoomActive=()=>true;f.world.global66a820={};f.world.global66a810={};
 f.world.finalizeNativeAreaScene4ce3a0=()=>fits.push('pull-back');f.world.fitWideRoomRegions=()=>fits.push({...f.shell.field2ac});
 f.room={left:110,top:0,right:910,bottom:500,wide:true};f.stage.clientRectangle(full);assert.deepEqual(fits,[]);
 assert.equal(f.stage.apply(),true);assert.deepEqual(fits,[{left:-338,top:0,right:462,bottom:500},'pull-back']);
 f.room={left:0,top:0,right:1920,bottom:1080,wide:true};f.stage.changed();assert.equal(f.stage.apply(),true);
 assert.deepEqual(fits.slice(-2),[full,'pull-back']);
});

test('a pending crop waits through wide room travel instead of moving actors against stale artwork',()=>{
 const f=fixture();f.shell.field2ac={...ROOM};f.room={left:100,top:0,right:900,bottom:500,wide:false};
 let loading=true;f.world.holdWideRoomFrame=()=>loading;
 f.stage.clientRectangle(ROOM);assert.equal(f.stage.apply(),false);assert.equal(f.stage.snapshot().pending,true);
 loading=false;assert.equal(f.stage.apply(),true);assert.equal(f.shell.field2ac.left,100);
});

test('entering an uncropped Classic room leaves mounted clocks and frames in the widescreen wings',()=>{
 const clock={root:{},host:{},member:{}};
 registerNativeExeFamilyRoomToy(clock,'clock');
 const container='Toyz/Green Picture Frame.toy',frame=nativePictureFrameTables({container,...NATIVE_PICTURE_FRAME_MODULES[container]});
 for(const sprite of [clock.root,frame.root])for(const roomResizing of [false,true]){
  const rect=[1060,65,1154,159],options={sprite,rect,roomResizing,physical:false};
  assert.deepEqual(clipped(NATIVE_AREA_TABLES.root,options),rect);
  assert.notDeepEqual(clipped(NATIVE_AREA_TABLES.root,{...options,held:true}),rect);
  assert.notDeepEqual(clipped(NATIVE_AREA_TABLES.root,{...options,physical:true}),rect);
  assert.notDeepEqual(clipped(NATIVE_PLAYPEN_AREA_TABLES.root,{...options,resizing:true}),rect);
 }
});

test('cropped rooms keep wall decorations and supported items at their room coordinates across resize and later clips',()=>{
 const table=NATIVE_AREA_TABLES.root,rect=[1300,100,1332,132];
 for(const mount of [{physical:false},{mounted:true}])for(const roomResizing of [false,true]){
  assert.deepEqual(clipped(table,{rect,cropped:true,roomResizing,...mount}),rect);
  assert.notDeepEqual(clipped(table,{rect,cropped:true,roomResizing,held:true,...mount}),rect,'carried items still follow the live bounds');
 }
 assert.notDeepEqual(clipped(table,{rect,cropped:true,roomResizing:true}),rect,'loose toys still return to view');
});

test('the room crop preservation flag does not carry into Playpen or Desktop mode',()=>{
 for(const enter of [stage=>stage.setPlaypen(true),stage=>stage.setDesktop(true)]){
  const f=fixture();f.room={left:100,top:0,right:900,bottom:500,wide:false};
  f.stage.clientRectangle(ROOM);assert.equal(f.world.nativeRoomViewportCropped,true);
  enter(f.stage);assert.equal(f.world.nativeRoomViewportCropped,false);
 }
});
