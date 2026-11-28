import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {BUILT_PETS,nativeBuiltPetAvailable} from './native-built-pet-fixture.js';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';

// A pet that has lived, for the tests of what a newly adopted pet's save does not hold yet (an event history record,
// a relationship with another pet). The built male cat and the built female cat (BUILT_PETS.maleCat, femaleCat) are
// admitted to one Family Room; the runner's own updates run before the companion is admitted, so one of those is
// asked for and the world then runs LIVED_IN_UPDATES updates here with both cats in the room. Nothing is set in
// either pet: the updates are the game's, and the male cat's live state is then synchronised and framed as a save
// (4d9d20), whose bytes are the pet. After 2,000 updates that save holds one history record of type PLAY and
// association counts 4, 1, 4, 4 and 1 (native-petz-info-reading.test.mjs). The female cat's save is framed the same
// way after his, from the same world (livedInPetBytes('femaleCat')): the two have lived together. The male dog lives
// the same way with the female dog (livedInPetBytes('maleDog'), livedInPetBytes('femaleDog')).
export const LIVED_IN_UPDATES=2000;
export const LIVED_IN_PET_REQUIRED='Imported originals and project Python required';
const ansi=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
// The reproduction platform of the pair tests (native-pet-conception-fixture.js) reads pet files with the port's reader.
const editor=new URL('../../web/petz/pet-save.js',import.meta.url);
export const livedInPetAvailable=()=>nativeBuiltPetAvailable()&&existsSync(editor);

// Production's automatic-stack providers (each takes its size last), installed where the fixture world has none:
// the lists and single assignments of web/petz/browser-native-application.js, as native-built-pet-fixture.js reads them.
function installStackProviders(world){
 const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 const names=new Set([...[...application.matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1))),...[...application.matchAll(/getNative(\w+)StackBytes[=:]/g)].map(m=>m[1])]);
 for(const name of names)world[`getNative${name}StackBytes`]??=(...a)=>new Uint8Array(a.at(-1)).fill(0xa5);
}

// The pet of each role and the one it lives with: the female of its species. A female's save comes from her male's world.
const COMPANIONS={maleCat:'femaleCat',maleDog:'femaleDog'},MALES=Object.fromEntries(Object.entries(COMPANIONS).map(([male,female])=>[female,male]));
async function live(role){
 const {installNativeReproductionFixturePlatform}=await import('./native-pet-conception-fixture.js');
 // What a test's context gives the runner: a missing prerequisite stops the build, notes are not printed.
 const context={skip(reason){throw Error(reason);},diagnostic(){}};
 // After its callback the runner retires every pet and admits one again to compare the heap; a build needs none of
 // that, so the callback never returns to it and the world ends with this process (as tests/petz/build-test-pets.mjs does).
 return new Promise((made,failed)=>{runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,primaryPet:BUILT_PETS[role],companionPet:BUILT_PETS[COMPANIONS[role]],afterLiveTicks:owners=>{
  try{
   const {world,heap,shell,filesystem,actor,descriptor,info,companionActor,companionHeader}=owners,home=ansi(heap.bytes(shell.field38));
   installStackProviders(world);installNativeReproductionFixturePlatform(context,owners);
   // Every save an update asks for is written to the world's own files, as the game's storage does.
   const update=createNativeWorldUpdate(shell,world);
   for(let done=0;done<LIVED_IN_UPDATES;done++){const task=update.updateTask();let step=task.next();while(!step.done){assert.equal(step.value.kind,'write');const now=world.nextUnixTime(null);filesystem.mountFile({path:home+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}}
   createNativePetSaveSynchronization(world).synchronize(actor,1);const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
   // The companion after him, the same way: his bytes are framed before anything of hers changes.
   assert.ok(companionActor&&companionHeader,'the companion lives in the room');
   createNativePetSaveSynchronization(world).synchronize(companionActor,1);const companion=createNativePetSaveFraming(world).frame(companionHeader,companionActor.execution.field4b64);assert.equal(companion.success,true);
   made({[role]:framed.bytes.slice(),[COMPANIONS[role]]:companion.bytes.slice()});
  }catch(error){failed(error);}
  return new Promise(()=>{});
 }}).then(()=>failed(Error('The world ended without its pets.')),failed);});
}
const lived=new Map();
// The lived-in pet's save bytes (a copy; one world per pair in a test process), the male cat's by default, or null
// where it cannot be built: the test then skips with LIVED_IN_PET_REQUIRED. A female role gives the female's save from
// the world she shares with the male of her species.
export async function livedInPetBytes(role='maleCat'){if(!livedInPetAvailable())return null;const male=MALES[role]??role;assert.ok(Object.hasOwn(COMPANIONS,male),'a role that lives with a companion: '+role);if(!lived.has(male))lived.set(male,live(male));return (await lived.get(male))[role].slice();}
