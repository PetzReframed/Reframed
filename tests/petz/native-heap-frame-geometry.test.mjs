import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { nativeBallzFrameStorage, nativeBallzRetainedStorage, prepareNativeBallzStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeBallFrameConstruction } from '../../web/petz/native-ball-frame-construction.js';
import { createNativeRawFrameStorage } from '../../web/petz/native-raw-frame-storage.js';
import { createNativeCartesianPoseCache, createNativeCartesianPoseState, getNativeCartesianDrawingFrame } from '../../web/petz/native-cartesian-pose-cache.js';
import { createNativeHeapFrameGeometry } from '../../web/petz/native-heap-frame-geometry.js';
import { createNativeRetainedVector } from '../../web/petz/native-retained-vector.js';

function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const world = { ...memory.hostServices }, allocate = world.allocateNativePetConstruction;
  const host = createNativeHeapFrameGeometry(world); Object.assign(world, host.hostServices);
  const actor = allocate(0x4000), views = createNativeHeapRecordViews(memory, actor);
  actor.execution = views.record(0, actor.length);
  const node = prepareNativeBallzStorage(memory, allocate(0xb220));
  actor.execution.field3080 = node; node.fieldc = node; node.field4 = node;
  Object.assign(node, { field150: 1, field10c0: 0, field154: 2, field158: 0, field9a18: 0 });
  node.field184 = { field18: 0, field1b268: 0, field74: [0], field323c: 0,
    field8a0: -1, field8a4: -1, field15108: 0, field35cc: [0], field8: 1, field322c: 0 };
  node.field188[0] = 10;
  world.allocateBallFrameRetained = size => nativeBallzRetainedStorage(allocate(size));
  const constructor = createNativeBallFrameConstruction(world);
  for (let i = 0; i < 4; i++) node.field10cc[i] = constructor.construct(nativeBallzFrameStorage(allocate(0x550)), 1);
  const source = constructor.construct(nativeBallzFrameStorage(allocate(0x550)), 1);
  const raw = createNativeRawFrameStorage(allocate(26), 1);
  raw.points[0][0] = 10; raw.points[0][1] = 20; raw.points[0][2] = 30;
  raw.rotations[0][0] = -3; raw.trailingBytes[0] = 0xe7;
  const state = createNativeCartesianPoseState(new Uint32Array(memory.bytes(actor).buffer, memory.bytes(actor).byteOffset + 0x31b8, 77));
  state.fielde4 = source.fieldf4; state.field14 = 256; state.field3c = 256;
  const events = [];
  world.getRawFrameNode = (_actor, pointer) => { assert.equal(pointer, node); return pointer; };
  world.acquireRawFrame = (_actor, pointer, id) => { assert.equal(pointer, node); events.push(['acquire', id]); return raw; };
  world.releaseRawFrame = (_actor, pointer, id) => { assert.equal(pointer, node); events.push(['release', id, state.field104]); };
  return { memory, world, actor, node, state, raw, events, allocate };
}

test('heap cold pose copies packed records and publishes before release; warm pose remains aliased', () => {
  const f = fixture(), pose = f.world.getFrameGeometryPose(f.actor, f.node, 0x31b8);
  assert.deepEqual([...pose.points[0]], [10, 20, 30]);
  assert.deepEqual(f.events, [['acquire', 0], ['release', 0, 0]]);
  assert.equal(f.state.field104, 0); assert.equal(f.state.field108, 10);
  const frame = f.node.field10cc[f.node.field7b28];
  assert.equal(frame.field544.rotations[0][0], -3); assert.equal(frame.field544.trailingBytes[0], 0xe7);
  f.raw.points[0][0] = 100;
  f.world.getFrameGeometryPose(f.actor, f.node, 0x31b8);
  assert.equal(f.events.length, 2);
  frame.field544.points[0][0] = 77; assert.equal(pose.points[0][0], 77);
});

test('cold failure retains copied cache validity and acquired raw lease', () => {
  const f = fixture(); f.node.field184.field74 = [];
  assert.throws(() => f.world.getFrameGeometryPose(f.actor, f.node, 0x31b8), /body areas/);
  assert.deepEqual(f.events, [['acquire', 0]]);
  assert.equal(f.node.field10cc[f.node.field7b28].field130, 1);
});

test('cold Cartesian draw exposes one complete live state to geometry and bounds before release',()=>{
 const f=fixture(),seen=[];
 for(const name of ['computeCartesianPoseGeometry','computeCartesianPoseBounds']){
  const original=f.world[name];
  f.world[name]=function(actor,node,state,...rest){
   assert.equal(Object.getOwnPropertyNames(state).filter(key=>key.startsWith('field')).length,77);
   assert.equal(state.words,f.state.words);
   seen.push(state);
   return original.call(this,actor,node,state,...rest);
  };
 }
 const frame=getNativeCartesianDrawingFrame(f.actor,f.world,f.node,f.state.words,assert.fail);
 assert.deepEqual(f.events,[['acquire',0],['release',0,0]]);
 assert.equal(seen.length,2);
 assert.equal(seen[0],seen[1]);
 assert.equal(f.state.field108,10);
 assert.equal(frame,f.node.field10cc[f.node.field7b28]);
});

test('heap cold Cartesian pose transfers 77 private DWORDs once and matches checked frame bytes',()=>{
 function draw(observed){
  const f=fixture(),frame=f.node.field10cc[1],destination=frame.state.words;
  if(observed){
   const state=Object.getOwnPropertyDescriptor(frame,'state');
   Object.defineProperty(frame,'state',{...state,get(){return state.get.call(this);}});
  }
  const bulk=[],set=Uint32Array.prototype.set;
  try{
   Uint32Array.prototype.set=function(source,...args){
    if(this===destination)bulk.push(source.byteLength);
    return set.call(this,source,...args);
   };
   f.world.getFrameGeometryPose(f.actor,f.node,0x31b8);
   f.world.getFrameGeometryPose(f.actor,f.node,0x31b8);
  }finally{Uint32Array.prototype.set=set;}
  return {bulk,frame:[...f.memory.bytes(frame)],input:[...f.state.bytes],events:f.events,
   point:[...frame.field544.points[0]],rotation:[...frame.field544.rotations[0]]};
 }
 const {bulk,...canonical}=draw(false),{bulk:checkedBulk,...checked}=draw(true);
 assert.deepEqual(canonical,checked);
 assert.deepEqual(canonical.point,[10,20,30]);assert.equal(canonical.events.length,2);
 assert.deepEqual(checkedBulk,[]);assert.deepEqual(bulk,[308]);
});

test('Cartesian pose miss preserves forward overlap and shared destination stores',()=>{
 for(const shared of [false,true]){
  const f=fixture(),frame=f.node.field10cc[1],input=f.state.words;
  for(let i=0;i<input.length;i++)input[i]=i+1;
  const destination=shared?new Uint32Array(new SharedArrayBuffer(308)):
   new Uint32Array(input.buffer,input.byteOffset+4,77);
  frame.state=createNativeCartesianPoseState(destination);
  const retained=frame.fieldf4,cache=createNativeCartesianPoseCache(f.actor,f.world);
  f.world.copyCartesianPoseRetainedState=(actor,dst,src)=>{
   assert.equal(actor,f.actor);assert.equal(dst,retained);assert.equal(src,shared?58:1);
   throw Error('after MOVSD');
  };
  const set=Uint32Array.prototype.set;let bulk=0;
  try{
   Uint32Array.prototype.set=function(...args){if(this===destination)bulk++;return set.apply(this,args);};
   assert.throws(()=>cache.get(f.node,f.state),/after MOVSD/);
  }finally{Uint32Array.prototype.set=set;}
  assert.equal(bulk,0);
  assert.deepEqual([...destination],Array.from({length:77},(_,i)=>shared?i+1:1));
 }
});

test('Cartesian pose miss preserves the completed DWORD prefix when its heap frame is freed',()=>{
 const f=fixture(),frame=f.node.field10cc[1],words=frame.state.words;
 const untouched=[...words.subarray(3,5)];
 f.state.words.set([11,22,33,44,55]);
 const retained=Object.getOwnPropertyDescriptor(frame,'fieldf4'),bytes=f.memory.bytes;
 let copying=false,reads=0;
 Object.defineProperty(frame,'fieldf4',{...retained,get(){
  const result=retained.get.call(this);copying=true;return result;
 }});
 f.memory.bytes=function(value,...rest){
  if(copying&&value===frame&&++reads===4)f.world.freeNativePetConstruction(frame);
  return bytes.call(this,value,...rest);
 };
 assert.throws(()=>f.world.getFrameGeometryPose(f.actor,f.node,0x31b8),/freed/);
 assert.deepEqual([...words.subarray(0,5)],[11,22,33,...untouched]);assert.equal(reads,4);
});

test('alignment reads actual DWORD headings and releases sentinel acquisition before reread', () => {
  const f = fixture(), headings = f.allocate(8), words = new Int32Array(headings.buffer, headings.byteOffset, 2);
  words.set([9998, -20]); f.node.field144 = headings;
  f.world.releaseRawFrame = (_actor, node, frame) => { assert.equal(node, f.node); assert.equal(frame, 0); words[0] = 30; };
  assert.equal(f.world.getRawFrameAlignment(f.actor, f.node, 0, 1), 50);
});

test('retained-vector copying grows actual allocation and preserves embedded reference links', () => {
  const f = fixture(), source = f.world.getCartesianPoseRetainedState(f.actor, f.state.fielde4);
  const rows = f.world.allocateRetainedReferences(32);
  createNativeRetainedVector(f.world).construct(rows, 0, 2);
  source.field0 = rows; source.field4 = 2; source.field8 = 2;
  const frame = f.node.field10cc[1], destination = f.world.getCartesianPoseRetainedState(f.actor, frame.fieldf4);
  const embedded = destination.fieldc, old = destination.field0;
  f.world.getFrameGeometryPose(f.actor, f.node, 0x31b8);
  assert.equal(destination.field4, 2); assert.equal(destination.field8, 2);
  assert.equal(destination.fieldc, embedded);
  assert.equal(f.memory.owner(destination.field0).length, 32);
  assert.throws(() => f.memory.bytes(old), /freed/);
  const allocation = f.memory.owner(destination.field0);
  assert.equal(f.memory.readPointer(allocation, 4), f.memory.readPointer(allocation, 8));
  assert.equal(f.memory.readPointer(allocation, 28), null);
});

test('FrameUpdate drawRect is the same mutated rectangle used by native move-ball geometry', () => {
  const f = fixture(), bytes = f.memory.bytes(f.actor);
  const previous = createNativeCartesianPoseState(new Uint32Array(bytes.buffer, bytes.byteOffset + 0x3084, 77));
  previous.words.set(f.state.words); previous.field14 = 128;
  const drawRect = { left: 100, top: 200, right: 110, bottom: 210 }, context = { drawRect };
  f.world.moveStackPlaybackRectBall(f.actor, f.node, context, 0);
  assert.equal(context.drawRect, drawRect); assert.equal('rect' in context, false);
  assert.equal(drawRect.right - drawRect.left, 20);
  assert.equal(drawRect.bottom - drawRect.top, 20);
  assert.equal(f.events.filter(row => row[0] === 'acquire').length, 2);
});

test('raw move consumes live parser DWORD rows without copying or replacing storage', () => {
  const f = fixture(), allocation = f.allocate(20), moves = new Int32Array(allocation.buffer, allocation.byteOffset, 5);
  moves.set([0, 5, -4, 3, 0]);
  f.node.field184.field12908 = moves; f.node.field184.field12904 = 1;
  f.node.field164 = f.allocate(32); f.raw.rotations[0] = [0, 0, 0];
  const header = { fieldae: [1], field496: [f.allocate(48)], fieldc66: [0] };
  f.world.getRawModificationHeader = () => header;
  f.world.lockRawFrameMemory = () => header;
  f.world.getRawFramePointer = () => f.raw;
  f.world.unlockRawFrameMemory = () => {};
  f.world.moveRawBallz(f.actor, f.node, 0);
  assert.deepEqual([...f.raw.points[0]], [15, 16, 33]);
  moves[1] = 7;
  f.world.moveRawBallz(f.actor, f.node, 0);
  assert.deepEqual([...f.raw.points[0]], [22, 12, 36]);
  assert.equal(f.node.field184.field12908, moves);
});


test('playback captures the live canonical Ballz receiver, independent of the legacy resource bundle', () => {
  const f = fixture();
  f.actor.stackReset = { resources: { legacy: true } };
  const captured = f.world.getStackPlaybackResources(f.actor);
  assert.equal(captured, f.node);
  const replacement = prepareNativeBallzStorage(f.memory, f.allocate(0xb220));
  f.actor.execution.field3080 = replacement;
  assert.equal(f.world.getStackPlaybackResources(f.actor), replacement);
  assert.equal(captured, f.node);
  assert.equal(f.memory.owner(captured), f.memory.owner(f.node));
});


test('raw-offset host retains captured Ballz across live resource replacement and releases after differences',()=>{
 const f=fixture(),headings=f.allocate(8),words=new Int32Array(headings.buffer,headings.byteOffset,2);words.set([64,0]);f.node.field144=headings;
 const next=prepareNativeBallzStorage(f.memory,f.allocate(0xb220));next.field4=f.node;next.field158=1;next.field154=1;next.field144=f.allocate(4);f.node.field4=next;f.node.field154=1;
 const second=createNativeRawFrameStorage(f.allocate(26),1);second.points[0]=[2,3,4];
 const events=[];f.world.acquireRawFrame=(a,node,id)=>{assert.equal(a,f.actor);assert.equal(node,f.node);events.push(['acquire',id]);if(id===1)f.actor.execution.field3080=next;return id===0?f.raw:second;};
 f.world.releaseRawFrame=(a,node,id)=>{assert.equal(a,f.actor);assert.equal(node,id===0?f.node:next);events.push(['release',id]);f.raw.points[0]=[1000,2000,3000];second.points[0]=[700,800,900];};
 assert.deepEqual(f.world.getFrameUpdateRawOffset(f.actor,f.node,0,1,0),{x:6,y:17,z:32});
 assert.deepEqual(events,[['acquire',0],['acquire',1],['release',0],['release',1]]);
});

test('spatial raw offset uses the same original signed differences and explicit receiver',()=>{
 const f=fixture(),headings=f.allocate(8);new Int32Array(headings.buffer,headings.byteOffset,2).set([0,0]);f.node.field144=headings;
 const second=createNativeRawFrameStorage(f.allocate(26),1);second.points[0]=[-20,40,-10];
 f.world.acquireRawFrame=(_a,node,id)=>{assert.equal(node,f.node);return id===0?f.raw:second;};
 assert.deepEqual(f.world.getSpatialRawOffset(f.actor,f.node,0,1,0),{x:30,y:-20,z:40});
 assert.equal(f.events.filter(e=>e[0]==='release').length,2);
});

test('pose retained lists shrink across independently created heap geometry adapters',()=>{
 const f=fixture(),source=f.world.getCartesianPoseRetainedState(f.actor,f.state.fielde4),rows=f.world.allocateRetainedReferences(128);
 createNativeRetainedVector(f.world).construct(rows,0,8);source.field0=rows;source.field4=8;source.field8=8;
 const token=f.node.field10cc[1].fieldf4,destination=f.world.getCartesianPoseRetainedState(f.actor,token);
 f.world.copyCartesianPoseRetainedState(f.actor,token,f.state.fielde4);assert.equal(destination.field4,8);
 const other=createNativeHeapFrameGeometry({...f.memory.hostServices}).hostServices;
 source.field4=0;other.copyCartesianPoseRetainedState(f.actor,token,f.state.fielde4);assert.equal(destination.field4,0);
});

 test('petting contact acquires the shared Cartesian frame and preserves its radii and storage aliases', () => {
  const f = fixture(), frame = f.world.getPettingCartesianPose(f.actor, f.node, 0x31b8);
  assert.equal(frame, f.node.field10cc[f.node.field7b28]);
  assert.deepEqual([...frame.field544.points[0]], [10, 20, 30]);
  assert.deepEqual(f.events, [['acquire', 0], ['release', 0, 0]]);
  const geometry = f.world.getFrameGeometryPose(f.actor, f.node, 0x31b8);
  assert.equal(geometry.points, frame.field544.points);
  assert.equal(f.events.length, 2);
  assert.throws(() => f.world.getPettingCartesianPose(f.actor, f.node, 0x3084), /petting BallState/);
});

test('a fresh adapter copies pose retained lists without reading a freed sprite left past the count',()=>{
 // RetainedVector destruction (4929b0) keeps the rows' +c words, so a row past the count can still name a
 // sprite that was dropped and freed. The copy (45aee0) never reads those rows; the port must not resolve them.
 const f=fixture(),source=f.world.getCartesianPoseRetainedState(f.actor,f.state.fielde4),rows=f.world.allocateRetainedReferences(64);
 createNativeRetainedVector(f.world).construct(rows,0,4);source.field0=rows;source.field4=1;source.field8=4;
 const token=f.node.field10cc[1].fieldf4,destination=f.world.getCartesianPoseRetainedState(f.actor,token),freed=f.allocate(16);
 f.memory.writePointer(f.memory.owner(rows),2*16+12,freed);f.world.freeNativePetConstruction(freed);
 const other=createNativeHeapFrameGeometry({...f.memory.hostServices}).hostServices;
 other.copyCartesianPoseRetainedState(f.actor,token,f.state.fielde4);assert.equal(destination.field4,1);
});
