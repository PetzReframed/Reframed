import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,film=createNativeTextureBitmapStorage(alloc(0x150)),stack=nativeStackStorage(alloc(0xa4));stack.words=alloc(32);film.field114=stack;film.field112=-1;
 const shared={field84:alloc(8),field88:2};const sprites=[['RestingA',0,2],['UsedA',2,3]].map(([name,start,count])=>{const v=createNativeHeapRecordViews(heap,alloc(32));v.pointers.add(16);const row=v.record(0,32);row.field10=heap.registerStaticStorage(new TextEncoder().encode(name+'\0'));row.field14=start;row.field1c=count;return row;});heap.pointerWords(shared.field84).forEach((_,i)=>{heap.pointerWords(shared.field84)[i]=sprites[i];});film.field148=shared;
 return {heap,world,film,stack,sprites,api:createNativeFilmstripPlayback(world)};}

import {createNativeToyUse} from '../../web/petz/native-toy-use.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function setup(){const f=fixture();f.actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c74),'alpo');f.actor.execution.field3c24=f.film;f.seen=[];f.api=createNativeToyUse(f.world,(_a,_t,slot,...args)=>f.seen.push([slot,...args]));return f;}
test('Toy use appends real UsedA and RestingA sequences only when queue exhausted',()=>{const f=setup();f.api.use(f.actor,null);assert.deepEqual(f.stack.words.slice(0,5),[2,3,4,0,1]);assert.deepEqual(f.seen,[[0x2a8,1,-1]]);assert.equal(f.film.field112,2);f.api.use(f.actor,null);assert.equal(f.stack.field90,5);assert.equal(f.seen.length,2);});
test('Toy use releases absent sequence and compares speed after live holder callback, preserving NaN behavior',()=>{for(const speed of [29,30,31,NaN]){const f=setup(),bytes=f.heap.bytes(f.actor);f.actor.execution.field3c24=null;f.api=createNativeToyUse(f.world,(_a,_t,slot,...args)=>{f.seen.push([slot,...args]);if(slot===0x220)new DataView(bytes.buffer,bytes.byteOffset,bytes.length).setFloat64(0x3bd0,speed,true);});f.api.use(f.actor,123);assert.deepEqual(f.seen[0],[0x220,0,123]);assert.equal(f.seen.length,speed>=30?2:1);}});
test('Toy use missing named sequence follows release even with a filmstrip',()=>{const f=setup();f.sprites[1].field10=f.heap.registerStaticStorage(new TextEncoder().encode('OtherA\0'));f.api.use(f.actor,0);assert.deepEqual(f.seen,[[0x220,0,0]]);assert.equal(f.stack.field90,0);});

test('Brush use invokes only live holder release with the supplied using actor',()=>{const f=setup(),source={};f.api.useBrush(f.actor,source);assert.deepEqual(f.seen,[[0x220,0,source]]);assert.equal(f.stack.field90,0);});
