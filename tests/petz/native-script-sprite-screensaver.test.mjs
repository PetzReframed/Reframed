import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeScriptSpriteScreensaver} from '../../web/petz/native-script-sprite-screensaver.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field4900=-1;return{heap,world,actor,api:createNativeScriptSpriteScreensaver(world)};}
test('current-pet replacement captures selected peer before fresh shell callback and removes owner afterward',()=>{const f=fixture(),peer={},initial={field2c8:f.actor},next={};let calls=0,ref;f.world.getShlGlobals=()=>{if(calls++===0)return initial;ref.fieldc=null;return next;};const events=[];f.world.invokeNativeScreensaverSpriteVirtual=(a,t,s,...args)=>{events.push(s);if(s===0x424){ref=args[0];ref.fieldc=peer;return 1;}assert.equal(next.field2c8,peer);assert.equal(ref.field0.address,0x5a76ac);assert.deepEqual(args,[1]);};f.api.remove(f.actor);assert.deepEqual(events,[0x424,0x6c]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('carried session ID uses actual pointer registry then recursive3a4 before owner6c',()=>{const f=fixture(),peer=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');peer.execution.field0={address:0x5b88c0};peer.execution.field3694=311;f.actor.execution.field4900=311;const rows=f.world.allocateNativePetConstruction(4);f.heap.pointerWords(rows)[0]=peer;f.world.global66a85c=rows;f.world.global66a860=1;f.world.getShlGlobals=()=>({field2c8:null});const events=[];f.world.invokeNativeScreensaverSpriteVirtual=(a,t,s,...args)=>events.push([a,s,...args]);f.api.remove(f.actor);assert.deepEqual(events,[[peer,0x3a4],[f.actor,0x6c,1]]);});
test('empty actual download registry returnsnull before RNG or download service',()=>{const f=fixture();f.world.global66a34c=0;assert.equal(f.api.acquire(f.actor),null);});
test('selection rejects original case-sensitive clothes paths and captures count but reloads registry',()=>{const f=fixture(),storage=f.world.allocateNativePetConstruction(0x430*3);for(const[i,path]of['clothes\\Dress.toy','Ball.clo','Bone.toy'].entries())f.heap.bytes(storage,i*0x430+0x202,260).set(new TextEncoder().encode(path+'\0'));f.world.global66a348=storage;f.world.global66a34c=3;const values=[0,4,8];f.world.nextRandom=()=>{f.world.global66a34c=1;return values.shift();};f.world.loadNativeHostToyDownload=(...args)=>{assert.deepEqual(args,[2,'Bone.toy',0]);return null;};assert.equal(f.api.acquire(f.actor),null);assert.equal(values.length,0);});
test('rejected actual allocated toy is initialized and flagged before gated virtual destruction',()=>{const f=fixture(),storage=f.world.allocateNativePetConstruction(0x430),toy=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');f.heap.bytes(storage,0x202,260).set(new TextEncoder().encode('Bone.toy\0'));f.world.global66a348=storage;f.world.global66a34c=1;f.world.nextRandom=()=>0;f.world.loadNativeHostToyDownload=()=>toy;f.world.castNativeScreensaverDownloadToy=x=>x;const events=[];f.world.invokeNativeScreensaverSpriteVirtual=(a,t,s,...args)=>{events.push([s,...args]);if(s===0x18c){assert.equal(toy.execution.field39a8,0x200);return 5;}};assert.equal(f.api.acquire(f.actor),null);assert.deepEqual(events,[[0x2d8,1,0],[0x18c,0],[0,1]]);});

test('discard captures held target across drop and reloads its removal table',()=>{const f=fixture(),held=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),replacement={},before={address:1},after={address:2};held.execution.field0=before;f.actor.execution.field330c=held;const calls=[];f.world.invokeNativeScreensaverSpriteVirtual=(a,t,s,...args)=>{calls.push([a,t,s,...args]);if(s===0x18c)return 0;if(s===0x3a0){f.actor.execution.field330c=replacement;held.execution.field0=after;}};f.api.invoke(f.actor,f.actor.execution.field0,0x400);assert.deepEqual(calls,[[held,before,0x18c,4],[f.actor,f.actor.execution.field0,0x3a0,-1,666],[held,after,0x6c,1]]);});
test('discard null and adjective100 gates perform no drop or removal',()=>{const f=fixture();f.actor.execution.field330c=null;f.api.discard(f.actor);const held=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');f.actor.execution.field330c=held;let count=0;f.world.invokeNativeScreensaverSpriteVirtual=(a,t,s,...args)=>{count++;assert.equal(a,held);assert.equal(s,0x18c);assert.deepEqual(args,[4]);return 100;};f.api.discard(f.actor);assert.equal(count,1);});

test('action initialization resets before action publication and detaches actual reference before state25',()=>{const f=fixture();Object.assign(f.actor,{kind:'pet',id:1,guidHex:'0'.repeat(32)});const ref=f.actor.execution.field4b20;ref.field0={address:0x5b57ec};ref.field4=ref;ref.field8=ref;ref.fieldc=null;f.actor.execution.field4b30=9;const trace=[];f.world.invokeNativeScreensaverSpriteVirtual=(a,t,s,...args)=>{trace.push(s);assert.equal(s,0x84);assert.deepEqual(args,[0,5]);assert.equal(a.execution.field4b30,9);};f.world.petStateMachineNewState=(a,state)=>{trace.push(state);assert.equal(a.execution.field4b30,78);assert.equal(ref.fieldc,null);assert.equal(a.execution.field4b2c,null);};f.api.invoke(f.actor,f.actor.execution.field0,0x678,78,0);assert.deepEqual(trace,[0x84,25]);assert.equal(new DataView(f.heap.bytes(f.actor,0x4b30,4).buffer,f.heap.bytes(f.actor,0x4b30,4).byteOffset,4).getInt32(0,true),78);});
test('reset failure leaves action and reference untouched',()=>{const f=fixture();f.actor.execution.field4b30=9;const ref=f.actor.execution.field4b20;ref.field4=ref;ref.field8=ref;ref.fieldc=null;const error={nativeCode:3};f.world.invokeNativeScreensaverSpriteVirtual=()=>{throw error;};assert.throws(()=>f.api.initializeAction(f.actor,78,0),e=>e===error);assert.equal(f.actor.execution.field4b30,9);assert.equal(ref.field4,ref);});

test('an accepted Showcase toy is attached to the selected mouth ball with the original pickup options',()=>{
 const f=fixture(),toy=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
 const loadInfo=f.world.allocateNativePetConstruction(0x430);
 f.heap.bytes(loadInfo,0x202,260).set(new TextEncoder().encode('Bone.toy\0'));
 f.world.global66a348=loadInfo;f.world.global66a34c=1;f.world.nextRandom=()=>0;
 f.world.loadNativeHostToyDownload=()=>toy;f.world.castNativeScreensaverDownloadToy=value=>value;
 f.world.global66a810={field4:{fieldc:null}};
 toy.execution.field3b58.fieldc=null;
 const calls=[];
 f.world.invokeNativeScreensaverSpriteVirtual=(receiver,table,slot,...args)=>{
  if(receiver===toy){
   if(slot===0x18c)return args[0]===0?6:0;
   if(slot===0x274)calls.push([receiver,slot,...args]);
   return 0;
  }
  assert.equal(receiver,f.actor);
  if(slot===0x10)return 1;
  calls.push([receiver,slot,...args]);
  if(slot===0xe8)return 17;
 };
 assert.equal(f.api.acquire(f.actor),toy);
 assert.deepEqual(calls,[[f.actor,0xe8,3],[f.actor,0x394,toy,17,0,-1,0,1,0],[toy,0x274,f.actor]]);
});
