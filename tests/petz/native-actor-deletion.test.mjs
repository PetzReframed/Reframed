import {createNativeHartConstruction} from '../../web/petz/native-hart-construction.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeBreedStartupValues,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
const original={skip:!process.env.PETZ_GAME_DIR};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2c8:null};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},resolveReferenceLinkHead:(p,n)=>p.execution['field'+n.toString(16)]};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');createNativePetConstruction(actor,world).construct(1);return{heap,world,actor};
}
async function table(name){return(await createNativeBreedStartupValues({},readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',name.endsWith('.cat')?'Catz':'Dogz',name)),{})).vtable;}
test('all29 verified ordinary breeds execute full Pet deletion with borrowed-reference retirement',original,async()=>{
 let count=0;
 for(const row of NATIVE_BREED_STARTUP_EVIDENCE){if(['Bunny.cat','Pig.dog','Sheepdog.dog'].includes(row.name))continue;
  const captured=await table(row.name),f=fixture(),ref=constructNativeSpriteReference({});ref.fieldc=f.actor;createNativeReferenceLink(f.world).link(ref,f.actor.execution.field4bd8);
  // Captured virtual remains authoritative even after the current root changed.
  f.actor.execution.field0={address:123};
  assert.equal(createNativeActorDeletion(f.world).invoke(f.actor,captured,0,1),f.actor);
  assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,0,row.name);assert.equal(f.heap.diagnostics().globalAllocations,0,row.name);count++;
 }
 assert.equal(count,29);
});
test('forged tables and unsupported slots never authorize native deletion',original,async()=>{
 const captured=await table('B+W Shorthair.cat'),actor={};const ops=createNativeActorDeletion({});
 assert.throws(()=>ops.invoke(actor,{...captured},0,1),/recovered captured table/);
 assert.throws(()=>ops.invoke(actor,captured,8,1),/recovered captured table/);
 assert.throws(()=>createNativeActorDeletion({invokeUnknownNativeActorDeletionVirtual:()=>Promise.resolve()}).invoke(actor,{},0,1),/synchronous/);
});

test('constructed pet deletion preserves the owner on rejected dispatch and retires borrowed references on success', () => {
  const { actor, heap, world } = fixture();
  const captured = actor.execution.field0;
  const reference = constructNativeSpriteReference({});
  reference.fieldc = actor;
  createNativeReferenceLink(world).link(reference, actor.execution.field4bd8);

  const deletion = createNativeActorDeletion(world);
  for (const [table, slot] of [[{ ...captured }, 0], [captured, 8]]) {
    assert.throws(() => deletion.invoke(actor, table, slot, 1), /recovered captured table/);
    assert.equal(reference.fieldc, actor);
  }
  assert.equal(deletion.invoke(actor, captured, 0, 1), actor);
  assert.equal(reference.fieldc, null);
  assert.equal(heap.diagnostics().heapAllocations, 0);
  assert.equal(heap.diagnostics().globalAllocations, 0);
});

test('canonical Utility Empty scalar wrapper retires real Alpo members, borrowed head and optional owner',()=>{for(const flags of [0,1]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}},actor=createNativePetUtilitySprites(null,world).construct(world.allocateNativePetConstruction(0x3c6c),1),table=actor.execution.field0,ref=constructNativeSpriteReference({});ref.fieldc=actor;createNativeReferenceLink(world).link(ref,actor.execution.field3c60);assert.throws(()=>createNativeActorDeletion(world).invoke(actor,{...table},0,flags),/captured table/);assert.equal(createNativeActorDeletion(world).invoke(actor,table,0,flags),actor);assert.equal(ref.fieldc,null);assert.equal(heap.diagnostics().heapAllocations,flags?0:1);if(!flags)world.freeNativePetConstruction(actor);}});

test('Hart and canonical EXE/Family/Editor Lairs execute exact inherited body and displaced head deletion',()=>{for(const kind of ['Hart','Lair','Family','Editor']){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}},module=kind==='Family'?{container:'Area/Family Room.env',sha256:'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb'}:kind==='Editor'?{container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}:null,actor=kind==='Hart'?createNativeHartConstruction(world).construct(world.allocateNativePetConstruction(0x3f8c)):createNativeFamilyRoomLair(world).construct(world.allocateNativePetConstruction(0x3c6c),module),ref=constructNativeSpriteReference({});ref.fieldc=actor;createNativeReferenceLink(world).link(ref,actor.execution[kind==='Hart'?'field3f80':'field3c60']);assert.equal(createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1),actor);assert.equal(ref.fieldc,null);assert.equal(heap.diagnostics().heapAllocations,0,kind);}});
