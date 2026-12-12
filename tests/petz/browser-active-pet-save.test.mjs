import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {activeBrowserPetSaveRows,hasActiveBrowserPets,saveActiveBrowserPets} from '../../web/petz/browser-active-pet-save.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {prepareNativePetzInfoStorage} from '../../web/petz/native-petz-info-storage.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,mapNativeLoadInfoId:id=>id,global66a820:{}},alloc=world.allocateNativePetConstruction;
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors(6);registry.constructInfos(6);
 const infos=[];for(let i=0;i<6;i++){registry.appendDescriptor().field0=3000+i;const info=prepareNativePetzInfoStorage(heap,alloc(0x5bc88));info.field1408.field4=info.field1408;info.field1408.field8=info.field1408;registry.assignInfo(registry.appendInfo(),info);infos.push(info);}
 const actor=(index,extra={})=>({execution:{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,field3694:3000+index,field4b64:infos[index],flag366a:1,field39a8:0,flag1c8:0,field3b58:{fieldc:world.global66a820},...extra}});
 const setActors=actors=>{world.global66a85c=alloc(Math.max(1,actors.length*4));world.global66a860=actors.length;actors.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));};
 return{heap,world,registry,infos,actor,setActors};
}
test('active selection excludes Case-only pets, previews, hosts, newborn files and copied tables',()=>{
 const f=fixture();f.infos[4].flag5bbb2=1;
 f.setActors([f.actor(0),f.actor(0),f.actor(2,{field39a8:0x200}),f.actor(3,{field3694:1000}),f.actor(4),f.actor(5,{field0:{...NATIVE_PET_CONSTRUCTION_VTABLES.root}})]);
 const rows=activeBrowserPetSaveRows(f.world);assert.deepEqual(rows.map(r=>r.descriptor.field0),[3000]);assert.equal(rows[0].info,f.infos[0]);
});
test('selection requires registered live info identity and respects writable flag',()=>{
 const f=fixture();f.setActors([f.actor(0),f.actor(1,{flag366a:0})]);f.registry.assignInfo(f.registry.infoRows()[0],null);
 assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);assert.equal(hasActiveBrowserPets(f.world),true,'native preparation must be allowed to repair a changed info reference');
 f.setActors([f.actor(0,{field3694:3001})]);f.registry.assignInfo(f.registry.infoRows()[0],f.infos[0]);assert.deepEqual(activeBrowserPetSaveRows(f.world),[],'matching info alone must not select a different registered identity');
});
test('empty active roster does not prepare native state or enter persistence',async()=>{
 const f=fixture();f.setActors([]);const before=f.heap.diagnostics();
 assert.deepEqual(await saveActiveBrowserPets(f.world,{save:()=>assert.fail('empty room write')}),{saved:0,failed:0,error:null});assert.deepEqual(f.heap.diagnostics(),before);
});

test('registered pets put away or retained in another room are not autosaved',async()=>{
 const f=fixture(),inactive=[f.actor(1,{flag1c8:1}),f.actor(2,{field3b58:{fieldc:{}}}),f.actor(3,{field3b58:null})];
 f.setActors([f.actor(0),...inactive]);
 assert.deepEqual(activeBrowserPetSaveRows(f.world).map(r=>r.descriptor.field0),[3000]);
 f.setActors(inactive);assert.equal(hasActiveBrowserPets(f.world),false);
 assert.deepEqual(await saveActiveBrowserPets(f.world,{save:()=>assert.fail('put-away pet write')}),{saved:0,failed:0,error:null});
 f.setActors([f.actor(0)]);f.world.global66a820=null;
 assert.equal(hasActiveBrowserPets(f.world),false,'no active room means no active pet save');
});
test('a fresh empty registry uses its one-byte allocation without projecting any descriptor rows',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,mapNativeLoadInfoId:id=>id};
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors(0);registry.constructInfos(0);
 world.global66a85c=null;world.global66a860=0;
 assert.equal(hasActiveBrowserPets(world),false);assert.deepEqual(activeBrowserPetSaveRows(world),[]);
});

// StateEnterBasket's Host+14 reparents pets into a canonical Lair/Basket.
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
function nestedFixture(){
 const f=fixture(),lair=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c84)),host=lair.execution.field3430,pet=f.actor(0,{field3b58:{fieldc:host}});
 lair.execution.field3b58.fieldc=f.world.global66a820;
 host.field110=f.world.allocateNativePetConstruction(4);host.field114=1;f.heap.writePointer(host.field110,0,pet);f.setActors([pet]);
 return{...f,lair,host,pet};
}
test('Put All Petz Away returns active room pets through native removal, including a resting pet',()=>{
 const f=nestedFixture(),world=f.world,removed=[];
 const app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48)));
 Object.assign(world,{getShlGlobals:()=>null,getNativeApplicationCommandStackBytes:n=>new Uint8Array(n),nativePetNameTags:{removed:a=>removed.push(a)}});
 const command=()=>createNativeApplicationMenuCommand(world).dispatch(app,null,61212,0);
 const roomPets=[f.pet,f.actor(1),f.actor(2,{flag366a:0}),f.actor(3)];
 const others=[f.actor(4,{field3b58:{fieldc:{}}}),f.actor(5,{field39a8:0x200}),f.actor(0,{field3694:1000}),f.actor(1,{flag1c8:1}),f.lair,{execution:{field0:{},get field3694(){assert.fail("Non-pet actor has no pet ID");}}}];
 f.setActors([...roomPets,...others]);
 assert.equal(command(),1);assert.deepEqual(removed,roomPets);
 assert.equal(command(),1);assert.equal(removed.length,roomPets.length);
 f.setActors([]);assert.equal(command(),1);assert.equal(removed.length,roomPets.length);
});
test('active parent in a real canonical Lair is saved, without writing inactive or off-room pets',()=>{
 const f=nestedFixture();f.setActors([f.pet,f.actor(1,{flag1c8:1}),f.actor(2,{field3b58:{fieldc:{}}})]);
 assert.deepEqual(activeBrowserPetSaveRows(f.world).map(r=>r.descriptor.field0),[3000]);assert.equal(hasActiveBrowserPets(f.world),true);
});
test('nested parent rejects missing reciprocal membership, inactive/off-room owner, cycle and freed owner',()=>{
 for(const mode of ['missing','inactive','offroom','cycle','freed']){
  const f=nestedFixture();
  if(mode==='missing')f.host.field114=0;
  if(mode==='inactive')f.lair.execution.flag1c8=1;
  if(mode==='offroom')f.lair.execution.field3b58.fieldc={};
  if(mode==='cycle'){f.lair.execution.field3b58.fieldc=f.host;f.host.field110=f.world.allocateNativePetConstruction(8);f.host.field114=2;f.heap.writePointer(f.host.field110,0,f.pet);f.heap.writePointer(f.host.field110,4,f.lair);}
  if(mode==='freed')f.world.freeNativePetConstruction(f.heap.owner(f.lair));
  assert.deepEqual(activeBrowserPetSaveRows(f.world),[],mode);
 }
});

import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
test('canonical Nest Bed parent is active; Case/cursor-shaped and copied owners are not',()=>{
 const f=fixture();f.world.nextRandom=()=>0;
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Nest Bed.toy'),info=nativeLoadInfoStorage(f.world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=7;
 const bed=createNativeFamilyRoomToyFactory(f.world,f.heap).getSprite(module,info,null),host=bed.execution.field3430,pet=f.actor(0,{field3b58:{fieldc:host}});
 bed.execution.field3b58.fieldc=f.world.global66a820;host.field110=f.world.allocateNativePetConstruction(4);host.field114=1;f.heap.writePointer(host.field110,0,pet);f.setActors([pet]);
 assert.deepEqual(activeBrowserPetSaveRows(f.world).map(r=>r.descriptor.field0),[3000]);
 const root=bed.execution.field0,table=host.field0;
 bed.execution.field0={...root};assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);
 bed.execution.field0=root;host.field0={...table};assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);
 bed.execution.field0=NATIVE_CASE_TABLES.root;host.field0=NATIVE_CASE_TABLES.host;assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);
 bed.execution.field0=NATIVE_CURSOR_TABLES.root;host.field0=table;assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);
});

test('two canonical resting ancestors require reciprocal membership at both levels',()=>{
 const f=nestedFixture(),outer=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c84)),host=outer.execution.field3430;
 outer.execution.field3b58.fieldc=f.world.global66a820;host.field110=f.world.allocateNativePetConstruction(4);host.field114=1;f.heap.writePointer(host.field110,0,f.lair);f.lair.execution.field3b58.fieldc=host;
 assert.deepEqual(activeBrowserPetSaveRows(f.world).map(r=>r.descriptor.field0),[3000]);
 host.field114=0;assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);
});

import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
test('canonical Treasure Chest residence saves its parent and still rejects a put-away Chest',()=>{
 const f=fixture(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Treasure Chest.toy'),chest=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c8c),module),host=chest.execution.field3430,pet=f.actor(0,{field3b58:{fieldc:host}});
 chest.execution.field3b58.fieldc=f.world.global66a820;host.field110=f.world.allocateNativePetConstruction(4);host.field114=1;f.heap.writePointer(host.field110,0,pet);f.setActors([pet]);
 assert.deepEqual(activeBrowserPetSaveRows(f.world).map(r=>r.descriptor.field0),[3000]);
 chest.execution.field3b58.fieldc={};assert.deepEqual(activeBrowserPetSaveRows(f.world),[]);
});
