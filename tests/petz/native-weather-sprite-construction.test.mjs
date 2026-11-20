import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherSpriteConstruction,nativeWeatherSpriteKind,NATIVE_WEATHER_SPRITE_TABLES} from '../../web/petz/native-weather-sprite-construction.js';
for(const kind of ['rain','snow'])test(`${kind} maker constructs actual Alpo ownership with displaced virtual base and native tail`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},t=NATIVE_WEATHER_SPRITE_TABLES[kind],raw=world.allocateNativePetConstruction(t.offset+12),actor=createNativeWeatherSpriteConstruction(world).construct(raw,kind,1),s=actor.execution,head=s[`field${t.offset.toString(16)}`];
 assert.equal(nativeWeatherSpriteKind(s.field0),kind);assert.equal(nativeWeatherSpriteKind({...s.field0}),null);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(head.field0,t.head);assert.equal(s.field130.field4+0x130,t.offset);assert.equal(s.field3434.field4+0x3434,t.offset);
 assert.equal(heap.bytes(s.field3c60).length,1);assert.equal(heap.bytes(s.field3c60)[0],0);assert.equal(s.field3c64,0);assert.equal(s.field3c68,0);assert.equal(s.flag3c6c,0);assert.equal(s.flag3c6d,1);assert.equal(s.flag3c6e,0);assert.equal(raw[0x3c6f],165);assert.equal(s.field3c74,kind==='snow'?10:1);assert.equal(s.field3c84,kind==='snow'?64:256);assert.equal(s.field3c78,0);assert.equal(s.flag3c7c,0);assert.equal(raw[0x3c7d],165);assert.equal(s.flag366a,0);
 if(kind==='rain'){assert.equal(s.field3c88,0);assert.equal(s.field3c8c,0);}
});
