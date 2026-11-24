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
// (4d9d20), whose bytes are the pet. After 2,000 updates that save held one history record of type PLAY, association
// counts 4, 1, 4, 4 and 1, and no key without an identity.
export const LIVED_IN_UPDATES=2000;
export const LIVED_IN_PET_REQUIRED='Imported originals, project Python and the sibling Petz5OnlineEditor checkout required';
const ansi=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
// The reproduction platform of the pair tests (native-pet-conception-fixture.js) needs the sibling editor checkout.
const editor=new URL('../../../Petz5OnlineEditor/web/pet-save.js',import.meta.url);
export const livedInPetAvailable=()=>nativeBuiltPetAvailable()&&existsSync(editor);

// Production's automatic-stack providers (each takes its size last), installed where the fixture world has none:
// the lists and single assignments of web/petz/browser-native-application.js, as native-built-pet-fixture.js reads them.
function installStackProviders(world){
 const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
 const names=new Set([...[...application.matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1))),...[...application.matchAll(/getNative(\w+)StackBytes[=:]/g)].map(m=>m[1])]);
 for(const name of names)world[`getNative${name}StackBytes`]??=(...a)=>new Uint8Array(a.at(-1)).fill(0xa5);
}

async function live(){
 const {installNativeReproductionFixturePlatform}=await import('./native-pet-conception-fixture.js');
 // What a test's context gives the runner: a missing prerequisite stops the build, notes are not printed.
 const context={skip(reason){throw Error(reason);},diagnostic(){}};
 // After its callback the runner retires every pet and admits one again to compare the heap; a build needs none of
 // that, so the callback never returns to it and the world ends with this process (as tests/petz/build-test-pets.mjs does).
 return new Promise((made,failed)=>{runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,companionPet:BUILT_PETS.femaleCat,afterLiveTicks:owners=>{
  try{
   const {world,heap,shell,filesystem,actor,descriptor,info}=owners,home=ansi(heap.bytes(shell.field38));
   installStackProviders(world);installNativeReproductionFixturePlatform(context,owners);
   // Every save an update asks for is written to the world's own files, as the game's storage does.
   const update=createNativeWorldUpdate(shell,world);
   for(let done=0;done<LIVED_IN_UPDATES;done++){const task=update.updateTask();let step=task.next();while(!step.done){assert.equal(step.value.kind,'write');const now=world.nextUnixTime(null);filesystem.mountFile({path:home+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}}
   createNativePetSaveSynchronization(world).synchronize(actor,1);const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
   made(framed.bytes.slice());
  }catch(error){failed(error);}
  return new Promise(()=>{});
 }}).then(()=>failed(Error('The world ended without its pets.')),failed);});
}
let lived=null;
// The lived-in male cat's save bytes (a copy; one world in a test process), or null where it cannot be built: the
// test then skips with LIVED_IN_PET_REQUIRED.
export async function livedInPetBytes(){if(!livedInPetAvailable())return null;lived??=live();return (await lived).slice();}
