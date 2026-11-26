import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeApplicationInitialization} from '../../web/petz/native-application-initialization.js';
import {initializeNativeDirectoryWatcherGlobals} from '../../web/petz/native-directory-watchers.js';
import {createNativeModuleLoading} from '../../web/petz/native-module-loading.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeImportAnyPetz,initializeNativeImportAnyPetzGlobals} from '../../web/petz/native-import-any-petz.js';
import {NATIVE_IMPORT_LEGACY_DIALOGS,NATIVE_IMPORT_LEGACY_PALETTE_TABLES,nativeLegacyColorIndex} from '../../web/petz/native-import-legacy-petz.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {LEGACY_NAMES} from './test-pets.js';
// File > Import From > Catz 1.0... (0x4e45) on the production-shaped saved-pet
// world: ImportAnyPetz 4c4ed0 type 1, the Catz 1.0 importer 4c3790 with its
// colour reading, and the pet creation 4c5ea0 over the world's own breed module
// (the primary breed, which Ahunter.lnz names), roster and save. No original
// Catz 1.0 file was available: the .cat follows what the decompiled reader reads.
const name=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),bytesOf=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const ROOT='C:\\Petz5';
// The Catz 1.0 cats, named by the roles of tests/petz/test-pets.js LEGACY_NAMES: catz1 with saved colours (and the
// name typed for her duplicate), thirdCatz1, whose file spells her name with a ':' the game takes out (0x1bce), and
// secondCatz1, whose file has no colours.
const CAT=LEGACY_NAMES.catz1,RENAMED=CAT+'2',LEGAL=LEGACY_NAMES.thirdCatz1,ILLEGAL=LEGAL.slice(0,2)+':'+LEGAL.slice(2),PLAIN=LEGACY_NAMES.secondCatz1;
const catFile=(petName,colors=true)=>bytesOf(`[Catz]\r\npetName=${petName}\r\nAge1=2\r\nCat1=C:\\CATZ\\PTZFILES\\CAT\\RESOURCE\\AHUNTER.LNZ\r\n`+(colors?'saved Cat 256 color='+Array.from({length:67},(_,i)=>String(i===3?77:i)).join(' ')+'\r\nsaved Cat 256 eyelid color=15\r\n':''));
function prepare(world,heap,shell,filesystem,notices){
 for(const n of['PetPicture','SurfaceDibExport','PetRegistryRefresh','PetSaveCoordinator','PetSavePreparation','PetHistorySnapshot','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting'])world['getNative'+n+'StackBytes']=size=>new Uint8Array(size).fill(0xa5);
 world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 Object.defineProperty(world,'global6587fc',{configurable:true,get:()=>world.global6587c0.field3c,set:v=>{world.global6587c0.field3c=v;}});initializeNativeDirectoryWatcherGlobals(world,heap);
 for(const key of['createDirectoryA','fopen','fclose','fread','statNativeFileMode','deleteFileA','moveFileA','getdrive','chdrive','getDriveTypeA','getCurrentDirectoryA','setCurrentDirectoryA'])world[key]=filesystem.hostServices[key];
 world.resolveNativeShellPath479330=(path,out)=>createNativeModuleLoading(world).resolve(path,out);world.getForegroundWindow=()=>shell.field540;world.postMessageA=(...a)=>{notices.push(a);return 1;};
 world.getNativeRuntimeMemory??=()=>heap;world.getLastError=filesystem.hostServices.getLastError;world.setLastError=filesystem.hostServices.setLastError;if(world.global6444a8===undefined)initializeNativeErrorMessageGlobals(world,heap);world.getNativeAdoptedFileMoveStackBytes??=n=>new Uint8Array(n);world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;world.isWindowVisible??=()=>1;world.getNativeSmartMessageBoxStackBytes??=(_,n)=>new Uint8Array(n);world.getNativeErrorMessageStackBytes??=n=>new Uint8Array(n);world.global659424??=heap.registerStaticStorage(new Uint8Array(0x100));initializeNativeImportAnyPetzGlobals(world);if(!filesystem.directoryExists(ROOT+'\\Uploads'))assert.equal(filesystem.createDirectory(ROOT+'\\Uploads'),1);
}
// The arm's task over the live world: dialogs, pickers and message boxes answered by answer(intent); writes commit to the fixture file system.
async function runArm(world,filesystem,command,answer,writes){
 const log=[],saved={};
 const scene=world.global66a820,swaps={createDialogParamA:(m,id,parent,proc,param)=>{log.push(['create',id,proc,param]);return{dialog:id};},showWindow:(h,c)=>{log.push(['show',h?.dialog??h,c]);return 1;},updateWindow:()=>1,destroyWindow:h=>{log.push(['destroy',h.dialog]);return 1;},resetNativeAlpoInputCursor:(c,f,clear)=>log.push(['cursor',f,clear])};
 for(const [k,v] of Object.entries(swaps)){saved[k]=Object.getOwnPropertyDescriptor(world,k);world[k]=v;}
 const task=createNativeImportAnyPetz(world).command(command);
 try{
  world.global66a820={field114:0};let step;try{step=task.next();}finally{world.global66a820=scene;}
  while(!step.done){const intent=step.value;let value;
   if(intent.kind==='write'){writes.push({name:intent.name,bytes:intent.bytes.slice()});const now=world.nextUnixTime(null);filesystem.mountFile({path:ROOT+intent.relativePath,bytes:intent.bytes,stat:{mtime:now,ctime:now}});log.push(['write',intent.name]);value=true;}
   else value=answer(intent,log);
   step=task.next(value);}
  return{result:step.value,log};
 }finally{for(const [k,d] of Object.entries(saved)){if(d)Object.defineProperty(world,k,d);else delete world[k];}}
}
function compare(world,a,b){for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c]]){const x=createNativePetSaveOutput(),y=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](world.getNativeRuntimeMemory().readPointer(a,offset),x);createNativePetSaveWriting(world)[method](world.getNativeRuntimeMemory().readPointer(b,offset),y);assert.deepEqual(y.copyBytes(),x.copyBytes(),method);}}

test('Import From > Catz 1.0... creates a female B+W Shorthair from a .cat naming Ahunter.lnz with its colours, saves her, refuses her duplicate name until renamed, and legalizes a name',async context=>{
 const writes=[],notices=[];let checked=false;
 try{await runSavedPetWorldOriginal(true,context,{tickCount:10,beforeCompanionAdmission:async({world,heap,shell,petRegistry,filesystem})=>{
  prepare(world,heap,shell,filesystem,notices);
  const startup=createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world));let step=startup.next();while(!step.done){writes.push({name:step.value.name,bytes:step.value.bytes.slice()});step=startup.next(true);}
  for(const [file,petName] of [[CAT+'.cat',CAT],[LEGAL+'.cat',ILLEGAL],[PLAIN+'.cat',PLAIN]])filesystem.mountFile({path:ROOT+'\\Uploads\\'+file,bytes:catFile(petName,petName!==PLAIN),stat:{mtime:900,ctime:900}});
  const owner=i=>i.kind==='dialog'&&i.id===0xbd?0:undefined,before=world.global66aa04,frames=heap.stackDiagnostics().frames,boxes=[];
  const pick=(file,duplicate)=>(i,log)=>{const o=owner(i);if(o!==undefined)return o;if(i.kind==='open-file')return ROOT+'\\Uploads\\'+file;if(i.kind==='message-box'){boxes.push([name(i.title),name(i.message),i.flags]);return 1;}assert.equal(i.kind,'dialog');if(i.id===0xa8)return 2;if(i.id===0xaa){assert.equal(i.procedure,NATIVE_IMPORT_LEGACY_DIALOGS.duplicate);log.push(['duplicate',name(i.param)]);return duplicate(i.param);}assert.equal(i.id,0xab);assert.equal(i.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(i.param[4],0);log.push(['confirm',name(heap.readPointer(i.param,0))]);return 7;};
  // The cat: dialog 171 (Catz), the wait dialog 178 with her name (4c5d00), the breed module, the save and "Petz Imported".
  const first=await runArm(world,filesystem,0x4e45,pick(CAT+'.cat'),writes);
  assert.equal(first.result,1);assert.equal(heap.stackDiagnostics().frames,frames);assert.equal(world.global66aa04,before+1);assert.equal(world.global66a6a8,1);
  // Two writes: SaveAnAdoptedPet, then the deleted sprite's own save (PetSprite's destructor saves an independent pet).
  assert.deepEqual(first.log.map(e=>e[0]),['confirm','cursor','create','show','write','write','destroy','cursor']);assert.deepEqual(first.log[1],['cursor',-99,0]);assert.deepEqual(first.log[2].slice(0,3),['create',0xb2,NATIVE_IMPORT_LEGACY_DIALOGS.waitNamed]);assert.equal(name(first.log[2][3]),CAT);assert.deepEqual(first.log[7],['cursor',0,1]);
  assert.deepEqual(boxes,[['Petz Imported',`Your Catz named "${CAT}" has now been imported.  \n\nYou can play with ${CAT} by clicking on "Pick A Pet" in the Playpen.`,0]]);boxes.length=0;
  const rows=petRegistry.descriptorRows(),index=rows.findIndex(r=>name(r.field2)===CAT),row=rows[index];assert.ok(index>=0);
  assert.equal(row.field310,0);assert.equal(row.field314,1);assert.equal(row.field308,0);assert.equal(name(row.field102),'B+W Shorthair');assert.equal(name(row.field202),'\\Resource\\Catz\\B+W Shorthair.cat');assert.ok(row.field0>=3000&&row.field0<4000);
  const info=petRegistry.infoRows()[index].fieldc;assert.equal(info.flag5bbb0,1);assert.equal(info.flag5bbb2,0);assert.equal(name(info.field5bbb4.field8),CAT);assert.equal(name(info.field5bbb4.fieldc),'B+W Shorthair');assert.equal(info.field5bbb4.flag31,1);assert.deepEqual(Array.from(info.field5bbb4.field1c),Array.from(row.field320));
  assert.equal(nativePetzInfoTraits(info.field9b0.field0)[8].field4,14); //Age1 2 + GetJuvenileAge 12
  // Original: ImportPetzIColor's "do not apply" byte keeps LoadChangedColors from colouring the ballz, and +910(1) before the
  // save recaptures PetzInfo +9c0 from those ballz, so the imported colours (eyelid index and ball 3 here) are gone by the save.
  const colors=heap.bytes(info,0x9c0,0xa44),d=new DataView(colors.buffer,colors.byteOffset,0xa44);assert.equal(colors[0],1);assert.equal(colors[1],0);assert.notEqual(d.getInt32(4,true),nativeLegacyColorIndex(heap.bytes(world.global662cd8),NATIVE_IMPORT_LEGACY_PALETTE_TABLES.cat,15));assert.equal(colors[8+3],0);
  assert.ok(info.field5bbcc>=100000&&info.field5bbcc<=999999);assert.ok(writes.some(w=>w.name===CAT));assert.ok(filesystem.fileExists(`${ROOT}\\Adopted Petz\\${CAT}.pet`));
  // Her file reads back as a Petz 5 (0xacb0003) pet with the same genome and attitudes.
  const fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(`${ROOT}\\Adopted Petz\\${CAT}.pet`,0xa1,world.getNativePetSaveFileOpenProtection(),1);
  assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(new DataView(header.buffer,header.byteOffset).getInt32(0x318,true),0xacb0003);assert.equal(name(header.subarray(2)),CAT);compare(world,info,fresh);
  world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);
  // The cat again: dialog 170 names the taken name; Cancel (2) imports nothing, OK with her name and 2 typed imports her under it.
  const cancelled=await runArm(world,filesystem,0x4e45,pick(CAT+'.cat',()=>2),writes);
  assert.equal(cancelled.result,1);assert.equal(world.global66aa04,before+1);assert.deepEqual(cancelled.log,[['confirm',CAT],['duplicate',CAT]]);assert.deepEqual(boxes,[]);assert.equal(heap.stackDiagnostics().frames,frames);
  const renamed=await runArm(world,filesystem,0x4e45,pick(CAT+'.cat',param=>{param.set(ansi(RENAMED));return 1;}),writes);
  assert.equal(renamed.result,1);assert.equal(world.global66aa04,before+2);assert.deepEqual(renamed.log.map(e=>e[0]),['confirm','duplicate','cursor','create','show','write','write','destroy','cursor']);assert.equal(name(renamed.log[3][3]),RENAMED);
  assert.ok(petRegistry.descriptorRows().some(r=>name(r.field2)===RENAMED));assert.ok(filesystem.fileExists(`${ROOT}\\Adopted Petz\\${RENAMED}.pet`));assert.equal(boxes.length,1);boxes.length=0;
  // The name with ':' is renamed without it (0x1bce "Illegal Name") before the import; the plain cat has no colours (+9c0 is the recaptured ballz state either way).
  const legal=await runArm(world,filesystem,0x4e45,pick(LEGAL+'.cat'),writes);
  assert.equal(legal.result,1);assert.equal(world.global66aa04,before+3);assert.deepEqual(boxes.map(b=>b[0]),['Illegal Name','Petz Imported']);assert.equal(boxes[0][1],`Your pet named "${ILLEGAL}" has illegal characters in its name.  It has been renamed to "${LEGAL}".`);assert.equal(boxes[0][2],0);boxes.length=0;
  assert.ok(petRegistry.descriptorRows().some(r=>name(r.field2)===LEGAL));
  const plain=await runArm(world,filesystem,0x4e45,pick(PLAIN+'.cat'),writes);
  assert.equal(plain.result,1);const plainIndex=petRegistry.descriptorRows().findIndex(r=>name(r.field2)===PLAIN),plainInfo=petRegistry.infoRows()[plainIndex].fieldc;assert.equal(heap.bytes(plainInfo,0x9c0,2)[0],1);assert.equal(heap.bytes(plainInfo,0x9c0,2)[1],0);
  assert.equal(heap.stackDiagnostics().frames,frames);assert.equal(world.global66a6a8,1);checked=true;
  throw Object.assign(Error('Import From checks complete'),{importChecksComplete:true});
 },afterLiveTicks:async()=>({commitNativeWrite:intent=>{writes.push({name:intent.name,bytes:intent.bytes.slice()});}})});}catch(error){if(!error?.importChecksComplete)throw error;}
 if(!context.skipped)assert.ok(checked);
});
