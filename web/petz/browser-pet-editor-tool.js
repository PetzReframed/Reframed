import {nativeRuntimeMemoryFor,nativeRuntimeOptionalOwner} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows,nativeLoadInfoStorage,createNativeBreedLoadInfo,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativePigsBunniesSkip,nativePigsBunniesFilePath} from './native-pigs-bunnies.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';
import {nativeAnsiText,nativeAnsiByte} from './native-ansi-text.js';
import {createNativeWorldAdmissionRealization} from './native-world-admission-realization.js';
import {createNativePetSaveDeserialization} from './native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from './native-pet-save-input.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from './native-pet-save-output.js';
import {createNativePetSaveBitmap} from './native-pet-save-bitmap.js';
import {createNativeAdoptedPetsDirectoryUpdate} from './native-adopted-pets-directory-update.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeAdoptionNameAllows} from './native-adoption-dialogs.js';
import {createNativePetzProfile} from './native-petz-profile.js';
import {inspectPetAppearance} from './pet-save.js';
import {NATIVE_ADOPTED_PET_NAME_MAX} from './native-pet-save-path.js';

// Tools > Editor (port addition): a new pet of a chosen breed, sex and age for the editor, made by the game's own
// code and given to the editor as the bytes its save would hold. The pet does not join the player's pets: no roster
// row, no Case slot, no file in the Adopted Petz folder. A template joins them only edited, by Put back into the game
// (adopt below); one that joined at once would leave an unedited pet behind (docs petz/interface/pet-editor.md).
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
export const browserPetEditorKind=row=>/\\horsez\\|\.horse$/i.test(text(row.field202))?'horse':(row.field314>>>3)&1?(row.field310===0?'bunny':'pig'):(row.field310===0?'cat':'dog');
const text=bytes=>{const end=bytes.indexOf(0);return nativeAnsiText(end<0?bytes:bytes.subarray(0,end));};
// A custom addition, replacement or pack can have the same name as a
// shipped breed. The provider identifies which file will actually load.
export function penBreedProviders(breeds,overrides,trialOverrides){
 return breeds.filter(({provider,custom,shipped})=>{
  const file=provider.modules[0].container;
  return (!custom||shipped)&&(!overrides?.has(file)||trialOverrides?.has(file));
 });
}
// drive: the game's pet storage, as Tools > Breed gets it (browser-native-application.js cheatDrive).
export function createBrowserPetEditorTool(world,{drive=null,penBreeds=()=>null}={}){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`The Editor tool requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`The Editor tool requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const freeId=()=>world.getUniqueNativeAdoptionPetId===undefined?createNativeAlpoIdAllocation(null,world).getUniqueId(3000):call('getUniqueNativeAdoptionPetId',3000);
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
 // A catalog index can change hands when a breed is mounted. Match the
 // actual path, never the label or an earlier pet_breeds result.
 function penPaths(){
  const available=penBreeds();
  if(!available)return null;
  return new Set(available.map(({provider})=>{
   const path='C:\\Petz\\Resource\\'+provider.modules[0].container.replaceAll('/','\\');
   return nativePigsBunniesFilePath(path,world.nativePigsBunniesPaths??world.nativePigsBunnies).slice(7).toLowerCase();
  }));
 }
 // Keep the original Pick A Pet indices and File Manager switches. Only the
 // verified temporary mount can supply a draft path for a single creation.
 function breeds(draftPath){
  const paths=penPaths();
  const rows=world.global66a598,count=(world.global66a59c|0)-nativePigsBunniesSkip(world,world.getShlGlobals().field278),list=[];
  if(nil(rows)||count<=0)return list;
  const table=nativeLoadInfoRows(rows),off=world.nativeContentSwitch;
  for(let index=0;index<count;index++){
   if(off?.breedOff(index))continue;
   const row=table[index];
   if(paths){
    const path=text(row.field202).toLowerCase();
    if(!paths.has(path)&&path!==draftPath?.toLowerCase())continue;
   }
   list.push({index,name:text(row.field330)||text(row.field102),kind:browserPetEditorKind(row)});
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
 async function make({breed,breedPath,sex,age}){
  if(typeof drive!=='function')refuse('storage');
  // Mounting a breed refreshes and sorts the catalog. Resolve its new row
  // by the module path and respect the same disabled breeds as Pick A Pet.
  const offered=breeds(breedPath).find(row=>breedPath===undefined?row.index===breed:
   text(nativeLoadInfoRows(world.global66a598)[row.index].field202).toLowerCase()===breedPath.toLowerCase());
  if(!offered)refuse('breed');
  const rows=world.global66a598,heap=nativeRuntimeMemoryFor(rows);
  const raw=heap.registerStackStorage(new Uint8Array(0x430)),descriptor=nativeLoadInfoStorage(heap.bytes(raw,0,0x430));
  let pet=null;
  try{
   createNativeBreedLoadInfo(world).construct(descriptor,-1,null);
   copyNativeLoadInfoBytes(descriptor,nativeLoadInfoRows(rows)[offered.index],0x430);
   descriptor.field0=freeId();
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

 // Put back into the game (the editor's write-back; docs petz/interface/pet-editor.md).
 // trial(bytes, belongs): the copy loaded once as the game loads a pet of the roster, before anything is written:
 // 1. The strict reader (inspectPetAppearance), then the game's pet-file reader 4d8150 into a new LoadInfo and PetzInfo
 //    (+4 cleared as 4d8eb0 leaves it after a read); belongs(LoadInfo) may refuse the file.
 // 2. The copy gets a roster row of its own for the time of the load, under a free pet ID (GetUniqueID from 3000) so
 //    that its pet never meets the pet it copies. Init takes a saved PetzInfo only from the roster: PetSprite 90c
 //    (57ea30) looks the pet's ID up among the roster's LoadInfo rows (57e3b0, virtual 8fc) and binds that row's
 //    PetzInfo; a pet whose ID no row has is a new pet, and 90c gives it a new PetzInfo (virtual 44c, 57e7d0). The row
 //    is appended as the folder import publishes one (41c510) and Adopt Now appends one (4de7a0).
 // 3. The pet is loaded as the screen saver's load of 4f2f93 loads a pet that stays in the Case
 //    (native-world-admission-realization.js loadUnsaved, as Tools > Breed's stand-ins are): DownloadInfo::Load, the
 //    row's PetzInfo bound, Init +468 with the edited definitions, the mark +39a8 0x200. Its picture is the one Adopt
 //    Now takes (+474 0xf3), written as the save writes a picture (45f830).
 // 4. The pet leaves as make's does; its deletion clears the copy's LnZ (the row still refers to the copy). Then the
 //    row is erased as the Petz Profile's Return erases one (40def0) and the copy destroyed.
 // Answers the bytes to write: the copy up to its picture marker, then the new picture (the picture lies outside both
 // checksums, so the rest is the player's copy). Refused: a copy a reader refuses, a breed that does not load, an Init
 // that fails ('load'); a pet expecting or keeping a newborn litter in its file ('family'), which the screen saver's
 // load leaves in the Case; a picture not written ('picture'). Init draws the loaded pet's own random numbers and its
 // LnZ loading reseeds the C runtime stream, as for any pet that is loaded.
 // The Test Pen keeps the same unsaved actor in the scene until close. Init already registered it.
 async function trial(bytes,belongs=null,interactive=false){
  if(typeof drive!=='function')refuse('storage');
  let at=0;try{at=inspectPetAppearance(bytes,{needs:'report'}).pictureOffset;}catch{refuse('load');} //saved needs outside 0 to 100 are the game's to load, as the editor opens them
  const heap=nativeRuntimeMemoryFor(world.global66a598),registry=world.getNativePetRegistry();
  let copy=null,row=-1,pet=null,file=null,failure=null,closing=null;
  async function retire(){
   // A pet that does not leave keeps its row and copy. It still refers to them.
   if(!nil(pet)&&nativeRuntimeOptionalOwner(heap,pet)){
    await leave(pet);
    if(nativeRuntimeOptionalOwner(heap,pet))refuse('load');
   }
   if(row>=0){
    // A live trial can outlast a roster change. Never erase a different pet's row.
    const rows=registry.infoRows();
    for(let i=0;i<world.global66aa14;i++)if(rows[i].fieldc===copy){createNativePetzProfile(world).erase(i);break;}
   }
   if(!nil(copy)&&nativeRuntimeOptionalOwner(heap,copy))createNativePetzInfoDestruction(world).invoke(copy,copy.field0,0,1);
  }
  const close=()=>closing??=retire();
  try{
   const raw=heap.registerStackStorage(new Uint8Array(0x430)),descriptor=nativeLoadInfoStorage(heap.bytes(raw,0,0x430));
   try{
    createNativeBreedLoadInfo(world).construct(descriptor);
    const storage=call('allocateNativePetConstruction',0x5bc88);if(nil(storage))refuse('load');
    nativeRuntimeMemoryFor(storage).bytes(storage).fill(0);copy=constructNativePetzInfo(storage,world);
    const reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
    if(!createNativePetSaveDeserialization(reader).read(createNativePetSaveInput(bytes),descriptor,copy,false,new Uint8Array(1),new Uint8Array(1)))refuse('load');
    const memory=nativeRuntimeMemoryFor(copy);memory.bytes(copy,4,1)[0]=0;
    if(!nil(copy.field5bb90)||copy.flag5bbb2||[0,1,2,3].some(slot=>!nil(memory.readPointer(copy,0x5bc10+slot*16))))refuse('family');
    belongs?.(descriptor);
    descriptor.field0=freeId();
    const index=world.global66aa04|0;
    try{
     copyNativeLoadInfoBytes(registry.appendDescriptor(),descriptor,0x430);
     const entry=registry.appendInfo();row=index;registry.assignInfo(entry,copy);
    }catch(error){
     if(row<0)world.global66aa04=index;
     else{createNativePetzProfile(world).erase(row);row=-1;}
     throw error;
    }
   }finally{heap.releaseStackStorage(raw);}
   pet=createNativeWorldAdmissionRealization(world).loadUnsaved(row);
   if(nil(pet))refuse('load');
   if(interactive)return{actor:pet,close};
   picture(pet);
   const owner=pet.execution.field4b64,output=createNativePetSaveOutput();
   if(!createNativePetSaveBitmap(Object.assign(Object.create(world),nativePetSaveOutputHostServices)).write(nativeRuntimeMemoryFor(owner).readPointer(owner,0x1404),output))refuse('picture');
   const shot=output.copyBytes();file=new Uint8Array(at+shot.length);file.set(bytes.subarray(0,at));file.set(shot,at);
  }catch(error){failure=error;}
  await close();
  if(failure){if(Number.isInteger(failure?.nativeCode))refuse('load');throw failure;} //a native error has unwound itself (the breed did not load, or Init failed)
  return file;
 }
 const count=()=>nil(world.global66aa00)?0:world.global66aa04|0;
 const fold=value=>value.replace(/[A-Z]/g,c=>c.toLowerCase()); //40e940's _strnicmp and 41c510's stricmp fold ASCII letters only
 // The roster row of the pet a file belongs to: the same pet ID, name and saved GUID (LoadInfo +0, +2, +320); -1 if none.
 function rosterIndex(descriptor){
  if(!count())return -1;
  const rows=nativeLoadInfoRows(world.global66aa00),name=text(descriptor.field2);
  for(let index=0;index<count();index++){
   const row=rows[index];
   if((row.field0&65535)===(descriptor.field0&65535)&&text(row.field2)===name&&Array.from({length:16},(_,i)=>i).every(i=>row.field320[i]===descriptor.field320[i]))return index;
  }
  return -1;
 }
 const namedIndex=name=>{if(!count())return -1;const rows=nativeLoadInfoRows(world.global66aa00),folded=fold(name);for(let index=0;index<count();index++)if(fold(text(rows[index].field2))===folded)return index;return -1;};
 const latin=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));};
 const adopted=name=>latin(world.getShlGlobals().field38)+'\\Adopted Petz\\'+name+'.pet'; //"%s\Adopted Petz\%s" of ImportAnyPetz
 function exists(path){
  const heap=nativeRuntimeMemoryFor(world.global66a598),raw=heap.registerStackStorage(new Uint8Array(path.length+1)),bytes=heap.bytes(raw);
  try{for(let i=0;i<path.length;i++)bytes[i]=path.charCodeAt(i);const file=call('fopen',bytes,'rb');if(nil(file))return false;call('fclose',file);return true;}
  finally{heap.releaseStackStorage(raw);}
 }
 // The name a template is put back under, checked as the Adoption Center's naming dialog checks the name it is given
 // (native-adoption-dialogs.js): 40e940 trims trailing spaces and refuses an empty name and one the roster has, compared
 // without case; the edit filter 40ea10 never lets \ / : * ? < > | " or & in, and a control character is not typed into
 // an edit box. The port also refuses a character the game's ANSI code page cannot hold exactly, and what the pet storage
 // cannot keep as "<name>.pet": a name outside the native save path, a device name, or a file of that name
 // already in Adopted Petz, which the write would replace. {text, native}: the name, and its ANSI bytes as the
 // game's paths hold them.
 const RESERVED=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
 function adoptionName(name){
  const given=typeof name==='string'?name.replace(/ +$/,''):'';
  if(!given)refuse('nameEmpty');
  const bytes=Uint8Array.from(given,c=>nativeAnsiByte(c.charCodeAt(0)));
  if(bytes.length!==given.length||nativeAnsiText(bytes)!==given||bytes.some(code=>code<0x20||!nativeAdoptionNameAllows(code)))refuse('nameCharacters');
  if(bytes.length>NATIVE_ADOPTED_PET_NAME_MAX)refuse('nameLong',{max:NATIVE_ADOPTED_PET_NAME_MAX});
  if(RESERVED.test(given))refuse('nameReserved');
  const native=String.fromCharCode(...bytes);
  if(namedIndex(given)>=0||exists(adopted(native)))refuse('nameTaken',{name:given});
  return{text:given,native};
 }
 const holdMonitor=()=>{const monitor=world.global6597e4;if(!nil(monitor)){monitor.flag14=1;call('resetEvent',monitor.field0);}};
 const freeMonitor=()=>{const monitor=world.global6597e4;if(!nil(monitor)){monitor.flag15=1;call('setEvent',monitor.field0);monitor.flag14=0;}};
 const rememberedOwner=()=>{const shell=world.getShlGlobals(),heap=nativeRuntimeMemoryFor(shell);return heap?heap.bytes(shell,0x240,0x100):shell.field240;};
 // A template's file joins the player's pets. ImportAnyPetz's steps after it writes a pet into Adopted Petz
 // (native-import-any-petz.js command), without its wait dialog and cursor jump: the pet-folder monitor 6597e4 held
 // (+14, ResetEvent), the file written (placed in this session's files, as Import From's are), UpdateAdoptedPets
 // 41c510 on "\Adopted Petz" (which names the pet after its file, publishes its roster row and saves the roster),
 // DlgGlobals +168 cleared, the monitor marked (+15, SetEvent, +14 = 0) and the 0x862 notice it posted removed. Then, on
 // the pet that joined, what Adopt Now writes into a pet it adopts (native-adoption-adopt-now.js): the owner the game
 // remembers (Shell +240) as its adopter (+5bbb8 and the ancestry's), the adoption time (ancestry +18) and +9bc from
 // QueryPerformanceCounter, and its save 4d9d20 with the monitor held. Without them an Adoption Center pet's birth and
 // adoption times are both 0, which the Petz Profile shows. Adopt Now's age 12 is not written: the template keeps the age
 // chosen for it.
 function* join(given,bytes){
  holdMonitor();
  const written=Number(yield* resolveNativeTaskResultTask(call(world.writeNativePetFileTask===undefined?'writeNativeFileA':'writeNativePetFileTask',adopted(given.native),bytes)))!==0;
  if(!written){const monitor=world.global6597e4;if(!nil(monitor)){call('setEvent',monitor.field0);monitor.flag14=0;}refuse('write');}
  yield* resolveNativeTaskResultTask(world.updateNativeAdoptedPets41c510===undefined?createNativeAdoptedPetsDirectoryUpdate(world).updateTask(world.global6597e4,'\\Adopted Petz'):call('updateNativeAdoptedPets41c510',world.global6597e4,'\\Adopted Petz'));
  call('getNativeApplicationGlobals').flag168=0;
  freeMonitor();
  const heap=nativeRuntimeMemoryFor(world.global66a598),message=heap.registerStackStorage(new Uint8Array(28));
  try{call('peekMessageA',message,world.getShlGlobals().field540,0x862,0x862,1);}finally{heap.releaseStackStorage(message);}
  const index=namedIndex(given.text);if(index<0)refuse('import');
  const info=nativeRuntimeMemoryFor(world.global66aa10).readPointer(world.global66aa10,index*16+12),identity=createNativePetIdentityInfo(world),adopter=rememberedOwner();
  if(nil(info.field5bbb8)){const raw=call('allocateNativePetConstruction',12);info.field5bbb8=nil(raw)?null:identity.constructText(raw);}
  identity.adoptText(info.field5bbb8,adopter,-1);identity.setAncestryAdopter(info.field5bbb4,adopter);
  info.field5bbb4.field18=call('nextUnixTime',null);
  const counter=heap.registerStackStorage(new Uint8Array(8));
  try{call('queryPerformanceCounter',counter);info.field9bc=new DataView(counter.buffer,counter.byteOffset,8).getInt32(0,true);}finally{heap.releaseStackStorage(counter);}
  holdMonitor();
  yield* createNativePetSaveCoordinator(world).save(nativeLoadInfoRows(world.global66aa00)[index],info,1);
  freeMonitor();
 }
 // adopt({name, bytes}): {name}, an edited template adopted under that name (A1): the name, the trial, the join.
 async function adopt({name,bytes}){
  if(typeof drive!=='function')refuse('storage');
  const given=adoptionName(name),file=await trial(bytes);
  await drive(join(given,file));
  return{name:given.text};
 }
 // replace({bytes}): {bytes}, for one of the player's pets (B1): the trial of a copy that is still the file of a pet the
 // roster holds ('gone' otherwise). The page writes the answer over the pet's file after the game's own save and close.
 async function replace({bytes}){
  if(typeof drive!=='function')refuse('storage');
  return{bytes:await trial(bytes,descriptor=>{if(rosterIndex(descriptor)<0)refuse('gone');})};
 }
 function openTrial(bytes,supplied=[]){
  return trial(bytes,descriptor=>{
   const paths=penPaths(),path=text(descriptor.field202).toLowerCase();
   if(paths&&!paths.has(path)&&!supplied.includes(path))throw Error('Open the matching breed in the editor and include it in the trial.');
  },true);
 }
 return Object.freeze({breeds,make,adopt,replace,openTrial});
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
export function createBrowserPetEditorPreview({breeds,registry,penBreeds=()=>null,localTexture=null}){
 const available=()=>penBreeds()??breeds;
 if(!Array.isArray(breeds)||typeof registry?.hostServices?.findResource!=='function')throw TypeError('The Editor preview requires the game\'s breeds and its resources.');
 const host=registry.hostServices,stem=container=>container.slice(container.lastIndexOf('/')+1).replace(/\.[^.]*$/,'');
 const row=provider=>({id:provider.breedId,name:stem(provider.modules[0].container),species:provider.species,container:provider.modules[0].container});
 function copy(module,type,name){
  const resource=host.findResource(module,name,type);if(!resource)return null;
  const handle=host.loadResource(module,resource);
  try{return host.lockResource(handle);}finally{host.freeResource(handle);}
 }
 function read(id,{module=false,resources=[]}={}){
  const provider=available().find(entry=>entry.provider.breedId===id)?.provider;if(!provider)return null;
  return{breed:row(provider),module:module?provider.breedModuleBytes.slice():null,
   resources:resources.map(({type,name})=>{
    const bytes=provider.modules.map(handle=>copy(handle,type,name));
    if(type==='BMP'&&typeof localTexture==='function'&&!bytes.some(Boolean)){
     const loose=localTexture(name);
     if(loose instanceof Uint8Array)return{type,name,bytes:[loose.slice()]};
    }
    return{type,name,bytes};
   })};
 }
 return Object.freeze({breeds:()=>available().map(entry=>row(entry.provider)),read});
}
