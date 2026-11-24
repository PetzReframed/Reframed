// Tools > Editor in a saved-pet world: a template pet made by browser-pet-editor-tool.js through the Adoption
// Center's insertion steps, Init, the Breed window's sex and age writes, Adopt Now's picture and the save
// coordinator's framing. The bytes are a pet file the port's reader accepts, and the pet leaves no trace: no roster
// row, no sprite in the scene, no file. Needs the imported originals and the project Python, as every saved-pet
// world does.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createBrowserPetEditorTool} from '../../web/petz/browser-pet-editor-tool.js';
import {inspectPetAppearance,inspectPetHeader,inspectPetState} from '../../web/petz/pet-save.js';

// The home's own pet: the male cat; the template is made beside it. Its home has adoptable pigs and bunnies on, the
// deployment default: the world's catalog holds only its own pets' breeds, and with the switch off the game leaves out
// the catalog's last two rows (Petz 5's hidden Pig and Bunny), which this catalog does not have.
const resident={...BUILT_PETS.maleCat,pigsBunnies:true};
// The day after the built pets' adoption (native-built-pet-fixture.js); the clock stands still.
const NOW=Date.UTC(2026,10,2)/1000;
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
// The world as Tools > Breed's check prepares it (browser-breed-tool-original.test.mjs): the reproduction platform,
// production's automatic-stack providers, a clock that stands still, and the game's storage as a driver that keeps
// every write it is asked for.
function prepare(context,owners){
 const {world,heap,shell,filesystem}=owners,home=text(shell.field38),writes=[];
 installNativeReproductionFixturePlatform(context,owners);
 // Each provider takes its size last.
 for(const name of [...productionStackNames,'PetUpdate','PetPicture','SurfaceDibExport','PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','PetSaveCoordinator','WorldAdmission'])
  world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
 Object.assign(world,createBrowserSystemTime({now:()=>NOW*1000}).hostServices,createBrowserCrtTime(heap,{now:()=>NOW*1000}).hostServices);
 let timer=0;world.timeGetTime=()=>(timer+=7919)>>>0;
 const drive=async task=>{let step=task.next();while(!step.done){const intent=step.value;
  if(intent.kind==='dialog'){step=task.next(world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param));continue;}
  assert.equal(intent.kind,'write');writes.push(intent.name);filesystem.mountFile({path:home+intent.relativePath,bytes:intent.bytes,stat:{mtime:NOW,ctime:NOW}});step=task.next(true);}return step.value;};
 const scene=()=>Array.from({length:world.global66a860},(_,i)=>heap.readPointer(world.global66a85c,i*4)).filter(Boolean).map(pet=>pet.execution.field3694&65535).sort((a,b)=>a-b);
 return{world,home,filesystem,writes,scene,tool:createBrowserPetEditorTool(world,{drive})};
}

test('a template pet of the home\'s breed: a pet file with the chosen age, and no roster row, sprite or file left behind',async context=>{
 await runSavedPetWorldOriginal(true,context,{tickCount:10,primaryPet:resident,afterLiveTicks:async owners=>{
  const {world,home,filesystem,writes,scene,tool}=prepare(context,owners);
  const breeds=tool.breeds(),breed=breeds.find(row=>row.name===resident.breed)??breeds.find(row=>row.kind===resident.species);
  assert.ok(breed,'the catalog offers a breed of the home\'s kind');assert.ok(breeds.every(row=>['cat','dog','pig','bunny'].includes(row.kind)&&typeof row.name==='string'));
  const roster=world.global66aa04,before=scene();
  for(const [sex,age]of [['female',30],['male',12]]){
   const made=await tool.make({breed:breed.index,sex,age});
   const appearance=inspectPetAppearance(made.bytes),header=inspectPetHeader(made.bytes),state=inspectPetState(made.bytes);
   assert.equal(appearance.payloadChecksumVerified,true,'a pet file with both checksums');assert.ok(appearance.appearance.adult.byteLength>0&&appearance.appearance.juvenile.byteLength>0);
   assert.equal(header.name,made.name,'named as the breed\'s pets are before they are adopted');assert.equal(header.species,breed.kind==='dog'||breed.kind==='pig'?'dog':'cat');
   assert.equal(state.biorhythms[8].value,age,'the chosen age');
   assert.ok(appearance.pictureBytes>0,'with the picture Adopt Now takes');
   assert.equal(world.global66aa04,roster,'no roster row');assert.deepEqual(scene(),before,'the pet left the scene');
   assert.deepEqual(writes,[],'nothing was written');assert.equal(filesystem.fileBytes(home+'\\Adopted Petz\\'+made.name+'.pet')??null,null,'no file');
  }
  await assert.rejects(tool.make({breed:-1,sex:'male',age:12}),error=>error.petEditorCode==='breed');
  // After this callback the fixture retires the home's pet, whose save is a write it asks the callback to complete
  // (as Tools > Breed's check answers it).
  return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');}};
 }});
});
