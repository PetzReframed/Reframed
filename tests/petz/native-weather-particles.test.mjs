import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherParticles,nativeWeatherParticleKind,NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {registerOutdoorWeatherParticle,fitOutdoorWeatherParticle,forWideWeatherCopies} from '../../web/petz/native-wide-weather.js';

for(const kind of ['rain','snow'])test(`${kind} spans both widescreen edges and keeps its native speed and classic reset`,()=>{
 const {actor,s,world,api}=fixture(kind);
 let wide=false,random=0,calls=0;
 world.wideRoomActive=()=>wide;world.nextRandom=()=>{calls++;return random;};
 s.field3c64=800;s.field3c68=600;s.field3c6c=400;s.field3c70=300;
 registerOutdoorWeatherParticle(actor,0,800,600);
 wide=true;fitOutdoorWeatherParticle(actor,world);
 assert.deepEqual([s.field3c6c,s.field3c70,s.field3c64,s.field3c68],[512,540,1920,1080]);
 api.reset(actor);assert.equal(s.field3c6c,-448);
 random=32767;api.reset(actor);assert.equal(s.field3c6c,1471);
 assert.equal(s.field3c60,kind==='rain'?4:1);
 wide=false;api.reset(actor);
 assert.deepEqual([s.field3c6c,s.field3c70,s.field3c64,s.field3c68],[8191%800,0,800,600]);
 assert.equal(calls,3);
});

test('outdoor copies preserve particle density, wrap at the edge, and stop drawing in classic',()=>{
 const world={wideRoomActive:()=>true};
 const rect=(x,y)=>({field0:x,field4:y,field8:x+4,fieldc:y+6});
 let total=0;
 for(let i=0;i<256;i++){
  const actor={execution:{field3c6c:0,field3c70:0,field3c64:1024,field3c68:768}};
  registerOutdoorWeatherParticle(actor,i,1024,768);fitOutdoorWeatherParticle(actor,world);
  const offsets=[];
  forWideWeatherCopies(actor,rect(0,1074),dx=>offsets.push(dx));
  total+=1+offsets.length;
  if(i===0){
   const both=[];
   forWideWeatherCopies(actor,rect(970,1074),dx=>both.push(970+dx));
   assert.deepEqual(both,[1470,-450,110]);
   const drift=[];
   forWideWeatherCopies(actor,rect(1474,50),dx=>drift.push(1474+dx));
   assert.deepEqual(drift,[54,614]);
   forWideWeatherCopies(actor,rect(0,1081),assert.fail);
   fitOutdoorWeatherParticle(actor,{wideRoomActive:()=>false});
   forWideWeatherCopies(actor,rect(0,20),assert.fail);
  }
 }
 assert.equal(total,675); // 256 * (1920*1080)/(1024*768)
});
function fixture(kind='rain'){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeWeatherParticles(world),raw=world.allocateNativePetConstruction(0x3c84),actor=api.construct(raw,kind);return{heap,world,api,raw,actor,s:actor.execution};}
for(const kind of ['rain','snow'])test(`${kind} constructs full Alpo owners and actual displaced head with retained padding`,()=>{const f=fixture(kind),s=f.s;assert.equal(nativeWeatherParticleKind(s.field0),kind);assert.equal(nativeWeatherParticleKind({...s.field0}),null);assert.equal(s.field3c78.field4,s.field3c78);assert.equal(s.field3c78.field8,s.field3c78);assert.equal(s.field130.field4+0x130,0x3c78);assert.equal(s.field3434.field4+0x3434,0x3c78);assert.deepEqual([s.field3c60,s.field3c64,s.field3c68,s.field3c6c,s.field3c70],[kind==='rain'?4:1,-1,-1,0,0]);assert.equal(s.flag3668,1);assert.deepEqual([...f.raw.subarray(0x3c74,0x3c78)],[0,0,165,165]);assert.equal(f.heap.bytes(s.field3ba0).length,128);});
test('initializer captures dispatch before LoadInfo callbacks, publishes owners, reloads dimensions and uses CRT remainder',()=>{
 const f=fixture(),events=[],original=f.s.field0,replaced={address:99},strip={};
 Object.assign(f.world,{getNativeWeatherParticleLoadInfoStackBytes:()=>new Uint8Array(0x430).fill(0xa5),mapNativeLoadInfoId(id){f.s.field0=replaced;return id+1;},invokeNativeWeatherParticleVirtual(a,t,slot,...args){events.push([slot,t]);if(slot===0x1f4){assert.equal(t,original);assert.equal(args[0].field0,1001);assert.equal(args[1],4);}else{assert.equal(t,replaced);f.api.reset(a);}},cloneNativeWeatherParticleLibrary(l){events.push('clone');return l;},constructNativeWeatherParticleFilmstrip(raw,lib){assert.equal(lib,library);assert.ok(f.heap.bytes(raw).every(x=>x===0));return strip;},loadNativeWeatherParticleFilmstrip(s,path){assert.equal(f.s.field3c24,strip);assert.equal(path,'\\Art\\Sprites\\Weather\\MedRain.spr');events.push('load');},resetNativeWeatherParticleFilmstrip(s,v){assert.equal(s,strip);assert.equal(v,0);events.push('reset');},registerNativeWeatherParticle(){events.push('register');},getShlGlobals:()=>({field2ac:10,field2b0:20,field2b4:110,field2b8:220}),nextRandom:()=>32767,moveNativeWeatherParticleToCurrent(){events.push('move');assert.equal(f.s.flag3b78,0);}});
 const shell=createNativeShellStorage(f.world.allocateNativePetConstruction(0x764));Object.assign(shell.field2ac,{left:10,top:20,right:110,bottom:220});f.world.getShlGlobals=()=>shell;assert.equal(typeof shell.field2ac,'object');
 const library={};assert.equal(f.api.initialize(f.actor,original,1000,library),true);assert.deepEqual([f.s.field3c64,f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.flag3b78],[100,200,91,0,1]);assert.deepEqual(events.map(x=>Array.isArray(x)?x[0]:x),[0x1f4,'clone','load','reset','register',0x2e8,'move']);
});
test('zero-width reset keeps native division fault prefix; failed Filmstrip constructor frees only unpublished owner',()=>{
 const f=fixture();f.world.nextRandom=()=>123;f.s.field3c64=0;f.s.field3c70=9;assert.throws(()=>f.api.reset(f.actor),e=>e.nativeCode===0xc0000094);assert.equal(f.s.field3c70,9);
 let allocated,freed;const allocate=f.world.allocateNativePetConstruction;Object.assign(f.world,{getNativeWeatherParticleLoadInfoStackBytes:()=>new Uint8Array(0x430),mapNativeLoadInfoId:x=>x,invokeNativeWeatherParticleVirtual(){},allocateNativePetConstruction(n){allocated=allocate(n);return allocated;},constructNativeWeatherParticleFilmstrip(){throw {nativeCode:7};},freeNativePetConstruction(p){freed=p;}});assert.throws(()=>f.api.initialize(f.actor,f.s.field0,1000,null),e=>e.nativeCode===7);assert.equal(freed,allocated);assert.equal(f.s.field3c24,0);
});
