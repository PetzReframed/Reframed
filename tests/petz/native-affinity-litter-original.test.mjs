// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): rules femaleLitter and maleLitter with
// pets built through the port's adoption path (native-built-pet-fixture.js; no saved pet file is read). Two female
// cats, then two male cats, are mated through PetSprite::Mate 57f1b0 in the Family Room. With every rule off the pair
// does not conceive, as in the original. With the Catz tab's courtship, Mate scene and litter rules of that sex the pet
// that calls Mate carries the litter: its own file is written with it and reads back with the same litter, the other
// pet carries nothing, and the litter's ancestry has the carrier in the mother's place and the other pet in the
// father's. Neither the birth nor the young are run here (petz/testing/breeding-and-family.md says what was checked).
import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';

// [label, the pet that calls Mate, its partner, the sex of the pair's rules]
for(const [label,carrier,partner,sex] of [['two female cats','secondFemaleCat','femaleCat','female'],['two male cats','secondMaleCat','maleCat','male']]){
 test(`${label} conceive only under the litter rule; the pet that calls Mate carries, and its file keeps the litter`,async context=>{
  await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:BUILT_PETS[carrier],companionPet:BUILT_PETS[partner],afterLiveTicks:async owners=>{
   const {world,heap,actor,companionActor}=owners,info=actor.execution.field4b64,other=companionActor.execution.field4b64;
   installNativeReproductionFixturePlatform(context,owners);
   const female=value=>(Number(value)&255)!==0;assert.deepEqual([female(info.flag5bbb0),female(other.flag5bbb0)],[sex==='female',sex==='female'],'a pair of one sex');
   const name=record=>{const text=record.field8 instanceof Uint8Array?record.field8:heap.bytes(record.field8);return String.fromCharCode(...text.subarray(0,text.indexOf(0)));};
   // Every rule off: no conception, nothing written.
   world.nativeAffinityRules=null;
   assert.deepEqual(createNativePetMating(world).mate(actor,companionActor).next(),{done:true,value:0});assert.ok(info.field5bb90===null||info.field5bb90===0,'no pregnancy');
   world.nativeAffinityRules=nativeAffinityRules({catz:[sex+'Courtship',sex+'MateScene',sex+'Litter']});
   const task=createNativePetMating(world).mate(actor,companionActor);let step=task.next(),saved=null;
   while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.relativePath,`\\Adopted Petz\\${BUILT_PETS[carrier].name}.pet`);saved=step.value.bytes.slice();step=task.next(true);}
   assert.equal(Number(step.value)&255,1,'the pair conceives');assert.ok(saved,'the carrier\'s file is written');
   assert.ok(info.field5bb90!==null&&info.field5bb90!==0,'the pet that called Mate carries');assert.ok(info.field5bb8c>=1&&info.field5bb8c<=4);
   assert.ok(other.field5bb90===null||other.field5bb90===0,'its partner carries nothing');
   assert.deepEqual([name(info.field5bb94.field0),name(info.field5bb94.field4)],[BUILT_PETS[carrier].name,BUILT_PETS[partner].name],'the carrier in the mother\'s place, the other in the father\'s');
   // The written file reads back with the same litter.
   const before=heap.diagnostics(),copy=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
   assert.equal(createNativePetSaveDeserialization(reader).read(input,header,copy,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);
   assert.equal(copy.field5bb8c,info.field5bb8c);assert.ok(copy.field5bb90!==null&&copy.field5bb90!==0,'the pregnancy is in the file');assert.equal(copy.flag5bbb0,info.flag5bbb0,'and the carrier\'s sex');
   createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
   context.diagnostic(JSON.stringify({pair:label,litter:info.field5bb8c,savedBytes:saved.length}));
   // The pets leave the room at the end of the run and their files are written again.
   return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok([carrier,partner].map(role=>`\\Adopted Petz\\${BUILT_PETS[role].name}.pet`).includes(intent.relativePath),intent.relativePath);}};
  }});
 });
}
