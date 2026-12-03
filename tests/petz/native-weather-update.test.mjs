import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherParticles,NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {createNativeWeatherSpriteConstruction,NATIVE_WEATHER_SPRITE_TABLES} from '../../web/petz/native-weather-sprite-construction.js';
import {createNativeWeatherUpdate} from '../../web/petz/native-weather-update.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
function fixture(kind='particle'){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=kind==='particle'?createNativeWeatherParticles(world).construct(world.allocateNativePetConstruction(0x3c84),'rain',100,100):createNativeWeatherSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3c9c),'rain'),log=[];world.runNativeWeatherAlpoUpdate=()=>log.push('base');return{heap,world,actor,log,api:createNativeWeatherUpdate(world)};}
test('inactive particle still performs inherited Alpo update without consuming random or publishing geometry',()=>{const f=fixture();f.actor.execution.flag3c75=0;f.api.invoke(f.actor,NATIVE_WEATHER_PARTICLE_TABLES.rain.host,8);assert.deepEqual(f.log,['base']);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('weather refresh reentry keeps each rectangle and reads the current world hooks',()=>{
 const {world,api}=fixture();
 function particle(kind,left){
  const stack=nativeStackStorage(world.allocateNativePetConstruction(0xa4));
  const film={field114:stack,field118:0};
  return {execution:{field0:NATIVE_WEATHER_PARTICLE_TABLES[kind].root,field140:left,
   field144:0,field148:left+5,field14c:10,flag3690:1,field3c24:film,field3b64:null}};
 }
 const rain=particle('rain',10),snow=particle('snow',40),calls=[];
 const refresh=actor=>api.virtual(actor,actor.execution.field0,0x1f8);
 // Populate the default playback helper before installing either override.
 refresh(snow);
 assert.equal(snow.execution.field3c24.field118,1);
 snow.execution.flag3690=1;
 world.invokeNativeToySceneVirtual=function(actor,table,slot,value){
  assert.equal(this,world);assert.equal(table,actor.execution.field0);
  const left=actor.execution.field140;
  calls.push([left,slot,slot===0x2c?value.field0:value]);
  if(slot===0x28)return {field0:left,field4:0,field8:left+5,fieldc:10};
 };
 world.stepNativeToyFilmstrip435da0=function(film,rect){
  assert.equal(this,world);assert.equal(film,rain.execution.field3c24);
  assert.equal(rain.execution.flag3690,0);
  delete this.stepNativeToyFilmstrip435da0;
  snow.execution.field3c24.field118=0;
  refresh(snow);
  assert.equal(snow.execution.field3c24.field118,1);
  rect.field0+=2;
  return 1;
 };
 refresh(rain);
 assert.deepEqual(calls,[[10,0x28,undefined],[40,0x28,undefined],[40,0x1ac,0],[10,0x2c,12],[10,0x1ac,0]]);
 assert.equal(rain.execution.field3c24.field118,0);
});
test('active particle increments live Y, consumes chance and drift RNG separately, then reloads root',()=>{const f=fixture(),s=f.actor.execution,foreign={};Object.assign(s,{flag3c75:1,field3c60:3,field3c68:100,field3c70:10,field3c6c:9});const calls=[];let n=0;f.world.nextRandom=()=>{s.field0=foreign;return n++===0?0:4;};f.world.invokeUnknownNativeWeatherUpdateVirtual=(a,t,slot,...args)=>{assert.equal(t,foreign);calls.push([slot,...args.slice(1)]);};f.api.runParticle(f.actor);assert.equal(n,2);assert.equal(s.field3c70,13);assert.equal(s.field3c6c,10);assert.deepEqual(calls,[[0x38,10,13],[0x1f8]]);});
test('bottom crossing resets from original shared RNG and only clears nonrepeating active flag',()=>{const f=fixture(),s=f.actor.execution;Object.assign(s,{flag3c75:1,flag3c74:0,field3c68:100,field3c70:110,field3c64:17});let n=0;f.world.nextRandom=()=>{n++;s.field0={};return 80;};f.world.invokeUnknownNativeWeatherUpdateVirtual=(_a,_t,slot)=>assert.equal(slot,0x1f8);f.api.runParticle(f.actor);assert.equal(n,1);assert.equal(s.field3c70,0);assert.equal(s.field3c6c,3);assert.equal(s.flag3c75,0);});
test('maker resets counter only after successful live availability callback and then reloads spawn root',()=>{const f=fixture('maker'),s=f.actor.execution,first={},second={},calls=[];Object.assign(s,{flag3c6c:1,flag3c7c:0,field3c70:5,field3c74:5});f.world.runNativeWeatherAlpoUpdate=()=>{s.field0=first;};f.world.invokeUnknownNativeWeatherUpdateVirtual=(_a,t,slot)=>{calls.push([t,slot]);if(slot===0x2e8){s.field0=second;return 1;}};f.api.invoke(f.actor,NATIVE_WEATHER_SPRITE_TABLES.rain.host,8);assert.equal(s.field3c70,0);assert.deepEqual(calls,[[first,0x2e8],[second,0x2e0]]);});
