import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetCaseZSort } from '../../web/petz/native-pet-case-z-sort.js';
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';
import { constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE } from '../../web/petz/native-reference-link.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';

test('Case z-sort reads actual Case bounds live and returns native midpoint',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),api=createNativePetCaseZSort(world),s=actor.execution;
 Object.assign(s,{field140:10,field144:20,field148:40,field14c:61});const bounds=api.invoke(actor,NATIVE_CASE_TABLES.root,0x28);assert.deepEqual([bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],[10,20,40,61]);s.field14c=63;assert.equal(bounds.fieldc,63);const point={};assert.equal(api.invoke(actor,NATIVE_CASE_TABLES.root,0x34,point),point);assert.deepEqual(point,{field0:25,field4:41});assert.throws(()=>api.invoke(actor,{...NATIVE_CASE_TABLES.root},0x28),/invokeNativePetCaseVirtual/);
});
function fixture() {
  const actor = { execution: { field0: {}, field4924: 9, field492c: 7, flag4920: 1, flag3e0c: 0, field3d04: 3,
    field3b64: { field0: NATIVE_AREA_TABLES.root }, field3de8: 0, field3dec: 0, field3df8: 0, field3dfc: 0 } };
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});heap.bindView(actor,heap.hostServices.allocateNativePetConstruction(8));
  const world = { global66ab54: null,getNativePetCaseZSortStackBytes:n=>new Uint8Array(n).fill(0xa5) }, ops = createNativePetCaseZSort(world);
  return { actor, s: actor.execution, world, ops, heap };
}
test('repeated Case foot projections reload the geometry callback and expose distinct live rectangles', () => {
  const {actor, s, world, ops} = fixture();
  const table = s.field0 = {address: 0x5b88c0};
  s.field140 = 3;
  let first;
  world.getGazeBallOffset = function(receiver, ballz, offset, rect, ball) {
    assert.equal(this, world);
    assert.equal(receiver, actor);
    first = rect;
    rect.marker = true;
    return {x: rect.left, y: ball};
  };
  assert.deepEqual(ops.invoke(actor, table, 0xf8, {}, 6), {field0: 3, field4: 6});
  s.field140 = 8;
  world.getGazeBallOffset = function(receiver, ballz, offset, rect, ball) {
    assert.equal(this, world);
    assert.notEqual(first, rect);
    assert.equal(rect.marker, undefined);
    assert.equal(first.left, 8);
    return {x: rect.left + 1, y: ball};
  };
  assert.deepEqual(ops.invoke(actor, table, 0xf8, {}, 7), {field0: 9, field4: 7});
});
test('no shelf still queries feet twice and stores final feet/center after retiring actual case reference', () => {
  const f = fixture(), calls = []; let feet = 0;
  f.world.invokeNativePetCaseVirtual = (actor, table, slot, ...args) => {
    assert.equal(actor, f.actor); calls.push(slot);
    if (slot === 0x514) { feet++; Object.assign(args[0], { field0: feet, field4: feet + 10 }); return args[0]; }
    if (slot === 0x330) { assert.equal(args[0], null); return 0; }
    if (slot === 0x350) return 0;
    if (slot === 0x34) return { field0: 30, field4: 40 };
    assert.fail(slot.toString(16));
  };
  f.ops.handleCaseZSort(f.actor);
  assert.deepEqual(calls, [0x514, 0x330, 0x350, 0x514, 0x34]);
  assert.deepEqual([f.s.field4924, f.s.field3de8, f.s.field3dec, f.s.field3df0, f.s.field3df4], [0, 2, 12, 30, 40]);
});
test('foot selector keeps table captured before model mapping and uses facing-dependent strict Y choice', () => {
  const f = fixture(), initial = f.s.field0, changed = {}; let mapped = 0;
  f.world.invokeNativePetCaseVirtual = (actor, table, slot, ...args) => {
    if (slot === 0x354) return 0;
    if (slot === 0xe8) { mapped++; f.s.field0 = changed; return args[0] + 100; }
    if (slot === 0xf8) { assert.equal(table, mapped === 1 ? initial : changed); return { field0: args[1], field4: args[1] === 106 ? 8 : 3 }; }
    if (slot === 0x374) return 0;
    assert.fail(slot.toString(16));
  };
  const output = {}; assert.equal(f.ops.footPoint(f.actor, output), output);
  assert.deepEqual(output, { field0: 106, field4: 8 });
});
test('case movement reset retires all temporary links and preserves final live geometry reads', () => {
  const f = fixture(), head = {}; head.field4 = head; head.field8 = head;
  const target = { execution: { field0: {} }, field130: { field4: 0 } };
  f.world.global66ab54 = target; f.world.resolveReferenceLinkHead = () => head;
  f.world.getScriptCallbackGlobals = () => ({ flag2b: 0 });
  f.s.field492c = 0; f.s.field3df8 = 4; f.s.field3dfc = -3; f.s.field3e00 = 8;
  const calls = [];
  f.world.invokeNativePetCaseVirtual = (actor, table, slot, ...args) => {
    calls.push(slot);
    if (slot === 0x514) { Object.assign(args[0], { field0: 1000, field4: 1000 }); return args[0]; }
    if (slot === 0x330) return 0;
    if (slot === 0x350) return 1;
    if (slot === 0x28) return actor === target ? { field0: 0, field4: 0, field8: 10, fieldc: 10 } : { field0: 2000, field4: 2000, field8: 2100, fieldc: 2100 };
    if (slot === 0x298) { assert.equal(actor, target); assert.deepEqual(args.slice(1), [4, -3]); assert.notEqual(head.field4, head); return; }
    if (slot === 0x34) return { field0: 7, field4: 8 };
    assert.fail(slot.toString(16));
  };
  f.ops.handleCaseZSort(f.actor);
  assert.deepEqual([f.s.field3df8, f.s.field3dfc, f.s.field3e00, f.s.field492c], [0, 0, 0, 0]);
  assert.equal(head.field4, head); assert.equal(head.field8, head); assert.ok(calls.includes(0x298));
});
test('crossing moves the case with native clamps, emits captured voice, and retains its depth reference', () => {
  const f = fixture(), head = {}; head.field4 = head; head.field8 = head;
  const target = { execution: { field0: {} }, field130: { field4: 0 } }, voiceTable = f.s.field0, calls = [];
  let frame;f.world.getNativePetCaseZSortStackBytes=n=>frame=new Uint8Array(n).fill(0xa5);
  f.world.global66ab54 = target; f.world.resolveReferenceLinkHead = () => head;
  f.world.global66a820 = { field0: {} };
  f.world.getScriptCallbackGlobals = () => ({ flag2b: 0, field368: 5 });
  f.world.invokeNativePetCaseAreaVirtual = (area, table, slot, point) => {
    assert.equal(area, f.world.global66a820); assert.equal(slot, 0xbc); assert.deepEqual(point, { field0: 5, field4: 5 }); return -100;
  };
  f.world.nextRandom = () => { f.s.field0 = {}; return 0; };
  f.s.field492c = 0; f.s.field3dec = 9; f.s.field3b7c = constructNativeSpriteReference({});
  f.world.invokeNativePetCaseVirtual = (actor, table, slot, ...args) => {
    if (slot === 0x514) { Object.assign(args[0], { field0: 5, field4: 10 }); return args[0]; }
    if (slot === 0x330) return 0;
    if (slot === 0x350) return 1;
    if (slot === 0x28) return { field0: 0, field4: 0, field8: 10, fieldc: 10 };
    if ([0x374, 0x47c, 0x480, 0x2b8, 0x18c].includes(slot)) return 0;
    if (slot === 0x72c) return 100;
    if (slot === 0x34) {
      if (actor === target) { Object.assign(args[0], { field0: 20, field4: 30 }); return { field0: 999, field4: 999 }; }
      return { field0: 7, field4: 8 };
    }
    if (slot === 0x38) { assert.equal(actor, target); assert.deepEqual(args.slice(1), [21, 30]); calls.push('move'); return; }
    if (slot === 0x1ac) { assert.deepEqual(args, [0]); calls.push('update'); return; }
    if (slot === 0x2a4) { const bytes=f.heap.bytes(args[0],0,20);assert.equal(frame.length,88);assert.equal(bytes.buffer,frame.buffer);assert.equal(bytes.byteOffset,frame.byteOffset+0x1c);assert.equal(f.heap.readPointer(args[0],0),NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.heap.readPointer(args[0],4),f.heap.readPointer(args[0],8));assert.equal(f.heap.readPointer(args[0],12),target);assert.deepEqual([...bytes.subarray(16)],[165,165,165,165]); assert.equal(table, voiceTable); assert.deepEqual(args.slice(1), [306, 0, 90, 0, 0]); calls.push('voice'); return; }
    if (slot === 0x518) { assert.deepEqual(args, [5, 10, 1, 0]); calls.push('align'); return; }
    assert.fail(slot.toString(16));
  };
  f.ops.handleCaseZSort(f.actor);
  assert.deepEqual(calls, ['move', 'update', 'voice', 'align']);
  assert.deepEqual([f.s.field4924, f.s.field492c, f.s.field3df8, f.s.field3dfc, f.s.field3b8c, f.s.flag3b78], [1, 1, 1, 0, 3, 1]);
  assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.heap.bytes(frame),/owned allocation|released|freed/);
  assert.equal(f.s.field3b7c.fieldc, target); assert.equal(head.field4, f.s.field3b7c); assert.equal(head.field8, f.s.field3b7c);
});
test('classified native failure retires the active case reference without rolling back earlier writes', () => {
  const f = fixture(), head = {}; head.field4 = head; head.field8 = head;
  f.world.global66ab54 = { field130: { field4: 0 } }; f.world.resolveReferenceLinkHead = () => head;
  const failure = Object.assign(new Error('native callback'), { nativeCode: 7 });
  f.world.invokeNativePetCaseVirtual = (actor, table, slot, ...args) => {
    if (slot === 0x514) { Object.assign(args[0], { field0: 1, field4: 2 }); return args[0]; }
    assert.equal(slot, 0x330); assert.notEqual(head.field4, head); throw failure;
  };
  assert.throws(() => f.ops.handleCaseZSort(f.actor), error => error === failure);
  assert.equal(f.s.field4924, 0); assert.equal(head.field4, head); assert.equal(head.field8, head);
});

test('canonical CaseZSort composes real shelf predicate, model mapping and ball point defaults',()=>{
 const f=fixture(),ballz={};Object.assign(f.s,{field0:{address:0x5b7e28},field3080:ballz,field32dc:0,field140:10,field144:20,field148:30,field14c:60});
 const calls=[];f.world.getAdjValue=()=>0;
 f.world.getGazeBallOffset=(actor,resource,base,rect,ball)=>{assert.equal(actor,f.actor);assert.equal(resource,ballz);assert.equal(base,0x31b8);assert.deepEqual({...rect},{left:10,top:20,right:30,bottom:60});calls.push(ball);return {x:ball,y:ball+100};};
 f.ops.handleCaseZSort(f.actor);
 assert.deepEqual(calls,[22,23,22,23]);assert.deepEqual([f.s.field3de8,f.s.field3dec,f.s.field3df0,f.s.field3df4],[23,123,20,40]);
});


test('Case alignment preserves strict facing thresholds and detaches before pet callbacks', () => {
 for (const [side, feetY, angle, moves] of [[2,90,96,true],[2,90,97,false],[2,90,-97,false],[1,110,31,false],[1,110,32,true],[1,100,0,true],[2,90,-2147483648,true]]) {
  const f=fixture(),head={};head.field4=head;head.field8=head;
  const target={field130:{field4:0},execution:{field0:{}}};
  f.world.global66ab54=target;f.world.resolveReferenceLinkHead=()=>head;f.s.field492c=side;
  let moved=0;
  f.world.invokeNativePetCaseVirtual=(actor,table,slot,...args)=>{
   if(slot===0x28){assert.notEqual(head.field4,head);return {field0:1,field4:2,field8:3,fieldc:100};}
   assert.equal(head.field4,head);assert.equal(head.field8,head);
   if(slot===0x34){Object.assign(args[0],{field0:20,field4:50});return {field0:999,field4:999};}
   if(slot===0x374)return angle;
   if(slot===0x38){moved++;assert.deepEqual(args.slice(1),[20,150-feetY]);return;}
   assert.fail(slot.toString(16));
  };
  f.ops.alignToCase(f.actor,999,feetY,123,456);assert.equal(moved,Number(moves));
 }
});

test('Case alignment captures bottom before retiring reference and reloads side after angle callback',()=>{
 const f=fixture(),head={};head.field4=head;head.field8=head;
 f.world.global66ab54={field130:{field4:0},execution:{field0:{}}};f.world.resolveReferenceLinkHead=()=>head;f.s.field492c=2;
 const bounds={field0:0,field4:0,field8:10,fieldc:100};let angles=0,moves=0;
 f.world.invokeNativePetCaseVirtual=(actor,table,slot,...args)=>{
  if(slot===0x28)return bounds;
  if(slot===0x34){bounds.fieldc=900;Object.assign(args[0],{field0:1,field4:2});return args[0];}
  if(slot===0x374){angles++;f.s.field492c=1;return 97;}
  if(slot===0x38)moves++;
 };
 f.ops.alignToCase(f.actor,0,90,0,0);assert.equal(angles,1);assert.equal(moves,0);assert.equal(f.s.field492c,1);
});

test('canonical Case children use retained age traits and preserve explicit dispatch overrides',()=>{
 const traits=Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}));
 const actor={execution:{field0:{address:0x5b7e28},field4b64:{field9b0:{field0:traits}}}},world={},api=createNativePetCaseZSort(world);
 for(const [age,young,older] of [[-1,0,0],[0,1,0],[5,1,0],[6,0,1],[11,0,1],[12,0,0]]){
  traits[8].field4=age;assert.equal(Number(api.invoke(actor,actor.execution.field0,0x47c)),young);assert.equal(Number(api.invoke(actor,actor.execution.field0,0x480)),older);
 }
 world.invokeNativePetCaseVirtual=(owner,table,slot,...args)=>[owner,table,slot,...args];
 for(const slot of [0x47c,0x480,0x72c,0x18c,0x2a4,0x518,0x38])assert.deepEqual(api.invoke(actor,actor.execution.field0,slot,123),[actor,actor.execution.field0,slot,123]);
});
