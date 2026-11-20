import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeSpriteHole,NATIVE_HOLE_TABLES} from '../../web/petz/native-sprite-hole.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativePetStateDropSprite} from '../../web/petz/native-pet-state-drop-sprite.js';
import {createNativePetBasketHelpers} from '../../web/petz/native-pet-basket-helpers.js';

// A dog burying its toy: GoalBurySprite (538440) runs Plan 21 in role 1, whose phase 16
// calls DropSprite2 (Pet +678, 4f4120) with action 276 and the hole as the drop target.
// StateDropSprite (4fcfa0) then hands the held toy to the target's Host +14, which for
// a hole is Sprite_Hole::MoveAlpoInside (49bdd0): centre the toy on the hole, copy the
// hole rectangle into its +3bb0 clip, then Host::MoveAlpoInside (4c1c60) moves it into
// the hole's Host and answers true.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeDropSpriteStateStackBytes:n=>new Uint8Array(n),global66a860:0,global66a810:{field4:{fieldc:null}}};
 world.resolveReferenceLinkHead=actor=>actor.execution['field'+(0x130+actor.execution.field130.field4).toString(16)];
 const hole=createNativeSpriteHole(world).construct(world.allocateNativePetConstruction(0x3c8c),1);Object.assign(hole.execution,{field3c68:300,field3c6c:500,field3c70:360,field3c74:540});
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Red Shell.toy');assert.ok(module);
 const toy=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);
 const dog=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=dog.execution,events=[];
 Object.assign(s,{field0:{address:0x5b88c0},field4900:-1,field4b30:276,field3ef4:null,field3068:8,field4b2c:hole,field3d50:{field0:{address:7}}});
 world.invokeNativeDropSpriteStateVirtual=(a,t,slot,...args)=>{events.push(slot);if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x100)return toy;return 0;};
 return{heap,world,hole,toy,dog,events};
}
test('a dog drops its held toy into the hole it dug: the hole Host takes it, centred and clipped',()=>{
 const f=fixture();createNativePetStateDropSprite(f.world).execute(f.dog,0,0);
 assert.deepEqual(f.events,[0x4a0,0x100,0x3a0]);
 const t=f.toy.execution;assert.equal(t.field3b64,f.hole.execution.field3430,'the toy is a child of the hole Host');
 assert.deepEqual([t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc],[300,500,360,540],'clipped to the hole rectangle');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the hole Host +14 answers true like Host::MoveAlpoInside',()=>{
 const f=fixture(),host=f.hole.execution.field3430;assert.equal(host.field0,NATIVE_HOLE_TABLES.host);
 assert.equal(createNativePetBasketHelpers(f.world).host(host,host.field0,0x14,f.toy,0),1);assert.equal(f.toy.execution.field3b64,host);
});
test('other unrecovered Host slots on a hole still stop at the explicit boundary',()=>{
 const f=fixture(),host=f.hole.execution.field3430;
 assert.throws(()=>createNativePetBasketHelpers(f.world).host(host,host.field0,0x18,f.toy),/invokeUnknownNativeBasketHostVirtual/);
});
