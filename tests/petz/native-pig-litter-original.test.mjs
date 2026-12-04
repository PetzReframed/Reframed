// A pig litter takes after its parents (port switch; pigs cannot breed in the original). A sow and a boar with
// different coats, sizes, tails and spots are adopted through port code with chosen LnZ seeds, then mated through
// PetSprite::Mate 57f1b0. Every piglet's look is compared with the two parents', the saved litter is read back,
// and each piglet's young LnZ is compared with its adult one. The litter is then born in the Nursery and grows up in
// the sow's family, from her written file.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {signatureForInfo} from './native-pig-bunny-appearance-fixture.mjs';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {createNativeLnzOffspringAppearance} from '../../web/petz/native-lnz-offspring-appearance.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzDestruction} from '../../web/petz/native-lnz-destruction.js';
import {createNativePetLnzLoading} from '../../web/petz/native-pet-lnz-loading.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {snapshotNaturalPregnancy,readBackNaturalPregnancyWrite,restoreNaturalPregnancyAndDeliver} from './native-pet-natural-birth-fixture.js';
import {inspectPetHeader} from '../../web/petz/pet-save.js';

// PG.lnz by seed: 18 is the white pig (scales 140, eyelid 19) with a curled tail, 68 a large pink one (scales 190,
// eyelid 79) with a straight tail; their spots differ.
// The test sow (seed 18) and boar (seed 68).
const sow=BUILT_PETS.sow,boar=BUILT_PETS.boar;
// A look's rows (native-pig-bunny-appearance-fixture.mjs): balls [colour, outline, fuzz, outline type, size, group,
// texture]; added balls [parent ball, x, y, z, colour, ..., group at 7]; paint [ball, direction x y z, size, ...,
// colour at 9, group at 10]; linez [..., left and right edge colour at 6 and 7].
const grouped=look=>look.balls.map((b,i)=>b[5]>=0?[i,b[0],b[5]]:null).filter(Boolean);
const coat=look=>JSON.stringify([grouped(look),look.eyelids]);
const tail=look=>JSON.stringify(look.moves.filter(m=>m[0]>=57&&m[0]<=62));
// Where a paint ball sits: its ball (an added ball by its parent ball and offset, as the mating renumbers them).
const place=(look,ball)=>ball<look.balls.length?String(ball):look.addBalls[ball-look.balls.length].slice(0,4).join(',');
const spots=look=>look.paint.filter(p=>p[10]>=0).map(p=>[place(look,p[0]),...p.slice(1,5),p[9],p[10]].join(' ')).sort();
const face=look=>look.paint.filter(p=>p[10]<0).map(p=>[p[0],...p.slice(1,5),p[9]].join(' ')).sort();
const shading=look=>look.addBalls.filter(a=>a[7]>=0).map(a=>[...a.slice(0,5),a[7],look.textures[a[12]]].join(' ')).sort();
const edges=look=>look.linez.map(l=>l[6]+','+l[7]).sort();
// A paint ball's direction as a pet file holds it. The LnZ text carries each component with six significant digits
// (ostream << double, %.6g) and the load makes the vector a unit vector again, so a look read from a save and the
// same look fresh from PG.lnz differ by about a millionth: the sow and the boar come from their saves, a piglet's
// paint from the ancestors' PG.lnz rows. Directions closer than 1e-5 in every component are one direction here,
// the first one seen.
const directions=[],written=look=>{for(const stage of[look.adult,look.young])for(const paint of stage.paint){const own=paint.slice(1,4),known=directions.find(d=>d.every((v,i)=>Math.abs(v-own[i])<1e-5));if(known)paint.splice(1,3,...known);else directions.push(own);}return look;};
// The conception's write, for the birth below (native-pet-natural-birth-fixture.js), and the pair it is restored with.
let pregnancy=null;

test('piglets take their coat, size, tail and spots from the sow or the boar; litters differ; the saved litter reads back the same',async context=>{
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:boar,companionPet:sow,afterLiveTicks:async owners=>{
  const {world,heap,actor:father,companionActor:mother}=owners,info=mother.execution.field4b64,objects=createNativeLnzObjectConstruction(world);
  installNativeReproductionFixturePlatform(context,owners);
  // DoMixSpot 488f50 and the pig's spots reseed the shared random source from the timer; this fixture's stands still.
  let clock=0;world.timeGetTime=()=>(clock+=7919)>>>0;
  const view=a=>a instanceof Uint8Array?objects.view(a):a,look=aggregate=>written(signatureForInfo({field1414:view(aggregate)},heap));
  const dam=look(info.field1414),sire=look(father.execution.field4b64.field1414);
  assert.notEqual(coat(dam.adult),coat(sire.adult));assert.notEqual(tail(dam.adult),tail(sire.adult));assert.deepEqual([dam.adult.scales[0],sire.adult.scales[0]],[140,190]);assert.notDeepEqual(spots(dam.adult),spots(sire.adult));
  const task=createNativePetMating(world).mate(father,mother,{litterSize:4});let step=task.next(),saved=null;
  while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.relativePath,`\\Adopted Petz\\${sow.name}.pet`);saved=step.value.bytes.slice();step=task.next(true);}
  assert.equal(Number(step.value)&255,1);assert.equal(info.field5bb8c,4);assert.ok(saved);
  {const bytes=readBackNaturalPregnancyWrite(saved),own=inspectPetHeader(bytes);assert.equal(own.name,sow.name);pregnancy={pregnancy:snapshotNaturalPregnancy(world,info,bytes),pair:{primaryPet:boar,companionName:own.name,companionBreed:own.breedName,companionDefinitionPath:own.definitionPath}};}
  const unborn=[0,1,2,3].map(i=>info['field'+(0x5bba0+i*4).toString(16)]),litter=unborn.map(look);
  // More draws from the same conception: 4c7a30 once more for each, as Mate calls it for every piglet of the litter.
  for(let i=0;i<8;i++){const raw=world.allocateNativePetConstruction(0x5a764),aggregate=objects.construct(raw),name={field0:world.allocateNativePetConstruction(1)};heap.bytes(name.field0,0,1)[0]=0;
   createNativeLnzOffspringAppearance(world).generate(aggregate,mother,father,new Uint8Array(1),name);litter.push(look(aggregate));
   createNativeLnzDestruction(world).destroyAggregate(view(aggregate));world.freeNativePetConstruction(raw);world.freeNativePetConstruction(name.field0);}
  const union=new Set([...spots(dam.adult),...spots(sire.adult)]),seen={coat:new Set(),tail:new Set(),spots:new Set(),scale:new Set()};
  for(const piglet of litter){
   for(const age of['adult','young']){
    const own=piglet[age],parents=[dam[age],sire[age]],from=parents.find(p=>coat(p)===coat(own));
    assert.ok(from,`${age} coat (ball colours, colour groups, eyelid) is one parent's`);
    assert.deepEqual(shading(own),shading(from).filter(row=>shading(own).includes(row)),'added balls keep the coat parent\'s own colours, groups and textures');assert.ok(shading(own).length>=20);
    assert.deepEqual(edges(own),edges(from),'line edge colours');
    assert.ok(parents.some(p=>tail(p)===tail(own)),'tail');
    assert.deepEqual(face(own),face(from),'nostrils and mouth, once');assert.equal(face(own).length,3);
    assert.ok(own.textures.length>0&&own.balls.every(b=>b[6]<own.textures.length)&&own.addBalls.every(a=>a[12]<own.textures.length));
   }
   const adult=piglet.adult,young=piglet.young;
   assert.ok(adult.scales[0]>=140&&adult.scales[0]<=190,'size between the parents\'');assert.ok(young.scales[0]<adult.scales[0]);
   assert.ok(spots(adult).length>0&&spots(adult).every(spot=>union.has(spot)),'every spot is the sow\'s or the boar\'s');assert.equal(new Set(spots(adult)).size,spots(adult).length,'no spot twice');
   // Growing up keeps the look: the young LnZ has the same coat parent, tail and spots as the adult one.
   assert.equal(coat(young)===coat(dam.young),coat(adult)===coat(dam.adult));assert.equal(tail(young),tail(adult));assert.deepEqual(spots(young),spots(adult));
   seen.coat.add(coat(adult));seen.tail.add(tail(adult));seen.spots.add(JSON.stringify(spots(adult)));seen.scale.add(adult.scales[0]);
  }
  assert.equal(seen.coat.size,2,'both coats appear');assert.equal(seen.tail.size,2,'both tails appear');assert.ok(seen.spots.size>=3,'spot sets differ');assert.ok(seen.scale.size>=3,'sizes differ');assert.ok([...seen.scale].some(scale=>scale>160),'a piglet above the scale gene\'s 160');
  context.diagnostic(JSON.stringify({piglets:litter.map(p=>({coat:coat(p.adult)===coat(dam.adult)?'sow':'boar',tail:tail(p.adult)===tail(dam.adult)?'sow':'boar',scale:p.adult.scales[0],young:p.young.scales[0],spots:spots(p.adult).length})),sow:spots(dam.adult).length,boar:spots(sire.adult).length}));
  // The saved litter: the mother's file is read back and each unborn piglet's LnZ text is loaded as 4c7700 loads a pet's.
  const before=heap.diagnostics(),copy=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  assert.equal(createNativePetSaveDeserialization(reader).read(input,header,copy,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(copy.field5bb8c,4);
  for(let i=0;i<4;i++){const loaded=view(copy['field'+(0x5bba0+i*4).toString(16)]);assert.notEqual(loaded,view(unborn[i]));
   createNativePetLnzLoading(mother,world).loadMembers(loaded,'\\PtzFiles\\dog\\pg\\pg.lnz',view(unborn[i]).field5a75c,mother.execution.field4,()=>null);
   assert.deepEqual(look(loaded),litter[i],'a saved piglet loads with the look it was given');}
  createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
  ran=true;return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok([sow,boar].map(pet=>`\\Adopted Petz\\${pet.name}.pet`).includes(intent.relativePath),intent.relativePath);}};
 }});
 if(ran)context.diagnostic('The sow and the boar adopted through port code with LnZ seeds 18 and 68; 4 piglets by Mate and 8 more appearance draws from the same conception.');
});
// The same litter born: the sow's written file restored, the piglets delivered in the Nursery and grown up in her family,
// as a cat's or a dog's litter is (native-pet-natural-birth-fixture.js), in the world of the Pig's switch (root C:\Petz).
test('the sow\'s saved litter is born in the Nursery, of her kind, and grows up in her family',async context=>{
 if(!pregnancy){context.skip('the conception above did not run (imported originals and project Python required, or it failed)');return;}
 await restoreNaturalPregnancyAndDeliver(context,pregnancy.pregnancy,pregnancy.pair);
});
