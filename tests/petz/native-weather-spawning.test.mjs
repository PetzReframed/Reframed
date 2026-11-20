import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherSpriteConstruction} from '../../web/petz/native-weather-sprite-construction.js';
import {createNativeWeatherParticles} from '../../web/petz/native-weather-particles.js';
import {createNativeWeatherSpawning} from '../../web/petz/native-weather-spawning.js';
function fixture(kind='rain'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeWeatherSpawnStackBytes:n=>new Uint8Array(n).fill(0xa5)},maker=createNativeWeatherSpriteConstruction(world).construct(world.allocateNativePetConstruction(kind==='rain'?0x3c9c:0x3c94),kind),particles=[0,1].map(()=>createNativeWeatherParticles(world).construct(world.allocateNativePetConstruction(0x3c84),kind,100,100)),backing=world.allocateNativePetConstruction(8),events=[];
 particles.forEach((p,i)=>heap.writePointer(backing,i*4,p));Object.assign(maker.execution,{field3c60:backing,field3c64:2,field3c68:2,field3c78:2});
 for(const p of particles)Object.assign(p.execution,{flag3c74:0,flag3c75:0,field3c64:100,field3c68:200,field3c6c:7,field3c70:20,field3c60:3,field3c24:{}});
 world.resetNativeToyFilmstrip435b00=(film,n)=>events.push(['reset',film,n]);world.selectNativeToyFilmstrip4351a0=(film,name)=>events.push(['select',film,name]);world.getNativeWeatherSpawnRectangle=(film,out,name)=>{events.push(['rect',film,name]);Object.assign(out,{field0:1,field4:2,field8:11,fieldc:22});};
 world.invokeNativeWeatherSpawnVirtual=(p,table,slot,...args)=>{events.push([slot,p,table,...(slot===0x2c?['field0','field4','field8','fieldc'].map(k=>args[0][k]):[])]);};
 return{heap,world,maker,particles,events,api:createNativeWeatherSpawning(world)};
}
test('rain activates first fully idle pooled particle and publishes actual double speed after translated bounds',()=>{
 const f=fixture(),[busy,p]=f.particles;busy.execution.flag3c75=1;assert.equal(f.api.spawn(f.maker),1);assert.equal(busy.execution.flag3c74,0);assert.equal(p.execution.flag3c74,1);assert.equal(p.execution.flag3c75,1);
 assert.deepEqual(f.events.map(e=>e[0]),['reset','select','rect',0x2c,0x1f8]);assert.equal(f.events[1][2],'MedRainFall');assert.deepEqual(f.events[3].slice(3),[108,182,118,202]);const b=f.heap.bytes(p,0x3bd0,8);assert.equal(new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true),3);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('snow consumes one original RNG sample before reset and reloads live filmstrip across callbacks',()=>{
 const f=fixture('snow'),p=f.particles[0],replacement={};f.world.nextRandom=()=>{assert.equal(p.execution.flag3c74,1);f.events.push(['random']);return 20;};f.world.resetNativeToyFilmstrip435b00=()=>{f.events.push(['reset']);p.execution.field3c24=replacement;};
 f.api.spawn(f.maker);assert.deepEqual(f.events.map(e=>e[0]),['random','reset','select','rect',0x2c,0x1f8]);assert.equal(f.events[2][1],replacement);assert.equal(f.events[2][2],'SnowflakeBiganim');assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('exhausted pool returns source true without filmstrip, scratch or RNG operations',()=>{
 const f=fixture('snow');for(const p of f.particles)p.execution.flag3c74=1;f.world.getNativeWeatherSpawnStackBytes=()=>assert.fail('scratch not needed');assert.equal(f.api.spawn(f.maker),1);assert.deepEqual(f.events,[]);
});
test('spawn child failure preserves activated flags and retires automatic rectangle',()=>{
 const f=fixture(),signal=Object.assign(Error('rect failed'),{nativeCode:7});f.world.getNativeWeatherSpawnRectangle=()=>{throw signal;};assert.throws(()=>f.api.spawn(f.maker),e=>e===signal);assert.equal(f.particles[0].execution.flag3c74,1);assert.equal(f.particles[0].execution.flag3c75,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('rain reset retains film captured before activation while later sequence lookup reloads the new film',()=>{
 const f=fixture(),p=f.particles[0],state=p.execution,old=state.field3c24,replacement={},descriptor=Object.getOwnPropertyDescriptor(state,'flag3c74');
 Object.defineProperty(state,'flag3c74',{configurable:true,get:descriptor.get,set(value){descriptor.set(value);state.field3c24=replacement;}});
 f.api.spawn(f.maker);assert.equal(f.events[0][1],old);assert.equal(f.events[1][1],replacement);assert.equal(f.events[2][1],replacement);
});
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
test('rain and snow refresh (4a7f70) read their own 420c10 bounds through the default scene route',()=>{
 for(const kind of ['rain','snow']){const f=fixture(kind),p=f.particles[0];Object.assign(p.execution,{field140:3,field144:4,field148:13,field14c:24,flag3690:0});
  assert.doesNotThrow(()=>createNativeToySceneMembership(f.world).refresh(p));assert.equal(p.execution.flag3690,0);}
});
