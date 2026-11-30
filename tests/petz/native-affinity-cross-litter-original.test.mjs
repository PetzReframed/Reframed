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
// With Mixed looks too (the last five rows, docs/petz/pets/affinity.md "Mixed looks"): the litter's chromosome 2 has her
// breed genes on both sides and his values on his, his look by part is kept in gene 0 on his side and her file keeps
// it, and each young is of her family's skeleton, its size within the original's limits, with his colours and outline
// colours on the coat balls of each part its own seed chose, no paint row of a colour group there, and for a kitten his
// proportions and tail sizes of those parts within the cats' stock ranges (native-affinity-looks.js). The male dog's
// litter with the female cat is born too. A male dog with a sow and a boar with a female dog under Mixed looks mix
// parts: the litter's chromosome 2 is his whole on his side, no look is kept, and each young's own breed (its first LnZ
// row) is of her kind, every row hers or his; the sow's litter is born. A male cat with a female dog under Mixed looks
// is mated after his coat balls drawn without an outline are given outline colour -1, a value outside 0..255 that an
// imported or edited pet can hold and that he never draws: a young carries it on a ball its own outline draws, and the
// saved litter is born, its bodies reading the original's bytes beside the colour table
// (docs/petz/engine/bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md).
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
import {nativeGenomeAlleles,assertCarrierLitterGenome,nativeAlleleLook} from './native-carrier-genome-fixture.js';
import {nativeAffinityLooksPartColours,nativeAffinityLooksChoice,nativeAffinityLooksSources,nativeAffinityLooksPart,nativeAffinityLooksEnlargement,NATIVE_AFFINITY_LOOKS_STOCK_RANGES,NATIVE_AFFINITY_LOOKS_TAILS} from '../../web/petz/native-affinity-looks.js';

// [label, the male (the primary pet), the female (the companion), their kinds, the pair's chain, whether her litter is
// born here, whether Mixed looks is ticked too, and an outline colour his coat balls drawn without an outline take
// before the mating]. The world takes the Pigz and Bunnyz switch from its primary pet, so the male dog's home with the
// sow has it on; a dog and a cat need no switch.
const PAIRS=[
 ['a male dog and a sow',{...BUILT_PETS.maleDog,pigsBunnies:true},BUILT_PETS.sow,['dogz','pigz'],['dogzPigzMateScene','dogzPigzLitter'],true,false],
 ['a buck and a female cat',BUILT_PETS.buck,BUILT_PETS.femaleCat,['bunnyz','catz'],['catzBunnyzMateScene','catzBunnyzLitter'],true,false],
 ['a boar and a doe',BUILT_PETS.boar,BUILT_PETS.doe,['pigz','bunnyz'],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter'],false,false],
 ['a buck and a sow',BUILT_PETS.buck,BUILT_PETS.sow,['bunnyz','pigz'],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter'],false,false],
 ['a male dog and a female cat',BUILT_PETS.maleDog,BUILT_PETS.femaleCat,['dogz','catz'],['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter'],false,false],
 ['with mixed looks, a male dog and a female cat',BUILT_PETS.maleDog,BUILT_PETS.femaleCat,['dogz','catz'],['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter'],true,true],
 ['with mixed looks, a boar and a doe',BUILT_PETS.boar,BUILT_PETS.doe,['pigz','bunnyz'],['pigzBunnyzCourtship','pigzBunnyzMateScene','pigzBunnyzLitter'],false,true],
 ['with mixed looks, a male dog and a sow',{...BUILT_PETS.maleDog,pigsBunnies:true},BUILT_PETS.sow,['dogz','pigz'],['dogzPigzMateScene','dogzPigzLitter'],true,true],
 ['with mixed looks, a boar and a female dog',BUILT_PETS.boar,BUILT_PETS.femaleDog,['pigz','dogz'],['dogzPigzMateScene','dogzPigzLitter'],false,true],
 ['with mixed looks, a male cat whose coat balls without an outline have outline colour -1 and a female dog',BUILT_PETS.maleCat,BUILT_PETS.femaleDog,['catz','dogz'],['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter'],true,true,-1],
];
// Part mixing (a dog and a pig with Mixed looks): his whole chromosome 2 on his side, both kinds' breeds gathered, and
// each young of her kind: the first of its LnZ rows (its own breed) of her kind, every row hers or his, the 67 balls of
// the dog's skeleton in both forms.
const partMixing=kinds=>kinds.includes('dogz')&&kinds.includes('pigz');
const PIG_BREED=0x3fc;
// A young's look against its father's under Mixed looks: of each LnZ (adult +1e274, young +3c4e8) the coat balls of the
// parts its seed (+5a75c) chose have the colour and outline colour of their partner balls in his LnZ of that age (but
// the eye balls +8a8 and +8ac, whose colour is the eye gene's) and no paint row of a colour group (his spots come out of
// any group). For a kind with stock ranges (kind, the young's) those parts have his proportions within them, and the
// tail his sizes.
function assertMixedYoung(young,father,{kind,heap}){
 const parts=new Set(nativeAffinityLooksChoice(young.field5a75c,side=>side===1).flatMap((side,part)=>side===1?[part]:[])),told=[];
 const group=(vector,i)=>{const b=heap.bytes(vector.field0,i*144,144);return new DataView(b.buffer,b.byteOffset,144).getInt32(0x48,true);};
 for(const [field,age] of [['field1e274','adult'],['field3c4e8','young']]){
  const own=young[field],his=father[field],family=own.field18===1?'cat':'dog';
  assert.equal(own.field8,67,'the 67 balls of her family\'s skeleton');assert.ok(own.field18===1||own.field18===2);
  const map=nativeAffinityLooksSources(family,his.field18===1?'cat':'dog');let painted=0;
  for(const [ball,from] of map){if(!parts.has(nativeAffinityLooksPart(family,ball))||own.fieldf7d4[ball]<0||his.fieldf7d4[from]<0||[own.field8a8,own.field8ac].includes(ball))continue;painted++;
   assert.deepEqual([own.fielddfd4[ball],own.fielde7d4[ball]],[his.fielddfd4[from],his.fielde7d4[from]],`${field} ball ${ball}: his ball ${from}`);
   const paints=own.field8dc[ball].field8;for(let i=0;i<paints.field4;i++)assert.ok(group(paints,i)<0,`${field} ball ${ball}: paint row ${i} in no colour group`);}
  const range=NATIVE_AFFINITY_LOOKS_STOCK_RANGES[kind]?.[age];
  if(range){
   const clamp=(value,[low,high])=>Math.max(low,Math.min(high,value)),head=clamp(nativeAffinityLooksEnlargement(his.field118ec,his.field118f0),range.head),feet=clamp(nativeAffinityLooksEnlargement(his.field118f4,his.field118f8),range.feet);
   for(const [part,expected] of [[0,{field118e0:clamp(his.field118e0,range.ears)}],[1,{field118ec:head,field118f0:100-head,field118dc:clamp(his.field118dc,range.face)}],[2,{field118f4:feet,field118f8:100-feet}],[3,{field118e4:clamp(his.field118e4,range.legs[0]),field118e8:clamp(his.field118e8,range.legs[1])}],[5,{field118d8:clamp(his.field118d8,range.body)}]])
    if(parts.has(part))assert.deepEqual(Object.fromEntries(Object.keys(expected).map(key=>[key,own[key]])),expected,`${field}: his proportions of part ${part}`);
   if(parts.has(4))NATIVE_AFFINITY_LOOKS_TAILS[family].forEach((ball,i)=>assert.equal(own.field1d270[ball],clamp(his.field1d270[map.get(ball)],range.tail[i]),`${field}: tail ball ${ball}`));
  }
  told.push(painted);
 }
 return{parts:[...parts],painted:told};
}
const pregnancies={};
for(const [label,male,female,kinds,rules,born,mixed,outline] of PAIRS){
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
   // Every rule off, then each part of the chain short of the litter rule (with Mixed looks ticked too, greyed): no
   // conception, nothing written.
   const looks=mixed?['mixedLooks']:[];
   for(const choice of [null,...rules.slice(0,-1).map((_,i)=>({pairs:[...rules.slice(0,i+1),...looks]}))]){
    world.nativeAffinityRules=choice&&nativeAffinityRules(choice);
    assert.deepEqual(createNativePetMating(world).mate(father,mother).next(),{done:true,value:0},JSON.stringify(choice));assert.ok(!pregnant(info)&&!pregnant(other),'no pregnancy');
   }
   world.nativeAffinityRules=nativeAffinityRules({pairs:[...rules,...looks]});
   // His coat balls drawn without an outline (adult and young LnZ) take the row's outline colour; his own drawing never
   // reads it.
   if(outline!==undefined){const aggregate=(a=>a instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(a):a)(other.field1414);
    for(const form of [aggregate.field1e274,aggregate.field3c4e8])for(let ball=0;ball<67;ball++)if(form.fieldefd4[ball]===-1&&form.fieldf7d4[ball]>=0)form.fielde7d4[ball]=outline;}
   const task=createNativePetMating(world).mate(father,mother);let step=task.next(),saved=null;
   while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.relativePath,`\\Adopted Petz\\${female.name}.pet`);saved=step.value.bytes.slice();step=task.next(true);}
   assert.equal(Number(step.value)&255,1,'the pair conceives');assert.ok(saved,'her file is written');
   assert.ok(pregnant(info),'she carries');assert.ok(info.field5bb8c>=1&&info.field5bb8c<=4);assert.ok(!pregnant(other),'he carries nothing');
   assert.deepEqual([name(info.field5bb94.field0),name(info.field5bb94.field4)],[female.name,male.name],'she is in the mother\'s place, he in the father\'s');
   // The litter's genome against its parents, as every litter of two kinds: of the dog kind (a dog or a pig carries
   // it), no bit 6 of sprite gene 38.
   const parts=mixed&&partMixing(kinds),told=assertCarrierLitterGenome(nativeGenomeAlleles(heap,info.field5bb90),nativeGenomeAlleles(heap,info.field5bb88),nativeGenomeAlleles(heap,other.field5bb88),{dog:kinds[1]==='dogz'||kinds[1]==='pigz',mixed,parts});
   // The breeds of an unborn young's LnZ rows (u16 at the start of each 8-byte row).
   const objects=createNativeLnzObjectConstruction(world),view=a=>a instanceof Uint8Array?objects.view(a):a;
   // Mixed looks: his look by part in gene 0 of the litter's chromosome 2 on his side; each young of her family's
   // skeleton, its adult size (+118fc, +11900) within the original's limits (75 to 160: a gather of her breeds, no pig
   // among them; the young form's size follows its own breed's, as for any litter), with his colours on the parts its
   // seed chose.
   const kept=nativeAlleleLook(nativeGenomeAlleles(heap,info.field5bb90)[1][2][0]),looksTold=[];
   if(mixed&&!parts){
    assert.deepEqual(kept,nativeAffinityLooksPartColours(view(other.field1414).field1e274),'his look, kept');assert.ok(kept.some(colour=>colour!==null));
    for(const unborn of Array.from({length:info.field5bb8c},(_,i)=>view(info['field'+(0x5bba0+i*4).toString(16)]))){
     for(const size of [unborn.field1e274.field118fc,unborn.field1e274.field11900])assert.ok(size>=75&&size<=160,'the adult size '+size);
     looksTold.push(assertMixedYoung(unborn,view(other.field1414),{kind:kinds[1],heap}));
    }
    assert.ok(looksTold.some(({painted})=>painted[0]>0),'a young with a part of his look: '+JSON.stringify(looksTold));
   }else if(parts){
    assert.equal(kept,null,'part mixing keeps no look: his gene 0 is his');
    for(const unborn of Array.from({length:info.field5bb8c},(_,i)=>view(info['field'+(0x5bba0+i*4).toString(16)])))for(const lnz of [unborn.field1e274,unborn.field3c4e8]){assert.equal(lnz.field8,67);assert.equal(lnz.field18,2,'of the dog\'s skeleton');}
   }else assert.equal(kept,null,'no look kept without the rule');
   const young=owner=>Array.from({length:owner.field5bb8c},(_,i)=>owner['field'+(0x5bba0+i*4).toString(16)]);
   const breeds=unborn=>{const rows=view(unborn).field5a760.fielddcc,ids=[];for(let j=0;j<rows.field4;j++){const b=heap.bytes(rows.field0,j*8,2);ids.push(b[0]|b[1]<<8);}return ids;};
   const hers=mother.execution.field3692&65535,his=father.execution.field3692&65535;assert.notEqual(hers,his,'two breeds');
   const rows=young(info).map(breeds);for(const ids of rows){assert.ok(ids.length>0);if(parts){assert.equal(ids[0]===PIG_BREED,kinds[1]==='pigz','its own breed of her kind: '+JSON.stringify(rows));assert.ok(ids.every(id=>id===hers||id===his),'her breed or his: '+JSON.stringify(rows));}else assert.deepEqual([...new Set(ids)],[hers],'her breed only: '+JSON.stringify(rows));}
   // His outline colour on a ball a young draws with its own outline (thin or thick: not -1, -3 or -4), in the young LnZ
   // a newborn is drawn with, so the birth below reads it.
   if(outline!==undefined)assert.ok(young(info).some(unborn=>{const form=view(unborn).field3c4e8;for(let ball=0;ball<67;ball++)if(form.fielde7d4[ball]===outline&&![-1,-3,-4].includes(form.fieldefd4[ball]))return true;return false;}),'a young with his outline colour on a ball it outlines');
   // The written file reads back with the same litter and the same rows.
   const before=heap.diagnostics(),copy=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
   assert.equal(createNativePetSaveDeserialization(reader).read(input,header,copy,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);
   assert.equal(copy.field5bb8c,info.field5bb8c);assert.ok(pregnant(copy),'the pregnancy is in the file');assert.equal(copy.flag5bbb0,info.flag5bbb0,'and her sex');
   assert.deepEqual(young(copy).map(breeds),rows,'and so are the rows');
   assert.deepEqual(nativeAlleleLook(nativeGenomeAlleles(heap,copy.field5bb90)[1][2][0]),kept,'and the look kept, or none');
   createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
   // The birth below starts from this write, through a file, under the name, breed and breed file her file holds.
   const bytes=readBackNaturalPregnancyWrite(saved),own=inspectPetHeader(bytes);assert.equal(own.name,female.name);
   pregnancies[label]={pregnancy:snapshotNaturalPregnancy(world,info,bytes),pair:{primaryPet:male,companionName:own.name,companionBreed:own.breedName,companionDefinitionPath:own.definitionPath}};
   context.diagnostic(JSON.stringify({pair:label,litter:info.field5bb8c,rows,told,...(mixed?{kept,looks:looksTold}:{}),savedBytes:saved.length,definitionPath:own.definitionPath}));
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
