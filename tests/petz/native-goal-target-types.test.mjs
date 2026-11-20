import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_ADOPTION_SPRITE_TABLES,constructNativeAdoptionEnvironmentSprite} from '../../web/petz/native-adoption-sprite-construction.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {NATIVE_WEATHER_SPRITE_TABLES} from '../../web/petz/native-weather-sprite-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>0,nextRandom:()=>0,getNativeNullSprite:()=>null},pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};return{heap,world,pet};}
test('all four constructed module-owned starter toys are Toy but not Pet or Clothing',()=>{const{world,pet}=fixture(),api=createNativeGoalTargetTypes(world);for(const[kind,name,size]of[['milk','Milk Bottle',0x3cb4],['bone','Bone',0x3cb4],['yarn','Yarn Ball',0x3cdc],['star','Rubber Star Ball',0x3c7c]]){const module={...NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${name}.toy`)},raw=world.allocateNativePetConstruction(size),actor=['milk','bone'].includes(kind)?createNativeAdoptionStarterToyConstruction(world).construct(raw,kind,module):createNativeAdoptionBallConstruction(world).construct(raw,kind,module);assert.deepEqual([0x10,0x1c,0x20].map(slot=>api.invoke(actor,actor.execution.field0,slot)),[0,0,1]);actor.execution.field3692=-2;assert.equal(api.invoke(actor,actor.execution.field0,0x188),65534);assert.equal(api.invoke(pet,pet.execution.field0,0x26c,actor),0);assert.equal(api.invoke(actor,actor.execution.field0,0x26c,pet),1);actor.execution.field0={...actor.execution.field0};assert.throws(()=>api.invoke(pet,pet.execution.field0,0x26c,actor),/invokeUnknownNativeGoalTargetTypes/);}});
test('cursor and utility verified roots differ from pets; null26c bypasses target access',()=>{const{pet}=fixture(),api=createNativeGoalTargetTypes({});for(const address of[0x5b5510,0x5b7648,0x5bbe20,0x5b64c8])assert.deepEqual([0x10,0x1c,0x20].map(slot=>api.invoke({}, {address},slot)),[0,0,0]);assert.equal(api.invoke(pet,pet.execution.field0,0x26c,null),0);assert.deepEqual([0x10,0x1c,0x20].map(slot=>api.invoke(pet,pet.execution.field0,slot)),[1,0,0]);});
test('26c delegates captured target table and returns full callback result without bool coercion',()=>{const{pet}=fixture(),table={},target={execution:{field0:table}},api=createNativeGoalTargetTypes({invokeNativeGoalCandidateOwnerVirtual(a,t,slot){assert.equal(a,target);assert.equal(t,table);assert.equal(slot,0x10);target.execution.field0={};return 0x101;}});assert.equal(api.invoke(pet,pet.execution.field0,0x26c,target),0x101);});

test('270 delegates the Prop query through its captured table and null bypasses the child',()=>{
 const{pet}=fixture(),table={},target={execution:{field0:table}},api=createNativeGoalTargetTypes({invokeNativeGoalCandidateOwnerVirtual(a,t,slot){assert.equal(a,target);assert.equal(t,table);assert.equal(slot,0x1c);target.execution.field0={};return 0x100;}});
 assert.equal(api.invoke(pet,pet.execution.field0,0x270,null),0);assert.equal(api.invoke(pet,pet.execution.field0,0x270,target),0x100);
});

test('Cursor and Utility expose fixed WORD IDs; abstract roots retain purecall boundary',()=>{const api=createNativeGoalTargetTypes({});assert.equal(api.invoke({}, {address:0x5b64c8},0x188),100);assert.equal(api.invoke({}, {address:0x5bbe20},0x188),211);assert.throws(()=>api.invoke({}, {address:0x5b5510},0x188),/invokeUnknownNativeGoalTargetTypes/);});
test('target availability reads the live original byte; verified classes retain false260 and264',()=>{const{pet}=fixture(),api=createNativeGoalTargetTypes({});for(const value of[0,1,255]){pet.execution.flag3667=value;assert.equal(api.invoke(pet,pet.execution.field0,0x214),value);assert.equal(api.invoke(pet,pet.execution.field0,0x260),0);assert.equal(api.invoke(pet,pet.execution.field0,0x264),0);}assert.throws(()=>api.invoke(pet,{address:0x1234},0x214),/invokeUnknownNativeGoalTargetTypes/);});

import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {nativePictureFrameTables} from '../../web/petz/native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundTables} from '../../web/petz/native-family-room-background.js';
import {NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as familyToys} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
test('canonical Family toys, backgrounds, Lair and Case preserve class-specific target predicates and IDs',()=>{
 const api=createNativeGoalTargetTypes({}),module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},rows=[[NATIVE_CASE_TABLES.root,0,201],[NATIVE_LAIR_TABLES.root,0,208]];
 for(const kind of ['background','foreground','weather','fire'])rows.push([nativeFamilyRoomBackgroundTables(module,kind).root,0,209]);
 for(let i=0;i<6;i++)rows.push([(i===1?nativePictureFrameTables(familyToys[i]):nativeFamilyRoomToyTables(familyToys[i])).root,1,4321]);
 for(const[table,toy,id]of rows){const actor={execution:{field0:table,field3692:4321,flag3667:255}};
  assert.deepEqual([0x10,0x1c,0x20,0x188,0x214,0x260,0x264].map(slot=>api.invoke(actor,table,slot)),[0,0,toy,id,255,0,0]);assert.equal(api.invoke(actor,table,0x26c,actor),0);assert.equal(api.invoke(actor,table,0x270,actor),0);
  actor.execution.field0={...table};assert.throws(()=>api.invoke(actor,table,0x26c,actor),/invokeUnknownNativeGoalTargetTypes/);
 }
});

import {createNativePetTargetMotion} from '../../web/petz/native-pet-target-motion.js';
test('new canonical target speed reads original double storage without integer truncation in getter',()=>{
 const {heap,world}=fixture(),module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},tables=[NATIVE_CASE_TABLES.root,NATIVE_LAIR_TABLES.root,nativeFamilyRoomBackgroundTables(module,'weather').root,nativeFamilyRoomToyTables(familyToys[0]).root,nativePictureFrameTables(familyToys[1]).root],api=createNativePetTargetMotion(world);
 for(const table of tables){const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x402c));actor.execution.field0=table;const b=heap.bytes(actor,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,-12.75,true);assert.equal(api.invoke(actor,table,0x27c),-12.75);assert.throws(()=>api.invoke(actor,{...table},0x27c),/invokeUnknownNativePetTargetMotionVirtual/);}
});


test('registry ID scan recognizes retained canonical Adoption, Door, Hart and weather actors',()=>{
 const{heap,world}=fixture(),module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},actor=constructNativeAdoptionEnvironmentSprite(heap,world.allocateNativePetConstruction(0x3d2c),world,module),api=createNativeGoalTargetTypes(world);
 for(const [table,id]of[[actor.execution.field0,200],[NATIVE_ADOPTION_SPRITE_TABLES.root,200],[NATIVE_DOOR_TABLES.root,204],[NATIVE_HART_TABLES.root,206],...[NATIVE_WEATHER_PARTICLE_TABLES.rain.root,NATIVE_WEATHER_PARTICLE_TABLES.snow.root,NATIVE_WEATHER_SPRITE_TABLES.rain.root,NATIVE_WEATHER_SPRITE_TABLES.snow.root].map(t=>[t,209])]){assert.equal(api.invoke(actor,table,0x188),id);assert.deepEqual([0x10,0x1c,0x20,0x260,0x264].map(slot=>api.invoke(actor,table,slot)),[0,0,0,0,0]);assert.throws(()=>api.invoke(actor,{...table},0x188),/invokeUnknownNativeGoalTargetTypes/);}
});

test('Banner class identity uses original constant101 and rejects forged table',()=>{const api=createNativeGoalTargetTypes({});assert.equal(api.invoke({},NATIVE_BANNER_SPRITE_TABLES.root,0x188),101);assert.throws(()=>api.invoke({},{...NATIVE_BANNER_SPRITE_TABLES.root},0x188),/invokeUnknown/);});

import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
test('Mouse is a Prop but not a Toy or Pet; Banner also stays outside saved toy enumeration',()=>{const api=createNativeGoalTargetTypes({}),mouse={execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag3667:165}},banner={execution:{field0:NATIVE_BANNER_SPRITE_TABLES.root,flag3667:7}};assert.deepEqual([0x10,0x1c,0x20,0x188,0x214,0x260,0x264].map(s=>api.invoke(mouse,mouse.execution.field0,s)),[0,1,0,300,165,0,0]);assert.deepEqual([0x10,0x1c,0x20,0x188,0x214].map(s=>api.invoke(banner,banner.execution.field0,s)),[0,0,0,101,7]);assert.equal(api.invoke(banner,banner.execution.field0,0x270,mouse),1);assert.equal(api.invoke(mouse,mouse.execution.field0,0x26c,banner),0);assert.throws(()=>api.invoke(mouse,{...NATIVE_MOUSE_SPRITE_TABLES.root},0x20),/invokeUnknownNativeGoalTargetTypes/);});
test('Enchanted Box answers as a ToySprite and Nursery props as plain Alpo props (class 0xd1)',async()=>{
 const {nativeNurseryPropTables}=await import('../../web/petz/native-nursery-prop-construction.js'),{NATIVE_NURSERY_MODULE_SHA256}=await import('../../web/petz/native-nursery-construction.js');
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY:inv}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const {createNativeGoalTargetTypes}=await import('../../web/petz/native-goal-target-types.js');
 const nursery=nativeNurseryPropTables({container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256}),box=nativeEnchantedBoxTables({container:inv[0].container,sha256:inv[0].sha256});
 const api=createNativeGoalTargetTypes({invokeUnknownNativeGoalTargetTypes:()=>assert.fail('unknown target type table')});
 const boxActor={execution:{field0:box.root,field3692:0x10123,flag3667:1}};
 assert.deepEqual([0x10,0x1c,0x20,0x188,0x214,0x260,0x264].map(s=>api.invoke(boxActor,box.root,s)),[0,0,1,0x123,1,0,0]);
 for(const table of[nursery.window.root,nursery.mobile.root]){const prop={execution:{field0:table,flag3667:0}};assert.deepEqual([0x10,0x1c,0x20,0x188,0x214,0x260,0x264].map(s=>api.invoke(prop,table,s)),[0,0,0,0xd1,0,0,0]);}
});
