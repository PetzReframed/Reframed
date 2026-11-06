import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {createNativeAdoptionPetInsertion} from '../web/native-adoption-pet-insertion.js';
import {createNativeAdoptionAdoptNow} from '../web/native-adoption-adopt-now.js';
import {createNativePetNewInfo} from '../web/native-pet-new-info.js';
import {createNativePetBiorhythmUpdate} from '../web/native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from '../web/native-pet-lnz-geometry.js';
import {createNativePetSaveCoordinator} from '../web/native-pet-save-coordinator.js';
import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';

const root=fileURLToPath(new URL('..',import.meta.url));
export const nativeSavedPetWorldPython=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
// The resource packet a saved-pet world starts from. primary and companion are breed file stems.
export function nativeSavedPetWorldSource({companion=null,primary=null,mice=false}={}){
 const args=[companion?`companion=${JSON.stringify(companion)}`:'',primary?`primary=${JSON.stringify(primary)}`:'',mice?'mouse=True':''].filter(Boolean).join(',');
 const result=spawnSync(nativeSavedPetWorldPython,['-c',"import json;from tests.native_saved_pet_world_inputs import payload;print(json.dumps(payload("+args+")))"],{cwd:root,encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.stderr);
 return JSON.parse(result.stdout);
}

// The day the built pets were adopted. Later than the fixture world's clock, as
// the saved pets' files are, so a live save still records a new timestamp.
const ADOPTED_SECONDS=Date.UTC(2026,10,1)/1000;
const text=(owner,value)=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));

// A real pet from the port's own adoption path, in a world of its own:
// Sprite_Adpt insertion (4ddfe0) makes a new pet from the breed's catalog row,
// Adopt Now (4de7a0) names, ages and saves it, and the bytes it writes are that
// pet's save. The world that follows reads those bytes as any later launch does.
// The only choices made are the sex draw, answered at its own call (57e7d0), and
// age and traits, written through the trait setter as the launch aging does.
// {name, species:'cat'|'dog', breed, sex:'male'|'female', age, traits:{index:value}}
// Trait 8 is age; left out, age stays the 12 Adopt Now gives.
async function adopt({name,species='cat',breed,sex,age=null,traits={}}){
 assert.ok(['cat','dog'].includes(species)&&['male','female'].includes(sex)&&typeof name==='string'&&typeof breed==='string','built pet spec');
 const definitionPath=species==='dog'?`\\Resource\\Dogz\\${breed}.dog`:`\\Resource\\Catz\\${breed}.cat`,source=nativeSavedPetWorldSource({primary:breed}),now=()=>ADOPTED_SECONDS*1000;
 const buildPet=async({world,heap,shell})=>{
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);
  // Only the sex draw is answered; the trick memory before it keeps its own draws.
  const chosen=Object.assign(Object.create(world),{petStartupChance:()=>sex==='female',initializePetStartupTrickMemory:pet=>createNativePetNewInfo(pet,world).trickMemory()});
  world.initializePetStartupPetzInfo=(pet,mode)=>createNativePetNewInfo(pet,chosen).initialize(mode);
  for(const n of['AdoptionPetInsertion','AdoptionAdoptNow','PetSaveCoordinator','PetPicture','SurfaceDibExport','PetRegistryIdentity'])world['getNative'+n+'StackBytes']=(...a)=>new Uint8Array(a.at(-1)).fill(0xa5);
  world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);world.getNativeRuntimeMemory=()=>heap;
  for(const n of['global6597e4','global6597f0','global6597f4'])world[n]??=null;
  const owner=heap.registerStaticStorage(new Uint8Array(256));world.global658e10=heap.bytes(owner,0,64);world.global659104=heap.bytes(owner,64,64);world.global659424=heap.bytes(owner,128,128);
  const adoption=world.global66aacc,catalog=nativeLoadInfoRows(world.global66a598);
  const index=catalog.findIndex(row=>String.fromCharCode(...row.field202.subarray(0,row.field202.indexOf(0)))===definitionPath);assert.ok(index>=0,definitionPath);
  shell.field274=0;shell.flag2b=1;adoption.execution.field3d04=0;
  assert.equal(createNativeAdoptionPetInsertion(world).insert(adoption,3000+index,1,1),true);
  const pet=adoption.execution.field3ce4.fieldc;
  let bytes=null;
  const task=createNativeAdoptionAdoptNow(world).adopt(adoption);
  world.setNativeAdoptionArea4ceb10=()=>{};world.countNativeAdoptedPets47a460=()=>{};
  for(let step=task.next();!step.done;){
   if(step.value.kind==='dialog'){if(step.value.id===0xa3)world.global658e10.set(text(null,name));step=task.next(1);continue;}
   assert.equal(step.value.kind,'write');assert.equal(step.value.name,name);bytes=step.value.bytes;step=task.next(true);
  }
  assert.ok(bytes,'Adopt Now writes the new pet');
  const info=pet.execution.field4b64,set=(index,value)=>{const trait=nativePetzInfoTraits(info.field9b0.field0)[index];createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,value);};
  for(const[index,value]of Object.entries(traits))set(Number(index),value);
  if(age!==null){set(8,age);createNativePetLnzGeometry(pet,world).reload();pet.execution.field3e44=age;}
  const row=world.getNativePetRegistry().descriptorRows().at(-1);
  const save=createNativePetSaveCoordinator(world).save(row,info,1),write=save.next();assert.equal(write.value.kind,'write');bytes=write.value.bytes;assert.equal(save.next(true).done,true);
  return bytes;
 };
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const bytes=await runNativeSavedPetWorldFixture({source,buildPet,definitionPath,audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),familyMode:2});
 return{name,breed,definitionPath,bytes,stat:{mtime:ADOPTED_SECONDS,ctime:ADOPTED_SECONDS}};
}
const built=new Map();
// One adoption per spec in a test process; callers receive the same pet.
export function buildNativePet(spec){const key=JSON.stringify(spec);if(!built.has(key))built.set(key,adopt(spec));return built.get(key);}
