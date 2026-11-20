import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteHole,NATIVE_HOLE_TABLES} from '../../web/petz/native-sprite-hole.js';
import {createNativeSpriteCarpet} from '../../web/petz/native-sprite-carpet.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';

function fixture(overlap){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeCarpetStackBytes:(_a,n)=>new Uint8Array(n),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},global66a088:{fieldc:null},getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}})};
 Object.assign(world,createNativeApplicationSplashCrt(world).hostServices);
 world.resolveReferenceLinkHead=actor=>actor.execution['field'+(0x130+actor.execution.field130.field4).toString(16)];
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Blue Carpet.toy');assert.ok(module);
 const carpet=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module),hole=createNativeSpriteHole(world).construct(world.allocateNativePetConstruction(0x3c8c));
 const host=world.allocateNativePetConstruction(0x120),views=createNativeHeapRecordViews(heap,host);views.pointers.add(0x110);const scene=views.record(0,0x120),items=world.allocateNativePetConstruction(8);heap.writePointer(items,0,carpet);heap.writePointer(items,4,hole);scene.field110=items;scene.field114=scene.field118=2;world.global66a820=scene;
 for(const [actor,r]of[[carpet,[100,100,200,200]],[hole,overlap?[120,120,140,140]:[250,250,270,270]]]){const s=actor.execution;[s.field140,s.field144,s.field148,s.field14c]=r;s.field3b64=scene;s.field3c24=null;}
 // Original SetUsed with no UsedA strip clears the live Alpo holder; no film,
 // class query, SetUsed, or holder-dispatch callback is replaced in this test.
 createNativeReferenceLink(world).assign(hole.execution.field3c4c,carpet);
 return{heap,world,carpet,hole,items,host,close(){for(const a of[hole,carpet]){a.execution.field3b64=null;createNativeReferenceLink(world).assign(a.execution.field3c4c,null);createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);}for(const p of[items,host])world.freeNativePetConstruction(p);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(heap.diagnostics().heapAllocations,0);}};
}
for(const overlap of[false,true])test(`actual Carpet scene query ${overlap?'uses overlapping':'leaves nonoverlapping'} constructed Hole through inherited virtuals`,()=>{
 const f=fixture(overlap),virtual=createNativeToyUpdateVirtuals(f.world);assert.equal(nativeFamilyRoomToyKind(f.hole.execution.field0),'hole');assert.equal(virtual(f.hole,NATIVE_HOLE_TABLES.root,0x20),1);
 createNativeSpriteCarpet(f.world).affectOverlapping(f.carpet,{field0:100,field4:100,field8:200,fieldc:200});
 assert.equal(f.hole.execution.field3c58,overlap?null:f.carpet);
 f.close();
});

test('Hole SetUsed accepts only the constructor-registered root, not copied or Host tables',()=>{
 const f=fixture(true),virtual=createNativeToyUpdateVirtuals(f.world);f.world.nextRandom=()=>assert.fail('SetUsed does not consume RNG');
 for(const table of[{address:0x5b0040},NATIVE_HOLE_TABLES.host,{address:0x123456}])assert.throws(()=>virtual(f.hole,table,0x274,0),/invokeUnknownNativeToyUpdateVirtual/);
 assert.equal(f.hole.execution.field3c58,f.carpet);virtual(f.hole,NATIVE_HOLE_TABLES.root,0x274,0);assert.equal(f.hole.execution.field3c58,null);f.close();
});
