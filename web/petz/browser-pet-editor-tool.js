import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows,nativeLoadInfoStorage,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativePigsBunniesSkip} from './native-pigs-bunnies.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';
import {nativeAnsiText} from './native-ansi-text.js';

// Tools > Editor (port addition): a new pet of a chosen breed, sex and age for the editor, made by the game's own
// code and given to the editor as the bytes its save would hold. The pet never joins the player's pets: no roster
// row, no Case slot, no file in the Adopted Petz folder: the editor cannot write a pet back into the game, and a
// template that joined the player's pets would leave an unedited pet behind (docs petz/interface/pet-editor.md).
// Each step is the original's:
// 1. The Adoption Center's insertion 4ddfe0 (native-adoption-pet-insertion.js), without the Adoption Center: the breed's
//    catalog row (66a598) cloned into an automatic LoadInfo, a free pet ID (GetUniqueID from 3000), a new GUID
//    (46cfa0), the breed loaded (DownloadInfo::Load 463600) and initialised (Init +468 with the LoadInfo, without the
//    entrance through the Door, as the screen saver's load 4f2f93 does) with the mark +39a8 0x200, which keeps the
//    game from picturing, synchronising or saving the pet (57f840, 57f770, 4d0220). The Door's timer and the breed
//    folder watchers belong to Pick A Pet and are left alone.
// 2. Sex and age as Tools > Breed writes them (browser-breed-tool.js settle): the sex byte +5bbb0 and the ancestry's
//    +31, the age trait through its setter (Trait +10) with the geometry reload, and +3e44.
// 3. The picture Adopt Now takes (+474 0xf3) and the bytes of the save coordinator 4d9d20, with the mark cleared as
//    Adopt Now clears it before its save. The coordinator's write intent is answered without writing anything.
// 4. The mark set again, the pet leaves as an Adoption Center pet that was not adopted does (Pet +6c(1) and the scene
//    changes 4ce070). Writes the scene changes ask for are answered without writing: the marked pet asks for none,
//    and the game was saved just before the editor opened.
// The tool draws no random numbers of its own; Init draws the new pet's own (sex, personality, look), as for any pet
// that is loaded, so the game's random stream moves on by them.
const nil=x=>x===null||x===0||x===undefined;
const refuse=(code,args={})=>{throw Object.assign(Error('Editor: '+code),{petEditorCode:code,petEditorArgs:args});};
// The kind of a catalog or roster row: +310 is the species, +314 bit 3 marks the pig and the bunny.
export const browserPetEditorKind=row=>(row.field314>>>3)&1?(row.field310===0?'bunny':'pig'):(row.field310===0?'cat':'dog');
const text=bytes=>{const end=bytes.indexOf(0);return nativeAnsiText(end<0?bytes:bytes.subarray(0,end));};
// drive: the game's pet storage, as Tools > Breed gets it (browser-native-application.js cheatDrive).
export function createBrowserPetEditorTool(world,{drive=null}={}){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`The Editor tool requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`The Editor tool requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 // Init +468 as the insertion dispatches it.
 function initialize(pet,descriptor){
  const table=pet.execution.field0,run=()=>world.invokeNativeAdoptionInsertionVirtual!==undefined
   ?call('invokeNativeAdoptionInsertionVirtual',pet,table,0x468,descriptor,1)
   :known(table)?call('initializeNativeBreedNormal',pet,descriptor,1):call('invokeUnknownNativeAdoptionInsertionVirtual',pet,table,0x468,descriptor,1);
  if(world.nativeBunnyLooks?.withAdoption)world.nativeBunnyLooks.withAdoption(run);else run();
 }
 // The picture +474(0xf3) as Adopt Now takes it (native-adoption-adopt-now.js petVirtual).
 function picture(pet){
  const table=pet.execution.field0;
  if(world.invokeNativeAdoptNowVirtual!==undefined)return call('invokeNativeAdoptNowVirtual',pet,table,0x474,0xf3);
  if(!isNativeBreedVtable(table))return call('invokeUnknownNativeAdoptNowVirtual',pet,table,0x474,0xf3);
  return createNativePetPicture(world).capture(pet);
 }
 // The breeds Pick A Pet offers (native-adoption-pet-menu.js): every catalog row but the pig and the bunny while their
 // switch is off, and none the player switched off in Local Files. {index, name, kind}; index is the catalog row.
 function breeds(){
  const rows=world.global66a598,count=(world.global66a59c|0)-nativePigsBunniesSkip(world,world.getShlGlobals().field278),list=[];
  if(nil(rows)||count<=0)return list;
  const table=nativeLoadInfoRows(rows),off=world.nativeContentSwitch;
  for(let index=0;index<count;index++){
   if(off?.breedOff(index))continue;
   const row=table[index];list.push({index,name:text(row.field330)||text(row.field102),kind:browserPetEditorKind(row)});
  }
  return list;
 }
 // Writes the scene changes ask for are answered as written, and nothing is written (step 4 above).
 function* quiet(task){let step=task.next();while(!step.done){const intent=step.value;step=task.next(intent?.kind==='write'?true:yield intent);}return step.value;}
 async function leave(pet){
  pet.execution.field39a8|=0x200;
  createNativeActorRemoval(world).invoke(pet,pet.execution.field0,0x6c,1);
  await drive(quiet(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(world.global66a810)));
 }
 // {name, bytes}: the new pet's name (the breed's own, as Pick A Pet's pets have) and its saved bytes.
 async function make({breed,sex,age}){
  if(typeof drive!=='function')refuse('storage');
  const offered=breeds().find(row=>row.index===breed);if(!offered)refuse('breed');
  const rows=world.global66a598,heap=nativeRuntimeMemoryFor(rows);
  const raw=heap.registerStackStorage(new Uint8Array(0x430)),descriptor=nativeLoadInfoStorage(heap.bytes(raw,0,0x430));
  let pet=null;
  try{
   createNativeBreedLoadInfo(world).construct(descriptor,-1,null);
   copyNativeLoadInfoBytes(descriptor,nativeLoadInfoRows(rows)[breed],0x430);
   descriptor.field0=world.getUniqueNativeAdoptionPetId===undefined?createNativeAlpoIdAllocation(null,world).getUniqueId(3000):call('getUniqueNativeAdoptionPetId',3000);
   if(world.initializeNativeSavedGuid46cfa0===undefined)createNativeSavedGuid(world).initialize(heap.bytes(raw,0x320,16));else call('initializeNativeSavedGuid46cfa0',heap.bytes(raw,0x320,16));
   const loaded=world.loadNativeAdoptionInsertionPet===undefined?createNativeDownloadLoading(world,heap).load(0,descriptor.field202,descriptor.field308):call('loadNativeAdoptionInsertionPet',0,descriptor.field202,descriptor.field308);
   pet=nil(loaded)?null:known(loaded.execution?.field0)?loaded:call('castNativeAdoptionInsertionPet',loaded);
   if(nil(pet))refuse('breed');
   initialize(pet,descriptor);
   pet.execution.field39a8|=0x200;
  }catch(error){
   if(!nil(pet)&&!Number.isInteger(error?.nativeCode))await leave(pet);
   throw error;
  }finally{heap.releaseStackStorage(raw);}
  try{
   const info=pet.execution.field4b64;
   info.flag5bbb0=sex==='female'?1:0;info.field5bbb4.flag31=info.flag5bbb0;
   const trait=nativePetzInfoTraits(info.field9b0.field0)[8];createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,age);createNativePetLnzGeometry(pet,world).reload();pet.execution.field3e44=age;
   picture(pet);
   pet.execution.field39a8&=~0x200;
   const own=nativeLoadInfoStorage(nativeRuntimeMemoryFor(pet).bytes(pet,0x3694,0x430)),save=createNativePetSaveCoordinator(world).save(own,info,1);
   let bytes=null,step=save.next();
   while(!step.done){const intent=step.value;if(intent.kind==='write'){bytes=intent.bytes;step=save.next(true);}else step=save.next(2);}
   if(step.value!==true||!bytes)refuse('save');
   return{name:text(own.field2),bytes};
  }finally{await leave(pet);}
 }
 return Object.freeze({breeds,make});
}

// Tools > Editor: what the editor's preview reads of a breed (editor/preview-model.js), from the resource packets the
// game loads its pets from (payload.breeds, native-texture-resources.js createNativeStartupResourcesFromPayload): the
// species skeleton, animation and master definition, the breed module's bytes and the coat textures by name. Each
// answer is a copy made by LoadResource, never the game's own bytes; nothing is loaded, run or written.
// breeds: the game's breed providers ({provider}), registry: the module registry they are registered in.
// - breeds(): [{id, name, species, container}], one row per provider (shipped breeds, the pig and the bunny, a
//   player's breed files), name the file name without its ending.
// - read(id, {module, resources}): {breed, module, resources: [{type, name, bytes}]}, module the breed module's bytes
//   when asked, bytes one entry per module of the provider (the breed module, the species library, Petz 5 Rez.dll),
//   null where that module has no such resource; null for an id the game does not hold.
export function createBrowserPetEditorPreview({breeds,registry}){
 if(!Array.isArray(breeds)||typeof registry?.hostServices?.findResource!=='function')throw TypeError('The Editor preview requires the game\'s breeds and its resources.');
 const host=registry.hostServices,stem=container=>container.slice(container.lastIndexOf('/')+1).replace(/\.[^.]*$/,'');
 const row=provider=>({id:provider.breedId,name:stem(provider.modules[0].container),species:provider.species,container:provider.modules[0].container});
 function copy(module,type,name){
  const resource=host.findResource(module,name,type);if(!resource)return null;
  const handle=host.loadResource(module,resource);
  try{return host.lockResource(handle);}finally{host.freeResource(handle);}
 }
 function read(id,{module=false,resources=[]}={}){
  const provider=breeds.find(entry=>entry.provider.breedId===id)?.provider;if(!provider)return null;
  return{breed:row(provider),module:module?provider.breedModuleBytes.slice():null,
   resources:resources.map(({type,name})=>({type,name,bytes:provider.modules.map(handle=>copy(handle,type,name))}))};
 }
 return Object.freeze({breeds:()=>breeds.map(entry=>row(entry.provider)),read});
}
