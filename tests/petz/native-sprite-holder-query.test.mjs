import {createNativeFamilyRoomLair,NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeSpriteHolderQuery} from '../../web/petz/native-sprite-holder-query.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,live=new Set();const make=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0={address:0x5b88c0};return a;},target=make(),cursor=make(),first=make(),second=make(),storage=alloc(8);heap.writePointer(storage,0,first);heap.writePointer(storage,4,second);const world={global66a338:cursor,global66a820:{field114:2,field110:storage},getNativeSpriteHolderQueryStackBytes:n=>new Uint8Array(n).fill(0xa5),allocateNativePetConstruction:n=>{const p=alloc(n);live.add(p);return p;},freeNativePetConstruction:p=>{assert.ok(live.delete(p));heap.hostServices.freeNativePetConstruction(p);}};return{heap,alloc,world,target,cursor,first,second,storage,live,api:createNativeSpriteHolderQuery(world)};}
test('null33c bypasses allocation and cursor getter',()=>{const f=fixture();delete f.world.getNativeSpriteHolderQueryStackBytes;assert.equal(f.api.invoke(f.first,f.first.execution.field0,0x33c,null),null);assert.equal(f.live.size,0);});
test('cursor input retains allocation-before-getter order and returns the final live singleton',()=>{const f=fixture();delete f.world.global66a338;let reads=0;f.world.getNativeCursorSprite4ba5a0=()=>{assert.equal(f.live.size,1);return ++reads===1?f.target:f.cursor;};assert.equal(f.api.find(f.target),f.cursor);assert.equal(reads,2);assert.equal(f.live.size,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('real target owner reference resolves cursor before scene traversal',()=>{const f=fixture();f.target.execution.field3c38=f.cursor;delete f.world.global66a820;assert.equal(f.api.find(f.target),f.cursor);assert.equal(f.live.size,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('actual scene snapshot finds the first Pet whose held reference matches the target',()=>{const f=fixture();f.second.execution.field32fc=f.target;assert.equal(f.api.find(f.target),f.second);assert.equal(f.second.execution.field32fc,f.target);assert.equal(f.live.size,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('unavailable pets and nested-only pets are not direct-scene holders',()=>{const f=fixture();f.first.execution.flag1c8=1;f.first.execution.field32fc=f.target;f.second.execution.field3430.field114=1;f.second.execution.field3430.field110=f.storage;f.second.execution.field3430.flag8=1;assert.equal(f.api.find(f.target),null);assert.equal(f.live.size,0);});
test('native holder callback error frees borrowed snapshot without clearing actual held reference',()=>{const f=fixture();f.second.execution.field32fc=f.target;f.world.invokeNativeGoalCandidateOwnerVirtual=(_a,_t,s)=>{if(s===0x21c)return null;throw{nativeCode:8};};assert.throws(()=>f.api.find(f.target),e=>e.nativeCode===8);assert.equal(f.second.execution.field32fc,f.target);assert.equal(f.live.size,0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('340 cursor target reads its owning global exactly once and never inspects target type',()=>{
 const f=fixture();let reads=0;Object.defineProperty(f.world,'global66a094',{get:()=>++reads===1?f.target:f.second});
 f.world.invokeNativeGoalCandidateOwnerVirtual=()=>assert.fail('cursor branch has no target virtual');
 assert.equal(f.api.invoke(f.first,f.first.execution.field0,0x340,f.cursor),f.target);assert.equal(reads,1);assert.equal(f.live.size,0);
});

test('340 resolves actual Pet held reference and rejects null or non-Pet non-Prop targets',()=>{
 const f=fixture();f.second.execution.field32fc=f.target;
 assert.equal(f.api.invoke(f.first,f.first.execution.field0,0x340,f.second),f.target);
 assert.equal(f.api.invoke(f.first,f.first.execution.field0,0x340,null),null);
 f.second.execution.field0={address:0x5bbe20};
 assert.equal(f.api.invoke(f.first,f.first.execution.field0,0x340,f.second),null);assert.equal(f.live.size,0);
});

test('340 observes byte type returns and reloads owner and target tables after each query',()=>{
 const f=fixture(),ownerTable={address:17},targetTable={address:18},events=[];
 f.world.invokeNativeGoalCandidateOwnerVirtual=(actor,table,slot,...args)=>{
  events.push(slot);
  if(slot===0x26c){assert.equal(actor,f.first);assert.equal(args[0],f.target);f.first.execution.field0=ownerTable;return 256;}
  if(slot===0x270){assert.equal(table,ownerTable);f.target.execution.field0=targetTable;return 257;}
  assert.equal(slot,0x100);assert.equal(actor,f.target);assert.equal(table,targetTable);return f.second;
 };
 assert.equal(f.api.invoke(f.first,f.first.execution.field0,0x340,f.target),f.second);assert.deepEqual(events,[0x26c,0x270,0x100]);
});

test('canonical Mouse holder first resolves cursor and then actual scene Pet ownership',()=>{const f=fixture(),mouse=createNativeMouseSpriteConstruction(f.world).construct(f.alloc(0x3dd4)),before=f.live.size;mouse.execution.field3c38=f.cursor;assert.equal(f.api.find(mouse),f.cursor);mouse.execution.field3c38=null;f.second.execution.field32fc=mouse;assert.equal(f.api.find(mouse),f.second);assert.equal(f.second.execution.field32fc,mouse);assert.equal(f.live.size,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.child(mouse,{...NATIVE_MOUSE_SPRITE_TABLES.root},0x21c),/slot0x21c/);});

test('canonical Lair holder uses live cursor and scene references and rejects forged root',()=>{const f=fixture(),lair=createNativeFamilyRoomLair(f.world).construct(f.alloc(0x3c84)),before=f.live.size;lair.execution.field3c38=f.cursor;assert.equal(f.api.find(lair),f.cursor);lair.execution.field3c38=null;f.second.execution.field32fc=lair;assert.equal(f.api.find(lair),f.second);assert.equal(f.live.size,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.child(lair,{...NATIVE_LAIR_TABLES.root},0x21c),/slot0x21c/);});
test('Nursery props and the Enchanted Box answer +21c through AlpoSprite::GetGrabbing (420960)',async()=>{
 const {nativeNurseryPropTables}=await import('../../web/petz/native-nursery-prop-construction.js'),{NATIVE_NURSERY_MODULE_SHA256}=await import('../../web/petz/native-nursery-construction.js');
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY:inv}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const {createNativeSpriteHolderQuery}=await import('../../web/petz/native-sprite-holder-query.js');
 const nursery=nativeNurseryPropTables({container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256}),box=nativeEnchantedBoxTables({container:inv[0].container,sha256:inv[0].sha256}),held={};
 const api=createNativeSpriteHolderQuery({invokeUnknownNativeSpriteHolderVirtual:()=>assert.fail('unknown holder table')});
 for(const table of[nursery.window.root,nursery.mobile.root,box.root])assert.equal(api.child({execution:{field0:table,field3c38:held}},table,0x21c),held);
});
