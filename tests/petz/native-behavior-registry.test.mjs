import {initializeNativeBehaviorRegistryStorage,initializeNativeBehaviorRegistryEntries} from '../../web/petz/native-behavior-registry.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { initializeNativeBehaviorRegistries, getNativeGoalRegistry, getNativePlanRegistry,
  getNativeActionRegistry, clearNativeBehaviorRegistries, releaseNativeBehaviorRegistries } from '../../web/petz/native-behavior-registry.js';

function fixture(sample = 0) {
  const events = [];
  const memory = createNativeRuntimeMemory({ allocateBytes: size => {
    events.push(['allocate', size]); return new Uint8Array(size).fill(0xa5);
  } });
  const world = { ...memory.hostServices, nextRandom() { events.push(['random']); return sample; } };
  initializeNativeBehaviorRegistries(world);
  return { world, memory, events };
}

test('all native entries, names, flags and IDs belong to one live heap registry', () => {
  const { world, memory, events } = fixture();
  const goal = getNativeGoalRegistry(world), plan = getNativePlanRegistry(world), action = getNativeActionRegistry(world);
  assert.deepEqual([goal.field4, plan.field4, action.field4], [107, 110, 86]);
  assert.deepEqual([goal.field8, plan.field8, action.field8], [200, 200, 100]);
  assert.equal(goal.field0, world.global66b0c0);
  assert.equal(getNativeGoalRegistry(world), goal);
  const idle = goal.field0[95];
  assert.equal(idle.field0.address, 0x5be948);
  assert.equal(idle.field28, 20097);
  assert.equal(idle.field20, 95);
  assert.equal(idle.flag16, 0);
  assert.equal(idle.flag19, 1);
  assert.equal(idle.flag1b, 1);
  assert.equal(idle.field1c.text, 'ssIdle');
  assert.equal(idle.field1c, plan.field0[91].field8);
  assert.equal(plan.field0[91].field0.address, 0x5beff8);
  assert.equal(plan.field0[91].fieldc, 91);
  assert.equal(action.field0[0].field10, 25000);
  assert.equal(action.field0[0].field8, 0);
  assert.equal(memory.diagnostics().heapAllocations, 306);
  assert.deepEqual(events.slice(0, 6), [['allocate', 0], ['allocate', 0], ['allocate', 0], ['allocate', 400], ['allocate', 400], ['allocate', 400]]);
  assert.equal(events.filter(x => x[0] === 'random').length, 1);
  releaseNativeBehaviorRegistries(world);
  assert.equal(memory.diagnostics().heapAllocations, 0);
});

test('descriptor WORD stores preserve allocator padding; byte and pointer aliases stay live', () => {
  const { world, memory } = fixture();
  const goals = getNativeGoalRegistry(world), idle = goals.field0[95];
  const bytes = memory.bytes(idle);
  assert.deepEqual([...bytes.slice(0x2a)], [0xa5, 0xa5]);
  bytes[0x16] = 7;
  assert.equal(goals.field0[95].flag16, 7);
  memory.writePointer(goals.field0, 95 * 4, goals.field0[94]);
  assert.equal(goals.field0[95], goals.field0[94]);
  memory.writePointer(goals.field0, 95 * 4, idle);
  const action = getNativeActionRegistry(world).field0[0];
  assert.deepEqual([...memory.bytes(action).slice(0x12)], [0xa5, 0xa5]);
  releaseNativeBehaviorRegistries(world);
});

test('switchSprite uses the shared RNG before clone allocation and copies the extra field', () => {
  for (const [sample, value] of [[196, 29], [200, 4], [32767, 4]]) {
    const { world, events } = fixture(sample);
    const index = events.findIndex(x => x[0] === 'random');
    assert.deepEqual(events[index + 1], ['allocate', 0x1c]);
    assert.equal(getNativePlanRegistry(world).field0[97].field18, value);
    releaseNativeBehaviorRegistries(world);
  }
});

test('clear calls live condition destructor under base vtable before freeing and preserves vectors', () => {
  const { world, memory } = fixture();
  const goals = getNativeGoalRegistry(world), idle = goals.field0[95], condition = { field0: { address: 123 } };
  idle.field4 = condition;
  const events = [];
  world.callNativeBehaviorDescriptorVirtual = (receiver, slot, flag) => {
    assert.equal(receiver, condition); assert.equal(slot, 0); assert.equal(flag, 1);
    assert.equal(idle.field0.address, 0x5b9cc0);
    assert.equal(idle.field4, condition);
    events.push('condition');
  };
  clearNativeBehaviorRegistries(world);
  assert.deepEqual(events, ['condition']);
  assert.equal(goals.field4, 0); assert.equal(goals.field8, 200);
  assert.equal(goals.field0[95], null);
  assert.equal(memory.diagnostics().heapAllocations, 3);
  assert.throws(() => memory.bytes(idle), /freed/);
  releaseNativeBehaviorRegistries(world);
  assert.equal(memory.diagnostics().heapAllocations, 0);
});

test('getters never seed isolated entries or reinitialize world ownership', () => {
  assert.throws(() => getNativeGoalRegistry({}), /initialization/);
  const { world } = fixture();
  assert.throws(() => initializeNativeBehaviorRegistries(world), /one initialization/);
  releaseNativeBehaviorRegistries(world);
  assert.throws(() => getNativeGoalRegistry(world), /initialization/);
});

test('CRT registry storage and Application50bc70 entries have separate actual allocation lifetimes',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),sizes=[],world={...heap.hostServices,nextRandom:()=>1},allocate=world.allocateNativePetConstruction;world.allocateNativePetConstruction=n=>{sizes.push(n);return allocate(n);};initializeNativeBehaviorRegistryStorage(world);assert.deepEqual(sizes,[0,0,0]);assert.equal(getNativeGoalRegistry(world).field4,0);const before=sizes.length;initializeNativeBehaviorRegistryEntries(world);assert.deepEqual(sizes.slice(before,before+3),[400,400,400]);assert.ok(getNativeGoalRegistry(world).field4>0);assert.throws(()=>initializeNativeBehaviorRegistryEntries({...heap.hostServices}),/static registry storage/);});
import {initializeNativeBehaviorRegistryLifetime,retireNativeBehaviorRegistryStorage} from '../../web/petz/native-behavior-registry.js';
test('real behavior CRT callbacks retire backing after descriptor Clear and guard repeated exit',()=>{const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),exits=[],world={...memory.hostServices,nextRandom:()=>0,registerNativeExitHandler:fn=>exits.push(fn)};initializeNativeBehaviorRegistryLifetime(world,memory);initializeNativeBehaviorRegistryEntries(world);clearNativeBehaviorRegistries(world);assert.equal(memory.diagnostics().heapAllocations,3);for(const exit of exits.toReversed())exit();assert.equal(memory.diagnostics().heapAllocations,0);assert.equal(world.global66b0b8,7);for(const exit of exits)exit();assert.equal(memory.diagnostics().heapAllocations,0);});
test('behavior exit publishes its guard before failed free and retains failed owner without retry',()=>{const f=fixture(),error=Error('free'),goal=getNativeGoalRegistry(f.world),old=goal.field0;f.world.global66b0b8=0;let calls=0;f.world.freeNativePetConstruction=p=>{assert.equal(p,old);assert.equal(f.world.global66b0b8,1);calls++;throw error;};assert.throws(()=>retireNativeBehaviorRegistryStorage(f.world,'goal'),e=>e===error);assert.equal(goal.field0,old);retireNativeBehaviorRegistryStorage(f.world,'goal');assert.equal(calls,1);});
test('behavior exit captures vector backing before guard setter can replace it',()=>{const f=fixture(),goal=getNativeGoalRegistry(f.world),old=goal.field0,replacement=f.world.allocateNativePetConstruction(4),freed=[];let guard=0;Object.defineProperty(f.world,'global66b0b8',{get:()=>guard,set:n=>{guard=n;goal.field0=replacement;}});f.world.freeNativePetConstruction=p=>freed.push(p);retireNativeBehaviorRegistryStorage(f.world,'goal');assert.deepEqual(freed,[old]);assert.equal(goal.field0,null);});
