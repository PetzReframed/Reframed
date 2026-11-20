import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeWorldCursor} from '../../web/petz/native-world-cursor.js';
import {createNativeCursorUpdate} from '../../web/petz/native-cursor-update.js';

// Cursor+2e0 4baa00, shaken-cursor branch 4baa96..4bad9e: trick sessions from
// a held treat, with real Area pet enumeration and hooked Pet virtuals.
function fixture({pets=1,held={},returns={}}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const actor=constructNativeCursor(heap,world.allocateNativePetConstruction(0x3cdc),world),cursor=createNativeWorldCursor(world),manager=cursor.constructManager(world.allocateNativePetConstruction(0x13c));
 cursor.initializeManager(manager);Object.assign(world,cursor.hostServices);world.global663238=manager;world.global66a338=actor;
 const shell={flag2ee:0,flag2d0:0,flag2da:0,field514:3,field274:0,field30:0};world.getShlGlobals=()=>shell;
 const list=[];for(let i=0;i<pets;i++){const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};pet.execution.flag1c8=0;list.push(pet);}
 world.global66a820={field110:list,field114:list.length,flag109:0,field10c:0};world.global66a094=held;
 const rows=world.allocateNativePetConstruction(576*11);for(let i=0;i<11;i++)heap.bytes(rows,i*576,576).fill(i+1);
 world.global66a240={execution:{field3650:rows}};world.global647d28=world.allocateNativePetConstruction(576);
 const calls=[],events=[];
 world.invokeNativeCursorTrainingPetVirtual=(a,t,slot,...args)=>{calls.push([list.indexOf(a),slot,...args.map(x=>x===held&&x!==null?'H':x)]);const r=returns[slot];return typeof r==='function'?r(list.indexOf(a),...args):r;};
 world.notifyNativeCursorEvent4cefd0=(...args)=>events.push(args);
 const raw=heap.bytes(actor),d=new DataView(raw.buffer,raw.byteOffset,raw.length);d.setInt32(0x3cc0,-1,true);
 d.setInt32(0x3c60,20,true);for(let i=0;i<20;i++)d.setInt32(0x3c64+i*4,i%2,true);
 return{heap,world,actor,manager,list,held,calls,events,d,banner:()=>heap.bytes(world.global647d28,0,576)[0],queued:()=>manager.field124.field90,run:()=>createNativeCursorUpdate(world).sample(actor)};
}
test('a held treat near a type-6 sprite opens session 0 with banner row 10',()=>{
 const target={},f=fixture({pets:2,returns:{0x5f8:0,0x798:1,0x838:target}});f.run();
 assert.deepEqual(f.calls,[[0,0x5f8],[1,0x5f8],[0,0x798,'H'],[0,0x838,'H']]);
 assert.deepEqual([f.d.getInt32(0x3cc0,true),f.actor.execution.field3cc4,f.banner(),f.manager.field12c,f.events],[0,target,11,1,[]]);
 assert.ok(f.queued()>0);assert.equal(f.d.getInt32(0x3c60,true),1);
});
test('without a nearby target the +8a4 side picks the cursor command and banner',()=>{
 for(const [side,row] of [[1,6],[2,7],[3,8],[4,9]]){
  const f=fixture({returns:{0x5f8:0,0x798:1,0x838:0,0x8a4:side}});f.run();
  assert.deepEqual(f.calls.at(-1),[0,0x8a4]);assert.deepEqual([f.d.getInt32(0x3cc0,true),f.actor.execution.field3cc4,f.banner()],[side,0,row+1]);
 }
 const none=fixture({returns:{0x5f8:0,0x798:1,0x838:0,0x8a4:0}});none.run();assert.deepEqual([none.d.getInt32(0x3cc0,true),none.banner(),none.queued()],[0,0,0]);
});
test('petting any Area pet suppresses the gesture entirely',()=>{
 const f=fixture({pets:2,returns:{0x5f8:(i)=>i===1?1:0,0x798:1}});f.run();
 assert.deepEqual(f.calls,[[0,0x5f8],[1,0x5f8]]);assert.deepEqual([f.d.getInt32(0x3cc0,true),f.events],[-1,[]]);assert.equal(f.d.getInt32(0x3c60,true),1);
});
test('an open session or a non-treat posts event4 for the held sprite',()=>{
 const busy=fixture({returns:{0x5f8:0}});busy.d.setInt32(0x3cc0,2,true);busy.manager.field124.field90=1;
 busy.held.execution={field0:{address:0x5b9d00}};busy.world.invokeNativeSceneCandidateActorVirtual=()=>0;busy.run();
 assert.deepEqual(busy.calls,[[0,0x5f8]]);assert.deepEqual(busy.events,[[4,busy.held,busy.actor,0]]);
 const plain=fixture({held:null,returns:{0x5f8:0,0x798:0}});plain.run();assert.deepEqual(plain.calls,[[0,0x5f8],[0,0x798,null]]);assert.deepEqual(plain.events,[[4,plain.actor,plain.actor,0]]);
});
test('a calm cursor never reaches the gesture',()=>{
 const f=fixture({returns:{0x5f8:0,0x798:1}});for(let i=0;i<20;i++)f.d.setInt32(0x3c64+i*4,4,true);f.run();assert.deepEqual(f.calls,[]);assert.equal(f.d.getInt32(0x3c60,true),16);
});
test('Pet+5f8 is AmIPetting: states 0x34..0x37 of +3d04',()=>{
 const f=fixture({pets:1});delete f.world.invokeNativeCursorTrainingPetVirtual;f.list[0].execution.field3d04=0x36;f.run();
 assert.equal(f.d.getInt32(0x3cc0,true),-1);assert.deepEqual(f.events,[]);
});
