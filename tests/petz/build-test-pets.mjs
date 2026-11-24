// Pets for browser checks that import a pet file, made here by the port's own adoption path instead of read from a
// saved file: tests/petz/native-built-pet-fixture.js buildNativePet (Sprite_Adpt insertion, Adopt Now, the save it
// writes). Each pet after the first is adopted with the one before it already living in the home (the fixture's
// housemate), so two pets built together have IDs of their own, as a player's second pet does. The home holds that
// one earlier pet only: a third pet's ID repeats the first's (the game gives it a new one when it loads the file).
//
//   node tests/petz/build-test-pets.mjs OUT_DIR PET [PET ...]
//   node tests/petz/build-test-pets.mjs --names
//
// A PET is a role of tests/petz/test-pets.js (maleCat) or a JSON object {"role": ROLE, ...} whose other keys change
// that role's spec (buildNativePet's: species, breed, sex, age, lnzSeed, pigsBunnies, ...); the name is always the
// role's, never given here. OUT_DIR/<name>.pet is written for each, and one JSON line is printed:
// [{role, name, file, sha256, bytes, stat}, ...] (stat: the file times a world gives the save, whole seconds
// {mtime, ctime}). The same pets give the same choices (sex, age, look seed). The one thing an adoption draws from
// the machine is the new pet's GUID (UuidCreate, browser-uuid-platform.js, 16 bytes at three places of the file):
// here it is drawn from a fixed stream, so the same pets give the same bytes on every run.
// --names builds nothing and prints {role: name} of every role, those of ADOPTION_NAMES too, for a check that types a
// pet's name into the game.
//
// A female's object may also carry litter: {sire: PET, size: 1..4}. Her file is then the one the game writes for a
// mother who has delivered that litter: the newborns have no files of their own, they are inside hers (PetzInfo
// +5bc10) until they grow up. Her row of the printed line also has litter: [the newborns' names], which the birth
// gives (the breed's name and a number; the naming dialog of the birth notice is not run). See motherWithLitter.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {TEST_PETS,ADOPTION_NAMES} from './test-pets.js';

const [directory,...pets]=process.argv.slice(2);
if(directory==='--names'&&!pets.length){console.log(JSON.stringify({...Object.fromEntries(Object.entries(TEST_PETS).map(([role,pet])=>[role,pet.name])),...ADOPTION_NAMES}));process.exit(0);}
if(!directory||!pets.length){console.error('usage: node tests/petz/build-test-pets.mjs OUT_DIR PET [PET ...] | --names');process.exit(2);}
// A role, or {role, ...changes}: the role's spec with those changes; the name stays the role's.
function specOf(pet){
 const {role,litter,...changes}=typeof pet==='string'?{role:pet}:pet;
 assert.ok(Object.hasOwn(TEST_PETS,role),'a role of tests/petz/test-pets.js: '+JSON.stringify(role));assert.ok(!('name' in changes),'a test pet takes its role\'s name');
 return{...TEST_PETS[role],...changes,...(litter?{litter:{...litter,sire:specOf(litter.sire)}}:{})};
}
const specs=pets.map(text=>({role:text.startsWith('{')?JSON.parse(text).role:text,spec:specOf(text.startsWith('{')?JSON.parse(text):text)}));
const {buildNativePet,nativeBuiltPetAvailable,nativeSavedPetWorldPython}=await import('./native-built-pet-fixture.js');
if(!nativeBuiltPetAvailable()){console.error('Building a pet needs the asset tree (resources/petz) and the project Python (PETZ_TEST_PYTHON or .venv).');process.exit(1);}
const out=resolve(directory),made=[];mkdirSync(out,{recursive:true});
// The fixed stream: SHA-256 of a counter, handed out through the crypto object the UUID platform reads by default.
const real=globalThis.crypto;let drawn=0;
Object.defineProperty(globalThis,'crypto',{configurable:true,value:{get subtle(){return real.subtle;},randomUUID:()=>real.randomUUID(),
 getRandomValues(array){const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);for(let at=0;at<bytes.length;at+=32)bytes.set(createHash('sha256').update('build-test-pets '+drawn++).digest().subarray(0,Math.min(32,bytes.length-at)),at);return array;}}});

// The day of the conception: the day after the built pets' adoption (native-built-pet-fixture.js), so the family's
// dates follow each other as a player's do. The birth is two days and a second later (57eb30).
const CONCEIVED_SECONDS=Date.UTC(2026,10,2)/1000;
// A mother and the litter she has delivered, in two saved-pet worlds (native-saved-pet-world-runner.js), which are the
// two runs the Node tests already make: the mating of tests/petz/native-pig-litter-original.test.mjs (PetSprite::Mate
// 57f1b0, which saves the pregnant mother) and the birth of tests/petz/native-pet-birth-original.test.mjs (a second
// world reads that save, its clock is moved past the due time, and the world's own updates take the family to the
// Nursery and deliver: 4d1390). Putting a newborn away then saves the mother with her litter (4d0220), and those
// bytes are the pet. The sire is adopted first, into an empty home, and the mother into his.
// The modules of this path are loaded here, not above: the conception fixture needs the sibling Petz5OnlineEditor
// checkout, which a pet without a litter does not.
async function motherWithLitter({litter,...spec}){
 const {runSavedPetWorldOriginal}=await import('./native-saved-pet-world-runner.js'),{installNativeReproductionFixturePlatform}=await import('./native-pet-conception-fixture.js'),{installOriginalNurseryFixture}=await import('./native-nursery-fixture.js');
 const {createNativePetMating}=await import('../../web/petz/native-pet-mating.js'),{createNativeWorldUpdate}=await import('../../web/petz/native-world-update.js'),{createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js'),{isNativeBreedVtable}=await import('../../web/petz/native-breed-startup-values.js');
 const {createBrowserMessagePlatform}=await import('../../web/petz/browser-message-platform.js'),{createBrowserSystemTime,createBrowserCrtTime}=await import('../../web/shared/browser-system-time.js');
 assert.ok(litter.sire&&Number.isInteger(litter.size)&&litter.size>=1&&litter.size<=4,'litter: {sire: SPEC, size: 1..4}');
 const sire=await buildNativePet(litter.sire),dam=await buildNativePet(spec,sire),file=`\\Adopted Petz\\${dam.name}.pet`;
 // What a test's context gives the fixtures: a missing prerequisite stops the build, notes are not printed.
 const context={skip(reason){throw Error(reason);},diagnostic(){}};
 const ansi=(heap,value)=>{const bytes=value instanceof Uint8Array?value:heap.bytes(value);return String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));};
 const setClock=(world,heap,seconds)=>Object.assign(world,createBrowserSystemTime({now:()=>seconds*1000}).hostServices,createBrowserCrtTime(heap,{now:()=>seconds*1000}).hostServices);
 // A saved-pet world up to the value `inside` makes in it. After its callback the runner goes on as a test does
 // (it retires every pet and admits one again to compare the heap); a build needs none of that, so the callback
 // never returns to it and the world ends with this process, as buildNativePet's own world does.
 const inWorld=(options,inside)=>new Promise((made,failed)=>{runSavedPetWorldOriginal(true,context,{...options,afterLiveTicks:async owners=>{made(await inside(owners));return new Promise(()=>{});}}).then(()=>failed(Error('The saved-pet world ended without its pets.')),failed);});
 const pregnant=await inWorld({tickCount:10,familyMode:2,primaryPet:sire,companionPet:spec},async owners=>{
  const {world,heap,actor:father,companionActor:mother}=owners;
  setClock(world,heap,CONCEIVED_SECONDS);installNativeReproductionFixturePlatform(context,owners);
  // DoMixSpot 488f50 and the pig's spots reseed the shared random source from the timer; the fixture's stands still.
  let timer=0;world.timeGetTime=()=>(timer+=7919)>>>0;
  const task=createNativePetMating(world).mate(father,mother,{litterSize:litter.size});let step=task.next(),saved=null;
  while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.relativePath,file);saved=step.value.bytes.slice();step=task.next(true);}
  assert.equal(Number(step.value)&255,1,'Mate conceives');assert.equal(mother.execution.field4b64.field5bb8c,litter.size);assert.ok(saved,'Mate saves the mother');
  return saved;
 });
 // The Nursery and its Enchanted Box, as the birth test installs them.
 const packets=spawnSync(nativeSavedPetWorldPython,['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{cwd:fileURLToPath(new URL('../..',import.meta.url)),encoding:'utf8',maxBuffer:64*1024*1024});
 assert.equal(packets.status,0,packets.stderr);
 return inWorld({tickCount:1,familyMode:2,primaryPet:sire,companionName:dam.name,companionBreed:dam.breed,companionDefinitionPath:dam.definitionPath,companionSavedBytes:pregnant,companionSavedStat:{mtime:CONCEIVED_SECONDS,ctime:CONCEIVED_SECONDS},
  // The birth notice (0x863) is posted to the game's window. Nothing dispatches it here, so its naming dialog does not run.
  createWindowHandle:({world,heap})=>{const messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:()=>({}),cancel:()=>{}});Object.assign(world,messages.hostServices);return messages.createWindow(()=>{throw Error('No message is dispatched while a litter is built.');});}},async owners=>{
  const {world,heap,shell,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64,home=ansi(heap,shell.field38);
  assert.equal(info.field5bb8c,litter.size,'the saved pregnancy is read back');
  installNativeReproductionFixturePlatform(context,owners);
  const nursery=await installOriginalNurseryFixture({...owners,source:JSON.parse(packets.stdout),assert});
  for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=size=>new Uint8Array(size).fill(0xa5);
  world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
  const born=info.field5bb98+172801;setClock(world,heap,born);world.getPettingGoalTime=()=>world.nextUnixTime();
  // Every save a step asks for is written to the world's own files, as the game's storage does; the mother's is kept.
  let family=null;
  const finish=task=>{let step=task.next();while(!step.done){const intent=step.value;assert.equal(intent.kind,'write');if(intent.relativePath===file)family=intent.bytes.slice();filesystem.mountFile({path:home+intent.relativePath,bytes:intent.bytes,stat:{mtime:born,ctime:born}});step=task.next(true);}return step.value;};
  const update=createNativeWorldUpdate(shell,world);
  for(let updates=0;(info.field5bb90!==null&&info.field5bb90!==0)||world.global66a810.field4.fieldc!==nursery.room;updates++){assert.ok(updates<20,'the litter is delivered within twenty world updates');finish(update.updateTask());}
  const pets=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).filter(actor=>actor&&isNativeBreedVtable(actor.execution?.field0));
  const newborns=Array.from({length:litter.size},(_,index)=>{const child=info['field'+(0x5bc10+index*16).toString(16)];assert.ok(child,'the mother keeps each newborn');const actor=pets.find(pet=>heap.token(pet.execution.field4b64)===heap.token(child));assert.ok(actor,'each newborn is in the Nursery');return{actor,name:ansi(heap,child.field5bbb4.field8)};});
  // The newborn is deleted through its own class's deleting destructor (virtual +0, flags 1), as the game deletes a
  // pet: a breed with a class of its own (the Pig) keeps its reference head elsewhere than PetSprite's +4bd8, so the
  // base destructor alone would take a scalar field for it.
  family=null;finish(createNativeActorDeletion(world).invokeTask(newborns[0].actor,newborns[0].actor.execution.field0,0,1));assert.ok(family,'putting a newborn away saves its mother with her litter');
  return{...dam,bytes:family,litter:newborns.map(newborn=>newborn.name)};
 });
}

let housemate=null;
for(const {role,spec} of specs){
 const pet=spec.litter?await motherWithLitter(spec):await buildNativePet(spec,housemate),file=join(out,pet.name+'.pet');
 writeFileSync(file,pet.bytes);
 made.push({role,name:pet.name,file,sha256:createHash('sha256').update(pet.bytes).digest('hex'),bytes:pet.bytes.length,stat:pet.stat,...(pet.litter?{litter:pet.litter}:{})});
 housemate=pet;
}
console.log(JSON.stringify(made));
process.exit(0);
