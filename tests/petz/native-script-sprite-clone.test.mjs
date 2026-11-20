import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeScriptSpriteClone} from '../../web/petz/native-script-sprite-clone.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage, createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeScriptSpriteConstruction, NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES as T} from '../../web/petz/native-script-sprite-construction.js';
import {createNativeAlpoInitialization} from '../../web/petz/native-alpo-initialization.js';
import {createNativeReferenceLink, nativeReferenceRow, constructNativeSpriteReference, NATIVE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeFrameRequests} from '../../web/petz/native-frame-requests.js';
import {createNativeStackCommandStep} from '../../web/petz/native-stack-playback.js';
import {createNativeFrameUpdate} from '../../web/petz/native-frame-update.js';

function fixture() {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size).fill(0xa5)});
  const world = {...heap.hostServices};
  const source = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x343c), 'script');
  createNativeScriptSpriteConstruction(source, world).construct(1);
  const init = createNativeAlpoInitialization(source, world), stacks = [];
  for (let i = 0; i < 11; i++) {
    const stack = init.constructStack(world.allocateNativePetConstruction(0xa4));
    init.initStack(stack, 4); stack.field90 = 3; stack.field98 = i + 1;
    stack.words[0] = i * 10; stack.words[1] = -1; stack.words[2] = 0x76543210;
    stacks.push(stack); source.execution[`field${(i < 6 ? 0x3400 + i * 4 : 0x341c + (i - 6) * 4).toString(16)}`] = stack;
  }
  source.execution.field3418 = stacks[3];
  const api = createNativeScriptSpriteClone(world);
  return {heap, world, source, s: source.execution, stacks, api};
}

test('shared primary lookAtUser dispatch consumes no operand and preserves its call-local flag through alignment',()=>{
 const f=fixture(),s=f.s,active=f.stacks[3];s.field0={address:0x5b7e28};s.field2d64=0;s.field31f8=20;
 active.words.splice(0,4,0x4000001d,0x40000003,7,8);active.field90=4;active.field98=0;
 const context={callFlags:{lookAtUser:false}},calls=[];
 f.world.resetHeadEyes=()=>{assert.equal(context.callFlags.lookAtUser,true);calls.push('reset');};
 f.world.moveStackPlaybackRect=()=>{};f.world.checkStackPlaybackAlignment=()=>7;
 f.world.getStackPlaybackGlueBall=()=>1;f.world.moveStackPlaybackRectBall=()=>{};f.world.saveStackPlaybackReference=()=>{};
 f.world.getStackPlaybackResources=()=>({});
 assert.equal(createNativeStackCommandStep(f.source,f.world).stepCommands(context).frame,8);
 assert.equal(context.callFlags.lookAtUser,true);assert.deepEqual(calls,['reset']);assert.equal(active.field98,4);
 assert.equal(s.field31f8,27);assert.equal(f.source.fudgers['0x408'].field10,-27);assert.equal(f.source.fudgers['0x4c0'].field10,0);assert.equal(s.field3240,2);
});

test('shared random-eye command uses the live shell bounds and clears an actual intrusive gaze link',()=>{
 const f=fixture(),s=f.s,active=f.stacks[3],points=[],events=[];s.field0={address:0x5b7e28};s.field2d64=0;
 active.words.splice(0,2,0x4000001a,7);active.field90=2;active.field98=0;
 f.world.resetEyes=()=>events.push('reset');f.world.setEyesTarget=(actor,p)=>{assert.equal(actor,f.source);points.push(p);};
 let draws=0,reads=0;f.world.nextRandom=()=>{draws++;return draws===1?28:44;};f.world.getShlGlobals=()=>{reads++;return{field2ac:{left:10},field2b0:20,field2b4:110,field2b8:70};};
 assert.equal(createNativeStackCommandStep(f.source,f.world).stepCommands({callFlags:{}}).frame,7);
 assert.deepEqual(points,[{x:17,y:31}]);assert.deepEqual(events,['reset']);assert.equal(draws,2);assert.equal(reads,6);assert.equal(active.field98,2);assert.equal(s.field3384,null);
});

test('shared gaze selector fallback attaches real actors and writes only the native flag bytes',()=>{
 const f=fixture(),s=f.s,active=f.stacks[3],target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(target,f.world).construct(1);
 s.field0={address:0x5b7e28};s.field2d64=0;const bytes=f.heap.bytes(f.source);bytes.set([0xaa,0xbb,0xcc],0x3035);bytes.set([0xdd,0xee,0xff],0x3049);
 active.words.splice(0,5,0x4000001c,5,0x40000041,256,7);active.field90=5;active.field98=0;
 const selectors=[];f.world.resetHeadEyes=()=>{};f.world.resolveGazeSprite=(actor,selector)=>{assert.equal(actor,f.source);selectors.push(selector);return selector===5?null:target;};
 createNativeStackCommandStep(f.source,f.world).stepCommands({callFlags:{}});
 assert.deepEqual(selectors,[5,1]);assert.equal(s.field3384,target);assert.equal(target.execution.field3430.field4,s.field3378);assert.equal(s.flag3034,1);assert.equal(s.flag3048,1);
 assert.deepEqual([...bytes.slice(0x3035,0x3038)],[0xaa,0xbb,0xcc]);assert.deepEqual([...bytes.slice(0x3049,0x304c)],[0xdd,0xee,0xff]);
});

test('shared frame update admits each recovered call-local producer and preserves post-publication ordering',()=>{
 for(const flag of ['initializeAlignment','initializeThrow','lookAtUser']){
  const f=fixture(),s=f.s,events=[],rect={left:0,top:0,right:20,bottom:20};
  Object.assign(s,{field2f94:0,field304c:0,field302c:0,field2f90:0,field2df4:1,field2df0:3,field2d54:0,flag2dc4:0,field31f8:20,field32ec:null,field3080:{field150:3}});
  f.source.stackReset.capturedValues[1]=91;
  f.stacks[3].field98=0;f.stacks[3].field90=3;
  Object.assign(f.world,{
   getFrameUpdateDrawRect:()=>rect,saveStackPlaybackReference:()=>{},
   stepStackCommands(a,context){context.callFlags[flag]=true;context.glueBall=1;return{kind:'frame',frame:7,continuation:0x484a86};},
   updateFrameUpdateFrame:()=>{},getFrameUpdateAlignment:()=>64,checkStackPlaybackAlignment:()=>7,
   moveStackPlaybackRectBall:()=>{},getFrameUpdateHoldPoint:()=>({x:10,y:20}),constrainFrameUpdateRect:()=>{},contactFrameUpdate:()=>{},
   publishFrameUpdateRect:()=>events.push('publish'),initializeFrameUpdateAlignment:()=>events.push('initializeAlignment'),initializeFrameUpdateThrow:()=>events.push('initializeThrow'),
  });
  createNativeFrameUpdate(f.source,f.world).popScript();assert.deepEqual(events,flag==='lookAtUser'?['publish']:['publish',flag]);
  assert.equal(s.field3244,91);assert.equal(s.field3248,50);
  if(flag==='lookAtUser')assert.equal(f.source.fudgers['0x408'].field10,-27);
 }
});

test('full prediction round trip restores raw bytes and all11 stacks without replacing live identities', () => {
  const f = fixture(), {heap, source, s, api, stacks} = f;
  const baseline = heap.diagnostics(), raw = heap.bytes(source).slice(0x1cc, 0x3070);
  const snapshot = api.clone(source, 0); s.field32ec = snapshot;
  assert.equal(snapshot.execution.field0, T.root); assert.equal(snapshot.execution.flag134, 1);
  assert.notEqual(snapshot.execution.field3168, s.field3168);
  for (const stack of stacks) { assert.equal(stack.field4, 1); stack.words[0] = 77; stack.field98 = 99; }
  s.field1d8 = 999; s.flag3048 = 22; s.field33ec = 55;
  api.restore(source, snapshot);
  assert.deepEqual(heap.bytes(source).slice(0x1cc, 0x3070), raw);
  assert.equal(s.field32ec, snapshot); assert.equal(s.field33ec, 55);
  assert.equal(s.field3418, stacks[3]);
  for (const [i, stack] of stacks.entries()) { assert.equal(stack.field4, 0); assert.equal(stack.words[0], i * 10); assert.equal(stack.field98, i + 1); }
  api.destroy(snapshot, 1); s.field32ec = 0;
  assert.deepEqual(heap.diagnostics(), baseline);
  assert.throws(() => heap.bytes(snapshot), /freed/);
});

test('cursor-only prediction saves just the source active cursor and uses the live snapshot flag on restore', () => {
  const f = fixture(), active = f.stacks[3], original = active.field98, depth = active.field84, baseline = f.heap.diagnostics();
  const snapshot = f.api.clone(f.source, 257); f.s.field32ec = snapshot;
  assert.equal(snapshot.execution.flag135, 1); assert.equal(active.field84, depth + 1);
  assert.equal(active.savedPositions[depth + 1], original);
  for (const stack of f.stacks) assert.equal(stack.field4, 0);
  active.field98 = 123; active.words[0] = 456;
  f.api.restore(f.source, snapshot);
  assert.equal(active.field98, original); assert.equal(active.field84, depth); assert.equal(active.words[0], 456);
  f.api.destroy(snapshot, 1); f.s.field32ec = 0;
  assert.deepEqual(f.heap.diagnostics(), baseline);
});

test('history vectors deep-copy and grow while base-owned members and padding remain destination-owned', () => {
  const f = fixture();
  for (const [base, width] of [[0x160,16],[0x16c,4],[0x194,16],[0x1a0,4]]) {
    f.api.resize(f.s, base, 51, width);
    f.heap.bytes(f.s[`field${base.toString(16)}`]).fill(base & 255);
  }
  f.s.flag136 = 9; f.s.field140 = -99; f.s.field178 = 123;
  f.heap.bytes(f.source)[0x139] = 77;
  const snapshot = f.api.clone(f.source, 1), d = snapshot.execution;
  assert.equal(d.flag136, 9); assert.equal(d.field140, -99); assert.equal(d.field178, 123);
  assert.equal(f.heap.bytes(snapshot)[0x139], 77);
  assert.equal(d.field4, null); assert.equal(d.flag134, 1);
  for (const [base, width] of [[0x160,16],[0x16c,4],[0x194,16],[0x1a0,4]]) {
    const name = `field${base.toString(16)}`;
    assert.notEqual(d[name], f.s[name]); assert.equal(d[`field${(base+4).toString(16)}`], 51);
    assert.equal(d[`field${(base+8).toString(16)}`], 100);
    assert.deepEqual(f.heap.bytes(d[name],0,51*width),f.heap.bytes(f.s[name],0,51*width));
  }
  f.s.field32ec = snapshot; f.api.restore(f.source,snapshot); f.api.destroy(snapshot,1);
});

test('snapshot links retain the original resource rings and Ballz count, then detach on deletion', () => {
  const f=fixture(), target=f.source, links=createNativeReferenceLink({resolveReferenceLinkHead:()=>f.s.field3430});
  links.assign(f.s.field3324,target);
  const ballz={field174:0,field168:{field0:NATIVE_REFERENCE_LINK_VTABLE}};
  ballz.field168.field4=ballz.field168;ballz.field168.field8=ballz.field168;
  f.api.assignBallz(f.s.field3074,ballz);
  const snapshot=f.api.clone(f.source,1), d=snapshot.execution;
  assert.equal(ballz.field174,2);assert.equal(d.field3324.fieldc,target);
  assert.equal(f.s.field3430.field4,d.field3324);
  f.s.field32ec=snapshot;f.api.restore(f.source,snapshot);f.api.destroy(snapshot,1);
  assert.equal(ballz.field174,1);assert.equal(ballz.field168.field4,f.s.field3074);
  assert.equal(f.s.field3430.field4,f.s.field3324);
});

test('BallState retained rows deep-copy references and release every cloned row',()=>{
  const f=fixture(), raw=f.world.allocateNativePetConstruction(16), views=createNativeHeapRecordViews(f.heap,raw);
  for(const offset of [0,4,8,12])views.pointers.add(offset);
  const row=views.record(0,16);row.field0=NATIVE_REFERENCE_LINK_VTABLE;row.field4=row;row.field8=row;row.fieldc=null;
  const links=createNativeReferenceLink({resolveReferenceLinkHead:()=>f.s.field3430});links.assign(row,f.source);
  const retained=f.s.field3168;f.world.freeNativePetConstruction(retained.field0);retained.field0=raw;retained.field4=1;retained.field8=1;
  const baseline=f.heap.diagnostics(),snapshot=f.api.clone(f.source,1),copy=snapshot.execution.field3168;
  assert.notEqual(copy,retained);assert.notEqual(copy.field0,retained.field0);assert.equal(copy.field4,1);
  assert.equal(f.heap.readPointer(copy.field0,12),f.source);
  f.s.field32ec=snapshot;f.api.restore(f.source,snapshot);f.api.destroy(snapshot,1);
  assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.s.field3430.field4,row);
});

test('allocation failure and native constructor failure retain exactly their completed prefixes',()=>{
  const f=fixture();f.world.allocateNativePetConstruction=()=>null;
  assert.throws(()=>f.api.clone(f.source,0),/nonnull clone allocation/);
  const g=fixture(),allocate=g.world.allocateNativePetConstruction,baseline=g.heap.diagnostics();let raw,calls=0;
  g.world.allocateNativePetConstruction=size=>{if(++calls===1)return raw=allocate(size);throw{nativeCode:7};};
  assert.throws(()=>g.api.clone(g.source,0),e=>e.nativeCode===7);
  assert.throws(()=>g.heap.bytes(raw),/freed/);assert.deepEqual(g.heap.diagnostics(),baseline);
});

test('a failure during stack saving keeps the clone and earlier saved stacks, without invented cleanup',()=>{
  const f=fixture(),allocate=f.world.allocateNativePetConstruction;let snapshot;
  f.world.allocateNativePetConstruction=size=>{const value=allocate(size);if(size===0x343c)snapshot=value;return value;};
  f.s.field3408=null;
  assert.throws(()=>f.api.clone(f.source,0),/stack record/);
  assert.equal(f.stacks[0].field4,1);assert.equal(f.stacks[1].field4,1);assert.equal(f.stacks[3].field4,0);
  assert.equal(f.heap.bytes(snapshot).length,0x343c);assert.equal(f.s.field32ec,0);
});

test('native alignment opcodes produce requests on shared heap actors without a feature flag',()=>{
  const f=fixture(), stack=f.stacks[3], words=[0x40000004,-11,123,456,0x40000005,7];
  const raw=f.world.allocateNativePetConstruction(words.length*4);stack.words=raw;
  words.forEach((v,i)=>{stack.words[i]=v;});stack.field90=words.length;stack.field98=0;
  const context={callFlags:{initializeAlignment:false}};
  assert.equal(createNativeStackCommandStep(f.source,f.world).stepCommands(context).frame,7);
  assert.deepEqual([f.s.field2dc8,f.s.field2dcc,f.s.field2dd0,f.s.flag2dc5],[-11,123,456,0]);
  assert.equal(context.callFlags.initializeAlignment,true);
});

test('alignment prediction uses the native snapshot lifecycle and stores binary32 increments in heap bytes',()=>{
  const f=fixture(),stack=f.stacks[3];stack.field98=0;stack.words[0]=1;stack.words[1]=2;stack.words[2]=0x40000002;stack.field90=3;
  Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40,field2dc8:-11,field2dcc:100,field2dd0:200});
  let steps=0;f.world.advanceFrameRequestPrediction=()=>{steps++;stack.field98++;f.s.field140+=10;f.s.field148+=10;};
  f.world.getFrameRequestRect=()=>({left:f.s.field140,top:f.s.field144,right:f.s.field148,bottom:f.s.field14c});
  const baseline=f.heap.diagnostics();createNativeFrameRequests(f.source,f.world).initializeAlignRequest();
  assert.equal(steps,2);assert.equal(stack.field98,0);assert.equal(f.s.field32ec,null);
  assert.deepEqual([f.s.field140,f.s.field148,f.s.flag2dc4,f.s.field2de8],[10,30,1,2]);
  const raw=f.heap.bytes(f.source),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  assert.equal(view.getFloat32(0x2dd4,true),30);assert.equal(view.getFloat32(0x2dd8,true),85);
  assert.deepEqual(f.heap.diagnostics(),baseline);
});

test('alignment accumulators read actual binary32 storage and preserve truncation before the live sum',()=>{
  const f=fixture(),raw=f.heap.bytes(f.source),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  view.setFloat32(0x2dd4,0.75,true);view.setFloat32(0x2dd8,-0.25,true);view.setFloat32(0x2ddc,0.5,true);view.setFloat32(0x2de0,-0.5,true);
  f.s.field2de4=0;f.s.field2de8=2;f.s.flag2dc4=1;
  const rect={left:10,top:20,right:30,bottom:40};createNativeFrameRequests(f.source,f.world).processAlignRequest(rect);
  assert.deepEqual(rect,{left:11,top:20,right:31,bottom:40});
  assert.equal(view.getFloat32(0x2ddc,true),1.25);assert.equal(view.getFloat32(0x2de0,true),-0.75);
  assert.equal(f.s.field2de4,1);assert.equal(f.s.flag2dc4,1);
});

function seedRetainedClone(f, spare=false){
 const r=f.s.field3168;f.world.freeNativePetConstruction(r.field0);r.field0=f.world.allocateNativePetConstruction(64);r.field4=1;r.field8=4;
 const row=constructNativeSpriteReference(nativeReferenceRow(r.field0,0));createNativeReferenceLink({resolveReferenceLinkHead:()=>f.s.field3430}).assign(row,f.source);
 if(spare){const dead=f.world.allocateNativePetConstruction(16);f.heap.writePointer(r.field0,44,dead);f.world.freeNativePetConstruction(dead);}
 return r;
}
test('actual clone ignores freed spare resource and preserves deep retained resource',()=>{
 const f=fixture(),r=seedRetainedClone(f,true),baseline=f.heap.diagnostics(),snapshot=f.api.clone(f.source,1);
 assert.equal(f.heap.readPointer(snapshot.execution.field3168.field0,12),f.source);
 f.s.field32ec=snapshot;f.api.restore(f.source,snapshot);assert.equal(f.heap.readPointer(r.field0,12),f.source);
 f.api.destroy(snapshot,1);f.s.field32ec=null;assert.deepEqual(f.heap.diagnostics(),baseline);
});
test('actual restore into raw-first retained allocation preserves resource and ring after clone destruction',()=>{
 const f=fixture(),r=seedRetainedClone(f),snapshot=f.api.clone(f.source,1),links=createNativeReferenceLink(f.world);
 links.destroy(nativeReferenceRow(r.field0,0),0);f.world.freeNativePetConstruction(r.field0);
 r.field0=f.world.allocateNativePetConstruction(64);r.field4=0;r.field8=4;
 f.s.field32ec=snapshot;f.api.restore(f.source,snapshot);
 assert.equal(r.field4,1);assert.equal(f.heap.readPointer(r.field0,12),f.source,'restore retained resource');
 f.api.destroy(snapshot,1);f.s.field32ec=null;
 const row=nativeReferenceRow(r.field0,0);assert.equal(row.fieldc,f.source);assert.equal(f.s.field3430.field4,row);assert.equal(f.s.field3430.field8,row);
});

test('actual restore growth skips freed spare destination rows before retained resize',()=>{
 const f=fixture(),r=seedRetainedClone(f,true),snapshot=f.api.clone(f.source,1),s=snapshot.execution.field3168;
 const links=createNativeReferenceLink({resolveReferenceLinkHead:()=>f.s.field3430});links.destroy(nativeReferenceRow(s.field0,0),0);f.world.freeNativePetConstruction(s.field0);
 s.field0=f.world.allocateNativePetConstruction(128);s.field4=5;s.field8=8;
 for(let i=0;i<5;i++){const row=constructNativeSpriteReference(nativeReferenceRow(s.field0,i));if(i===0)links.assign(row,f.source);}
 f.s.field32ec=snapshot;f.api.restore(f.source,snapshot);
 assert.equal(r.field4,5);assert.equal(f.heap.readPointer(r.field0,12),f.source);
 f.api.destroy(snapshot,1);f.s.field32ec=null;assert.equal(f.heap.readPointer(r.field0,12),f.source);
});
