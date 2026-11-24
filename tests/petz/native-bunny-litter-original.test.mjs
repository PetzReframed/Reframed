// A bunny litter mixes its parents' coats (port switch; bunnies cannot breed in the original).
// A doe and a buck are adopted through port code with chosen LnZ seeds (coat codes of
// web/petz/native-bunny-coats.js, or an old-style seed for the classic white bunny), then mated through
// PetSprite::Mate 57f1b0. Half the kits take one parent line's whole coat, the others take each body area (ears,
// head with the eyes, feet, legs, tail, body) from one line or the other; the young LnZ agrees with the adult one,
// and the saved litter reads back the same. As tests/petz/native-pig-litter-original.test.mjs does for pigs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {signatureForInfo} from './native-pig-bunny-appearance-fixture.mjs';
import {BUILT_PETS,nativeBunnyLooksFor} from './native-built-pet-fixture.js';
import {bunnyAreaSources,bunnyAreaNames} from './bunny-coat-areas.mjs';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {createNativeLnzOffspringAppearance} from '../../web/petz/native-lnz-offspring-appearance.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzDestruction} from '../../web/petz/native-lnz-destruction.js';
import {createNativePetLnzLoading} from '../../web/petz/native-pet-lnz-loading.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {NATIVE_BUNNY_COAT_AREAS,NATIVE_BUNNY_COAT_COLORS,NATIVE_BUNNY_COAT_FUR,nativeBunnyCoatSeed,nativeBunnyKitWhole} from '../../web/petz/native-bunny-coats.js';

// The test doe or buck (by role) with the coat of that seed, in a home with the bunny looks service.
const C=NATIVE_BUNNY_COAT_COLORS,bunny=(role,lnzSeed)=>({...BUILT_PETS[role],lnzSeed,bunnyCoats:true});
// One doe for every litter here (a pet is built once in a test process): black all over.
const doe=bunny('doe',nativeBunnyCoatSeed({pattern:'solid',a:C.black,variant:5}));
// A look's rows (native-pig-bunny-appearance-fixture.mjs): balls [colour, outline colour, fuzz, outline type, size,
// group, texture]; added balls [parent ball, x, y, z, colour, ..., group at 7, ..., texture at 12]; paint [ball,
// direction x y z, size, ..., texture at 8, colour at 9, group at 10, flag].
// A paint ball's direction as a pet file holds it: six significant digits, made a unit vector again at the load, so
// a look read from a save and the same look fresh from the breed file differ by about a millionth. Directions closer
// than 1e-5 in every component are one direction here, the first one seen (as the pig litter test does).
const directions=[],written=look=>{for(const stage of[look.adult,look.young])for(const paint of stage.paint){const own=paint.slice(1,4),known=directions.find(d=>d.every((v,i)=>Math.abs(v-own[i])<1e-5));if(known)paint.splice(1,3,...known);else directions.push(own);}return look;};
// Which parent each area of a kit is from: 'dam', 'sire' or 'either' (the parents do not differ there); an area's
// coat is its balls' colour, outline colour, group and texture, its added balls', the paint on them and, for the
// head, the eyelid (tests/petz/bunny-coat-areas.mjs).
function areas(own,dam,sire,label){
 assert.equal(own.balls.length,67,label);assert.equal(own.addBalls.length,27,label);
 assert.ok(own.textures.length>0&&own.balls.every(b=>b[6]<own.textures.length)&&own.addBalls.every(a=>a[12]<own.textures.length)&&own.paint.every(p=>p[8]<own.textures.length),`${label}: every texture number is in the list`);
 const sources=bunnyAreaSources(own,dam,sire);
 sources.forEach((from,i)=>assert.notEqual(from,'neither',`${label}: the ${bunnyAreaNames[i]} are the dam's or the sire's`));
 return sources;
}

// Mates the built pair and makes `more` further kits of the same conception; gives check() the looks.
async function litter(context,buck,check,{more=8}={}){
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:buck,companionPet:doe,afterLiveTicks:async owners=>{
  const {world,heap,actor:father,companionActor:mother,source}=owners,info=mother.execution.field4b64,objects=createNativeLnzObjectConstruction(world);
  installNativeReproductionFixturePlatform(context,owners);
  // The looks service production installs with the bunny's switch on: the ancestors of a litter are read through it.
  world.nativeBunnyLooks=nativeBunnyLooksFor(source.primary);
  // DoMixSpot 488f50 reseeds the shared random source from the timer; this fixture's stands still.
  let clock=0;world.timeGetTime=()=>(clock+=7919)>>>0;
  const view=a=>a instanceof Uint8Array?objects.view(a):a,look=aggregate=>written(signatureForInfo({field1414:view(aggregate)},heap));
  const dam=look(info.field1414),sire=look(father.execution.field4b64.field1414);
  const task=createNativePetMating(world).mate(father,mother,{litterSize:4});let step=task.next(),saved=null;
  while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.relativePath,`\\Adopted Petz\\${doe.name}.pet`);saved=step.value.bytes.slice();step=task.next(true);}
  assert.equal(Number(step.value)&255,1,'the doe conceives');assert.equal(info.field5bb8c,4);assert.ok(saved);
  const unborn=[0,1,2,3].map(i=>info['field'+(0x5bba0+i*4).toString(16)]),kits=unborn.map(aggregate=>({seed:view(aggregate).field5a75c,look:look(aggregate)}));
  // More draws from the same conception: 4c7a30 once more for each, as Mate calls it for every kit of the litter.
  // Each is destroyed the way Mate destroys a kit it gives up (4c7200, then the allocation): the native memory in use
  // before and after one such kit is kept, to show that making a kit (the bunny's coat pass included) leaves none behind.
  const memory=[];
  for(let i=0;i<more;i++){const before=heap.diagnostics(),raw=world.allocateNativePetConstruction(0x5a764),aggregate=objects.construct(raw),name={field0:world.allocateNativePetConstruction(1)};heap.bytes(name.field0,0,1)[0]=0;
   createNativeLnzOffspringAppearance(world).generate(aggregate,mother,father,new Uint8Array(1),name);kits.push({seed:view(aggregate).field5a75c,look:look(aggregate)});
   createNativeLnzDestruction(world).destroyAggregate(view(aggregate));world.freeNativePetConstruction(raw);world.freeNativePetConstruction(name.field0);memory.push([before,heap.diagnostics()]);}
  // The first kits may load a texture or a breed for the first time; the last one finds everything loaded.
  if(memory.length>=2)assert.deepEqual(memory.at(-1)[1],memory.at(-1)[0],'a kit made and destroyed leaves the native memory as it was: '+JSON.stringify(memory.map(([a,b])=>b.heapAllocations-a.heapAllocations)));
  const rows=kits.map(({seed,look:kit},n)=>{
   const adult=areas(kit.adult,dam.adult,sire.adult,`kit ${n} adult`),young=areas(kit.young,dam.young,sire.young,`kit ${n} young`);
   // Growing up keeps the coat: an area is from the same parent in the young LnZ as in the adult one.
   adult.forEach((from,i)=>{if(from!=='either'&&young[i]!=='either')assert.equal(young[i],from,`kit ${n}: the young ${NATIVE_BUNNY_COAT_AREAS[i].name}`);});
   const told=new Set(adult.filter(from=>from!=='either')),whole=nativeBunnyKitWhole(seed);
   if(whole)assert.ok(told.size<=1,`kit ${n} (seed ${seed}) takes one whole coat`);
   return{seed,whole,adult};
  });
  await check({dam,sire,kits,rows,world,heap});
  // The saved litter: the doe's file is read back and each unborn kit's LnZ text is loaded as 4c7700 loads a pet's.
  const before=heap.diagnostics(),copy=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  assert.equal(createNativePetSaveDeserialization(reader).read(input,header,copy,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(copy.field5bb8c,4);
  for(let i=0;i<4;i++){const loaded=view(copy['field'+(0x5bba0+i*4).toString(16)]);assert.notEqual(loaded,view(unborn[i]));
   createNativePetLnzLoading(mother,world).loadMembers(loaded,'\\PtzFiles\\Cat\\Bn\\Bn.lnz',view(unborn[i]).field5a75c,mother.execution.field4,()=>null);
   assert.deepEqual(look(loaded),kits[i].look,'a saved kit loads with the look it was given');}
  createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
  context.diagnostic(JSON.stringify({kits:rows.map(row=>({seed:row.seed,whole:row.whole,areas:Object.fromEntries(NATIVE_BUNNY_COAT_AREAS.map((area,i)=>[area.name,row.adult[i]]))}))}));
  ran=true;return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok([BUILT_PETS.doe,BUILT_PETS.buck].map(pet=>`\\Adopted Petz\\${pet.name}.pet`).includes(intent.relativePath),intent.relativePath);}};
 }});
 return ran;
}
const fur=NATIVE_BUNNY_COAT_FUR.path.split('\\').at(-1);

test('a black doe and a blue Dutch buck: whole coats and coats mixed by body area; the saved litter reads back the same',async context=>{
 const buck=bunny('buck',nativeBunnyCoatSeed({pattern:'dutch',a:C.blue}));
 const ran=await litter(context,buck,({dam,sire,rows})=>{
  // The parents as adopted: the doe black all over, the buck blue with the Dutch white.
  assert.ok([2,6,24,8,38,22,43].every(ball=>dam.adult.balls[ball][0]===C.black));
  assert.deepEqual([2,6,24,8,38,22,43].map(ball=>sire.adult.balls[ball][0]),[C.blue,C.white,C.blue,C.blue,C.white,C.white,C.blue]);
  assert.ok(sire.adult.paint.some(p=>p[0]===24&&p[9]===C.white),'the buck\'s white blaze');assert.deepEqual([dam.adult.textures.at(-1).split('\\').at(-1),sire.adult.textures.at(-1).split('\\').at(-1)],[fur,fur]);
  for(const row of rows)assert.ok(row.adult.every(from=>from!=='either'),'these parents differ in every area');
  const mixed=rows.filter(row=>new Set(row.adult).size===2),whole=rows.filter(row=>new Set(row.adult).size===1);
  assert.ok(mixed.length>=1,'a kit with areas of both parents');assert.ok(whole.length>=1,'a kit with one parent line\'s whole coat');
  for(const row of mixed)assert.equal(row.whole,false);
  assert.ok(rows.some(row=>row.adult.includes('dam'))&&rows.some(row=>row.adult.includes('sire')),'both parents show in the litter');
  assert.ok(new Set(rows.map(row=>row.adult.join())).size>=3,'kits differ');
 });
 if(ran)context.diagnostic('The doe (black) and the buck (blue Dutch) adopted through port code with coat codes; 4 kits by Mate and 8 more appearance draws from the same conception.');
});

test('two black bunnies have black kits only',async context=>{
 const buck=bunny('buck',nativeBunnyCoatSeed({pattern:'solid',a:C.black,variant:4000}));
 await litter(context,buck,({dam,sire,kits,rows})=>{
  for(const row of rows)assert.ok(row.adult.every(from=>from==='either'),'the parents have the same coat in every area');
  for(const {look} of kits)for(const age of['adult','young']){
   assert.ok(NATIVE_BUNNY_COAT_AREAS.flatMap(area=>area.balls).filter(ball=>![14,15,27,28].includes(ball)).every(ball=>look[age].balls[ball][0]===C.black),'black all over');
   assert.deepEqual(look[age].paint.map(p=>p[9]).filter(colour=>colour!==dam[age].paint[0][9]),[],'no patch: only the paw pads');assert.equal(look[age].paint.length,dam[age].paint.length);
  }
  assert.notEqual(dam.adult.paint.length,0);assert.equal(sire.adult.balls[2][0],C.black);
 },{more:4});
});

test('a classic white bunny takes part as what it looks like: white cotton and black fur in one litter',async context=>{
 // LnZ seed 5 is the white BN look of the merged classic looks (an old-style seed, as every bunny had before).
 const buck=bunny('buck',5);
 await litter(context,buck,({dam,sire,kits,rows})=>{
  assert.ok(sire.adult.textures.every(path=>/cotton(white|grey)\.bmp$/.test(path)),'the classic white bunny as it was');assert.equal(sire.adult.balls[2][0],15);
  for(const row of rows)assert.ok(row.adult.every(from=>from!=='either'));
  const mixed=kits.filter((_,n)=>new Set(rows[n].adult).size===2);assert.ok(mixed.length>=1,'a kit of both');
  for(const {look} of mixed){const names=new Set(look.adult.balls.filter(b=>b[6]>=0).map(b=>look.adult.textures[b[6]].split('\\').at(-1)));assert.ok(names.has(fur)&&names.has('cottonwhite.bmp'),'cotton and fur on one kit');}
 },{more:6});
});
