// AlpoSprite::DoDefaultPhysics 4a9ac0 asks its sprite for +28, +2c, +30, +34, +18c, +1b4, +1d4,
// +228, +27c and +2a8 (tests/petz/test_native_alpo_physics_slots.py). +1d4 GetDropped 420740 (which asks
// +21c), +21c GetGrabbing 420960 and +228 GetGrabRect 420970 are one body in all 612 AlpoSprite
// classes, so physics answers them for every Alpo table identity it accepts. Crash report
// RF-A98A51D5: a thrown Mouse (MouseSprite 5b7124) asked +1d4 and had no route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeAlpoPhysics} from '../../web/petz/native-alpo-physics.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from '../../web/petz/native-pet-utility-sprites.js';
import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {NATIVE_ADOPTION_SPRITE_TABLES} from '../../web/petz/native-adoption-sprite-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_FOOTPRINT_TABLES} from '../../web/petz/native-footprint.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';

const rect=r=>[r.field0,r.field4,r.field8,r.fieldc];
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const actor=table=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4300),'alpo');Object.assign(a.execution,{field0:table,field140:-5,field144:10,field148:40,field14c:31,field3c38:null,field3c48:null});return a;};
 return {heap,world,actor,physics:createNativeAlpoPhysics(world)};
}
// A table's grab answers through `invoke`, with the sprite released, dropped, grabbed, and with its own grab rect.
function grab(invoke,a,label){
 const s=a.execution,holder={},t=s.field0,out=[];
 out.push(invoke(a,t,0x21c),invoke(a,t,0x1d4),rect(invoke(a,t,0x228)));
 s.field3c48=holder;out.push(invoke(a,t,0x1d4));
 s.field3c38=holder;out.push(invoke(a,t,0x21c)===holder,invoke(a,t,0x1d4));
 s.field3bb8=7;out.push(rect(invoke(a,t,0x228)));
 s.field3c38=null;s.field3c48=null;s.field3bb8=0;
 assert.deepEqual(out,[null,0,[-5,10,40,31],1,true,0,[0,0,7,0]],label);
}

test('every EXE Alpo class that physics accepts answers the shared grab slots (RF-A98A51D5)',()=>{
 const {actor,physics}=fixture();
 for(const[label,table]of Object.entries({MouseSprite:NATIVE_MOUSE_SPRITE_TABLES.root,Sprite_Hart:NATIVE_HART_TABLES.root,Sprite_Door:NATIVE_DOOR_TABLES.root,Sprite_Util:NATIVE_UTILITY_SPRITE_VTABLES.root,
  BannerSprite:NATIVE_BANNER_SPRITE_TABLES.root,Sprite_Adpt:NATIVE_ADOPTION_SPRITE_TABLES.root,Sprite_Case:NATIVE_CASE_TABLES.root,Sprite_Foot:NATIVE_FOOTPRINT_TABLES.root}))grab(physics.invoke,actor(table),label);
});

test('module toys and scenery answer the shared grab slots as their own routes do',()=>{
 const {world,actor,physics}=fixture(),toy=createNativeToyUpdateVirtuals(world);
 const pillow=actor(nativeFamilyRoomToyTables(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/White Pillow.toy')).root);
 grab(physics.invoke,pillow,'pillow physics');grab(toy,pillow,'pillow toy update');
 const background=createNativeFamilyRoomBackground(world).construct(world.allocateNativePetConstruction(0x3c9c),{container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},'background');
 Object.assign(background.execution,{field140:-5,field144:10,field148:40,field14c:31,field3c38:null,field3c48:null});grab(physics.invoke,background,'Family Room background');
});

test('a thrown Mouse lands through its RET 8 event, and a cloned table keeps the boundary',()=>{
 const {actor,physics}=fixture(),mouse=actor(NATIVE_MOUSE_SPRITE_TABLES.root);
 assert.equal(physics.invoke(mouse,mouse.execution.field0,0x2a8,4,-1),undefined); // 519180 RET 8
 const clone=actor({...NATIVE_HART_TABLES.root});assert.throws(()=>physics.invoke(clone,clone.execution.field0,0x1d4),/invokeUnknownNativeToyUpdateVirtual \(slot0x1d4/);
});
