// Tools > Breed in a saved-pet world: the parents are adopted through port code (native-built-pet-fixture.js), the
// kids are made by browser-breed-tool.js through PetSprite::Mate 57f1b0, the child factory 57eb70 and the put-away
// save 4d0220, and each kid's file is read by the strict reader (browser-rehoming-pet-file.js). Two of one sex, and two
// kinds, are parents only under Behavior Options > Affinity Goals' litter rules (world.nativeAffinityRules, set here
// as the game sets it), and kids of two kinds take after both parents with its Mixed looks. Needs the imported
// originals and the project Python, as every saved-pet world does.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {productionStackNames} from './native-production-stack-names.mjs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createBrowserBreedTool} from '../../web/petz/browser-breed-tool.js';
import {createBrowserKidNames,BROWSER_KID_NAMES_FILE} from '../../web/petz/browser-pet-names.js';
import {createNativePetChildFactory} from '../../web/petz/native-pet-child-factory.js';
import {readRehomingPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSavePreparation} from '../../web/petz/native-pet-save-preparation.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetRelationshipPredicates} from '../../web/petz/native-pet-relationship-predicates.js';
import {createNativeCaseSlots} from '../../web/petz/native-case-slots.js';
import {createNativeActorRemoval} from '../../web/petz/native-actor-removal.js';
import {createNativeWorldSceneChanges} from '../../web/petz/native-world-scene-changes.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';
import {nativeAffinityLooksPartColours,nativeAffinityLooksGene} from '../../web/petz/native-affinity-looks.js';
import {readSavedPetSections,savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {previewDefinition} from '../../web/petz/editor/preview-model.js';
import {nativeGenomeAlleles,assertCarrierLitterGenome,nativeAlleleLook} from './native-carrier-genome-fixture.js';

// The parents: the test cat pair, and two male cats (an older Shorthair, a young Siamese); each pet's name is its role's.
const sire=BUILT_PETS.maleCat,dam=BUILT_PETS.femaleCat,SIRE=sire.name,DAM=dam.name;
const elder=BUILT_PETS.olderMaleCat,younger=BUILT_PETS.youngMaleCat,ELDER=elder.name,YOUNGER=younger.name;
// Male + male litter on the Catz tab, with the two boxes it needs.
const CAT_MALES=nativeAffinityRules({catz:['maleCourtship','maleMateScene','maleLitter']});
// The day after the built pets' adoption (native-built-pet-fixture.js). The clock stands still, so a pet framed
// twice differs only by what changed in the pet.
const NOW=Date.UTC(2026,10,2)/1000;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
// The world the tool runs in: the reproduction platform of the mating tests, production's automatic-stack providers,
// the world's own files as the game's storage (every write is kept and mounted), and the pets out as Cheat Options lists them.
// kidNames: the tool's names for its kids (browser-pet-names.js), or none for the factory's.
function prepare(context,owners,{kidNames=null}={}){
 const {world,heap,shell,filesystem,petRegistry}=owners,home=text(shell.field38),files=new Map();
 installNativeReproductionFixturePlatform(context,owners);
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','ApplicationCaseMessage','CasePetAdmission','PetSaveCoordinator','WorldAdmission'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
 Object.assign(world,createBrowserSystemTime({now:()=>NOW*1000}).hostServices,createBrowserCrtTime(heap,{now:()=>NOW*1000}).hostServices);
 // DoMixSpot 488f50 reseeds the shared random source from the timer; the fixture's stands still.
 let timer=0;world.timeGetTime=()=>(timer+=7919)>>>0;
 const drive=async task=>{let step=task.next();while(!step.done){const intent=step.value;
  if(intent.kind==='dialog'){step=task.next(world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param));continue;}
  assert.equal(intent.kind,'write');files.set(intent.name,intent.bytes.slice());filesystem.mountFile({path:home+intent.relativePath,bytes:intent.bytes,stat:{mtime:NOW,ctime:NOW}});step=task.next(true);}return step.value;};
 const registry=world.global66a810,manager={get actors(){return heap.pointerWords(registry.field4c);},get actorCount(){return registry.field50;}};
 const cheats=createBrowserCheatPets(world,{pets:petRegistry,manager,drive}),tool=createBrowserBreedTool(world,{live:cheats.live,drive,kidNames});
 const int=(p,offset)=>{const b=heap.bytes(p,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 // An ancestry record as the file holds it: its parents' records, dates, generation count and GUID.
 const record=p=>({mother:heap.readPointer(p,0),father:heap.readPointer(p,4),born:int(p,0x14),adopted:int(p,0x18),generations:int(p,0x2c),guid:hex(heap.bytes(p,0x1c,16))});
 // The roster's rows: the first 66aa04 of the descriptor vector (the vector's storage is larger once it has grown).
 const rows=()=>petRegistry.descriptorRows().slice(0,world.global66aa04);
 const roster=name=>{const index=rows().findIndex(row=>text(row.field2)===name);assert.ok(index>=0,name+' is in the roster');return{row:rows()[index],info:petRegistry.infoRows()[index].fieldc};};
 const age=info=>nativePetzInfoTraits(info.field9b0.field0)[8].field4;
 // A pet out as Save Petz would write it now (57f840, then the framing of 4d9d20).
 const frame=pet=>{createNativePetSaveSynchronization(world).synchronize(pet.actor,1);const header=rows().find(row=>(row.field0&65535)===(pet.actor.execution.field3694&65535)),framed=createNativePetSaveFraming(world).frame(header,pet.info);assert.equal(framed.success,true);return framed.bytes.slice();};
 const live=name=>{const pet=cheats.live().find(x=>x.row.name===name);assert.ok(pet,name+' is out');return pet;};
 const completion={async commitNativeWrite(intent){assert.equal(intent.kind,'write');}};
 const names=()=>rows().map(row=>text(row.field2));
 // The pets with a sprite in the scene (66a85c), by ID, and the pets in the Case's two slots.
 const scene=()=>Array.from({length:world.global66a860},(_,i)=>heap.readPointer(world.global66a85c,i*4)).filter(Boolean).map(pet=>pet.execution.field3694&65535);
 const slots=()=>[0,1].map(i=>{const pet=world.global66ab54.execution['field'+(0x3d98+i*16).toString(16)].fieldc;return pet?pet.execution.field3694&65535:null;});
 // A pet goes into the Case as the game puts one away: Pet +6c(1), then the scene changes save it (4d0220).
 const putAway=async pet=>{createNativeActorRemoval(world).invoke(pet.actor,pet.actor.execution.field0,0x6c,1);await drive(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810));assert.ok(!cheats.live().some(x=>x.row.name===pet.row.name),pet.row.name+' is put away');};
 // A pet in the Case: its entry in the tool's list, and a check that it is exactly as it was: the same roster
 // record, the bytes Save Petz would write, no write of its file, no sprite, and still put away.
 const away=name=>{
  const entry=tool.snapshot().pets.find(pet=>pet.name===name);assert.ok(entry?.away,name+' is put away');
  const {row:header,info}=roster(name),id=header.field0&65535,framed=()=>{const result=createNativePetSaveFraming(world).frame(roster(name).row,roster(name).info);assert.equal(result.success,true);return result.bytes.slice();},before=framed(),file=files.get(name);
  return{id:entry.id,guid:record(info.field5bbb4).guid,unchanged(){
   assert.equal(roster(name).info,info,name+'\'s roster record is the same object');assert.deepEqual(framed(),before,name+' would be saved byte for byte as before');assert.equal(files.get(name),file,name+'\'s file was not written');
   assert.ok(!scene().includes(id)&&!cheats.live().some(x=>x.row.name===name),name+' has no sprite');assert.equal(tool.snapshot().pets.find(pet=>pet.name===name).away,true,name+' is still put away');}};
 };
 // The fixture takes its second pet out through the Case with slot 0 chosen again, so that pet takes the first pet's
 // slot and the first pet is out without one. The game cannot reach that: the Case opens Pick A Pet only for an
 // empty slot (4e2020; a filled slot gives warning 0x13). The pet without a slot gets the empty one here, by the
 // two writes of the Case's admission 4e37b0: the slot's reference and the pet's roster index.
 {const s=world.global66ab54.execution,held=slots();
  for(const pet of cheats.live()){const id=pet.actor.execution.field3694&65535;if(held.includes(id))continue;
   const free=held.indexOf(null);assert.ok(free>=0,'an empty Case slot for '+pet.row.name);
   createNativeReferenceLink(world).assign(free?s.field3da8:s.field3d98,pet.actor);s[free?'field3dbc':'field3db8']=rows().findIndex(row=>(row.field0&65535)===id);held[free]=id;}
  assert.deepEqual(slots().filter(id=>id!==null).sort(),cheats.live().map(pet=>pet.actor.execution.field3694&65535).sort(),'every pet out holds a Case slot');}
 // The day's history sample and care stamps, which the first save of a day adds to every pet (4d9f00), come first.
 createNativePetSavePreparation(world).prepare();
 return{world,heap,files,cheats,tool,drive,record,roster,age,frame,live,completion,names,slots,putAway,away};
}
// Every kid of a result: saved, read by the strict reader, in the roster as a pet of its own with the asked age and sex.
// species: the file's (null: not asked, as this world's catalog rows all have the type 0 of a cat, which a kid's header
// copies); breed: the kids' breed, when the test knows it.
function kids(f,result,{count,age,mother,father,species='cat',breed=null}){
 assert.equal(result.stopped,null);assert.equal(result.made.length,count);assert.deepEqual([result.mother,result.father],[mother.row.name,father.row.name]);
 // After every press: no roster row and no pet in the tool's lists is without a name.
 assert.ok(f.names().every(name=>name.length>0),'every roster row has a name');assert.ok(f.tool.snapshot().pets.every(pet=>pet.name.length>0),'the tool lists no pet without a name');
 return result.made.map(kid=>{
  assert.equal(kid.saved,true,kid.name+' is saved');assert.equal(kid.age,age);
  const bytes=f.files.get(kid.name);assert.ok(bytes,kid.name+' has a file of its own');assert.deepEqual(readRehomingPet(bytes),{name:kid.name,breed:breed??readRehomingPet(bytes).breed,species:species??readRehomingPet(bytes).species});
  const {row,info}=f.roster(kid.name),own=f.record(info.field5bbb4);
  assert.equal(f.age(info),age);assert.equal(info.flag5bbb2,0,'not a dependent newborn');assert.equal(info.flag5bbb0,Number(kid.female));assert.equal(info.field5bbb4.flag31,info.flag5bbb0,'the ancestry record carries the same sex');
  assert.equal(hex(row.field320.subarray(0,16)),own.guid,'the roster row and the ancestry record carry one GUID');assert.equal(hex(bytes.subarray(0x320,0x330)),own.guid,'and so does the file');
  assert.equal(info.field5bb90,null);assert.equal(info.flag5bbb1,0,'not spayed or neutered');
  return{...kid,info,own};
 });
}
// The mother after the tool: no pending litter, no child in her slots, and the save she would get is the one from before.
function unchanged(f,parents,before){
 const info=parents[0].info;
 assert.deepEqual([info.field5bb90,info.field5bb94,...[0,1,2,3].map(i=>info['field'+(0x5bba0+i*4).toString(16)]),...[0,1,2,3].map(i=>info['field'+(0x5bc10+i*16).toString(16)])],Array(10).fill(null),'no pregnancy and no child is left in the mother');
 assert.equal(parents[0].actor.execution.field4900<<16>>16,-1);
 for(const [i,pet]of parents.entries())assert.deepEqual(f.frame(pet),before[i],pet.row.name+' would be saved byte for byte as before');
}

test('a male and a female cat: one kid by default, five in two litters with an age, one sex and parents only, four half and half with no tree; the parents stay as they were',async context=>{
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:sire,companionPet:dam,afterLiveTicks:async owners=>{
  const f=prepare(context,owners),father=f.live(SIRE),mother=f.live(DAM),parents=[mother,father],before=parents.map(f.frame),pair={firstId:father.row.id,secondId:mother.row.id};
  assert.deepEqual(f.tool.snapshot().pets.map(pet=>[pet.name,pet.species,pet.female].join()).sort(),[`${DAM},cat,true`,`${SIRE},cat,false`].sort());
  const own=pet=>f.record(pet.info.field5bbb4).guid,names=new Set([SIRE,DAM]),guids=new Set(parents.map(own));
  const fresh=made=>{for(const kid of made){assert.ok(!names.has(kid.name),kid.name+' is a new name');names.add(kid.name);assert.ok(!guids.has(kid.own.guid),kid.name+' has a GUID of its own');guids.add(kid.own.guid);}};
  // 1. One kid, nothing ticked: the female is the mother though she was chosen second; age 12; the game's draw of the sex; the whole tree.
  const one=kids(f,await f.tool.breed({...pair,count:1}),{count:1,age:12,mother,father});fresh(one);unchanged(f,parents,before);
  const born=one[0].own;assert.equal(f.record(born.mother).guid,own(mother),'the mother\'s record');assert.equal(f.record(born.father).guid,own(father),'the father\'s record');
  assert.deepEqual([born.generations,born.born,born.adopted,one[0].out],[2,NOW,0,false],'born today, of two adopted parents, and put away');
  // 2. Five kids: a litter of four and one more; all female, age 40, parents only.
  const five=kids(f,await f.tool.breed({...pair,count:5,age:40,sex:'female',tree:0}),{count:5,age:40,mother,father});fresh(five);unchanged(f,parents,before);
  assert.deepEqual(five.map(kid=>kid.female),[true,true,true,true,true]);
  for(const kid of five){assert.equal(f.record(kid.own.mother).guid,own(mother));assert.equal(f.record(kid.own.father).guid,own(father));assert.equal(kid.own.generations,2);}
  // 3. Four kids half and half, no family tree: adopted pets as far as their records go.
  const four=kids(f,await f.tool.breed({...pair,count:4,sex:'half',tree:'none'}),{count:4,age:12,mother,father});fresh(four);unchanged(f,parents,before);
  assert.deepEqual(four.map(kid=>kid.female),[true,false,true,false]);
  for(const kid of four)assert.deepEqual([kid.own.mother,kid.own.father,kid.own.generations,kid.own.born,kid.own.adopted],[null,null,1,0,NOW],'no parents, one generation, adopted today');
  // Out in the room with both Case slots taken by the parents: every kid is put away.
  const full=kids(f,await f.tool.breed({...pair,count:1,destination:'room'}),{count:1,age:12,mother,father});fresh(full);assert.equal(full[0].out,false);assert.deepEqual(f.tool.snapshot().room,{most:2,free:0});unchanged(f,parents,before);
  assert.deepEqual(f.cheats.live().map(x=>x.row.name).sort(),[DAM,SIRE].sort(),'only the parents are out');
  // 5. The mother is put away: she takes part through a stand-in, stays in the Case and is exactly as she was.
  await f.putAway(mother);
  const stored=f.away(DAM),sireBefore=f.frame(father),roster=f.names(),held=f.slots();
  assert.deepEqual(f.tool.snapshot().pets.filter(pet=>[SIRE,DAM].includes(pet.name)).map(pet=>[pet.name,pet.away].join()).sort(),[`${DAM},true`,`${SIRE},false`].sort());
  const two=kids(f,await f.tool.breed({firstId:father.row.id,secondId:stored.id,count:2}),{count:2,age:12,mother:{row:{name:DAM}},father});fresh(two);
  stored.unchanged();assert.deepEqual(f.frame(father),sireBefore,'the father who is out would be saved as before');
  for(const kid of two){assert.equal(f.record(kid.own.mother).guid,stored.guid,'the put-away mother\'s record');assert.equal(f.record(kid.own.father).guid,own(father));}
  assert.deepEqual(f.names(),[...roster,...two.map(kid=>kid.name)],'the roster is as before, with the kids after it');assert.deepEqual(f.slots(),held,'the Case\'s slots are as before');
  assert.deepEqual(f.cheats.live().map(x=>x.row.name),[SIRE]);assert.deepEqual(f.tool.snapshot().room,{most:2,free:1});
  context.diagnostic(JSON.stringify({kids:[...names].slice(2),sexes:[...one,...five,...four,...full,...two].map(kid=>kid.female?'f':'m').join('')}));
  ran=true;return{...f.completion,companionRetired:true};
 }});
 if(ran)context.diagnostic('Thirteen kids of a built male and female cat through Mate 57f1b0, the child factory 57eb70 and the put-away save 4d0220; the last two of a mother in the Case.');
});

test('the kids get free names of the Breed tool\'s list, each drawn where the child factory left the game\'s random stream; with every name of the list taken a kid keeps the factory\'s name',async context=>{
 const list=JSON.parse(await readFile(new URL('../../web'+BROWSER_KID_NAMES_FILE,import.meta.url),'utf8')),fetched=[];
 const served=answer=>async path=>{fetched.push(path);return{ok:true,json:async()=>answer()};};
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:sire,companionPet:dam,afterLiveTicks:async owners=>{
  // Where the game's random stream stood when the child factory had made each kid (through the world's child
  // callback, which the tool calls in its place) and when that kid's name was drawn by the window's randomness.
  const made=[],named=[];let draws=0;
  const kidNames=createBrowserKidNames({random:()=>{named.push(draws);return 0.5;},fetchImpl:served(()=>list)});
  const f=prepare(context,owners,{kidNames}),{world}=f,next=world.nextRandom;
  world.nextRandom=(...args)=>{draws++;return next.apply(world,args);};
  world.createPetLifecycleChild=(actor,index)=>{const child=createNativePetChildFactory(world).create(actor,index);made.push(draws);return child;};
  const father=f.live(SIRE),mother=f.live(DAM),parents=[mother,father],before=parents.map(f.frame),pair={firstId:father.row.id,secondId:mother.row.id};
  assert.deepEqual(fetched,[],'nothing is fetched before a press');
  const taken=new Set(f.names().map(name=>name.toLowerCase()));
  const fresh=rows=>{for(const kid of rows){assert.ok(list.includes(kid.name),kid.name+' is a name of the list');assert.ok(!taken.has(kid.name.toLowerCase()),kid.name+' was free');taken.add(kid.name.toLowerCase());}};
  // Five kids, a litter of four and one more: each a name that no pet had and no other kid got.
  const five=kids(f,await f.tool.breed({...pair,count:5}),{count:5,age:12,mother,father});fresh(five);unchanged(f,parents,before);
  assert.deepEqual([named.length,made.length],[5,5]);assert.deepEqual(named,made,'no draw of the game\'s stream between a kid\'s making and its name');
  // Another press takes its name from the same list, fetched once.
  const one=kids(f,await f.tool.breed({...pair,count:1}),{count:1,age:12,mother,father});fresh(one);assert.deepEqual(fetched,[BROWSER_KID_NAMES_FILE]);
  // A list whose every name a pet has: the kid keeps the factory's name, the breed's name and a number.
  const roster=f.names(),full=createBrowserKidNames({fetchImpl:served(()=>roster.filter(name=>/^[A-Za-z]+$/.test(name)))});
  const kept=kids(f,await createBrowserBreedTool(world,{live:f.cheats.live,drive:f.drive,kidNames:full}).breed({...pair,count:1}),{count:1,age:12,mother,father});
  assert.match(kept[0].name,/[0-9]$/);assert.ok(!roster.includes(kept[0].name),kept[0].name+' is free');
  world.nextRandom=next;delete world.createPetLifecycleChild;
  context.diagnostic(JSON.stringify({kids:[...five,...one,...kept].map(kid=>kid.name)}));
  ran=true;return f.completion;
 }});
 if(ran)context.diagnostic('Seven kids of a built male and female cat, six of them named from the Breed tool\'s list.');
});

test('two male cats, one of them twelve and one neutered: refused until Male + male litter is in effect for cats; then the first chosen is the mother; ten kids are three litters',async context=>{
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:elder,companionPet:younger,afterLiveTicks:async owners=>{
  const f=prepare(context,owners);
  // Neutered as Cheat Options' Spay / neuter writes it (DoSpayPetDialog 40dbf0).
  f.cheats.apply({action:'spay',petId:f.live(ELDER).row.id});
  const first=f.live(YOUNGER),second=f.live(ELDER),parents=[first,second],before=parents.map(f.frame);
  assert.deepEqual([first.row.female,second.row.female,first.row.adult,second.row.spayed],[false,false,false,true]);
  // Every rule off, then the chain on another kind's tab: refused with the Catz tab's boxes, greyed in the window, nothing made.
  const males={pair:[],sex:['maleCourtship','maleMateScene','maleLitter'],tabs:['catz']},roster=f.names(),pair={firstId:first.row.id,secondId:second.row.id,count:1};
  for(const rules of [null,nativeAffinityRules({dogz:['maleCourtship','maleMateScene','maleLitter']})]){
   f.world.nativeAffinityRules=rules;assert.deepEqual(f.tool.snapshot().blocked[first.row.id][second.row.id],{code:'needs',args:males});
   await assert.rejects(f.tool.breed(pair),error=>{assert.deepEqual([error.breedCode,error.breedArgs],['needs',males]);return true;});
  }
  assert.deepEqual(f.names(),roster,'no kid was made');unchanged(f,parents,before);
  f.world.nativeAffinityRules=CAT_MALES;assert.equal(f.tool.snapshot().blocked[first.row.id]?.[second.row.id],undefined,'no longer greyed');
  const ten=kids(f,await f.tool.breed({firstId:first.row.id,secondId:second.row.id,count:10}),{count:10,age:12,mother:first,father:second});unchanged(f,parents,before);
  assert.equal(new Set(ten.map(kid=>kid.name)).size,10,'ten names');assert.equal(new Set(ten.map(kid=>kid.own.guid)).size,10,'ten GUIDs');
  for(const kid of ten){assert.equal(f.record(kid.own.mother).guid,f.record(first.info.field5bbb4).guid,'the first chosen is recorded as the mother');assert.equal(f.record(kid.own.father).guid,f.record(second.info.field5bbb4).guid);}
  // Chosen the other way round, the other male is the mother.
  const other=kids(f,await f.tool.breed({firstId:second.row.id,secondId:first.row.id,count:1}),{count:1,age:12,mother:second,father:first});unchanged(f,[second,first],[before[1],before[0]]);
  assert.equal(f.record(other[0].own.mother).guid,f.record(second.info.field5bbb4).guid);
  context.diagnostic(JSON.stringify({kids:ten.map(kid=>kid.name),sexes:ten.map(kid=>kid.female?'f':'m').join('')}));
  ran=true;return f.completion;
 }});
 if(ran)context.diagnostic('Eleven kids of two built male cats.');
});

test('out in the room takes kids out through the Case while it has an empty slot; the game knows a kid with its tree as its parents\' child, and a kid without one as no relation',async context=>{
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:sire,companionPet:dam,afterLiveTicks:async owners=>{
  const f=prepare(context,owners),{world}=f;
  // Five Case slots, as PETZ_MAX_PETS=5 gives the game (native-case-slots.js).
  world.nativeCaseSlots=createNativeCaseSlots(world,5);
  const father=f.live(SIRE),mother=f.live(DAM),pair={firstId:father.row.id,secondId:mother.row.id},predicates=createNativePetRelationshipPredicates(world);
  assert.deepEqual(f.tool.snapshot().room,{most:5,free:3});
  // Pet +590 (52a110): one of the two is the other's father (+5a4) or mother (+5a8), which holds courtship back.
  const related=(a,b)=>Number(predicates.invoke(a.actor,a.actor.execution.field0,0x590,b.actor))&255;
  const lone=kids(f,await f.tool.breed({...pair,count:1,tree:'none',destination:'room'}),{count:1,age:12,mother,father});
  assert.equal(lone[0].out,true);assert.deepEqual(f.tool.snapshot().room,{most:5,free:2});
  const stranger=f.live(lone[0].name);assert.deepEqual([related(mother,stranger),related(stranger,mother),related(father,stranger),related(stranger,father)],[0,0,0,0],'without its tree the kid is no relation of its parents');
  const three=kids(f,await f.tool.breed({...pair,count:3,destination:'room'}),{count:3,age:12,mother,father});
  assert.deepEqual(three.map(kid=>kid.out),[true,true,false],'two more fit; the third is put away');assert.deepEqual(f.tool.snapshot().room,{most:5,free:0});
  const child=f.live(three[0].name),sibling=f.live(three[1].name);
  for(const kid of [child,sibling])assert.deepEqual([related(mother,kid),related(kid,mother),related(father,kid),related(kid,father)],[1,1,1,1],'with its tree the kid is its parents\' child');
  assert.deepEqual([related(child,sibling),related(sibling,child)],[0,0],'the game does not know litter mates as relations: +5ac compares the parents\' records, and each kid has its own copies');
  assert.deepEqual(f.cheats.live().map(x=>x.row.name).sort(),[DAM,SIRE,lone[0].name,three[0].name,three[1].name].sort());
  // The kids go back into the Case before the world ends, as Pet +6c puts a pet away, and the Case is the original's again.
  for(const kid of [stranger,child,sibling])createNativeActorRemoval(world).invoke(kid.actor,kid.actor.execution.field0,0x6c,1);
  {const task=createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810);let step=task.next();while(!step.done){assert.equal(step.value.kind,'write');step=task.next(true);}}
  assert.deepEqual(f.cheats.live().map(x=>x.row.name).sort(),[DAM,SIRE].sort());
  world.nativeCaseSlots.destroy(world.global66ab54);delete world.nativeCaseSlots;
  ran=true;return f.completion;
 }});
 if(ran)context.diagnostic('Kids taken out through the Case command (4ce4b0, Case +2dc) with five slots.');
});

test('a put-away father, then both parents put away: stand-ins make the kids, and each pet stays in the Case exactly as it was',async context=>{
 let ran=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:sire,companionPet:dam,afterLiveTicks:async owners=>{
  const f=prepare(context,owners),mother=f.live(DAM);
  // 1. The father in the Case, the mother out.
  await f.putAway(f.live(SIRE));
  const father=f.away(SIRE),damBefore=f.frame(mother),roster=f.names(),held=f.slots(),guid=pet=>f.record(pet.info.field5bbb4).guid;
  assert.deepEqual(f.tool.snapshot().pets.map(pet=>[pet.name,pet.away].join()).sort(),[`${DAM},false`,`${SIRE},true`].sort());
  const two=kids(f,await f.tool.breed({firstId:father.id,secondId:mother.row.id,count:2,sex:'male'}),{count:2,age:12,mother,father:{row:{name:SIRE}}});
  father.unchanged();unchanged(f,[mother],[damBefore]);
  for(const kid of two){assert.equal(kid.female,false);assert.equal(f.record(kid.own.mother).guid,guid(mother));assert.equal(f.record(kid.own.father).guid,father.guid,'the put-away father\'s record');}
  assert.deepEqual(f.names(),[...roster,...two.map(kid=>kid.name)],'the roster is as before, with the kids after it');assert.deepEqual(f.slots(),held,'the Case\'s slots are as before');
  assert.deepEqual(f.cheats.live().map(x=>x.row.name),[DAM]);
  // 2. Both in the Case: no pet is out, and none comes out.
  await f.putAway(mother);
  const dam=f.away(DAM),sireAgain=f.away(SIRE),before=f.names(),empty=f.slots();
  assert.deepEqual(empty,[null,null]);assert.deepEqual(f.tool.snapshot().room,{most:2,free:2});
  const five=kids(f,await f.tool.breed({firstId:sireAgain.id,secondId:dam.id,count:5,age:20,tree:0}),{count:5,age:20,mother:{row:{name:DAM}},father:{row:{name:SIRE}}});
  dam.unchanged();sireAgain.unchanged();
  for(const kid of five){assert.equal(f.record(kid.own.mother).guid,dam.guid);assert.equal(f.record(kid.own.father).guid,sireAgain.guid);}
  assert.equal(new Set([...two,...five].map(kid=>kid.own.guid)).size,7,'seven GUIDs');
  assert.deepEqual(f.names(),[...before,...five.map(kid=>kid.name)]);assert.deepEqual(f.slots(),empty);assert.deepEqual(f.cheats.live(),[],'no pet is out');
  // A kid in the Case is a parent like any other put-away pet: two litter mates of the first press, both male, so
  // under Male + male litter on the Catz tab.
  const [brother,other]=two.map(kid=>f.away(kid.name));f.world.nativeAffinityRules=CAT_MALES;
  const grand=kids(f,await f.tool.breed({firstId:brother.id,secondId:other.id,count:1,tree:1}),{count:1,age:12,mother:{row:{name:two[0].name}},father:{row:{name:two[1].name}}});
  brother.unchanged();other.unchanged();
  const tree=grand[0].own,dams=f.record(tree.mother),sires=f.record(tree.father);
  assert.deepEqual([tree.generations,dams.guid,sires.guid,dams.generations],[3,brother.guid,other.guid,2],'parents and one generation above them');
  assert.deepEqual([f.record(dams.mother).guid,f.record(dams.father).guid],[guid({info:f.roster(DAM).info}),guid({info:f.roster(SIRE).info})],'the grandparents\' records');
  context.diagnostic(JSON.stringify({kids:[...two,...five,...grand].map(kid=>kid.name)}));
  ran=true;return{...f.completion,companionRetired:true,primaryRetired:true};
 }});
 if(ran)context.diagnostic('Eight kids of parents in the Case, through stand-ins loaded by the screen saver\'s load (4f2f93) from copies of the roster records.');
});

// [label, the male (primary pet), the female (companion), the pair's chain, whether the kids are of the dog kind,
// whether a pig or a bunny is one of them, whether Mixed looks is ticked too]. The female is the mother whichever is
// chosen first, so the kids are of her kind: her breed and her breed file. The world takes the Pigz and Bunnyz switch
// from its primary pet, so the male dog's home with the sow has it on. Each kid's genome is checked against its parents
// as a litter of two kinds in play (native-carrier-genome-fixture.js); with Mixed looks it keeps the father's look by
// part, and the two definitions of each kid's file pass the Pet Editor's preview checks (editor/preview-model.js). A dog
// and a sow with Mixed looks mix parts (docs/petz/pets/affinity.md "Dogz with Pigz: parts of both"): the father's
// chromosome 2 stays his, no look is kept, and the kids are still piglets of the sow's breed whose definitions pass.
for(const [label,male,female,chain,dog,animal,mixed] of [
 ['a male dog and a sow',{...BUILT_PETS.maleDog,pigsBunnies:true},BUILT_PETS.sow,['dogzPigzMateScene','dogzPigzLitter'],true,true,false],
 ['a buck and a female cat',BUILT_PETS.buck,BUILT_PETS.femaleCat,['catzBunnyzMateScene','catzBunnyzLitter'],false,true,false],
 ['with mixed looks, a male dog and a female cat',BUILT_PETS.maleDog,BUILT_PETS.femaleCat,['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter'],false,false,true],
 ['with mixed looks, a male dog and a sow',{...BUILT_PETS.maleDog,pigsBunnies:true},BUILT_PETS.sow,['dogzPigzMateScene','dogzPigzLitter'],true,true,true],
]){
 test(`${label}: kids only under their pair's litter rule, of the mother's kind and breed, her LnZ genes on both sides and some of the father's genes`,async context=>{
  let ran=false;
  await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,primaryPet:male,companionPet:female,afterLiveTicks:async owners=>{
   const f=prepare(context,owners),{world,heap}=f,father=f.live(male.name),mother=f.live(female.name),parents=[mother,father],before=parents.map(f.frame),roster=f.names(),looks=mixed?['mixedLooks']:[],parts=mixed&&chain.includes('dogzPigzLitter');
   // Every rule off, then the mating alone (with Mixed looks ticked too, greyed): refused with the boxes to tick,
   // nothing made.
   for(const [rules,needs] of [[null,chain],[nativeAffinityRules({pairs:[...chain.slice(0,1),...looks]}),chain.slice(1)]]){
    world.nativeAffinityRules=rules;const args={pair:needs,sex:[],tabs:[]};
    assert.deepEqual(f.tool.snapshot().blocked[father.row.id][mother.row.id],{code:'needs',args});
    for(const [a,b] of [[father,mother],[mother,father]])await assert.rejects(f.tool.breed({firstId:a.row.id,secondId:b.row.id,count:1}),error=>{assert.deepEqual([error.breedCode,error.breedArgs],['needs',args]);return true;});
   }
   // The pig's or the bunny's animal off: that pet is no kind that breeds here, whatever the rules.
   world.nativeAffinityRules=nativeAffinityRules({pairs:[...chain,...looks]});
   if(animal){const on=world.nativePigsBunnies;world.nativePigsBunnies=false;
    assert.ok(f.tool.snapshot().pets.some(pet=>pet.species===null),'the pig or the bunny has no kind');
    await assert.rejects(f.tool.breed({firstId:father.row.id,secondId:mother.row.id,count:1}),error=>{assert.deepEqual([error.breedCode,error.breedArgs],['never',{first:male.name,second:female.name}]);return true;});
    world.nativePigsBunnies=on;}
   assert.deepEqual(f.names(),roster,'no kid was made');unchanged(f,parents,before);
   // The chain: kids of the mother, whichever parent is chosen first; the window is told of Mixed looks.
   assert.equal(f.tool.snapshot().blocked[father.row.id]?.[mother.row.id],undefined,'no longer greyed');assert.equal(f.tool.snapshot().mixedLooks,mixed);assert.equal(f.tool.snapshot().partMixing,parts);
   const own={species:null,breed:female.breed},made=[...kids(f,await f.tool.breed({firstId:father.row.id,secondId:mother.row.id,count:3}),{count:3,age:12,mother,father,...own}),...kids(f,await f.tool.breed({firstId:mother.row.id,secondId:father.row.id,count:1}),{count:1,age:12,mother,father,...own})];
   unchanged(f,parents,before);
   const file=name=>text(f.roster(name).row.field202);for(const kid of made)assert.equal(file(kid.name),file(female.name),kid.name+' has its mother\'s breed file');
   const dam=nativeGenomeAlleles(heap,mother.info.field5bb88),sire=nativeGenomeAlleles(heap,father.info.field5bb88),told=made.map(kid=>assertCarrierLitterGenome(nativeGenomeAlleles(heap,kid.info.field5bb88),dam,sire,{dog,mixed,parts}));
   for(const kid of made){assert.equal(f.record(kid.own.mother).guid,f.record(mother.info.field5bbb4).guid,'her record as the mother');assert.equal(f.record(kid.own.father).guid,f.record(father.info.field5bbb4).guid,'his as the father');}
   // Every kid's file: the strict reader read it (kids above); its genome keeps the father's look with Mixed looks, and
   // none without; with Mixed looks the Pet Editor's preview checks take its two definitions as of the mother's family.
   const aggregate=father.info.field1414,his=nativeAffinityLooksPartColours((aggregate instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(aggregate):aggregate).field1e274);
   // The look kept is in the kid's file as the original's 15-byte allele (value, variation, the bits flag, weight and
   // two flags) and stays there in the files of both original formats (the Petz 5 form as it is, the Petz 4 form made by
   // File > Local Files' export with errors ignored).
   const allele=new Uint8Array(15),view=new DataView(allele.buffer);
   if(mixed&&!parts){const gene=nativeAffinityLooksGene(his);view.setInt32(0,gene.value,true);view.setInt32(4,gene.variation,true);view.setInt32(9,100,true);allele[13]=1;}
   const holds=data=>{for(let i=0;i+15<=data.length;i++)if(allele.every((b,n)=>data[i+n]===b))return true;return false;};
   for(const kid of made){
    assert.deepEqual(nativeAlleleLook(nativeGenomeAlleles(heap,kid.info.field5bb88)[1][2][0]),mixed&&!parts?his:null,kid.name+': the look kept');
    if(!mixed)continue;
    const bytes=f.files.get(kid.name),{appearance}=inspectPetAppearance(bytes);
    for(const [text,age] of [[appearance.adult.text,'adult'],[appearance.juvenile.text,'juvenile']])assert.equal(previewDefinition(text,age,dog?'dog':'cat').get('ballz info').length,67,`${kid.name}: its ${age} definition`);
    const petz4=savedPetForPetz4(bytes,{force:true}).bytes;
    assert.deepEqual([readSavedPetSections(bytes).version,readSavedPetSections(petz4).version],[0x0acb0003,0x0acb0002],kid.name+': a pet file of each format');
    if(!parts)assert.ok(holds(bytes)&&holds(petz4),kid.name+': the look kept in both');
   }
   if(mixed&&!parts)assert.ok(his&&his.some(colour=>colour!==null),'the father has a look to keep');
   context.diagnostic(JSON.stringify({pair:label,kids:made.map(kid=>kid.name),told}));
   ran=true;return f.completion;
  }});
  if(ran)context.diagnostic(`Kids of ${label} through Mate 57f1b0 as a litter of two kinds, the child factory 57eb70 and the put-away save 4d0220.`);
 });
}
