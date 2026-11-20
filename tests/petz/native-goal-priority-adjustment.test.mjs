import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,nextUnixTime:()=>0,resolveReferenceLinkHead:target=>target.head};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};
 const manager=createNativePetManagers(actor,world).constructGoalManager(world.allocateNativePetConstruction(0x174));actor.execution.field3d50=manager;
 const target=()=>({field130:{field4:0},head:constructNativeSpriteReference({})});
 world.global66a338=target();world.global66a088=constructNativeSpriteReference({});world.global66acf8=null;
 const links=createNativeReferenceLink(world),api=createNativeGoalInsertion(actor,world);
 const set=(index,id,priority,first=null,second=null)=>{const token=manager.field14[index];token.field4=id;token.field38=priority;links.assign(token.field8,first);links.assign(token.field18,second);return token;};
 return{heap,world,actor,manager,target,links,set,api,run:(id=95,priority={value:75},first=null,second=null)=>{api.adjustWillingness(actor,id,priority,first,second);return priority.value;}};
}

test('non75 priorities do not inspect manager, cursor or targets',()=>{
 const f=fixture();delete f.world.global66a338;f.actor.execution.field3d50=null;
 for(const value of[0,50,60,74,76,99])assert.equal(f.run(95,{value}),value);
});

test('only first matching lower-priority goal increments and the DWORD wraps',()=>{
 const f=fixture(),first=f.target(),second=f.target();
 f.set(0,23,75,first,second);f.set(1,23,60,first,f.target());
 const match=f.set(2,23,50,first,second),later=f.set(3,23,50,first,second);match.field13c=0x7fffffff;
 assert.equal(f.run(23,{value:75},first,second),50);
 assert.equal(match.field13c,-0x80000000);assert.equal(later.field13c,0);
 assert.equal(f.manager.field14[0].field38,75);assert.equal(f.manager.field14[1].field13c,0);
});

test('ordinary goal demotes each75 and only subsequent60 entries',()=>{
 const f=fixture();for(const[i,p]of[60,75,60,75,60,50].entries())f.set(i,90+i,p);
 assert.equal(f.run(),75);
 assert.deepEqual(f.manager.field14.slice(0,6).map(t=>t.field38),[60,60,50,60,50,50]);
 const bytes=f.heap.bytes(f.manager.field14[2]);assert.equal(new DataView(bytes.buffer,bytes.byteOffset).getInt32(0x38,true),50);
});

test('23 and47 protect the existing75 when the requested target differs from cursor-held sprite',()=>{
 for(const id of[23,47]){const f=fixture(),held=f.target(),first=f.target();f.links.assign(f.world.global66a088,held);f.set(0,99,75,held);f.set(1,88,60);
  assert.equal(f.run(id,{value:75},first,null),50);assert.equal(f.manager.field14[0].field38,75);assert.equal(f.manager.field14[1].field38,60);
 }
});

test('empty first and cursor second compare each live goal first with the captured held sprite',()=>{
 const f=fixture(),held=f.target();f.links.assign(f.world.global66a088,held);f.set(0,99,75,held);f.set(1,88,75,f.target());f.set(2,77,60);
 assert.equal(f.run(47,{value:75},null,f.world.global66a338),50);
 assert.deepEqual(f.manager.field14.slice(0,3).map(t=>t.field38),[75,60,50]);
});

test('matching held target allows demotion even for special goal IDs',()=>{
 const f=fixture(),held=f.target();f.links.assign(f.world.global66a088,held);f.set(0,99,75);f.set(1,88,60);
 assert.equal(f.run(23,{value:75},held,null),75);assert.deepEqual(f.manager.field14.slice(0,2).map(t=>t.field38),[60,50]);
});

test('owner table captured before cursor lookup survives a changed live table on the cursor branch',()=>{
 const f=fixture(),cursor=f.world.global66a338;delete f.world.global66a338;let calls=0;
 f.world.getNativeCursorSprite4ba5a0=()=>{calls++;f.actor.execution.field0={address:0x1234};return cursor;};
 f.set(0,95,75);assert.equal(f.run(),75);assert.equal(calls,2);assert.equal(f.manager.field14[0].field38,60);
});

test('priority loop reloads manager after cursor getter replaces its storage owner',()=>{
 const f=fixture(),cursor=f.world.global66a338,old=f.manager;f.set(0,95,75);
 const replacement=createNativePetManagers(f.actor,f.world).constructGoalManager(f.world.allocateNativePetConstruction(0x174));replacement.field14[0].field38=75;replacement.field14[1].field38=60;
 delete f.world.global66a338;f.world.getNativeCursorSprite4ba5a0=()=>{f.actor.execution.field3d50=replacement;return cursor;};
 f.run();assert.equal(old.field14[0].field38,75);assert.equal(replacement.field14[0].field38,60);assert.equal(replacement.field14[1].field38,50);
});

test('cursor failure retains the reached matching-goal increment',()=>{
 const f=fixture();const match=f.set(0,95,50);delete f.world.global66a338;f.world.getNativeCursorSprite4ba5a0=()=>{throw Object.assign(Error('cursor'),{nativeCode:7});};
 assert.throws(()=>f.run(),/cursor/);assert.equal(match.field13c,1);assert.equal(match.field38,50);
});
