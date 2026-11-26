import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS,BUILT_PET_REQUIRED,buildNativePet,nativeBuiltPetAvailable} from './native-built-pet-fixture.js';
import {LEGACY_NAMES} from './test-pets.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createNativeApplicationInitialization} from '../../web/petz/native-application-initialization.js';
import {initializeNativeDirectoryWatcherGlobals} from '../../web/petz/native-directory-watchers.js';
import {createNativeModuleLoading} from '../../web/petz/native-module-loading.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeImportAnyPetz,initializeNativeImportAnyPetzGlobals,NATIVE_IMPORT_PETZ_DIALOGS} from '../../web/petz/native-import-any-petz.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
// File > Import From on the production-shaped saved-pet world: the real Case,
// roster, catalog, file system, ImportAnyPetz 4c4ed0 with 4da600/4da2e0, the
// arms 404c05/404b4b and their DirSpyTask::UpdateAdoptedPets 41c510 rescan.
// Petz 3 imports a Petz 4 cat (0xacb0002, same format as Petz 3): the test doe (a Bunny), adopted through the port with
// the pigs and bunnies switch off, so her file names Petz 4's \Resource\Catz\Bunny.cat, and written in Petz 4's form by
// the port's Petz 4 writer (savedPetForPetz4); the test boar made the same way is a Petz 4 pig. Petz II imports a
// synthetic 0x4d3 file named by the roles of tests/petz/test-pets.js LEGACY_NAMES.
const name=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const ROOT='C:\\Petz5';
function syntheticLegacy(petName,id=3010){const b=new Uint8Array(0x84e4),d=new DataView(b.buffer),write=(o,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),o);d.setInt16(0,id,true);write(2,petName);write(0x102,'Calico');d.setInt32(0x310,0,true);d.setInt32(0x318,0x4d3,true);d.setInt32(0x324,12,true);d.setInt32(0x344,90,true);for(const o of[0x7c98,0x7c9c,0x7ca0,0x7ca4,0x7ca8,0x7cac,0x7cd0,0x7cd4,0x7cd8])d.setInt32(0x320+o,50,true);d.setUint16(0x31e,b.subarray(0x320).reduce((a,v)=>(a+v)&65535,0),true);d.setUint16(0x31c,b.subarray(0,0x320).reduce((a,v)=>(a+v)&65535,0),true);return b;}
function prepare(world,heap,shell,filesystem,notices){
 for(const n of['PetPicture','SurfaceDibExport','PetRegistryRefresh','PetSaveCoordinator','PetSavePreparation','PetHistorySnapshot','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting'])world['getNative'+n+'StackBytes']=size=>new Uint8Array(size).fill(0xa5);
 world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 Object.defineProperty(world,'global6587fc',{configurable:true,get:()=>world.global6587c0.field3c,set:v=>{world.global6587c0.field3c=v;}});initializeNativeDirectoryWatcherGlobals(world,heap);
 for(const key of['createDirectoryA','fopen','fclose','fread','statNativeFileMode','deleteFileA','moveFileA','getdrive','chdrive','getDriveTypeA'])world[key]=filesystem.hostServices[key];
 world.resolveNativeShellPath479330=(path,out)=>createNativeModuleLoading(world).resolve(path,out);world.getForegroundWindow=()=>shell.field540;world.postMessageA=(...a)=>{notices.push(a);return 1;};
 world.getNativeRuntimeMemory??=()=>heap;world.getLastError=filesystem.hostServices.getLastError;world.setLastError=filesystem.hostServices.setLastError;if(world.global6444a8===undefined)initializeNativeErrorMessageGlobals(world,heap);world.getNativeAdoptedFileMoveStackBytes??=n=>new Uint8Array(n);world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;world.isWindowVisible??=()=>1;world.getNativeSmartMessageBoxStackBytes??=(_,n)=>new Uint8Array(n);world.getNativeErrorMessageStackBytes??=n=>new Uint8Array(n);world.global659424??=heap.registerStaticStorage(new Uint8Array(0x100)); /*the adoption dialogs' owner buffer*/initializeNativeImportAnyPetzGlobals(world);if(!filesystem.directoryExists(ROOT+'\\Uploads'))assert.equal(filesystem.createDirectory(ROOT+'\\Uploads'),1);
}
// The menu arm's task: dialogs and pickers scripted by answer(intent); file steps and saves commit to
// the fixture file system. A pet in the scene stops at "Put Petz Away", so its first check (GetHostSize)
// sees an empty scene (all pets put away); the platform stand-ins are restored afterwards.
async function runArm(world,filesystem,command,answer,writes){
 const log=[],saved={};
 const scene=world.global66a820,swaps={createDialogParamA:(m,id,parent,proc,param)=>{log.push(['create',id,proc,param]);return{dialog:id};},showWindow:()=>1,updateWindow:()=>1,destroyWindow:h=>{log.push(['destroy',h.dialog]);return 1;},peekMessageA:(raw,h,min,max,remove)=>{log.push(['peek',min,max,remove]);return 1;},resetNativeAlpoInputCursor:(c,f,clear)=>log.push(['cursor',f,clear]),
  copyNativePetFileTask:function*(source,target,fail){return yield {kind:'file-copy',source:name(source),target:name(target),failIfExists:fail};},writeNativePetFileTask:function*(path,bytes){return yield {kind:'file-write',path:name(path),bytes:bytes.slice()};}};
 for(const [k,v] of Object.entries(swaps)){saved[k]=Object.getOwnPropertyDescriptor(world,k);world[k]=v;}
 const task=createNativeImportAnyPetz(world).command(command);
 try{
  // global66a820 is an accessor: the stand-in answers only the scene check, which runs before the first intent.
  world.global66a820={field114:0};let step;try{step=task.next();}finally{world.global66a820=scene;}
  while(!step.done){const intent=step.value;let value;
   if(intent.kind==='file-copy'){const bytes=filesystem.fileBytes(intent.source);if(intent.failIfExists&&filesystem.fileExists(intent.target)){filesystem.setLastError(0x50);value=0;}else{const now=world.nextUnixTime(null);filesystem.mountFile({path:intent.target,bytes,stat:{mtime:now,ctime:now}});log.push(['copy',intent.target,bytes.slice()]);value=1;}}
   else if(intent.kind==='file-write'){const now=world.nextUnixTime(null);filesystem.mountFile({path:intent.path,bytes:intent.bytes,stat:{mtime:now,ctime:now}});log.push(['written',intent.path,intent.bytes]);value=1;}
   else if(intent.kind==='write'){writes.push({name:intent.name,bytes:intent.bytes.slice()});const now=world.nextUnixTime(null);filesystem.mountFile({path:ROOT+intent.relativePath,bytes:intent.bytes,stat:{mtime:now,ctime:now}});value=true;}
   else value=answer(intent,log);
   step=task.next(value);}
  return{result:step.value,log};
 }finally{for(const [k,d] of Object.entries(saved)){if(d)Object.defineProperty(world,k,d);else delete world[k];}}
}
function compare(world,a,b){for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c]]){const x=createNativePetSaveOutput(),y=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](world.getNativeRuntimeMemory().readPointer(a,offset),x);createNativePetSaveWriting(world)[method](world.getNativeRuntimeMemory().readPointer(b,offset),y);assert.deepEqual(y.copyBytes(),x.copyBytes(),method);}}

test('Import From > Petz 3... imports a Petz 4 cat beside its own saved copy under her name with 1, refuses a dog whose breed is missing, and the rescan publishes and saves it',async context=>{
 if(!nativeBuiltPetAvailable()){context.skip(BUILT_PET_REQUIRED);return;}
 // The bunny keeps the ID she was saved with, 3000, the first ID, which a cat adopted into an empty home also gets. The
 // room's cat is a home's second pet (adopted beside a first built cat), so the two IDs differ as in a player's home.
 const cat=await buildNativePet(BUILT_PETS.maleCat,await buildNativePet(BUILT_PETS.femaleCat));
 const doe=await buildNativePet({...BUILT_PETS.doe,pigsBunnies:false}),boar=await buildNativePet({...BUILT_PETS.boar,pigsBunnies:false});
 const BUNNY=doe.name,COPY=BUNNY+'1',PIG=boar.name,bunny=savedPetForPetz4(doe.bytes).bytes,pig=savedPetForPetz4(boar.bytes).bytes,writes=[],notices=[],textures=[];let checked=false;
 try{await runSavedPetWorldOriginal(true,context,{primaryPet:cat,tickCount:10,companionName:BUNNY,companionBreed:'Bunny',companionDefinitionPath:'\\Resource\\Catz\\Bunny.cat',companionSavedBytes:bunny,companionSavedStat:{mtime:1000,ctime:1000},missingTextures:textures,createWindowHandle:({world})=>{world.loadNativeShellMenuBitmap4d6bf0=()=>null;return{};} /*the fixture's menu-bitmap GDI platform serves only its startup icons; the Case icons (here the Bunny companion's) are not under test*/,beforeCompanionAdmission:async({world,heap,shell,petRegistry,filesystem})=>{
  prepare(world,heap,shell,filesystem,notices);
  const startup=createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world));let step=startup.next();while(!step.done){writes.push({name:step.value.name,bytes:step.value.bytes.slice()});step=startup.next(true);}
  filesystem.mountFile({path:`${ROOT}\\Uploads\\${BUNNY}.pet`,bytes:bunny,stat:{mtime:900,ctime:900}});filesystem.mountFile({path:`${ROOT}\\Uploads\\${PIG}.pet`,bytes:pig,stat:{mtime:900,ctime:900}});
  // A pet in the real scene: "Put Petz Away" (0x1bfb, title 0x1bcc, MB_ICONEXCLAMATION), nothing imported.
  {const task=createNativeImportAnyPetz(world).importTask(3,0),seen=[];let s=task.next();while(!s.done){seen.push(s.value);s=task.next(1);}assert.equal(s.value,0);assert.deepEqual(seen.map(i=>[i.kind,name(i.title),i.flags]),[['message-box','Put Petz Away',0x30]]);}
  const owner=s=>s.kind==='dialog'&&s.id===0xbd?0:undefined,before=world.global66aa04,frames=heap.stackDiagnostics().frames;
  // The pig has no catalog breed here: 4da600 answers 5, message 0x1c06 names the chosen file.
  const missing=await runArm(world,filesystem,0x4e47,(i)=>owner(i)??(i.kind==='dialog'?2:i.kind==='open-file'?`${ROOT}\\Uploads\\${PIG}.pet`:(assert.equal(i.kind,'message-box'),assert.equal(name(i.message),`You cannot import the file '${ROOT}\\Uploads\\${PIG}.pet' because you do not have the breed file (.CAT or .DOG file) that matches this Petz. Either one of the breed files that comes with Petz 5 has been deleted (you can fix this by re-installing), or this Petz file was adopted from a modified breed file that was not created by Studio Mythos.`),assert.equal(i.flags,0x30),1)),writes);
  assert.equal(missing.result,1);assert.equal(world.global66aa04,before);assert.deepEqual(missing.log,[]);
  // The bunny: dialog 192 with the record (name, Catz), CopyFileA fails on the companion's file of her name (0x50), the
  // file of her name with 1 is copied exactly.
  const imported=await runArm(world,filesystem,0x4e47,(i)=>{const o=owner(i);if(o!==undefined)return o;if(i.kind==='open-file')return `${ROOT}\\Uploads\\${BUNNY}.pet`;assert.equal(i.kind,'dialog');if(i.id===0xa8)return 2;assert.equal(i.id,0xc0);assert.equal(i.procedure,NATIVE_IMPORT_PETZ_DIALOGS.petz3);assert.equal(name(heap.readPointer(i.param,0)),BUNNY);assert.equal(i.param[4],0);return 1;},writes);
  assert.equal(imported.result,1);assert.equal(heap.stackDiagnostics().frames,frames);
  assert.deepEqual(imported.log.map(e=>e.slice(0,2)),[['copy',`${ROOT}\\Adopted Petz\\${COPY}.pet`],['create',0xb2],['peek',0x862],['cursor',0],['destroy',0xb2]]);assert.deepEqual(imported.log[2],['peek',0x862,0x862,1]);assert.deepEqual(imported.log[3],['cursor',0,1]);
  assert.deepEqual(imported.log[0][2],bunny);assert.equal(imported.log[1][3],1);
  assert.equal(world.global66aa04,before+1);
  const rows=petRegistry.descriptorRows(),index=rows.findIndex(r=>name(r.field2)===COPY),row=rows[index],companion=rows.findIndex(r=>name(r.field2)===BUNNY);assert.ok(index>=0&&companion>=0);
  assert.equal(row.field310,0);assert.equal(name(row.field102),'Bunny');assert.equal(row.field318,0xacb0002); //the row keeps its loaded version; SaveAll writes 0xacb0003
  assert.notEqual(row.field0,rows[companion].field0);assert.notDeepEqual(Array.from(row.field320),Array.from(rows[companion].field320));
  const info=petRegistry.infoRows()[index].fieldc;assert.equal(name(info.field5bbb4.field8),COPY);compare(world,petRegistry.infoRows()[companion].fieldc,info);
  assert.ok(writes.some(w=>w.name===COPY));assert.deepEqual(notices.at(-1).slice(1),[0x862,0x84a50000,1]); //the rescan's notice, which the arm's PeekMessageA removes
  // The saved copy reads back as a Petz 5 (0xacb0003) pet with the same genome and attitudes.
  const fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(`${ROOT}\\Adopted Petz\\${COPY}.pet`,0xa1,world.getNativePetSaveFileOpenProtection(),1);
  assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(new DataView(header.buffer,header.byteOffset).getInt32(0x318,true),0xacb0003);assert.equal(name(header.subarray(2)),COPY);compare(world,info,fresh);
  world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);checked=true;
  // The fixture then admits the Bunny companion, a special breed whose Case-icon and breed-frame platform it
  // does not provide; the import checks are complete, so the run stops here.
  throw Object.assign(Error('Import From checks complete'),{importChecksComplete:true});
 },afterLiveTicks:async()=>({commitNativeWrite:intent=>{writes.push({name:intent.name,bytes:intent.bytes.slice()});}})});}catch(error){if(!error?.importChecksComplete)throw error;}
 if(!context.skipped){assert.ok(checked);assert.deepEqual(textures,[]);} //a pet adopted in Petz 5 names only textures Petz 5 installs
});

test('Import From > Petz II... writes a synthetic 0x4d3 pet with the female mark and LoadInfo checksum, and the rescan converts it as a female',async context=>{
 // The companion is a Petz II cat already in Adopted Petz; the second Petz II cat is the one imported.
 const IMPORTED=LEGACY_NAMES.secondPetzII,initial=syntheticLegacy(LEGACY_NAMES.petzII),source=syntheticLegacy(IMPORTED,3011),writes=[],notices=[];let checked=false;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,companionName:LEGACY_NAMES.petzII,companionBreed:'Calico',companionDefinitionPath:'\\Resource\\Catz\\Calico.cat',companionSavedBytes:initial,companionSavedStat:{mtime:1000,ctime:1000},beforeCompanionAdmission:async({world,heap,shell,petRegistry,filesystem})=>{
  prepare(world,heap,shell,filesystem,notices);
  const startup=createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world));let step=startup.next();while(!step.done){writes.push({name:step.value.name,bytes:step.value.bytes.slice()});step=startup.next(true);}
  filesystem.mountFile({path:`${ROOT}\\Uploads\\${IMPORTED}.pet`,bytes:source,stat:{mtime:900,ctime:900}});
  const before=world.global66aa04,frames=heap.stackDiagnostics().frames;
  const run=await runArm(world,filesystem,0x4e46,i=>{if(i.kind==='dialog'&&i.id===0xbd)return 0;if(i.kind==='open-file')return `${ROOT}\\Uploads\\${IMPORTED}.pet`;assert.equal(i.kind,'dialog');if(i.id===0xa8)return 2;assert.equal(i.id,0xab);assert.equal(i.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(name(heap.readPointer(i.param,0)),IMPORTED);assert.equal(i.param[4],0);return 7;},writes);
  assert.equal(run.result,1);assert.equal(heap.stackDiagnostics().frames,frames);
  const expected=source.slice(),d=new DataView(expected.buffer);d.setUint32(0x314,d.getUint32(0x314,true)|0x800,true);d.setUint16(0x31c,0,true);d.setUint16(0x31c,expected.subarray(0,800).reduce((a,v)=>a+v,0)&65535,true);
  assert.deepEqual(run.log[0],['written',`${ROOT}\\Adopted Petz\\${IMPORTED}.pet`,expected]);
  assert.deepEqual(run.log.slice(1),[['create',0xb2,NATIVE_IMPORT_PETZ_DIALOGS.wait,1],['peek',0x862,0x862,1],['cursor',0,1],['destroy',0xb2]]);
  assert.equal(world.global66aa04,before+1);
  const rows=petRegistry.descriptorRows(),index=rows.findIndex(r=>name(r.field2)===IMPORTED),row=rows[index],info=petRegistry.infoRows()[index].fieldc;assert.ok(index>=0);
  assert.equal(row.field318,0xacb0003);assert.equal(row.field314&0xc00,0);assert.equal(info.flag5bbb0,1);assert.equal(info.field5bbb4.flag31,1);assert.equal(name(info.field5bbb4.field8),IMPORTED);
  assert.ok(writes.some(w=>w.name===IMPORTED));checked=true;
  // The companion's ordinary Case admission then asks its own Petz II sex (dialog 167).
  world.dialogBoxParamA=(module,id,window,procedure)=>{assert.equal(id,0xa7);assert.equal(procedure,NATIVE_IMPORT_CONFIRM_DIALOG);return 7;};
 },afterLiveTicks:async()=>({commitNativeWrite:intent=>{writes.push({name:intent.name,bytes:intent.bytes.slice()});}})});
 if(!context.skipped)assert.ok(checked);
});
