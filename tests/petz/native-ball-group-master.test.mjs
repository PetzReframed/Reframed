import test from 'node:test';
import assert from 'node:assert/strict';
import { allocateNativeAutomaticBytes, createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeBallGroupMaster } from '../../web/petz/native-ball-group-master.js';
import { createNativeRawFrameGroups } from '../../web/petz/native-raw-frame-groups.js';

function fixture(allocateBytes = size => new Uint8Array(size).fill(0xa5)) {
  const heap = createNativeRuntimeMemory({ allocateBytes });
  const world = { ...heap.hostServices, getShlGlobals: () => null };
  const storage = heap.registerStaticStorage(new Uint8Array(0x3c).fill(0xa5));
  return { heap, world, storage, api: createNativeBallGroupMaster(world) };
}

test('global cache master retains static identity, self-linked heap ring, padding and original 2 MiB budget', () => {
  const f = fixture(), master = f.api.construct(f.storage), groups = createNativeRawFrameGroups(f.world);
  const head = groups.link(master);
  assert.equal(master, f.storage);
  assert.equal(master.field0, 0x5a94b4);
  assert.equal(head.field0, 0x5a94c4);
  assert.equal(head.field4, head); assert.equal(head.field8, head); assert.equal(head.fieldc, master);
  assert.equal(f.heap.readPointer(master, 0x24), head); assert.equal(f.heap.readPointer(master, 0x2c), master);
  assert.equal(master.field38, 0x200000); assert.equal(master.field30, 0); assert.equal(master.field34, 0);
  assert.deepEqual([...master.subarray(0x11, 0x14)], [0xa5, 0xa5, 0xa5]);
  new DataView(master.buffer, master.byteOffset).setInt32(0x38, 17, true);
  assert.equal(master.field38, 17);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

test('constructed master owns actual groups and evicts older unlocked memory against its live budget', () => {
  const f = fixture(), master = f.api.construct(f.storage, 30), groups = createNativeRawFrameGroups(f.world);
  const node = { fieldc: { field180: master }, field10: null };
  const first = groups.allocate(node), second = groups.allocate(node);
  groups.allocateMemory(first, 25, 2); groups.allocateMemory(second, 20, 2);
  groups.touch(first); assert.equal(master.field34, 25);
  groups.touch(second); assert.equal(master.field34, 20);
  assert.equal(first.field18, null); assert.notEqual(second.field18, null);
  const head = groups.link(master);
  assert.equal(head.field4, groups.link(second)); assert.equal(head.field8, groups.link(first));
  groups.destroy(first); groups.destroy(second);
  assert.equal(master.field34, 0); assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

test('cache pressure keeps full eviction order across locks, refills and separate frame hosts', () => {
  function run(allocateBytes) {
    const heap=createNativeRuntimeMemory({allocateBytes});
    const world={...heap.hostServices,getShlGlobals:()=>null};
    const storage=heap.registerStaticStorage(new Uint8Array(0x3c));
    const manager=world.global663150=createNativeBallGroupMaster(world).construct(storage,48);
    const a=createNativeRawFrameGroups(world), b=createNativeRawFrameGroups(world);
    const head=a.link(manager), groups=[], rows=[], snapshots=[];
    function capture(){
      const order=[];
      for(let row=head.field8;row!==head;row=row.field8){
        assert.equal(row.field8.field4,row);
        assert.equal(row.field4.field8,row);
        assert.ok(order.length<groups.length);
        order.push(rows.indexOf(row));
      }
      const sizes=groups.map(g=>g && [g.field8,g.fieldc,g.field18!==null]);
      snapshots.push({order,sizes,total:manager.field34,token:heap.token({})});
    }
    for(let i=0;i<12;i++){
      const group=a.allocate({fieldc:{field180:manager},field10:null});
      groups.push(group);rows.push(b.link(group));
      a.allocateMemory(group,20,2);
      if(i===2)a.lock(group);
      b.touch(group);capture();
    }
    b.unlock(groups[2]);a.touch(groups[11]);
    // Reload from inside the empty tail, then move its youngest member.
    for(const i of [0,8,1,2,10,11]){
      b.allocateMemory(groups[i],21,2);a.touch(groups[i]);capture();
    }
    // An intervening touch can evict a refilled group before its own touch.
    a.allocateMemory(groups[0],18,2);b.touch(groups[10]);capture();
    b.allocateMemory(groups[1],20,2);a.allocateMemory(groups[2],20,2);
    b.touch(groups[2]);capture();
    // A validation failure destroys a refilled group before its first touch.
    b.allocateMemory(groups[1],20,2);a.destroy(groups[1]);groups[1]=null;capture();
    b.allocateMemory(groups[9],56,2);a.touch(groups[9]);capture();
    for(const group of groups)if(group)b.destroy(group);
    assert.equal(manager.field34,0);assert.equal(head.field8,head);assert.equal(head.field4,head);
    assert.equal(heap.diagnostics().allocatedBytes,0);
    return snapshots;
  }
  assert.deepEqual(run(allocateNativeAutomaticBytes),run(n=>new Uint8Array(n)));
});

test('moving an empty group through a second view preserves the oldest live eviction candidate', () => {
  const {world,storage,api,heap}=fixture(allocateNativeAutomaticBytes);
  const manager=world.global663150=api.construct(storage,30), groups=createNativeRawFrameGroups(world);
  const node={fieldc:{field180:manager},field10:null};
  const [first,second,last]=Array.from({length:3},()=>{
    const group=groups.allocate(node);
    groups.allocateMemory(group,20,2);
    return group;
  });
  groups.touch(first);
  groups.touch(second);
  assert.equal(first.field18,null);
  groups.touch(first.subarray(0));
  groups.touch(last);
  assert.equal(manager.field34,20);
  assert.equal(second.field18,null);
  assert.notEqual(last.field18,null);
  for(const group of [first,second,last])groups.destroy(group);
  assert.equal(heap.diagnostics().allocatedBytes,0);
});

test('a foreign free virtual that retains group storage runs again on the next eviction pass', () => {
  const {world,storage,api,heap}=fixture(allocateNativeAutomaticBytes);
  const manager=world.global663150=api.construct(storage,30), groups=createNativeRawFrameGroups(world);
  const node={fieldc:{field180:manager},field10:null}, first=groups.allocate(node), second=groups.allocate(node);
  groups.allocateMemory(first,20,2);groups.allocateMemory(second,20,2);groups.touch(first);
  const table=first.field0, handle=first.field18;
  first.field0=0x1234;
  let calls=0;
  world.invokeUnknownNativeRawMemoryVirtual=(group,foreign,slot)=>{
    assert.equal(group,first);assert.equal(foreign,0x1234);assert.equal(slot,8);
    if(++calls===2){group.field0=table;groups.freeMemory(group);}
  };
  groups.touch(second);
  assert.equal(calls,1);assert.equal(first.field18,handle);assert.equal(manager.field34,40);
  groups.touch(second);
  assert.equal(calls,2);assert.equal(first.field18,null);assert.equal(manager.field34,20);
  groups.destroy(first);groups.destroy(second);
  assert.equal(heap.diagnostics().allocatedBytes,0);
});

test('constructor preserves native prefix when the progress callback throws', () => {
  const f = fixture(), marker = new Error('platform callback');
  f.world.getShlGlobals = () => ({});
  f.world.updateInitGasGuage = () => { throw marker; };
  assert.throws(() => f.api.construct(f.storage), error => error === marker);
  assert.equal(f.storage.field0, 0x5a8bac);
  assert.equal(f.storage.field34, 0xa5a5a5a5 | 0);
  assert.deepEqual([...f.storage.subarray(0x20)], new Array(0x1c).fill(0xa5));
});
