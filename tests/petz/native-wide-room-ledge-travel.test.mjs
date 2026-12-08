import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWideRoom} from '../../web/petz/native-wide-room.js';
import {createNativeBackYardConstruction,nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {createNativeBackYardInitialization} from '../../web/petz/native-back-yard-initialization.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeActorRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoPhysics} from '../../web/petz/native-alpo-physics.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';

const rectangle=ledge=>[ledge.fieldc,ledge.field10,ledge.field14,ledge.field18];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),gdi=createBrowserSurfacePlatform(heap);
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell,{field298:24,field290:1024,field294:768,field2a4:1024,field2a8:768,field2b4:1024,field2b8:768});
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const world={...heap.hostServices,...gdi.hostServices,getShell:()=>shell,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell,
  global662cb0:info,global6626b4:gdi.createMemoryContext(),global6626b8:gdi.createMemoryContext(),global668e20:16,
  global663500:{},global66a820:null,restoredRoomSet:{'Back Yard':{}},nextRandom:()=>0,
  initializeNativeScreenSurface464790(){},getNativeAreaConstructionScratch:()=>new Uint8Array(52),
  getNativeBackYardInitializationStackBytes:(_area,n)=>new Uint8Array(n),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),readNativeAreaHelpOption:(_registry,_key,out)=>{out[0]=0;},getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
 const module={container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256};
 const area=createNativeBackYardConstruction(world).construct(world.allocateNativePetConstruction(0xd00),module);
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4);
 data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);heap.writePointer(map,0x18,columns);
 for(let i=0;i<128;i++)data(columns).setInt32(i*4,280,true);
 area.fieldc28=map;createNativeBackYardInitialization(world).configureRegions(area);
 const initialize=createNativeAdoptionAreaInitialization(world);
 const original=initialize.constructLedge(world.allocateNativePetConstruction(48),{field0:40,field4:147,field8:480,fieldc:152},1,1);
 original.field0=nativeBackYardTables(module).ledge;initialize.appendLedge(area,original);
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:1024,fieldc:768},24,0,1,0);
 const canvas={width:1024,height:768},notices=[],bitmap={},art=new Uint8Array(1920*1080*4);
 let enabled=true;
 const wide=createNativeWideRoom({world,heap,canvas,resizeWindow(){},notify:(...event)=>notices.push(event),enabled:()=>enabled});
 Object.assign(world,wide.hostServices);world.global66a820=area;
 world.rememberRoomBitmap(bitmap,new TextEncoder().encode('\\Art\\Sprites\\Area\\BackYard\\BackYard.bmp\0'),module.container);
 const select=()=>world.selectRoomBitmap(bitmap,source);
 const install=()=>{assert.equal(wide.install('p4-backyard',art,undefined,new Uint8Array(32*48*4)),true);world.wideRoomFrameComposed();};
 const added=()=>heap.readPointer(area.field658,4);
 function ball(ledge,x){
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Rubber Star Ball.toy');
  const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),'star',module);
  nativeActorRecordViews(heap,actor).pointers.add(0x367c);
  return mount(actor,ledge,x);
 }
 function mount(actor,ledge,x){
  const s=actor.execution;
  Object.assign(s,{field3b64:area,field140:x-8,field148:x+8,field144:ledge.field10-16,field14c:ledge.field18,
   field367c:ledge,field3680:ledge.fieldc,field3684:ledge.field10,field3688:ledge.field14,field368c:ledge.field18,
   field3c00:x-8,field3c04:ledge.field10-16,field3c08:x+8,field3c0c:ledge.field18,field3c10:2,flag3c14:0,flag3665:1});
  data(actor).setFloat64(0x3bd0,0,true);data(actor).setFloat64(0x3bd8,0.3,true);return actor;
 }
 function attach(actors){
  const raw=world.allocateNativePetConstruction(actors.length*4);
  actors.forEach((actor,i)=>heap.writePointer(raw,i*4,actor));
  world.freeNativePetConstruction(area.field110);area.field110=raw;area.field114=actors.length;area.field118=actors.length;
 }
 return {heap,world,shell,area,original,wide,source,canvas,notices,data,select,install,added,ball,mount,attach,setEnabled:value=>{enabled=value;}};
}

test('stage travel retains mounted toys and native ledges through interstitial rooms until Classic, edition restoration or disposal',()=>{
 const f=fixture(),{heap,world,area,original,wide}=f;
 const originalRegions=Uint8Array.from(heap.bytes(area.field668));
 const interstitial={field0:{module:{container:'Area/Unsupported Intro.env'}}};
 const detached=actor=>{
  const s=actor.execution;assert.equal(s.field367c,null);assert.equal(s.field3c10,0);assert.equal(s.flag3c14,1);
  assert.deepEqual([s.field3680,s.field3684,s.field3688,s.field368c],[0,0,0,0]);
  assert.equal(f.data(actor).getFloat64(0x3bd0,true),0);assert.equal(f.data(actor).getFloat64(0x3bd8,true),Math.PI/2);
 };
 let pair,added,addedOwner,before,retired;
 const free=world.freeNativePetConstruction;
 world.freeNativePetConstruction=raw=>{
  if(addedOwner&&!retired&&heap.owner(raw)===addedOwner){detached(pair[1]);retired=true;}
  free(raw);
 };
 function prepare(){
  world.global66a820=area;f.select();f.install();added=f.added();addedOwner=heap.owner(added);retired=false;
  if(pair){f.mount(pair[0],original,-350);f.mount(pair[1],added,1300);}
  else{pair=[f.ball(original,-350),f.ball(added,1300)];f.attach(pair);}
  before=pair.map(actor=>Uint8Array.from(heap.bytes(actor)));
 }
 function preserved(){
  assert.equal(area.field65c,2);assert.ok(f.added()===added);assert.equal(retired,false);
  assert.deepEqual(rectangle(original),[-448,147,480,152]);assert.deepEqual(rectangle(added),[984,120,1472,125]);
  assert.ok(pair[0].execution.field367c===original);assert.ok(pair[1].execution.field367c===added);
  pair.forEach((actor,i)=>assert.deepEqual(Uint8Array.from(heap.bytes(actor)),before[i]));
 }
 function leave(){
  world.leaveWideRoom();preserved();assert.deepEqual(Uint8Array.from(heap.bytes(area.field668)),originalRegions);
 }
 function enterInterstitial(){
  world.enteringWideRoom(interstitial);preserved();world.global66a820=interstitial;
  assert.equal(world.wideRoomActive(),false);assert.equal(f.canvas.width,1024);
  world.selectRoomBitmap({},f.source);wide.end(false);preserved();
 }
 function returnBeforeInstall(){
  world.global66a820=area;world.global66a138=1;world.enteringWideRoom(area);preserved();
  // Native entry clips before the asynchronous wide backdrop is installed.
  // This toy is beyond the Classic world's inflated left edge of -200.
  assert.equal(world.keepWideRoomLedgePosition(pair[0]),true);
  createNativeAlpoDrawPoint(pair[0],world).clip();preserved();
  f.select();world.global66a138=0;
  assert.equal(world.holdWideRoomFrame(),true);assert.equal(world.keepWideRoomLedgePosition(pair[1]),true);
  createNativeAlpoDrawPoint(pair[1],world).clip();preserved();
  const s=pair[1].execution;s.field3c38=pair[0];assert.equal(world.keepWideRoomLedgePosition(pair[1]),false);s.field3c38=null;
  s.field367c=null;assert.equal(world.keepWideRoomLedgePosition(pair[1]),false);s.field367c=added;
  f.install();preserved();assert.equal(world.keepWideRoomLedgePosition(pair[0]),false);
 }
 function cleaned(){
  assert.equal(retired,true);assert.equal(area.field65c,1);assert.deepEqual(rectangle(original),[40,147,480,152]);
  pair.forEach(detached);assert.deepEqual(Uint8Array.from(heap.bytes(area.field668)),originalRegions);
 }

 prepare();const allocations=heap.diagnostics();
 for(let trip=0;trip<3;trip++){
  leave();enterInterstitial();returnBeforeInstall();
  assert.deepEqual(heap.diagnostics(),allocations,'returning reuses both supports and does not accumulate native allocations');
 }
 // A direct supported-room transition also keeps the mounts before install.
 leave();world.global66a820=area;world.enteringWideRoom(area);preserved();f.select();preserved();f.install();preserved();
 leave();enterInterstitial();f.setEnabled(false);
 assert.equal(world.keepWideRoomLedgePosition(pair[0]),false);
 assert.equal(wide.install(null,null),false);cleaned();
 const classic=heap.diagnostics();wide.install(null,null);assert.deepEqual(heap.diagnostics(),classic);

 // The room-set owner uses this callback before moving shared toys to the other edition.
 f.setEnabled(true);prepare();leave();enterInterstitial();world.restoreWideRoomAreas();cleaned();
 const restored=heap.diagnostics();world.restoreWideRoomAreas();assert.deepEqual(heap.diagnostics(),restored);

 // A failed returning backdrop falls back to Classic in this same Area.
 prepare();leave();enterInterstitial();world.global66a820=area;f.select();
 assert.equal(wide.install('p4-backyard',null),false);cleaned();

 // Shutdown must release supports belonging to a room that is no longer active.
 prepare();leave();enterInterstitial();wide.dispose();cleaned();
 const disposed=heap.diagnostics();wide.dispose();assert.deepEqual(heap.diagnostics(),disposed);
 assert.equal(heap.stackDiagnostics().frames,0);
});

for(const cropped of [false,true])test(`${cropped?'a room crop':'pending wide artwork'} preserves offscreen mounted toys during native physics and ordinary Classic still recovers them`,()=>{
 const f=fixture(),{heap,world,area,original,wide}=f,alloc=n=>world.allocateNativePetConstruction(n);
 f.data(area.fieldc28).setInt32(0xc,96,true);heap.writePointer(area.fieldc28,8,alloc(128*96));
 world.global6658d0=alloc(0x3000);world.global66a338=null;world.global66ab54=null;
 world.getNativeAlpoPhysicsStackBytes=(_actor,n)=>new Uint8Array(n);
 world.getNativeAlpoPhysicsAreaStackBytes=(_area,n)=>new Uint8Array(n);
 f.select();f.install();const added=f.added(),pair=[f.ball(original,-350),f.ball(added,1300)];f.attach(pair);
 for(const actor of pair)Object.assign(actor.execution,{flag3664:0,field3c38:null,field3c48:null,flag3b9d:0});
 const draw=actor=>{const s=actor.execution;return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};};
 const mount=actor=>{const s=actor.execution;return[s.field367c,s.field3680,s.field3684,s.field3688,s.field368c,s.field3c10];};
 // Native motion, surface lookup, candidate collection and recovery execute.
 // The toy virtuals supply their draw/grab rectangles and fixed material properties.
 world.invokeNativeAlpoPhysicsVirtual=(actor,_table,slot,...args)=>{
  assert.ok(pair.includes(actor));const s=actor.execution;
  if(slot===0x28||slot===0x228)return draw(actor);
  if(slot===0x2c){[s.field140,s.field144,s.field148,s.field14c]=['field0','field4','field8','fieldc'].map(key=>args[0][key]);return;}
  if(slot===0x34){args[0].field0=Math.trunc((s.field140+s.field148)/2);args[0].field4=Math.trunc((s.field144+s.field14c)/2);return args[0];}
  if(slot===0x18c)return args[0]===21?50:0;
  if(slot===0x1b4||slot===0x1d4)return 0;
  if(slot===0x2a8)return;
  throw Error('Unexpected mounted toy physics virtual '+slot.toString(16));
 };
 const before=pair.map(actor=>({draw:draw(actor),mount:mount(actor)}));
 world.leaveWideRoom();
 const interstitial={field0:{module:{container:'Area/Unsupported Intro.env'}}};
 world.enteringWideRoom(interstitial);world.global66a820=interstitial;
 world.global66a820=area;world.enteringWideRoom(area);f.select();
 assert.equal(f.canvas.width,1024);assert.equal(world.holdWideRoomFrame(),true);
 if(cropped){world.keepWideRoomLedgePosition=()=>false;world.nativeRoomViewportCropped=true;}
 const allocations=heap.diagnostics(),physics=createNativeAlpoPhysics(world);
 for(let tick=0;tick<3;tick++)for(const [i,actor]of pair.entries()){
  assert.equal(world.keepWideRoomLedgePosition(actor),!cropped);physics.run(actor,0);
  assert.deepEqual(draw(actor),before[i].draw);assert.deepEqual(mount(actor),before[i].mount);
  assert.equal(f.data(actor).getFloat64(0x3bd0,true),0);
 }
 assert.deepEqual(heap.diagnostics(),allocations);assert.equal(heap.stackDiagnostics().frames,0);
 // Disabling wide rooms must not suppress the ordinary Classic recovery path.
 world.nativeRoomViewportCropped=false;
 f.setEnabled(false);
 for(const [i,actor]of pair.entries()){
  assert.equal(world.keepWideRoomLedgePosition(actor),false);physics.run(actor,0);
  assert.deepEqual(mount(actor),[null,0,0,0,0,1]);assert.notDeepEqual(draw(actor),before[i].draw);
  assert.equal(i===0?actor.execution.field148:actor.execution.field140,i===0?0:1024);
  assert.ok(f.data(actor).getFloat64(0x3bd0,true)>0);
 }
 assert.deepEqual(heap.diagnostics(),allocations);assert.equal(heap.stackDiagnostics().frames,0);
 wide.dispose();assert.equal(area.field65c,1);assert.deepEqual(rectangle(original),[40,147,480,152]);
});
