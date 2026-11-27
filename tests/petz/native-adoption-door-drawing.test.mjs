import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {createNativeAdoptionDoorDrawing} from '../../web/petz/native-adoption-door-drawing.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
test('disabled Door draws keep the native vector lifetime without constructing the scene-query adapter',()=>{
 const f=setup(),NativeProxy=Proxy;let adapters=0;
 f.actor.execution.flag3c94=0;
 globalThis.Proxy=new NativeProxy(NativeProxy,{construct(type,args){
  if(args[0]===f.world)adapters++;return Reflect.construct(type,args);
 }});
 try{
  for(let n=0;n<20;n++)f.api.invoke(f.actor,NATIVE_DOOR_TABLES.root,0x70,{},0);
  assert.equal(adapters,0);assert.equal(f.events.length,40);
  for(let i=0;i<40;i+=2){
   assert.equal(f.events[i][1],1);assert.deepEqual(f.events[i+1],['free',f.events[i][2]]);
  }
  const film={fieldc:1,field112:3},destination={};let paint;
  f.actor.execution.flag3c94=1;f.actor.execution.field3c60=1;f.actor.execution.field3c24=film;
  delete f.world.drawNativeAlpoSprite4ac7e0;f.world.drawNativeBitmap=(...args)=>{paint=args;};
  f.api.invoke(f.actor,NATIVE_DOOR_TABLES.root,0x70,destination,0);
  assert.ok(adapters>0);assert.equal(paint[3],paint[4]);assert.deepEqual([paint[0],paint[1],paint[2],paint[5]],[film,3,destination,253]);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }finally{globalThis.Proxy=NativeProxy;}
});
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeDoorDrawingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},actor=createNativeAdoptionDoor(world).construct(world.allocateNativePetConstruction(0x3ca4),1),events=[],allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;world.allocateNativePetConstruction=n=>{const p=allocate(n);events.push(['allocate',n,p]);return p;};world.freeNativePetConstruction=p=>{events.push(['free',p]);free(p);};world.drawNativeAlpoSprite4ac7e0=(a,clip,bounds,dest,flags)=>{assert.equal(a,actor);events.push(['base',clip,bounds,dest,flags]);};return{heap,world,actor,events,api:createNativeAdoptionDoorDrawing(world)};}
test('disabled Door still allocates and retires native zero-capacity vector without painting',()=>{const f=setup();f.actor.execution.flag3c94=0;f.api.invoke(f.actor,NATIVE_DOOR_TABLES.root,0x70,{},0);assert.deepEqual(f.events.map(x=>x[0]),['allocate','free']);assert.equal(f.events[0][1],1);assert.equal(f.events[0][2],f.events[1][1]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Door70 forwards same live bounds twice and real empty enumeration precedes inherited painting',()=>{const f=setup(),s=f.actor.execution,dest={};s.flag3c94=1;s.field3c60=1;s.field140=10;s.field144=20;s.field148=30;s.field14c=40;f.api.invoke(f.actor,NATIVE_DOOR_TABLES.root,0x70,dest,7);const row=f.events.find(x=>x[0]==='base');assert.equal(row[1],row[2]);assert.deepEqual([row[1].field0,row[1].field4,row[1].field8,row[1].fieldc],[10,20,30,40]);assert.equal(row[3],dest);assert.equal(row[4],7);assert.equal(f.events.at(-1)[0],'free');assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Door lock overlay draws only at actual finished stack and retains signed WORD frame',()=>{const f=setup(),s=f.actor.execution,film=createNativeTextureBitmapStorage(f.world.allocateNativePetConstruction(0x150));film.fieldc=1;film.field114={field90:0,field98:0};s.field3c24=film;s.flag3c94=1;s.field3c60=0;const b=f.heap.bytes(f.actor);new DataView(b.buffer,b.byteOffset).setUint16(0x3c88,65535,true);f.world.drawNativeBitmap=(value,frame,_dest,rect,clip,color)=>{assert.equal(value,film);assert.equal(frame,-1);assert.equal(rect,clip);assert.equal(color,253);f.events.push(['lock']);};f.api.invoke(f.actor,NATIVE_DOOR_TABLES.root,0x70,{},0);assert.ok(f.events.some(x=>x[0]==='lock'));});
