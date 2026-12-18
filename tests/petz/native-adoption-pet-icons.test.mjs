import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeAdoptionPetIcons} from '../../web/petz/native-adoption-pet-icons.js';
import {authoredChildBinding, breedFilesAvailable, originalBreedBinding} from './admitted-breed-fixture.mjs';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4d00),'pet'),info=world.allocateNativePetConstruction(0x5bbb4),adoption=world.allocateNativePetConstruction(0x3d18),icons=Array.from({length:6},()=>world.allocateNativePetConstruction(4));actor.execution.field4b64=info;world.global66aacc=adoption;for(let i=0;i<4;i++)heap.writePointer(adoption,0x3d08+i*4,icons[i]);return{heap,world,actor,info,icons,api:createNativeAdoptionPetIcons(world)};}
async function checkBreedIcons(bind){
 assert.equal(NATIVE_BREED_STARTUP_EVIDENCE.length,32);
 for(const row of NATIVE_BREED_STARTUP_EVIDENCE){
  const f=setup(),{vtable}=await bind(row,f.world);
  f.actor.execution.field0=vtable;
  const ownedOffset={'Bunny.cat':0x4be4,'Pig.dog':0x4bfc}[row.name];
  if(ownedOffset!==undefined){
   f.heap.writePointer(f.actor,ownedOffset,f.icons[4]);
   f.heap.writePointer(f.actor,ownedOffset+4,f.icons[5]);
  }
  const pair=ownedOffset!==undefined?4:row.name.endsWith('.cat')?0:2;
  for(const sex of [0,1]){
   f.info[0x5bbb0]=sex;
   assert.equal(f.api.get(f.actor,vtable),f.icons[pair+(sex?0:1)],row.name);
  }
  assert.throws(()=>f.api.get(f.actor,{...vtable}),/invokeNativeAdoptionPetIconVirtual/);
 }
}
test('admitted children of all 32 breeds select the expected borrowed adoption icons',()=>checkBreedIcons(authoredChildBinding));
test('all32 verified original modules select borrowed sex/species icons, with real Bunny/Pig owned offsets',
 {skip:!breedFilesAvailable},()=>checkBreedIcons(originalBreedBinding));
test('species callback precedes reloaded info and Adoption global while return remains borrowed',()=>{const f=setup(),other=f.world.allocateNativePetConstruction(0x5bbb4),adoption=f.world.allocateNativePetConstruction(0x3d18);f.actor.execution.field0={address:0x5b88c0};other[0x5bbb0]=1;f.heap.writePointer(adoption,0x3d08,f.icons[5]);f.world.invokeNativeAdoptionPetIconVirtual=(actor,table,slot)=>{assert.equal(actor,f.actor);assert.equal(slot,0x14);actor.execution.field4b64=other;f.world.global66aacc=adoption;return 1;};assert.equal(f.api.get(f.actor,f.actor.execution.field0),f.icons[5]);});

async function checkLiveBunnySpecies(bind){
 const f=setup(),row=NATIVE_BREED_STARTUP_EVIDENCE.find(entry=>entry.name==='Bunny.cat');
 f.actor.execution.field0=(await bind(row,f.world)).vtable;
 f.info[0x5bbb0]=1;
 assert.equal(f.api.get(f.actor,{address:0x5b88c0}),f.icons[2]);
}
test('captured ordinary icon reads the live species of an admitted Bunny child',()=>checkLiveBunnySpecies(authoredChildBinding));
test('captured ordinary icon body reloads live Bunny species false instead of guessing from extension',
 {skip:!breedFilesAvailable},()=>checkLiveBunnySpecies(originalBreedBinding));
