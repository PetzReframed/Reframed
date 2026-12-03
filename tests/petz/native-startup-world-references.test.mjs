import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { constructNativeCursor, NATIVE_CURSOR_TABLES } from '../../web/petz/native-cursor-construction.js';
import { createNativePetStartupWorldReferences, nativePetStartupWorldReferencesFor, nativeStartupNonpetId } from '../../web/petz/native-pet-startup-world-references.js';
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';
import { createNativeReferenceLink, constructNativeSpriteReference, bindNativeSpriteReferenceGlobals } from '../../web/petz/native-reference-link.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...heap.hostServices, nextUnixTime: () => 123, nextRandom: () => 0,
    getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`] };
  const raw = world.allocateNativePetConstruction(0x3cdc), cursor = constructNativeCursor(heap, raw, world);
  return { heap, world, raw, cursor };
}
test('held and selected direct globals share the actual reference bytes and follow unlink', () => {
  const {heap,world,cursor}=fixture();
  const make=()=>{const raw=heap.registerStaticStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);return {raw,reference:constructNativeSpriteReference(views.record(0,16))};};
  const held=make(),selected=make();
  bindNativeSpriteReferenceGlobals(world,held.reference,selected.reference);
  const links=createNativeReferenceLink(world);
  links.assign(held.reference,cursor);
  assert.equal(world.global66a094,cursor);assert.equal(heap.readPointer(held.raw,12),cursor);
  assert.equal(world.global66a0a4,null);
  links.assign(selected.reference,cursor);
  links.assign(held.reference,null);
  assert.equal(world.global66a094,null);assert.equal(world.global66a0a4,cursor);
  world.global66a094=cursor;assert.equal(heap.readPointer(held.raw,12),cursor);
  heap.writePointer(held.raw,12,null);assert.equal(world.global66a094,null);
  links.unlink(selected.reference);assert.equal(world.global66a0a4,null);
  assert.equal(cursor.execution.field3cd0.field4,cursor.execution.field3cd0);
});
test('real cursor construction preserves displaced head and allocator tail while using Alpo ownership', () => {
  const { heap, world, raw, cursor } = fixture(), s = cursor.execution;
  assert.equal(s.field0, NATIVE_CURSOR_TABLES.root);
  assert.equal(s.field3430.field0, NATIVE_CURSOR_TABLES.update);
  assert.equal(s.field3cd0.field4, s.field3cd0);
  assert.equal(heap.readPointer(raw, 0x3cd0), NATIVE_CURSOR_TABLES.head);
  assert.equal(raw[0x3c70], 0xa5);
  for (const offset of [0x3665, 0x3667, 0x3668, 0x3669, 0x366a]) assert.equal(raw[offset], 0);
  assert.equal(nativeStartupNonpetId(cursor), 100);
  const refs = createNativePetStartupWorldReferences(world);
  assert.throws(() => refs.cursor(), /global66a338/);
  world.global66a338 = cursor; assert.equal(refs.cursor(), cursor);
});
test('case references use live singleton, link ownership and two-reference shelf lookup', () => {
  const { world, cursor: target } = fixture();
  target.execution.field0 = { address: 0x5ba5c8 }; // target-dispatch fixture; not a claimed case constructor
  assert.equal(nativeStartupNonpetId(target), 201);
  const area = { field0: NATIVE_AREA_TABLES.crib };
  target.execution.field3b64 = area;
  world.global66ab54 = target; world.global66a820 = area;
  const refs = createNativePetStartupWorldReferences(world), head = target.execution.field3cd0;
  const temporary = refs.caseReference();
  assert.equal(temporary.field0.address, 0x5b1524); assert.equal(head.field4, temporary);
  createNativeReferenceLink(world).destroy(temporary, 0);
  let reads = 0;
  Object.defineProperty(world, 'global66ab54', { configurable: true, get: () => { reads++; return target; } });
  assert.equal(refs.shelfHere(), true); assert.equal(reads, 2);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  world.global66a820 = null; assert.equal(refs.shelfHere(), false);
  target.execution.field3b64 = null; assert.equal(refs.shelfHere(), true);
  Object.defineProperty(world, 'global66ab54', { value: null, configurable: true });
  assert.equal(refs.shelfHere(), false);
});

test('internal services follow exact world identity while public services remain independently mutable', () => {
  const first = {global66a338: 1}, second = Object.create(first);
  second.global66a338 = 2;
  const shared = nativePetStartupWorldReferencesFor(first), separate = nativePetStartupWorldReferencesFor(second);
  assert.equal(nativePetStartupWorldReferencesFor(first), shared);
  assert.notEqual(shared, separate);
  const a = createNativePetStartupWorldReferences(first), b = createNativePetStartupWorldReferences(first);
  assert.notEqual(a, b);
  a.cursor = () => 9;
  first.global66a338 = 3;
  assert.deepEqual([a.cursor(), b.cursor(), shared.cursor(), separate.cursor()], [9, 3, 3, 2]);
});

test('reentrant shelf checks use the replacement resolver and retire only their own live links', () => {
  const {world, cursor: target} = fixture(), head = target.execution.field3cd0;
  const area = {field0: NATIVE_AREA_TABLES.root}, seen = new Set(), calls = [];
  // Observe attachments on this Case; use the real cursor's heap-backed ring.
  const toy = {field130: {field4: 0}, execution: {}};
  world.global66ab54 = toy;
  world.global66a820 = area;
  world.resolveReferenceLinkHead = function (receiver, offset) {
    assert.equal(this, world); assert.equal(receiver, toy); assert.equal(offset, 0x130);
    calls.push('first');
    this.resolveReferenceLinkHead = function (receiver, offset) {
      assert.equal(this, world); assert.equal(receiver, toy); assert.equal(offset, 0x130);
      calls.push('replacement'); return head;
    };
    return head;
  };
  let nested = false;
  Object.defineProperty(toy.execution, 'field3b64', {get() {
    const inner = head.field4, outer = inner.field4;
    assert.notEqual(inner, outer);
    for (const ref of [inner, outer]) {
      assert.equal(ref.fieldc, toy); assert.ok(!seen.has(ref)); seen.add(ref);
    }
    calls.push('attachment');
    if (!nested) {
      nested = true;
      assert.equal(nativePetStartupWorldReferencesFor(world).shelfHere(), true);
      assert.equal(head.field4, inner); assert.equal(inner.field4, outer);
    }
    return area;
  }});
  const refs = nativePetStartupWorldReferencesFor(world);
  assert.equal(refs.shelfHere(), true);
  assert.equal(refs.shelfHere(), true);
  assert.equal(seen.size, 6);
  assert.deepEqual(calls, ['first','replacement','attachment','replacement','replacement','attachment',
    'replacement','replacement','attachment']);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
});

test('normal shelf retirement preserves dead temporary table and links while patching shared head', () => {
  const {world,cursor:target}=fixture(),head=target.execution.field3cd0,area={};
  target.execution.field3b64={field0:{address:123}};
  world.global66ab54=target;world.global66a820=area;
  let outer,inner;
  world.castNativeAreaHost=()=>{inner=head.field4;outer=inner.field4;return area;};
  assert.equal(createNativePetStartupWorldReferences(world).shelfHere(),true);
  assert.equal(head.field4,head);assert.equal(head.field8,head);
  for(const ref of [outer,inner]){assert.equal(ref.field0.address,0x5b1524);assert.equal(ref.fieldc,target);}
  assert.equal(inner.field4,outer);assert.equal(inner.field8,head);
  assert.equal(outer.field4,head);assert.equal(outer.field8,head);
});

test('native cast exception destroys only EH-owned outer; inner remains linked and live', () => {
  const {world,cursor:target}=fixture(),head=target.execution.field3cd0;
  target.execution.field3b64={field0:{address:123}};world.global66ab54=target;
  const error=Object.assign(new Error('native RTTI exception'),{nativeCode:0xe06d7363});
  let outer,inner;
  world.castNativeAreaHost=()=>{inner=head.field4;outer=inner.field4;throw error;};
  assert.throws(()=>createNativePetStartupWorldReferences(world).shelfHere(),value=>value===error);
  assert.equal(outer.field0.address,0x5a76ac);assert.equal(outer.field4,outer);assert.equal(outer.field8,outer);
  assert.equal(outer.fieldc,target,'destructor retains target bytes');
  assert.equal(head.field4,inner);assert.equal(head.field8,inner);assert.equal(inner.field4,head);assert.equal(inner.field8,head);
  assert.equal(inner.field0.address,0x5b1524);
});

test('host contract failure does not fabricate native unwind', () => {
  const {world,cursor:target}=fixture(),head=target.execution.field3cd0;
  target.execution.field3b64={field0:{address:123}};world.global66ab54=target;
  assert.throws(()=>createNativePetStartupWorldReferences(world).shelfHere(),/castNativeAreaHost/);
  const inner=head.field4,outer=inner.field4;
  assert.equal(outer.field4,head);assert.equal(head.field8,outer);
  assert.equal(inner.field0.address,0x5b1524);assert.equal(outer.field0.address,0x5b1524);
});

test('second case constructor native failure destroys its temporary then the shelf outer', () => {
  const {world,cursor:target}=fixture(),head=target.execution.field3cd0;
  target.execution.field3b64=null;world.global66ab54=target;world.global66a820=null;
  let calls=0,outer,partial;
  const error=Object.assign(new Error('native head insertion'),{nativeCode:0xe06d7363});
  world.resolveReferenceLinkHead=()=>{
    if(++calls===1)return head;
    outer=head.field4;
    //403300 first reads head.next, writes ref.next, then next.prev. Throw
    //after retaining the ref to exercise its own constructed-EH lifetime.
    let raised=false;
    return {field4:new Proxy({}, {set(target,key,value){if(key==='field8'&&!raised){raised=true;partial=value;throw error;}target[key]=value;return true;}})};
  };
  assert.throws(()=>createNativePetStartupWorldReferences(world).shelfHere(),value=>value===error);
  assert.equal(outer.field0.address,0x5a76ac);assert.equal(outer.field4,outer);
  assert.equal(partial.field0.address,0x5a76ac);assert.equal(partial.field4,partial);
  assert.equal(head.field4,head);assert.equal(head.field8,head);
});
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
test('actual Door and Case embedded Hosts have negative Area RTTI while copied tables remain explicit',()=>{const f=fixture(),door=createNativeAdoptionDoor(f.world).construct(f.world.allocateNativePetConstruction(0x3ca4)),caseActor=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));for(const actor of[door,caseActor])assert.equal(castNativeStartupArea(actor.execution.field3430,f.world),null);assert.throws(()=>castNativeStartupArea({field0:{...NATIVE_DOOR_TABLES.update}},f.world),/unknown Host RTTI/);});
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
test('a sprite carried by an actual Mouse clips nothing: MouseSprite Host has negative Area RTTI',()=>{
 // Mouse +108 -> carried +10c -> +40 SetHold -> Clip4a83a0 casts the carried sprite's +3b64 (the Mouse Host) to Area.
 const f=fixture(),make=()=>createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4)),mouse=make(),carried=make(),c=carried.execution;
 assert.equal(mouse.execution.field3430.field0,NATIVE_MOUSE_SPRITE_TABLES.host);assert.equal(castNativeStartupArea(mouse.execution.field3430,f.world),null);
 Object.assign(c,{flag3665:1,field3b64:mouse.execution.field3430,field140:-500,field144:-500,field148:-460,field14c:-440,flag3bcc:0});
 assert.equal(createNativeAlpoDrawPoint(carried,f.world).clip(),undefined);
 assert.deepEqual([c.field140,c.field144,c.field148,c.field14c,c.flag3bcc],[-500,-500,-460,-440,0]);
 c.field3b64={field0:{...NATIVE_MOUSE_SPRITE_TABLES.host}};assert.throws(()=>createNativeAlpoDrawPoint(carried,f.world).clip(),/unknown Host RTTI/);
});
