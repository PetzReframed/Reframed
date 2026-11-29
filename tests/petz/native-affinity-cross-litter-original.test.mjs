// Behavior Options > Affinity Goals (port addition, docs/petz/pets/affinity.md): the litter rules of two kinds, with
// pets built through the port's adoption path (native-built-pet-fixture.js; no saved pet file is read). A male dog with
// a sow, a buck with a female cat, a boar with a doe, a buck with a sow and a male dog with a female cat are mated
// through PetSprite::Mate 57f1b0 in the Family Room, the male calling Mate. With every rule off, and with each part of
// the pair's chain short of its litter rule, the pair does not conceive, as in the original. With the whole chain the
// female carries: her file is written with the litter and reads back with it, the male carries nothing, the litter's
// ancestry has her in the mother's place and him in the father's, every unborn young's LnZ rows (the breeds BodyDef
// 4c8260 gathers from chromosome 2, LnZ object +5a760 +dcc) name her breed only, live and as read back, and the
// litter's genome is checked against its parents (native-carrier-genome-fixture.js). For the first two pairs the test
// after each one restores that pregnancy from the written file and delivers it (native-pet-natural-birth-fixture.js):
// the newborns' breed file is in their mother's folder with her extension, so they are of her kind, and the family
// grows up to independence. PETZ_NATURAL_FAMILY_UPDATES and PETZ_NATURAL_RESTORED_FAMILY_UPDATES shorten two of the
// family's runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {snapshotNaturalPregnancy,readBackNaturalPregnancyWrite,restoreNaturalPregnancyAndDeliver} from './native-pet-natural-birth-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';
import {nativeBehaviorSpecies} from '../../web/petz/native-behavior-options.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {inspectPetHeader} from '../../web/petz/pet-save.js';
import {nativeGenomeAlleles,assertCarrierLitterGenome} from './native-carrier-genome-fixture.js';

// [label, the male (the primary pet), the female (the companion), their kinds, the pair's chain, whether her litter is
// born here]. The world takes the Pigz and Bunnyz switch from its primary pet, so the male dog's home with the sow has
// it on; a dog and a cat need no switch.
const PAIRS=[
 ['a male dog and a sow',{...BUILT_PETS.maleDog,pigsBunnies:true},BUILT_PETS.sow,['dogz','pigz'],['dogzPigzMateScene','dogzPigzLitter'],true],
 ['a buck and a female cat',BUILT_PETS.buck,BUILT_PETS.femaleCat,['bunnyz','catz'],['catzBunnyzMateScene','catzBunnyzLitter'],true],
 ['a boar and a doe',BUILT_PETS.boar,BUILT_PETS.doe,['pigz','bunnyz'],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter'],false],
 ['a buck and a sow',BUILT_PETS.buck,BUILT_PETS.sow,['bunnyz','pigz'],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter'],false],
 ['a male dog and a female cat',BUILT_PETS.maleDog,BUILT_PETS.femaleCat,['dogz','catz'],['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter'],false],
];
const pregnancies={};
for(const [label,male,female,kinds,rules,born] of PAIRS){
 test(`${label} conceive only under their pair's whole chain; she carries a litter of her breed and her kind, and her file keeps it`,async context=>{
  await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:male,companionPet:female,afterLiveTicks:async owners=>{
   const {world,heap,actor:father,companionActor:mother}=owners,info=mother.execution.field4b64,other=father.execution.field4b64;
   installNativeReproductionFixturePlatform(context,owners);
   // DoMixSpot 488f50 and the pig's spots reseed the shared random source from the timer, which stands still in this
   // fixture: it moves here, as in native-pig-litter-original.test.mjs.
   let clock=0;world.timeGetTime=()=>(clock+=7919)>>>0;
   assert.deepEqual([nativeBehaviorSpecies(father),nativeBehaviorSpecies(mother)],kinds,'a pair of two kinds');
   const pregnant=owner=>owner.field5bb90!==null&&owner.field5bb90!==0&&owner.field5bb90!==undefined;
   const name=record=>{const text=record.field8 instanceof Uint8Array?record.field8:heap.bytes(record.field8);return String.fromCharCode(...text.subarray(0,text.indexOf(0)));};
   // Every rule off, then each part of the chain short of the litter rule: no conception, nothing written.
   for(const choice of [null,...rules.slice(0,-1).map((_,i)=>({pairs:rules.slice(0,i+1)}))]){
    world.nativeAffinityRules=choice&&nativeAffinityRules(choice);
    assert.deepEqual(createNativePetMating(world).mate(father,mother).next(),{done:true,value:0},JSON.stringify(choice));assert.ok(!pregnant(info)&&!pregnant(other),'no pregnancy');
   }
   world.nativeAffinityRules=nativeAffinityRules({pairs:rules});
   const task=createNativePetMating(world).mate(father,mother);let step=task.next(),saved=null;
   while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.relativePath,`\\Adopted Petz\\${female.name}.pet`);saved=step.value.bytes.slice();step=task.next(true);}
   assert.equal(Number(step.value)&255,1,'the pair conceives');assert.ok(saved,'her file is written');
   assert.ok(pregnant(info),'she carries');assert.ok(info.field5bb8c>=1&&info.field5bb8c<=4);assert.ok(!pregnant(other),'he carries nothing');
   assert.deepEqual([name(info.field5bb94.field0),name(info.field5bb94.field4)],[female.name,male.name],'she is in the mother\'s place, he in the father\'s');
   // The litter's genome against its parents, as every litter of two kinds: of the dog kind (a dog or a pig carries
   // it), no bit 6 of sprite gene 38.
   const told=assertCarrierLitterGenome(nativeGenomeAlleles(heap,info.field5bb90),nativeGenomeAlleles(heap,info.field5bb88),nativeGenomeAlleles(heap,other.field5bb88),{dog:kinds[1]==='dogz'||kinds[1]==='pigz'});
   // The breeds of an unborn young's LnZ rows (u16 at the start of each 8-byte row).
   const objects=createNativeLnzObjectConstruction(world),view=a=>a instanceof Uint8Array?objects.view(a):a;
   const young=owner=>Array.from({length:owner.field5bb8c},(_,i)=>owner['field'+(0x5bba0+i*4).toString(16)]);
   const breeds=unborn=>{const rows=view(unborn).field5a760.fielddcc,ids=[];for(let j=0;j<rows.field4;j++){const b=heap.bytes(rows.field0,j*8,2);ids.push(b[0]|b[1]<<8);}return ids;};
   const hers=mother.execution.field3692&65535,his=father.execution.field3692&65535;assert.notEqual(hers,his,'two breeds');
   const rows=young(info).map(breeds);for(const ids of rows){assert.ok(ids.length>0);assert.deepEqual([...new Set(ids)],[hers],'her breed only: '+JSON.stringify(rows));}
   // The written file reads back with the same litter and the same rows.
   const before=heap.diagnostics(),copy=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
   assert.equal(createNativePetSaveDeserialization(reader).read(input,header,copy,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);
   assert.equal(copy.field5bb8c,info.field5bb8c);assert.ok(pregnant(copy),'the pregnancy is in the file');assert.equal(copy.flag5bbb0,info.flag5bbb0,'and her sex');
   assert.deepEqual(young(copy).map(breeds),rows,'and so are the rows');
   createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
   // The birth below starts from this write, through a file, under the name, breed and breed file her file holds.
   const bytes=readBackNaturalPregnancyWrite(saved),own=inspectPetHeader(bytes);assert.equal(own.name,female.name);
   pregnancies[label]={pregnancy:snapshotNaturalPregnancy(world,info,bytes),pair:{primaryPet:male,companionName:own.name,companionBreed:own.breedName,companionDefinitionPath:own.definitionPath}};
   context.diagnostic(JSON.stringify({pair:label,litter:info.field5bb8c,rows,told,savedBytes:saved.length,definitionPath:own.definitionPath}));
   // The pets leave the room at the end of the run and their files are written again.
   return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok([male,female].map(pet=>`\\Adopted Petz\\${pet.name}.pet`).includes(intent.relativePath),intent.relativePath);}};
  }});
 });
 if(born)test(`${label}: the saved litter is born in the Nursery, of her kind, and grows up in her family`,async context=>{
  const saved=pregnancies[label];
  if(!saved){context.skip('the conception above did not run (imported originals and project Python required, or it failed)');return;}
  await restoreNaturalPregnancyAndDeliver(context,saved.pregnancy,saved.pair);
 });
}
