import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetCaseZSort } from '../web/native-pet-case-z-sort.js';
import { NATIVE_AREA_TABLES } from '../web/native-area-construction.js';
import { constructNativeSpriteReference } from '../web/native-reference-link.js';
function fixture() {
  const actor = { execution: { field0: {}, field4924: 9, field492c: 7, flag4920: 1, flag3e0c: 0, field3d04: 3,
    field3b64: { field0: NATIVE_AREA_TABLES.root }, field3de8: 0, field3dec: 0, field3df8: 0, field3dfc: 0 } };
  const world = { global66ab54: null }, ops = createNativePetCaseZSort(world);
  return { actor, s: actor.execution, world, ops };
}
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
    if (slot === 0x2a4) { assert.equal(table, voiceTable); assert.deepEqual(args.slice(1), [306, 0, 90, 0, 0]); calls.push('voice'); return; }
    if (slot === 0x518) { assert.deepEqual(args, [5, 10, 1, 0]); calls.push('align'); return; }
    assert.fail(slot.toString(16));
  };
  f.ops.handleCaseZSort(f.actor);
  assert.deepEqual(calls, ['move', 'update', 'voice', 'align']);
  assert.deepEqual([f.s.field4924, f.s.field492c, f.s.field3df8, f.s.field3dfc, f.s.field3b8c, f.s.flag3b78], [1, 1, 1, 0, 3, 1]);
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
