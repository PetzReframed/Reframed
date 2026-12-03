import assert from 'node:assert/strict';
import {WINDOWS_SYSTEM_COLORS} from '../../web/shared/browser-palette-platform.js';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {existsSync,readFileSync} from 'node:fs';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {createNativeAdoptionPetInsertion} from '../../web/petz/native-adoption-pet-insertion.js';
import {createNativeAdoptionAdoptNow} from '../../web/petz/native-adoption-adopt-now.js';
import {createNativePetNewInfo} from '../../web/petz/native-pet-new-info.js';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from '../../web/petz/native-pet-lnz-geometry.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {getNativePetUpdateBrainValue} from '../../web/petz/native-pet-update.js';
import {createNativePetIdentityInfo,NATIVE_EMPTY_IDENTITY_TEXT} from '../../web/petz/native-pet-identity-info.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {installNativeWorldFrameScratch} from './native-world-frame-fixture.js';
import {createNativeLnzLoading} from '../../web/petz/native-lnz-loading.js';
import {nativePigsBunniesFilePath} from '../../web/petz/native-pigs-bunnies.js';
import {createNativeBunnyLooks} from '../../web/petz/native-bunny-looks.js';
import {TEST_PETS} from './test-pets.js';

const root=fileURLToPath(new URL('../..',import.meta.url));
export const nativeSavedPetWorldPython=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
// Whether a pet can be built here: the imported originals and the project Python, as the saved-pet world needs them.
export const nativeBuiltPetAvailable=()=>existsSync(nativeSavedPetWorldPython)&&existsSync(`${root}/resources/petz/index.json`);
// The resource packet a saved-pet world starts from. primary and companion are breed file stems.
export function nativeSavedPetWorldSource({companion=null,primary=null,mice=false}={}){
 // The browser's contained-window and menu bitmap metrics at 96 DPI, independent of the runner's desktop.
 const display={colors:WINDOWS_SYSTEM_COLORS,metrics:{4:24,15:22,32:2,33:2,71:13,72:13}};
 const input=JSON.stringify({primary,companion,mouse:mice,display});
 const script='import json,sys;from tests.petz.native_saved_pet_world_inputs import payload;print(json.dumps(payload(**json.load(sys.stdin))))';
 const result=spawnSync(nativeSavedPetWorldPython,['-c',script],{cwd:root,input,encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.stderr);
 return JSON.parse(result.stdout);
}

// The Bunny look textures' packet (server/petz/native_texture_resources.py native_bunny_look_resources), which the
// application bundle carries as `bunnyLooks`: with a bunny's own resource packet it makes the looks service
// production installs as world.nativeBunnyLooks (web/petz/native-bunny-looks.js). Read once in a test process.
let bunnyLooksSource=null;
export function nativeBunnyLooksSource(){
 if(bunnyLooksSource===null){
  const result=spawnSync(nativeSavedPetWorldPython,['-c',"import json;from server.petz.import_assets import load_project_assets;from server.petz.native_texture_resources import native_bunny_look_resources;print(json.dumps(native_bunny_look_resources(load_project_assets())))"],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
  bunnyLooksSource=JSON.parse(result.stdout);
 }
 return bunnyLooksSource;
}
// The looks service for a world whose resource packet `packet` is the Bunny's (source.primary of a bunny's world).
export const nativeBunnyLooksFor=packet=>{const service=createNativeBunnyLooks([packet],nativeBunnyLooksSource());assert.ok(service,'the Bunny packet and its look textures');return service;};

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
// lnzSeed: the LnZ seed of the new pet's adult look (470390's argument), answered at that load; left out, the
// adoption's own draw. pigsBunnies: the home has adoptable pigs and bunnies on (native-pigs-bunnies.js).
// bunnyCoats: the home has the bunny looks service, as production has with the bunny's switch on, so an lnzSeed
// that is a coat code gives that coat (native-bunny-coats.js) and an old-style seed its classic look.
// certificate: false leaves a pet of 50 or more without the Happy Pet Certificate it otherwise carries (below).
// housemate: a pet built earlier that already lives in this home. Its save is in the Adopted Petz folder, so
// startup loads it into the pet registry and the new pet gets an ID of its own, as a player's second pet does;
// two pets adopted in empty homes would both get the first ID.
async function adopt({name,species='cat',breed,sex,age=null,traits={},lnzSeed=null,pigsBunnies=false,bunnyCoats=false,certificate=true,reservedPetIds=[]},housemate=null){
 assert.ok(['cat','dog'].includes(species)&&['male','female'].includes(sex)&&typeof name==='string'&&typeof breed==='string','built pet spec');
 const definitionPath=species==='dog'?`\\Resource\\Dogz\\${breed}.dog`:`\\Resource\\Catz\\${breed}.cat`,source=nativeSavedPetWorldSource({primary:breed,companion:housemate?.breed??null}),now=()=>ADOPTED_SECONDS*1000;
 const buildPet=async({world,heap,shell})=>{
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);
  // Only the sex draw is answered; the trick memory before it keeps its own draws.
  const chosen=Object.assign(Object.create(world),{petStartupChance:()=>sex==='female',initializePetStartupTrickMemory:pet=>createNativePetNewInfo(pet,world).trickMemory()});
  world.initializePetStartupPetzInfo=(pet,mode)=>createNativePetNewInfo(pet,chosen).initialize(mode);
  for(const n of['AdoptionPetInsertion','AdoptionAdoptNow','PetSaveCoordinator','PetPicture','SurfaceDibExport','PetRegistryIdentity'])world['getNative'+n+'StackBytes']=(...a)=>new Uint8Array(a.at(-1)).fill(0xa5);
  world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);world.getNativeRuntimeMemory=()=>heap;
  // Production's other automatic-stack providers (each takes its size last), as the startup Mice install them.
  const application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8');
  for(const n of new Set([...[...application.matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1))),...[...application.matchAll(/getNative(\w+)StackBytes[=:]/g)].map(m=>m[1])]))world[`getNative${n}StackBytes`]??=(...a)=>new Uint8Array(a.at(-1)).fill(0xa5);
  // The drawing globals the saved-pet world sets after its admission; Adopt Now draws the pet's picture.
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);installNativeWorldFrameScratch(world);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);
  // The naming dialog is answered at its yield below; its fonts (40e6f0) are presentation only.
  world.nativeAdoptionDialogGdi??={createFonts:()=>({}),destroyFonts:()=>{}};
  for(const n of['global6597e4','global6597f0','global6597f4'])world[n]??=null;
  const owner=heap.registerStaticStorage(new Uint8Array(256));world.global658e10=heap.bytes(owner,0,64);world.global659104=heap.bytes(owner,64,64);world.global659424=heap.bytes(owner,128,128);
  const adoption=world.global66aacc,catalog=nativeLoadInfoRows(world.global66a598);
  const catalogPath=nativePigsBunniesFilePath('C:\\Petz'+definitionPath,pigsBunnies).slice(7),index=catalog.findIndex(row=>String.fromCharCode(...row.field202.subarray(0,row.field202.indexOf(0)))===catalogPath);assert.ok(index>=0,catalogPath);
  // Outside screen saver mode (Shell +2b), where a pet's ID would start at 4000 (InitAlpo) and the Case's pet
  // commands take 3000..3999 only. The new pet then waits to walk in through the Door (+3e0c, pet bootstrap);
  // that entrance is not run here, so the byte Adopt Now tests is cleared as the entrance state clears it.
  shell.field274=0;shell.flag2b=0;adoption.execution.field3d04=0;
  if(bunnyCoats)world.nativeBunnyLooks=nativeBunnyLooksFor(source.primary);
  if(lnzSeed!==null){let first=true;world.loadPetLnzMember=(_pet,lnz,path,reference,seed)=>{createNativeLnzLoading(world).load(lnz,path,reference,first?lnzSeed:seed);first=false;};}
  const previousIds=world.nativeInactiveRoomIds;
  if(reservedPetIds.length)world.nativeInactiveRoomIds=new Set([...(previousIds??[]),...reservedPetIds]);
  try{assert.equal(createNativeAdoptionPetInsertion(world).insert(adoption,3000+index,1,1),true);}
  finally{
   if(lnzSeed!==null)delete world.loadPetLnzMember;
   if(reservedPetIds.length){if(previousIds===undefined)delete world.nativeInactiveRoomIds;else world.nativeInactiveRoomIds=previousIds;}
  }
  const pet=adoption.execution.field3ce4.fieldc;pet.execution.flag3e0c=0;
  let bytes=null;
  const task=createNativeAdoptionAdoptNow(world).adopt(adoption);
  world.setNativeAdoptionArea4ceb10=()=>{};world.countNativeAdoptedPets47a460=()=>{};
  for(let step=task.next();!step.done;){
   // Dialog 0xa3 gets the pet's name; its owner box keeps what the dialog offers, Shell +240 (string 0x1c02 in a new
   // home, native-saved-pet-world-fixture.js), which its OK (40ea70) accepts as a name, as a player who types no other.
   if(step.value.kind==='dialog'){if(step.value.id===0xa3)world.global658e10.set(text(null,name));step=task.next(1);continue;}
   assert.equal(step.value.kind,'write');assert.equal(step.value.name,name);bytes=step.value.bytes;step=task.next(true);
  }
  assert.ok(bytes,'Adopt Now writes the new pet');
  const info=pet.execution.field4b64,set=(index,value)=>{const trait=nativePetzInfoTraits(info.field9b0.field0)[index];createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,value);};
  for(const[index,value]of Object.entries(traits))set(Number(index),value);
  if(age!==null){set(8,age);createNativePetLnzGeometry(pet,world).reload();pet.execution.field3e44=age;}
  // A pet of 50 or more that grew up in a home without neglect has its Happy Pet Certificate. PetSprite::RunUpdate's
  // award branch (4d2eaa..4d2f12, native-pet-update.js) sets PetzInfo +5bc80 on the pet's first update outside the
  // Adoption Center when it has not earned it, brain +134 (neglect) is at most 10, +160 (growth) at least 50 and its
  // owner text is not the static empty text. This pet does not leave the Adoption Center here, so the byte is written as
  // that branch writes it, under the branch's conditions read through its own reader. certificate: false leaves it
  // unearned, as for a pet that grew up while put away: that pet earns the award on its first update outside.
  const brain=offset=>getNativePetUpdateBrainValue(pet,info.field9b0,offset,world);
  if(certificate&&!(info.flag5bc80&255)&&brain(0x134)<=10&&brain(0x160)>=50&&createNativePetIdentityInfo(world).getText(info.field5bbb8)!==NATIVE_EMPTY_IDENTITY_TEXT)info.flag5bc80=1;
  const row=world.getNativePetRegistry().descriptorRows().at(-1);
  const save=createNativePetSaveCoordinator(world).save(row,info,1),write=save.next();assert.equal(write.value.kind,'write');bytes=write.value.bytes;assert.equal(save.next(true).done,true);
  return bytes;
 };
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const companion=housemate?{name:housemate.name,bytes:housemate.bytes.slice(),definitionPath:housemate.definitionPath,stat:housemate.stat}:null;
 const bytes=await runNativeSavedPetWorldFixture({source,buildPet,definitionPath,companion,audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),familyMode:2,pigsBunnies});
 return{name,breed,definitionPath,bytes,pigsBunnies,stat:{mtime:ADOPTED_SECONDS,ctime:ADOPTED_SECONDS}};
}
// The test pets by role (tests/petz/test-pets.js, where they are named). Every test that needs a pet builds one of
// these (or a role's spec with other choices) through the adoption above; personality, look, ID and GUID are the new
// pet's own, and it has no relationships or event history yet.
export const BUILT_PETS=TEST_PETS;
// For a test that only parses a save: the bytes of the test pet of that role (a copy), or null where no pet can be
// built (nativeBuiltPetAvailable); the test then skips with BUILT_PET_REQUIRED.
export const BUILT_PET_REQUIRED='Imported originals and project Python required';
export const builtPetBytes=async role=>{assert.ok(BUILT_PETS[role],'a test pet role: '+role);return nativeBuiltPetAvailable()?(await buildNativePet(BUILT_PETS[role])).bytes.slice():null;};
const built=new Map();
// One adoption per spec (and housemate) in a test process; callers receive the same pet.
export function buildNativePet(spec,housemate=null){const key=JSON.stringify([spec,housemate?.name??null]);if(!built.has(key))built.set(key,adopt(spec,housemate));return built.get(key);}
