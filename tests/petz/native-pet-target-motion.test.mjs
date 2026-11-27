import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetTargetMotion} from '../../web/petz/native-pet-target-motion.js';
import {createNativePetAreaExit} from '../../web/petz/native-pet-area-exit.js';
import {createNativeGoalGiftFilter} from '../../web/petz/native-goal-gift-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {GAME,originalGetSpeed,familyToyRoots,familyToyRows,constantToySpeeds,expectedToySpeed} from './native-family-toy-get-speed.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},make=table=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:table};return a;},actor=make(0x5b88c0),cursor=make(0x5b64c8);world.global66a338=cursor;return{heap,world,actor,cursor,make,api:createNativePetTargetMotion(world)};}
test('324 null target avoids virtual dispatch, held cursor uses two real shell snapshots and rounded length',()=>{const f=fixture();assert.equal(f.api.measure(f.actor,null),0);const first=f.heap.registerStaticStorage(new Uint8Array(0x308)),second=f.heap.registerStaticStorage(new Uint8Array(0x308)),put=(s,o,n)=>new DataView(f.heap.bytes(s).buffer,f.heap.bytes(s).byteOffset,0x308).setInt32(o,n,true);put(first,0x2f8,10);put(first,0x2fc,20);put(second,0x300,7);put(second,0x304,16);let reads=0;f.world.getShlGlobals=()=>++reads===1?first:second;assert.equal(f.api.measure(f.actor,f.cursor),5);assert.equal(reads,2);});
test('324 ordinary target speed uses actual double bytes and truncates,330 uses known target holder',()=>{const f=fixture(),target=f.make(0x5b7648),b=f.heap.bytes(target,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,-3.9,true);assert.equal(f.api.measure(f.actor,target),-3);target.execution.field3c38=f.cursor;f.world.getShlGlobals=()=>({field2f8:1,field2fc:1,field300:0,field304:0});assert.equal(f.api.measure(f.actor,target),1);});
test('324 wrapped square negative follows native unordered sqrt result zero',()=>{const f=fixture();f.world.getShlGlobals=()=>({field2f8:46341,field2fc:0,field300:0,field304:0});assert.equal(f.api.measure(f.actor,f.cursor),0);});
test('358 actual heap holder query composes canonical nonPet target and releases transient allocation',()=>{const f=fixture();f.cursor.execution.field3b64=null;assert.equal(createNativeGoalGiftFilter(f.world).child(f.actor,f.actor.execution.field0,0x358,f.cursor),0);assert.equal(f.heap.diagnostics().heapAllocations,2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('358 captured attachment is recast live and nonPet container restricts movement',()=>{const f=fixture(),first={},second={};f.cursor.execution.field3b64=first;let casts=0;f.world.castNativeHost=(a,h,type)=>{assert.equal(type,'AlpoSprite');if(++casts===1){assert.equal(h,first);f.cursor.execution.field3b64=second;}else assert.equal(h,second);return f.cursor;};assert.equal(createNativePetAreaExit(f.world).restricted(f.actor,f.cursor),1);assert.equal(casts,2);assert.equal(f.heap.diagnostics().heapAllocations,2);});
test('Gift72c default reaches actual physiology instead of requiring goal callback',()=>{const f=fixture();f.actor.execution.field4b64={field9b0:{field0:[{field0:{address:0x5a95bc},field4:37}]}};assert.equal(createNativeGoalGiftFilter(f.world).child(f.actor,f.actor.execution.field0,0x72c,f.actor,0),37);});

test('shared default488 uses actual age trait and rejects foreign captured root',()=>{const f=fixture(),traits=Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:0}));f.actor.execution.field4b64={field9b0:{field0:traits}};const child=createNativeGoalGiftFilter(f.world).child;assert.equal(child(f.actor,f.actor.execution.field0,0x488),0);assert.throws(()=>child(f.actor,{address:123},0x488),/invokeUnknownNativeGoalCandidateOwnerVirtual/);});

test('358 shared-heap foreign receiver retains existing AreaExit unknown callback contract',()=>{const f=fixture(),target=f.make(123),calls=[];f.world.invokeNativePetAreaExitVirtual=(a,receiver,table,slot)=>{calls.push([a,receiver,table,slot]);if(slot===0x21c)return f.cursor;if(slot===0x260||slot===0x10)return 0;throw Error('unexpected');};assert.equal(createNativePetAreaExit(f.world).restricted(f.actor,target),0);assert.deepEqual(calls.map(x=>x[3]),[0x21c,0x10,0x260]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

test('324 Family Room Mouse target uses its inherited Alpo speed 420b50, as the follow filter reaches it',()=>{const f=fixture(),mouse=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');mouse.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;const b=f.heap.bytes(mouse,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,12.75,true);assert.equal(f.api.measure(f.actor,mouse),12);});
test('Family Room toy target speeds use live storage except for the butterfly, bubble and Red Toy Car',()=>{
 const f=fixture(),target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
 const bytes=f.heap.bytes(target,0x3bd0,8);
 const data=new DataView(bytes.buffer,bytes.byteOffset,8);
 const overrides=new Set();
 for(const row of familyToyRows){
  for(const table of familyToyRoots(row)){
   target.execution.field0=table;
   const key=row.container+':'+table.rva.toString(16);
   const expected=expectedToySpeed(row,table.rva);
   if(expected!=='inherited')overrides.add(key);
   for(const speed of [-25.5,0,12.75,50]){
    data.setFloat64(0,speed,true);
    assert.equal(f.api.measure(f.actor,target),expected==='inherited'?Math.trunc(speed):expected,key);
   }
  }
 }
 assert.deepEqual(overrides,new Set(constantToySpeeds.keys()));
});
test('324 Family toy target truncates its module GetSpeed (4b5474 call [edx+27c]): butterfly, bubble and Red Toy Car constants, stored speed for the rest',t=>{
 if(!GAME)return t.skip('Set PETZ_GAME_DIR to compare installed toy speed functions');
 const f=fixture(),target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
 const b=f.heap.bytes(target,0x3bd0,8),data=new DataView(b.buffer,b.byteOffset,8);
 let compared=0;
 for(const row of familyToyRows)for(const table of familyToyRoots(row)){const original=originalGetSpeed(row,table.rva);if(original===null)continue;target.execution.field0=table;
  compared++;
  assert.equal(original,expectedToySpeed(row,table.rva),row.container);
  for(const speed of [-25.5,0,12.75,50]){data.setFloat64(0,speed,true);assert.equal(f.api.measure(f.actor,target),Math.trunc(original==='inherited'?speed:original),`${row.container} 0x${table.rva.toString(16)}`);}
 }
 if(!compared)return t.skip('No installed Family Room toys to compare');
});
test('a pet measuring the Enchanted or Haunted Box reads its imported GetSpeed 420b50 (+27c, FLD +3bd0)',async()=>{
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},api=createNativePetTargetMotion(world),pet={address:0x5b88c0};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0=pet;
 for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){
  const {sha256}=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container),table=nativeEnchantedBoxTables(Object.freeze({container,sha256})).root;
  const box=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3cfc),'alpo');box.execution.field0=table;const b=heap.bytes(box,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,7.75,true);
  assert.equal(api.invoke(box,table,0x27c),7.75,container);
 }
});
