import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/native-actor-storage.js';
import {createNativeStackReset} from '../../web/native-stack-reset.js';
import {NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES} from '../../web/native-script-sprite-construction.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/native-adoption-starter-toy-construction.js';
function fixture(table={address:0x5b88c0}){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;s.field0=table;s.field3030=-1;s.flag3014=0;s.field2f94=2;s.field302c=71;s.field3244=99;const stack={field84:-1,field90:3,field94:3,field98:0,savedPositions:[],words:[10,0x40000001,90]},events=[],world={resetStackFudger:(a,offset)=>{assert.equal(a,actor);events.push(['fudger',offset]);},compressStack:(a,current)=>{assert.equal(a,actor);assert.equal(current,stack);events.push(['compress',current.field98,current.field90]);},queueStackWords:(a,words)=>{assert.equal(a,actor);events.push(['queue',words]);}};actor.stackReset={activeStack:'main',stackSlots:['main'],stacks:{main:stack},resources:{}};return{actor,s,stack,events,world,run:()=>createNativeStackReset(actor,world).resetStack(1,90)};}
test('canonical Pet recursive reset invokes actual type0 body and Pet Fudger prefix twice',()=>{for(const address of[0x5b7e28,0x5b88c0,0x5b92d8]){const f=fixture({address});f.run();assert.deepEqual(f.events,[['fudger',0x1828],['fudger',0x1828],['compress',0,2],['queue',[0x4000000b,0,0x40000032,-1,0x40000003,0x40000063]]]);assert.equal(f.s.field3028,71);assert.equal(f.s.field3244,99);assert.equal(f.stack.field84,-1);}});
test('recursive dispatch retains captured table even when second Fudger changes live receiver',()=>{const f=fixture();let calls=0;const reset=f.world.resetStackFudger;f.world.resetStackFudger=(...args)=>{reset(...args);if(++calls===2)f.s.field0={address:1};};f.run();assert.equal(calls,2);assert.equal(f.s.field3028,71);assert.equal(f.events.at(-1)[0],'queue');});
test('explicit reset override keeps precedence and unknown tables fail after outer prefix',()=>{const f=fixture();f.world.resetStack=(a,type,flags)=>{assert.equal(a,f.actor);assert.deepEqual([type,flags],[0,5]);f.events.push('override');};f.run();assert.deepEqual(f.events,[['fudger',0x1828],'override']);const g=fixture({address:123});g.s.field2fc0=8;g.s.field1d8=9;assert.throws(()=>g.run(),/requires resetStack/);assert.equal(g.s.field2fc0,0);assert.equal(g.s.field1d8,0);assert.equal(g.stack.field98,0);assert.deepEqual(g.events,[['fudger',0x1828]]);});
test('canonical ScriptSprite and starter toys dispatch inherited reset without Pet Fudger prefix',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getScriptCallbackGlobals:()=>({field4fc:3}),updateInitGasGuage(){}};
 const tables=[NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.root];
 for(const [kind,container,sha256]of[['milk','Toyz/Milk Bottle.toy','82d67511974b7fc800da6090d969c97929a4fd4e904e17573ee047875b30c278'],['bone','Toyz/Bone.toy','559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53']])
  for(const module of[null,{container,sha256}])tables.push(createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind,module).execution.field0);
 for(const table of tables){const f=fixture(table);delete f.world.resetStackFudger;const api=createNativeStackReset(f.actor,f.world);api.invokeResetStack(table,1,5);assert.deepEqual(f.events,[['compress',0,2],['queue',[0x4000000b,0,0x40000032,-1,0x40000003,0x40000063]]]);assert.equal(f.s.field3028,71);assert.throws(()=>api.invokeResetStack({...table},1,5),/invokeUnknownNativeStackReset/);}
});

import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/native-mouse-sprite-construction.js';
import {nativeStackStorage} from '../../web/native-stack-storage.js';
import {createNativeScriptQueue} from '../../web/native-script-queue.js';
test('constructed Mouse recursively invokes inherited type0 reset with real stack compression and queue words',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),s=actor.execution,stack=nativeStackStorage(world.allocateNativePetConstruction(0xa4));
 stack.words=world.allocateNativePetConstruction(64);[10,0x40000001,90].forEach((word,i)=>stack.words[i]=word);Object.assign(stack,{field84:-1,field90:3,field94:3,field98:0});actor.stackReset.stackSlots[0]=stack;actor.stackReset.activeStack=stack;Object.assign(s,{field3030:-1,flag3014:0,field2f94:2,field302c:71,field3244:99});
 const queue=createNativeScriptQueue(actor,world);world.compressStack=(_a,current)=>queue.compressStack(current);world.queueStackWords=(_a,words)=>queue.queueStackWords(words);
 const before=heap.diagnostics();createNativeStackReset(actor,world).invokeResetStack(NATIVE_MOUSE_SPRITE_TABLES.root,1,90);
 assert.deepEqual(stack.words.slice(0,stack.field90),[10,0x40000001,0x4000000b,0,0x40000032,-1,0x40000003]);assert.equal(s.field3028,71);assert.equal(s.field3244,99);assert.equal(stack.field84,-1);assert.equal(stack.field98,0);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,0);
});
