import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherSpriteConstruction} from '../../web/petz/native-weather-sprite-construction.js';
import {createNativeWeatherSpriteInitialization} from '../../web/petz/native-weather-sprite-initialization.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,mapNativeLoadInfoId:id=>id+1,getNativeWeatherMakerInitializationScratch:(_a,n)=>new Uint8Array(n).fill(0xa5)},actor=createNativeWeatherSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),'snow');world.initializeNativeWeatherMakerAlpo=(a,table,info)=>{assert.equal(a,actor);assert.equal(table,actor.execution.field0);assert.equal(info.field0,4002);};return{heap,world,actor,api:createNativeWeatherSpriteInitialization(world)};}
test('native disabled particle flag still performs descriptor initialization and retains empty owned vector',()=>{const f=fixture(),s=f.actor.execution,old=s.field3c60;assert.equal(f.api.initialize(f.actor,4001,1),true);assert.equal(s.flag3c7c,1);assert.equal(s.field3c60,old);assert.equal(s.field3c64,0);});
test('maker grows native pointer vector and retains every initialized real particle',()=>{
 const f=fixture(),s=f.actor.execution,old=s.field3c60,seen=[];s.field3c84=3;
 f.world.initializeNativeWeatherParticle=(a,table,id,library)=>{assert.equal(table,a.execution.field0);assert.equal(id,1001);assert.equal(library,null);a.execution.flag3c75=1;a.execution.flag3c74=1;seen.push(a);};
 assert.equal(f.api.initialize(f.actor,4001,0),true);assert.equal(s.field3c64,3);assert.equal(s.field3c68,4);assert.equal(s.field3c78,3);assert.deepEqual(Array.from(f.heap.pointerWords(s.field3c60)).slice(0,3),seen);assert.throws(()=>f.heap.bytes(old));for(const a of seen){assert.equal(a.execution.flag3c74,0);assert.equal(a.execution.flag3c75,0);}
});
