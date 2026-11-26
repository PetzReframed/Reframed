import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativeApplicationInitialization} from '../../web/petz/native-application-initialization.js';
import {initializeNativeDirectoryWatcherGlobals} from '../../web/petz/native-directory-watchers.js';
import {createNativeAdoptedPetsDirectoryUpdate} from '../../web/petz/native-adopted-pets-directory-update.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativeModuleLoading} from '../../web/petz/native-module-loading.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {LEGACY_NAMES} from './test-pets.js';
const name=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// The world's pet is the test male cat; a copy of its file is put into the folder under the cat's name and "Copy",
// and the game names the copied pet after that file.
const CAT=BUILT_PETS.maleCat.name,COPY=CAT+'Copy';
// The Petz II cat is named by the role petzII (tests/petz/test-pets.js); her file is put into the folder again under
// "Foreign" and her name, and the rescan names the converted pet after that file.
const PETZ2=LEGACY_NAMES.petzII,FOREIGN='Foreign'+PETZ2;

test('original male cat foreign rescan imports copied identity, saves the real roster and reloads exact committed native owners',async context=>{
 const committed=[],notices=[];let imported;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,shell,petRegistry,filesystem,original,info})=>{
  for(const n of['PetPicture','SurfaceDibExport','PetRegistryRefresh','PetSaveCoordinator','PetSavePreparation','PetHistorySnapshot','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting'])world['getNative'+n+'StackBytes']=size=>new Uint8Array(size).fill(0xa5);
  world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  Object.defineProperty(world,'global6587fc',{configurable:true,get:()=>world.global6587c0.field3c,set:v=>{world.global6587c0.field3c=v;}});initializeNativeDirectoryWatcherGlobals(world,heap);
  assert.deepEqual(createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world)).next(),{done:true,value:true});
  for(const key of['createDirectoryA','fopen','fclose','statNativeFileMode','deleteFileA','moveFileA'])world[key]=filesystem.hostServices[key];
  world.resolveNativeShellPath479330=(path,out)=>createNativeModuleLoading(world).resolve(path,out);
  world.getForegroundWindow=()=>shell.field540;world.postMessageA=(...a)=>{notices.push(a);return 1;};
  const originalGuid=info.field5bbb4.field1c.slice(),oldCount=world.global66aa04;filesystem.mountFile({path:`C:\\Petz5\\Adopted Petz\\${COPY}.pet`,bytes:original,stat:{mtime:1000,ctime:1000}});
  const commit=intent=>{assert.equal(intent.kind,'write');committed.push({name:intent.name,bytes:intent.bytes.slice()});const now=world.nextUnixTime(null);filesystem.mountFile({path:'C:\\Petz5'+intent.relativePath,bytes:intent.bytes,stat:{mtime:now,ctime:now}});};
  const frames=heap.stackDiagnostics().frames,task=createNativeAdoptedPetsDirectoryUpdate(world).updateTask({flag15:0},'\\Adopted Petz');let step=task.next();while(!step.done){assert.equal(notices.length,0);commit(step.value);step=task.next(true);}
  assert.equal(world.global66aa04,oldCount+1);assert.equal(heap.stackDiagnostics().frames,frames);assert.equal(filesystem.diagnostics().openInputs,0);assert.deepEqual(committed.map(x=>x.name),[CAT,COPY]);assert.deepEqual(notices,[[shell.field540,0x862,0x84a50000,1]]);
  const index=petRegistry.descriptorRows().findIndex(row=>name(row.field2)===COPY),row=petRegistry.descriptorRows()[index],copy=petRegistry.infoRows()[index].fieldc;assert.ok(index>=0);assert.notDeepEqual(row.field320,originalGuid);assert.notEqual(row.field0,petRegistry.descriptorRows()[0].field0);assert.deepEqual(info.field5bbb4.field1c,originalGuid);assert.equal(name(copy.field5bbb4.field8),COPY);assert.deepEqual(copy.field5bbb4.field1c,row.field320);
  const saved=committed.find(x=>x.name===COPY).bytes,baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(`C:\\Petz5\\Adopted Petz\\${COPY}.pet`,0xa1,world.getNativePetSaveFileOpenProtection(),1);
  assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(name(header.subarray(2)),COPY);assert.equal(new DataView(header.buffer,header.byteOffset).getInt32(0x318,true),0xacb0003);
  for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4]]){const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](heap.readPointer(copy,offset),a);createNativePetSaveWriting(world)[method](heap.readPointer(fresh,offset),b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method);}
  world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);imported={bytes:saved.length,id:row.field0,guid:Array.from(row.field320)};
  return{commitNativeWrite:commit};
 }});
 assert.ok(imported);console.log('foreign-rescan',JSON.stringify({...imported,writes:committed.map(x=>({name:x.name,bytes:x.bytes.length}))}));
});

function syntheticLegacy(){const b=new Uint8Array(0x84e4),d=new DataView(b.buffer),write=(o,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),o);d.setInt16(0,3010,true);write(2,PETZ2);write(0x102,'Calico');d.setInt32(0x310,0,true);d.setInt32(0x318,0x4d3,true);d.setInt32(0x324,12,true);d.setInt32(0x344,90,true);for(const o of[0x7c98,0x7c9c,0x7ca0,0x7ca4,0x7ca8,0x7cac,0x7cd0,0x7cd4,0x7cd8])d.setInt32(0x320+o,50,true);d.setUint16(0x31e,b.subarray(0x320).reduce((a,v)=>(a+v)&65535,0),true);d.setUint16(0x31c,b.subarray(0,0x320).reduce((a,v)=>(a+v)&65535,0),true);return b;}

test('original Calico foreign rescan validates and converts synthetic Petz II input through real refresh and committed current-file readback',async context=>{
 const initial=syntheticLegacy(),writes=[],notices=[];let imported,dialogCalls=0;
 const commit=(filesystem,world,intent)=>{assert.equal(intent.kind,'write');writes.push({name:intent.name,bytes:intent.bytes.slice()});const now=world.nextUnixTime(null);filesystem.mountFile({path:'C:\\Petz5'+intent.relativePath,bytes:intent.bytes,stat:{mtime:now,ctime:now}});};
 await runSavedPetWorldOriginal(true,context,{tickCount:10,companionName:PETZ2,companionBreed:'Calico',companionDefinitionPath:'\\Resource\\Catz\\Calico.cat',companionSavedBytes:initial,companionSavedStat:{mtime:1000,ctime:1000},beforeCompanionAdmission:async({world,heap,shell,petRegistry,filesystem})=>{
  for(const n of['PetPicture','SurfaceDibExport','PetRegistryRefresh','PetSaveCoordinator','PetSavePreparation','PetHistorySnapshot','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting'])world['getNative'+n+'StackBytes']=size=>new Uint8Array(size).fill(0xa5);world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  Object.defineProperty(world,'global6587fc',{configurable:true,get:()=>world.global6587c0.field3c,set:v=>{world.global6587c0.field3c=v;}});initializeNativeDirectoryWatcherGlobals(world,heap);
  for(const key of['createDirectoryA','fopen','fclose','statNativeFileMode','deleteFileA','moveFileA'])world[key]=filesystem.hostServices[key];world.resolveNativeShellPath479330=(path,out)=>createNativeModuleLoading(world).resolve(path,out);world.getForegroundWindow=()=>shell.field540;world.postMessageA=(...a)=>{notices.push(a);return 1;};
  const startup=createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world));let step=startup.next();while(!step.done){commit(filesystem,world,step.value);step=startup.next(true);}assert.equal(writes.length,1);assert.equal(writes[0].name,PETZ2);
  filesystem.mountFile({path:`C:\\Petz5\\Adopted Petz\\${FOREIGN}.pet`,bytes:initial,stat:{mtime:1000,ctime:1000}});
  const frames=heap.stackDiagnostics().frames,task=createNativeAdoptedPetsDirectoryUpdate(world).updateTask({flag15:0},'\\Adopted Petz');step=task.next();while(!step.done){assert.equal(notices.length,0);commit(filesystem,world,step.value);step=task.next(true);}assert.equal(heap.stackDiagnostics().frames,frames);assert.equal(filesystem.diagnostics().openInputs,0);assert.deepEqual(writes.map(x=>x.name),[PETZ2,CAT,PETZ2,FOREIGN]);assert.deepEqual(notices,[[shell.field540,0x862,0x84a50000,1]]);
  const index=petRegistry.descriptorRows().findIndex(r=>name(r.field2)===FOREIGN),row=petRegistry.descriptorRows()[index],info=petRegistry.infoRows()[index].fieldc;assert.equal(row.field318,0xacb0003);assert.equal(info.field5bc84,null);assert.ok(info.field5bb88);assert.ok(info.field5bb80);assert.ok(info.field5bb84);assert.equal(name(info.field5bbb4.field8),FOREIGN);
  const saved=writes.at(-1).bytes,baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(`C:\\Petz5\\Adopted Petz\\${FOREIGN}.pet`,0xa1,world.getNativePetSaveFileOpenProtection(),1);assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(name(header.subarray(2)),FOREIGN);assert.equal(new DataView(header.buffer,header.byteOffset).getInt32(0x318,true),0xacb0003);
  for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4]]){const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](heap.readPointer(info,offset),a);createNativePetSaveWriting(world)[method](heap.readPointer(fresh,offset),b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method);}
  const dib=heap.readPointer(heap.readPointer(fresh,0x1404),4),pixels=world.globalLock(dib),picture=new DataView(pixels.buffer,pixels.byteOffset,40);assert.equal(picture.getInt32(4,true),108);assert.equal(picture.getInt32(8,true),80);assert.ok(new Set(pixels.subarray(40)).size>16);world.globalUnlock(dib);world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);imported={bytes:saved.length,id:row.field0,guid:Array.from(row.field320)};
  // The companion's later ordinary Case dialog remains platform user input;
  // the newly imported foreign copy is not admitted or live-updated here.
  world.dialogBoxParamA=(module,id,window,procedure,params)=>{assert.equal(module,shell.field518);assert.equal(id,0xa7);assert.equal(window,shell.field540);assert.equal(procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(name(heap.readPointer(params,0)),PETZ2);assert.equal(params[4],0);dialogCalls++;return 7;};
 },afterLiveTicks:async({world,filesystem})=>{assert.ok(imported);assert.equal(dialogCalls,1);return{commitNativeWrite:intent=>commit(filesystem,world,intent)};}});
 assert.ok(imported);console.log('legacy-foreign-rescan',JSON.stringify({...imported,writes:writes.map(x=>({name:x.name,bytes:x.bytes.length}))}));
});
