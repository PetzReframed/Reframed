import {createNativeSharedWorldRouting} from '../web/native-shared-world-routing.js';
import {NATIVE_SPRITE_TREAT_BOX_MODULES,NATIVE_SPRITE_SEED_BOX_MODULES} from '../web/native-sprite-treat-box.js';
import {NATIVE_SPRITE_FOOD_MODULES} from '../web/native-sprite-food.js';
import {NATIVE_SPRITE_SPRAY_MODULES} from '../web/native-sprite-spray.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../web/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123;return{heap,world,info,api:createNativeFamilyRoomToyFactory(world,heap)};}
test('all six exact factories return actual constructed ToySprite with copied descriptor and borrowed library',()=>{const f=fixture(),library={};for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY){const actor=f.api.invokeExport(module,f.api.getProcAddress(module,'GetSprite'),f.info,library),bytes=f.heap.bytes(actor),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);assert.equal(actor.execution.field0.module,module);assert.equal(actor.execution.field4,library);assert.equal(view.getUint16(0x3692,true),123);assert.equal(view.getUint16(0x3694,true),65535);assert.equal(f.api.castDownload(actor),actor);assert.equal(f.api.getProcAddress(module,'absent'),null);}});
test('auxiliary selectors retain original library pointer and fail ToySprite RTTI',()=>{const f=fixture(),library={};for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY)for(const selector of [...NATIVE_SPRITE_TREAT_BOX_MODULES,...NATIVE_SPRITE_SEED_BOX_MODULES,...NATIVE_SPRITE_FOOD_MODULES,...NATIVE_SPRITE_SPRAY_MODULES,'Toyz/Flowers.toy','Toyz/Coal Bag.toy'].includes(module.container)?[2,3,4]:[1,2,3,4]){f.info.field308=selector;const object=f.api.getSprite(module,f.info,library);assert.equal(f.heap.bytes(object).length,8);assert.equal(object.field0.module,module);assert.equal(object.field0.address,undefined);assert.equal(object.field4,library);assert.equal(f.api.castDownload(object),null);}f.info.field308=-1;assert.equal(f.api.getSprite(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[0],f.info,library),null);});
test('forged export tokens and mutated live actor root cannot gain canonical dispatch',()=>{const f=fixture(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[0],entry=f.api.getProcAddress(module,'GetSprite');assert.throws(()=>f.api.invokeExport(module,{...entry},f.info,null),/invokeUnknownNativeDownloadExport/);const actor=f.api.getSprite(module,f.info,null);actor.execution.field0={...actor.execution.field0};assert.throws(()=>f.api.castDownload(actor),/castUnknownNativeHostToyDownload/);});

test('all six constructed toys use live signed IDs and physically owned captured Host dispatch',()=>{
 const f=fixture();createNativeSharedWorldRouting(f.world,f.heap).install();
 for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY){
  const actor=f.api.getSprite(module,f.info,null),host=actor.execution.field3430;
  assert.equal(f.world.isAlpoInitializationPet(actor),false);assert.equal(f.world.getAlpoInitializationId(actor),123);
  f.world.setAdjValue(actor,6,9);assert.equal(actor.execution.field3adc,9);assert.equal(f.world.castNativeHost(actor,host,'AlpoSprite'),actor);assert.equal(f.world.castNativeHost(actor,host,'Area'),null);
  const captured=host.field0;actor.execution.field0={};host.field0={};f.world.setNativeHostOnceOnly(actor,host,0,0,captured);
  assert.throws(()=>f.world.setNativeHostOnceOnly(actor,host,0,0,{...captured}),/registered owning/);
 }
});
