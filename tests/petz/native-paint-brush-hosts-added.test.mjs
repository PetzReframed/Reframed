import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativePaintBrush} from '../../web/petz/native-paint-brush.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeKitchenCabinet} from '../../web/petz/native-kitchen-cabinet.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';

// The Paint Brush's AddInHostExtraCode 49dc10 screens every Host it enters, cast to AlpoSprite, with AdjMatch
// (adjective 2 == 20): ManyMatch::ScreenAlpo 4ca170 asks the host's +68 and AdjMatch::Test 4ca4b0 its +18c(2). A Kitchen
// cabinet cell (Kitchen.env 61c0), the Treasure Chest (3500), an open Surprise present (5038), the Coal Bag (48f0) and a
// Mouse that carries it (MouseSprite 5b7124) keep XSprite::GetShouldIBeDeleted 420c90 and AlpoSprite::GetAdjValue
// 4206c0 there (tests/petz/test_native_toy_update_pet_and_set_used_routes.py). The toy update router answered neither.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2ac:{field0:0,field8:1024}};
 const world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,global66a810:{field4c:null,field50:0},global663238:{field120:302},
  getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),getNativePaintBrushStackBytes:(_a,n)=>new Uint8Array(n),getNativeSurpriseStackBytes:(_a,n)=>new Uint8Array(n),getNativeKitchenCabinetStackBytes:(_a,n)=>new Uint8Array(n)};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430)),factory=createNativeFamilyRoomToyFactory(world,heap);
 const make=(name,selector)=>{heap.bytes(info).fill(0);info.field308=selector;info.field0=10000+selector;return factory.getSprite(inventory.find(x=>x.container===`Toyz/${name}.toy`),info,null);};
 const hosts={
  'Kitchen cabinet':()=>createNativeKitchenCabinet(world).construct(world.allocateNativePetConstruction(0x3cd4),{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256}),
  'Treasure Chest':()=>make('Treasure Chest',0),'Surprise present':()=>make('Surprise',0),'Coal Bag':()=>make('Coal Bag',0),
  Mouse:()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4))};
 return {heap,world,make,hosts};
}
function addBrush(f,parent){
 const brush=f.make('Paint Can',1),host=parent.execution.field3430,calls=[],invoke=createNativeToyUpdateVirtuals(f.world);brush.execution.field3b64=host;brush.execution.field3c6c=11;
 f.world.castNativeHost=(a,h,type)=>{assert.equal(a,brush);assert.equal(h,host);assert.equal(type,'AlpoSprite');return parent;};
 // Dirty publication is a rendering boundary only; the host's slots go through the real router.
 const dispatch=(a,t,slot,...args)=>{calls.push([a===parent?'host':'brush',slot,...args]);if(a===brush&&slot===0x4c)return;return invoke(a,t,slot,...args);};
 const before=f.heap.diagnostics().heapAllocations;createNativePaintBrush(f.world,dispatch).added(brush,host);
 return {brush,calls,retired:f.heap.diagnostics().heapAllocations===before};
}

test('a Paint Brush added into a Kitchen cabinet, Treasure Chest, Surprise present, Coal Bag or a Mouse screens it through 420c90 and 4206c0',()=>{
 for(const [name,build] of Object.entries(fixture().hosts)){
  const f=fixture(),parent=f.hosts[name]();assert.notEqual(parent.execution.field3acc,20,name);
  const {brush,calls,retired}=addBrush(f,parent);
  assert.deepEqual(calls,[['host',0x68],['host',0x18c,2]],name);assert.equal(brush.execution.field3c6c,11,name);
  assert.equal(retired,true,name);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0},name);
 }
});

test('a host marked for deletion stops the screen; the router returns the raw +1c8 byte and the adjective DWORD; copies stay unrouted',()=>{
 const f=fixture();
 for(const [name,build] of Object.entries(f.hosts)){
  const parent=build(),s=parent.execution,invoke=createNativeToyUpdateVirtuals(f.world);
  for(const value of [0,1,254]){s.flag1c8=value;assert.equal(invoke(parent,s.field0,0x68),value,name);}
  s.field3acc=7;assert.equal(invoke(parent,s.field0,0x18c,2),7,name);
  assert.throws(()=>invoke(parent,{...s.field0},0x68),/invokeUnknownNativeToyUpdateVirtual/,name);
  s.flag1c8=1;const {calls}=addBrush(f,parent);assert.deepEqual(calls,[['host',0x68]],name);
 }
 assert.equal(f.hosts.Mouse().execution.field0,NATIVE_MOUSE_SPRITE_TABLES.root);
});
