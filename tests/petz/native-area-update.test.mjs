import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeAreaStorage } from '../../web/petz/native-area-construction.js';
import { createNativeAreaUpdate } from '../../web/petz/native-area-update.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const area = createNativeAreaStorage(heap, heap.hostServices.allocateNativePetConstruction(0xaf4));
  const shell = heap.hostServices.allocateNativePetConstruction(0x800), calls = [];
  const world = { global66a240: null, getScriptCallbackGlobals: () => shell };
  const base = (receiver, slot) => { assert.equal(receiver, area); calls.push(slot); };
  return { heap, area, shell, calls, world, update: createNativeAreaUpdate(world, base) };
}
test('Area RunUpdate executes child phase before real media state and retains transition on missing consumer', () => {
  const f = fixture(); f.area.field6a4 = -1;
  f.world.applyNativeAreaMediaTransition = () => { throw new Error('applyNativeAreaMediaTransition boundary'); };
  assert.throws(() => f.update.runUpdate(f.area), /applyNativeAreaMediaTransition/);
  assert.deepEqual(f.calls, [8]);
  assert.equal(f.area.field9c4, 1); assert.equal(f.area.flag9c8, 1);
  assert.equal(f.area.field6a4, -1);
});
test('inactive media and absent special sprite finish; visibility loop reloads count and captured child table', () => {
  const f = fixture(); f.shell[0x3ef] = 1;
  const first = { execution: { field0: {} } }, second = { execution: { field0: {} } };
  const vector = f.heap.hostServices.allocateNativePetConstruction(8);
  f.heap.pointerWords(vector)[0] = first; f.heap.pointerWords(vector)[1] = second;
  f.area.field680 = vector; f.area.field684 = 2;
  f.world.invokeNativeAreaUpdateVirtual = (actor, table, slot, flag) => {
    assert.equal(actor, first); assert.equal(table, first.execution.field0);
    assert.equal(slot, 0x2dc); assert.equal(flag, 1); f.area.field684 = 0;
  };
  f.update.runUpdate(f.area);
  assert.deepEqual(f.calls, [8]); assert.equal(f.area.flag68c, 1);
});
test('first-visit notice preserves uninitialized middle DWORD and native option ordering', () => {
  const f = fixture(); f.area.field32a.set(new TextEncoder().encode('Wild West'));
  f.world.global6587d0 = 1;
  f.world.readNativeAreaHelpOption = (owner, key, cell, size, mode, zero) => {
    assert.deepEqual([key, cell[0], size, mode, zero], ['WildWest Help', 0, 4, 3, 0]);
    f.calls.push('read');
  };
  f.world.writeNativeAreaHelpOption = (owner, key, cell) => {
    assert.equal(cell[0], 1); f.calls.push('write');
  };
  f.world.getNativeAreaNoticeScratch = size => new Uint8Array(size).fill(0xa5);
  f.world.queueNativeAreaNotice = (owner, bytes) => {
    assert.deepEqual([...new Uint32Array(bytes.buffer)], [16, 0xa5a5a5a5, 0]); f.calls.push('notice');
  };
  f.update.runUpdate(f.area);
  assert.deepEqual(f.calls, [8, 'read', 'write', 'notice']);
  assert.equal(new DataView(f.shell.buffer).getInt32(0x758, true), 0x20b3);
});


test('Area child save suspension defers first-visit notice and visibility effects until resumption',()=>{
 const f=fixture();f.area.field32a.set(new TextEncoder().encode('Wild West'));f.shell[0x3ef]=1;
 f.world.global6587d0=0;f.world.readNativeAreaHelpOption=(_o,_n,out)=>{f.calls.push('read');out[0]=0;};f.world.writeNativeAreaHelpOption=()=>f.calls.push('write');f.world.postMessageA=()=>f.calls.push('notice');
 const api=createNativeAreaUpdate(f.world,function*(a,slot){assert.equal(a,f.area);f.calls.push(slot);yield 'save';f.calls.push('commit');});
 const task=api.runUpdateTask(f.area);assert.deepEqual(task.next(),{done:false,value:'save'});assert.deepEqual(f.calls,[8]);assert.equal(f.area.flag68c,0);assert.equal(new DataView(f.shell.buffer).getInt32(0x758,true),0);
 assert.deepEqual(task.next(),{done:true,value:undefined});assert.deepEqual(f.calls,[8,'commit','read','write','notice']);assert.equal(f.area.flag68c,1);
});


test('mini-game dispatch observes controller and current root only after suspended child phase completes',()=>{
 const f=fixture(),first=f.heap.hostServices.allocateNativePetConstruction(24),second=f.heap.hostServices.allocateNativePetConstruction(24),old={execution:{field0:{old:true}}},replacement={execution:{field0:{live:true}}};
 f.heap.writePointer(first,4,old);f.heap.writePointer(second,4,replacement);first[0x14]=second[0x14]=1;f.area.field9d4=first;f.area.flag9d8=1;
 f.world.invokeNativeAreaUpdateVirtual=(actor,table,slot)=>{assert.equal(actor,replacement);assert.equal(table,replacement.execution.field0);assert.equal(slot,0x324);f.calls.push('game');};
 const task=createNativeAreaUpdate(f.world,function*(){f.calls.push('children');yield 'save';f.area.field9d4=second;f.calls.push('children-complete');}).runUpdateTask(f.area);
 assert.equal(task.next().value,'save');assert.deepEqual(f.calls,['children']);assert.equal(task.next().done,true);assert.deepEqual(f.calls,['children','children-complete','game']);
});

test('Show On-screen Tips off moves the tips Banner from the current scene to the Crib (GetArea 4ced30, MoveAlpoToHost 4cdf00)',async()=>{
 const {NATIVE_AREA_TABLES}=await import('../../web/petz/native-area-construction.js'),f=fixture(),manager={manager:true},crib={crib:true},banner={execution:{field0:{banner:true},field3b64:f.area}};
 f.area.field0=NATIVE_AREA_TABLES.root;Object.assign(f.world,{global66a240:banner,global66a820:f.area,global66a810:manager});f.shell[0x3f1]=0;
 f.world.findNativeArea4ced30=(owner,name)=>{assert.deepEqual([owner,name],[manager,'Crib']);f.calls.push('GetArea');return crib;};
 f.world.moveNativeActorToArea=(owner,actor,host,index)=>{assert.deepEqual([owner,actor,host,index],[manager,banner,crib,-1]);f.calls.push('MoveAlpoToHost');banner.execution.field3b64=null;};
 f.update.runUpdate(f.area);assert.deepEqual(f.calls,[8,'GetArea','MoveAlpoToHost']);
 f.update.runUpdate(f.area);assert.deepEqual(f.calls,[8,'GetArea','MoveAlpoToHost',8],'a Banner outside the scene stays there while the option is off');
});
