import {bindNativeShellGlobals} from '../../web/petz/native-shell-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeWorldCursor } from '../../web/petz/native-world-cursor.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativePettingCursor, NATIVE_PETTING_CURSOR_COMMANDS } from '../../web/petz/native-petting-cursor.js';
function fixture() {
 const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
 const world = { ...heap.hostServices }, ops = createNativeWorldCursor(world);
 Object.assign(world, ops.hostServices);
 const raw = world.allocateNativePetConstruction(0x13c), manager = ops.constructManager(raw);
 return {heap,world,ops,raw,manager};
}
test('manager construction preserves native uninitialized ranges; Init owns real stack and all command aliases', () => {
 const f = fixture(), d = new DataView(f.heap.bytes(f.raw).buffer);
 assert.equal(d.getInt32(0x128,true), -1515870811);
 assert.equal(d.getUint32(0x64,true), 0xa5a5a5a5);
 assert.deepEqual(Array.from(f.heap.bytes(f.raw).subarray(5,8)), [165,165,165]);
 assert.equal(f.ops.initializeManager(f.manager), 0);
 assert.equal(f.manager.field124.words.length,4096);
 assert.equal(f.manager.field124.field94,4096);
 assert.deepEqual(f.manager.commandLengths,NATIVE_PETTING_CURSOR_COMMANDS.map(r=>r.length));
 assert.deepEqual(f.manager.commandTransitions,NATIVE_PETTING_CURSOR_COMMANDS.map(r=>[r[0],r.at(-1)]));
 assert.equal(d.getInt32(0x128,true),0);
 d.setInt32(0x64,77,true);assert.equal(f.manager.commandTransitions[0][0],77);
 f.manager.commandLengths[0]=88;assert.equal(d.getInt32(8,true),88);
});
test('real manager scheduler advances shared stack and applies original frame gates', () => {
 const f=fixture();f.ops.initializeManager(f.manager);
 const cursor={};f.world.global66a338=cursor;f.world.global663238=f.manager;
 f.world.global668a80={field274:5,flag2b:1};
 const q=f.manager.field124;q.words[0]=40;q.field90=1;
 createNativePettingCursor(cursor,f.world).tickPettingCursor(f.manager);
 assert.equal(q.field98,1);assert.equal(f.manager.field11c,40);assert.equal(f.manager.field120,-1);
 assert.equal(f.world.getPettingCursorManager(cursor),f.manager);
 f.world.global663238=null;assert.equal(f.world.getPettingCursorManager(cursor),null);
 f.world.global66a338=null;assert.equal(f.world.getCursorSprite({}),null);
});
test('cursor position wrapper writes shared rectangle and rereads clip result after live-table mutation', () => {
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0x3cdc),cursor=createNativeActorStorage(f.heap,raw,'alpo'),s=cursor.execution;
 Object.assign(s,{field0:{address:0x5b64c8},field140:0,field144:0,field148:20,field14c:10});
 const seen=[];
 f.world.dispatchNativeAlpoDrawPoint=(actor,table,slot)=>{
  assert.equal(actor,cursor);seen.push([table.address,slot]);
  if(slot===0x4c)s.field0={address:123};else {s.field140=10;s.field148=30;}
 };
 const output={};assert.equal(f.world.updateWorldCursorPosition(cursor,output,100,200),output);
 assert.deepEqual(output,{field0:20,field4:200});
 assert.deepEqual(seen,[[0x5b64c8,0x4c],[123,0x208]]);
 const d=new DataView(f.heap.bytes(raw).buffer);assert.equal(d.getInt32(0x144,true),195);assert.equal(d.getUint8(0x3bcc),1);
});
test('failed stack data allocation leaves constructor and pointer stores visible', () => {
 const f=fixture(),allocate=f.world.allocateNativePetConstruction;let calls=0;
 const error=new Error('allocation failed');f.world.allocateNativePetConstruction=n=>{if(++calls===2)throw error;return allocate(n);};
 assert.throws(()=>f.ops.initializeManager(f.manager),e=>e===error);
 assert.equal(f.manager.field124.field94,0);assert.equal(f.manager.field124.words,null);
 assert.equal(f.manager.field128,-1515870811);
});
test('input reset clears queue in source order and state selection composes actual cursor transitions',()=>{const f=fixture();f.ops.initializeManager(f.manager);f.world.global66a338={};f.world.global668a80={field274:5,flag2b:1};const q=f.manager.field124;q.field90=4;q.field98=2;f.manager.field120=17;f.world.resetNativeAlpoInputCursor(f.manager,0,0);assert.equal(q.field90,0);assert.equal(q.field98,0);assert.equal(f.manager.field130,-1);assert.equal(f.manager.field128,0);assert.equal(f.manager.field11c,0);assert.equal(f.manager.field120,17);f.world.resetNativeAlpoInputCursor(f.manager,0,1);assert.equal(f.manager.field120,-1);f.world.setNativeAlpoInputCursor(f.manager,5);assert.equal(f.manager.field128,5);assert.ok(q.field90>0);});

test('cursor publication reads the current Shell singleton through its actual bound accessor',()=>{
 const world={},globals={global668a80:null,global668a84:null,global668a88:null};bindNativeShellGlobals(world,globals);
 const getter=createNativeWorldCursor(world).hostServices.getCursorFrameMainWindow;
 assert.equal(getter(),null);const first={field274:2},next={field274:5};globals.global668a80=first;assert.equal(getter(),first);globals.global668a80=next;assert.equal(getter(),next);globals.global668a80=null;assert.equal(getter(),null);
});
