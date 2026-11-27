import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherParticles,NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {createNativeWeatherParticleDrawing} from '../../web/petz/native-weather-particle-drawing.js';
test('falling particle sprites use each live filmstrip and observe nested draw replacement',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const particles=createNativeWeatherParticles(world),api=createNativeWeatherParticleDrawing(world),clip={},bounds={},dest={};
 const make=(kind,index)=>{
  const actor=particles.construct(world.allocateNativePetConstruction(0x3c84),kind),film={fieldc:1,field112:index};
  actor.execution.field3c24=film;return {actor,film,table:NATIVE_WEATHER_PARTICLE_TABLES[kind].root};
 };
 const rain=make('rain',1),snow=make('snow',2),draw=p=>api.invoke(p.actor,p.table,0x74,clip,bounds,dest,0);
 world.drawNativeBitmap=(...args)=>{
  assert.deepEqual(args,[rain.film,1,dest,bounds,clip,253]);
  world.drawNativeBitmap=(...next)=>{assert.deepEqual(next,[snow.film,2,dest,bounds,clip,253]);return 29;};
  return draw(snow);
 };
 assert.equal(draw(rain),29);
});
test('Fast weather retires rain and snow BallState with two copies around the live list pointer',async()=>{
 const method=Uint8Array.prototype.copyWithin,prior=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'copyWithin');
 let target=null;const copies=[];
 Uint8Array.prototype.copyWithin=function(to,from,end){
  if(this===target)copies.push([to,from,end]);return method.call(this,to,from,end);
 };
 try{
  const {createNativeWeatherParticleDrawing:make}=await import('../../web/petz/native-weather-particle-drawing.js?ball-state-copy');
  for(const kind of ['rain','snow']){
   const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nativeWeatherDormancy:{enabled:true}};
   const actor=createNativeWeatherParticles(world).construct(world.allocateNativePetConstruction(0x3c84),kind);
   const b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.byteLength),a=0x3084,next=0x31b8;
   for(let i=0;i<77;i++)if(i!==57){d.setInt32(a+i*4,0x123456+i,true);d.setInt32(next+i*4,-1234567+i,true);}
   d.setInt32(0x1c0,d.getInt32(0x18c,true),true);d.setInt32(0x1c4,d.getInt32(0x190,true),true);
   const before=b.slice(),api=make(world),draw=()=>api.invoke(actor,NATIVE_WEATHER_PARTICLE_TABLES[kind].root,0x50);
   b.copyWithin=()=>assert.fail('delegated bitmap copy used');draw();delete b.copyWithin;
   const expected=b.slice();b.set(before);copies.length=0;target=b;draw();target=null;
   assert.deepEqual(b,expected);assert.deepEqual(copies,[[a,next,next+228],[a+232,next+232,next+308]]);
   assert.deepEqual(b.slice(a+228,a+232),before.slice(a+228,a+232));assert.equal(b[0x2d48],1);
  }
 }finally{if(prior)Object.defineProperty(Uint8Array.prototype,'copyWithin',prior);else delete Uint8Array.prototype.copyWithin;}
});
for(const kind of ['rain','snow'])test(kind+' inherited after-draw retires real regions and advances live BallState',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeWeatherParticles(world).construct(world.allocateNativePetConstruction(0x3c84),kind),s=actor.execution,api=createNativeWeatherParticleDrawing(world);s.field140=11;s.field144=22;s.field148=33;s.field14c=44;s.flag137=1;s.flag13c=1;const before=new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset).getInt32(0x31bc,true);api.invoke(actor,NATIVE_WEATHER_PARTICLE_TABLES[kind].root,0x50);assert.deepEqual([s.field150,s.field154,s.field158,s.field15c],[11,22,33,44]);assert.equal(s.flag137,0);assert.equal(s.flag13c,0);assert.equal(new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset).getInt32(0x31bc,true),before+1);assert.throws(()=>api.invoke(actor,{address:NATIVE_WEATHER_PARTICLE_TABLES[kind].root.address},0x50),/requires/);});
