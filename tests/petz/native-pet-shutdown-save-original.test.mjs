import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import path from 'node:path';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
// The world's pet is the test male cat; its file is named after it.
const FILE=BUILT_PETS.maleCat.name+'.pet';
import {createNativePetSaveAll} from '../../web/petz/native-pet-save-all.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createBrowserCrtTime} from '../../web/shared/browser-system-time.js';

test('shutdown save-all synchronizes the original live male cat and writes reloadable original-format bytes',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,info,original})=>{
 const root=await mkdtemp(path.join(tmpdir(),'petz-shutdown-save-')),shell=world.getShlGlobals(),frames=heap.stackDiagnostics().frames,priorActive=shell.flag2c;
 try{
  // This Family Room fixture starts below Application initialization. Supply
  // its final402570 active byte; this is not a full Application shutdown test.
  shell.flag2c=1;assert.ok(shell.field30);
  world.getNativePetSavePreparationStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetHistorySnapshotStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.localtime=createBrowserCrtTime(heap).localtime;world.global6587d0=0;
  const folder=path.join(root,'Adopted Petz');await mkdir(folder);world.resolveNativeShellPath479330=(relative,flags)=>{assert.equal(relative,'\\Adopted Petz\\');assert.equal(flags,0);return folder;};world.createDirectoryA=(resolved,security)=>{assert.equal(resolved,folder);assert.equal(security,null);return false;};
  const iterator=createNativePetSaveAll(world).saveAll(),first=iterator.next();assert.equal(first.done,false);assert.equal(first.value.kind,'write');assert.equal(first.value.relativePath,'\\Adopted Petz\\'+FILE);
  const filename=path.join(folder,FILE);await writeFile(filename,first.value.bytes,{flag:'wx'});const saved=new Uint8Array(await readFile(filename));assert.equal(iterator.next(true).done,true);assert.equal(heap.stackDiagnostics().frames,frames);
  const editor=await import('../../../Petz5OnlineEditor/web/pet-save.js');assert.equal(editor.inspectPetHeader(saved).name,editor.inspectPetHeader(original).name);assert.equal(editor.inspectPetAppearance(saved).payloadChecksumVerified,true);editor.inspectPetBehavior(saved);editor.inspectPetAssociations(saved);
  const before=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  assert.equal(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(loaded.field48,info.field48);assert.deepEqual(heap.bytes(loaded,0x5bc44,64),heap.bytes(info,0x5bc44,64));createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
 }finally{shell.flag2c=priorActive;assert.equal(path.dirname(path.resolve(root)),path.resolve(tmpdir()));assert.ok(path.basename(root).startsWith('petz-shutdown-save-'));await rm(root,{recursive:true,force:true});}
}}));
