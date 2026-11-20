// __RTDynamicCast(Host 63bf30 -> AlpoSprite 63bfb0) of a sprite's +3b64 parent Host, through the
// production casts: shared routing castNativeHost, AlpoSprite castParent (Dirty 4207b0/420840) and
// the scene-membership Host notifications. RTTI facts: tests/petz/test_native_startup_area_host_rtti.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeKitchenCabinet} from '../../web/petz/native-kitchen-cabinet.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeGarmentFactory} from '../../web/petz/native-garment-factory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES as alpo} from '../../web/petz/native-alpo-construction.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_UPDATE_INTERFACE_VTABLE} from '../../web/petz/native-update-interface-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from '../../web/petz/native-special-area-construction.js';
import {castNativeStartupAlpoSprite} from '../../web/petz/native-pet-startup-world-references.js';

const toy=name=>inventory.find(m=>m.container===`Toyz/${name}.toy`);
// A production-shaped world: the shared routing is installed and no cast is stubbed.
function fixture(routed=true){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const services={...heap.hostServices,global66a094:null,nextRandom:()=>0,nextUnixTime:()=>1,getNativeNullSprite:()=>null,getNativeApplicationGlobals:()=>({field24:null}),getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1,field2f8:100,field2fc:100}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]};
 const world=new Proxy(services,{get:(t,k)=>k in t?t[k]:typeof k==='string'&&/^getNative.*StackBytes$/.test(k)?(_a,n)=>new Uint8Array(n):undefined});
 if(routed)createNativeSharedWorldRouting(world,heap).install();
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[];manager.field38=0;manager.field4.fieldc=null;manager.field14.fieldc=null;world.global66a088={fieldc:null};world.global66a338=null;
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const sprite=(name,selector=0)=>{heap.bytes(info).fill(0);info.field308=selector;return factory.getSprite(toy(name),info,null);};
 return{heap,world,manager,sprite};
}
const containers={
 'Circus Cannon':f=>f.sprite('Circus Cannon'),
 'Wicker Basket':f=>f.sprite('Wicker Basket'),
 'Surprise present':f=>f.sprite('Surprise'),
 'Treasure Chest':f=>f.sprite('Treasure Chest'),
 'Circus Wagon shelves':f=>createNativeCircusWagonShelves(f.world).construct(f.world.allocateNativePetConstruction(0x3cac),{container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256}),
 'Kitchen cabinet':f=>{const raw=f.world.allocateNativePetConstruction(0x3cd4);f.heap.bytes(raw).fill(0);return createNativeKitchenCabinet(f.world).construct(raw,{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});},
};

for(const [name,build] of Object.entries(containers))test(`a toy inside the ${name} finds it as its AlpoSprite parent`,()=>{
 const f=fixture(),prop=name==='Circus Wagon shelves'||name==='Kitchen cabinet',container=build(f),ball=f.sprite('Confetti Ball'),membership=createNativeSceneMembership(f.world);
 // A container toy sits on the Wagon shelves, so the Ball's arrival (the container's Host +28
 // notification) also casts the container's own +3b64 to the Wagon. The scene props stand in no parent.
 const outer=prop?null:containers['Circus Wagon shelves'](f);if(outer)membership.moveToArea(f.manager,container,outer.execution.field3430,-1);
 membership.moveToArea(f.manager,ball,container.execution.field3430,-1);
 const host=ball.execution.field3b64;assert.equal(host,container.execution.field3430);
 assert.equal(createNativeAlpoDrawPoint(ball,f.world).castParent(host),container);
 if(outer){assert.equal(container.execution.field3b64,outer.execution.field3430);assert.equal(createNativeAlpoDrawPoint(container,f.world).castParent(container.execution.field3b64),outer);}
 assert.equal(f.world.castNativeHost(ball,host,'AlpoSprite'),container);assert.equal(f.world.castNativeHost(ball,host,'Area'),null);
 assert.equal(castNativeStartupAlpoSprite(host,()=>assert.fail('resolved by displacement')),container);
});

// Without the routing service the membership Host notification answers the same cast itself.
test('the Host +28 notification casts a sprite parent by its displacement when no castNativeHost is installed',()=>{
 const f=fixture(false),wagon=containers['Circus Wagon shelves'](f),chest=f.sprite('Treasure Chest'),ball=f.sprite('Confetti Ball'),membership=createNativeSceneMembership(f.world);
 assert.equal(f.world.castNativeHost,undefined);
 membership.moveToArea(f.manager,chest,wagon.execution.field3430,-1);membership.moveToArea(f.manager,ball,chest.execution.field3430,-1);
 assert.equal(ball.execution.field3b64,chest.execution.field3430);assert.equal(createNativeAlpoDrawPoint(chest,f.world).castParent(chest.execution.field3b64),wagon);
});

test('a garment Host at +3450 casts to its interior ToySprite in AlpoSprite castParent',()=>{
 const f=fixture(),garments=createNativeGarmentFactory(f.world,f.heap),info=nativeLoadInfoStorage(f.world.allocateNativePetConstruction(0x430));info.field0=15001;
 const m=NATIVE_GARMENT_RESOURCE_INVENTORY.find(x=>x.container==='Clothes/Red Sweater.clo'),garment=garments.invokeExport(m,garments.getProcAddress(m,'GetSprite'),info,null),host=garment.execution.field3430;
 assert.equal(f.heap.bytes(host).byteOffset-f.heap.owner(host).byteOffset,0x3450);
 assert.equal(createNativeAlpoDrawPoint(f.sprite('Confetti Ball'),f.world).castParent(host),garment);
 assert.equal(f.world.castNativeHost(null,host,'AlpoSprite'),garment);
});

// ~AlpoSprite stores AlpoSprite's own tables (root 5b5510, Host 5b54dc) before its event 11 notice;
// the COL under 5b54dc names AlpoSprite at +3430, so a child's cast still finds the dying container.
test('a toy whose container is in the ~AlpoSprite state still casts its parent to the dying container',()=>{
 const f=fixture(),basket=f.sprite('Wicker Basket'),ball=f.sprite('Confetti Ball');
 createNativeSceneMembership(f.world).moveToArea(f.manager,ball,basket.execution.field3430,-1);
 const host=basket.execution.field3430;basket.execution.field0=alpo.root;host.field0=alpo.update;
 assert.equal(f.world.castNativeHost(ball,host,'AlpoSprite'),basket);assert.equal(f.world.castNativeHost(ball,host,'Area'),null);
 assert.equal(createNativeAlpoDrawPoint(ball,f.world).castParent(host),basket);
 // ~Host (4c0620) then stores a bare Host 5b6930: neither cast succeeds.
 host.field0={address:0x5b6930};
 assert.equal(f.world.castNativeHost(ball,host,'AlpoSprite'),null);assert.equal(createNativeAlpoDrawPoint(ball,f.world).castParent(host),null);
});

test('every Area Host, including the screen-saver and full-screen Areas, and the bare Host cast to no AlpoSprite',()=>{
 const f=fixture(),probe=f.sprite('Confetti Ball'),area=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x100)).record(0,0x100);
 for(const table of[NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib,NATIVE_SPECIAL_AREA_TABLES.screenSaver,NATIVE_SPECIAL_AREA_TABLES.fullscreen,NATIVE_SPECIAL_AREA_TABLES.transitory,NATIVE_UPDATE_INTERFACE_VTABLE]){
  area.field0=table;const at=(table.address??0).toString(16);
  assert.equal(createNativeAlpoDrawPoint(probe,f.world).castParent(area),null,at);
  assert.equal(f.world.castNativeHost(probe,area,'AlpoSprite'),null,at);
  assert.equal(f.world.castNativeHost(probe,area,'Area'),table===NATIVE_UPDATE_INTERFACE_VTABLE?null:area,at);
  assert.equal(castNativeStartupAlpoSprite(area,()=>assert.fail(at)),null,at);
 }
 // Only an unknown table at +0 is left to the caller.
 area.field0=Object.freeze({address:0x5b0000});let asked=0;assert.equal(castNativeStartupAlpoSprite(area,h=>{asked++;return h===area?'unknown':null;}),'unknown');assert.equal(asked,1);
 assert.throws(()=>createNativeAlpoDrawPoint(probe,f.world).castParent(area),/castNativeDrawPointAlpo/);
});
