import test from 'node:test';
import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeApplicationInitialization} from '../../web/petz/native-application-initialization.js';
import {initializeNativeDirectoryWatcherGlobals} from '../../web/petz/native-directory-watchers.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
import {LEGACY_NAMES} from './test-pets.js';
// The Petz II cat is named by the role petzII (tests/petz/test-pets.js).
const PETZ2=LEGACY_NAMES.petzII;

// Synthetic old input exercises supported conversion execution, not an
// authentic Petz II phenotype. Genome/portrait/save run with original Calico
// resources and the fixture's unmodified shared native random providers.
function legacy(){
 const b=new Uint8Array(0x84e4),d=new DataView(b.buffer),write=(o,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),o);
 d.setInt16(0,3010,true);write(2,PETZ2);write(0x102,'Calico');d.setInt32(0x310,0,true);d.setInt32(0x318,0x4d3,true);d.setInt32(0x324,12,true);
 // Old payload+24 maps to the native runaway limit at PetzInfo+28. A normal
 // saved input uses90 (new-pet range80..100), above its saved trait7 value50.
 d.setInt32(0x320+0x24,90,true);
 for(const o of[0x7c98,0x7c9c,0x7ca0,0x7ca4,0x7ca8,0x7cac,0x7cd0,0x7cd4,0x7cd8])d.setInt32(0x320+o,50,true);
 d.setUint16(0x31e,b.subarray(0x320).reduce((a,v)=>(a+v)&65535,0),true);d.setUint16(0x31c,b.subarray(0,0x320).reduce((a,v)=>(a+v)&65535,0),true);return b;
}
const name=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
test('original Calico resources refresh a synthetic legacy file through portrait, native save continuation and fresh current-format owners',async context=>{
 const initial=legacy(),writes=[];let converted,dialogCalls=0;
 const commit=(filesystem,world,intent)=>{assert.equal(intent.kind,'write');const bytes=intent.bytes.slice();writes.push({name:intent.name,bytes});const now=world.nextUnixTime(null);filesystem.mountFile({path:'C:\\Petz5'+intent.relativePath,bytes,stat:{mtime:now,ctime:now}});};
 await runSavedPetWorldOriginal(true,context,{tickCount:10,companionName:PETZ2,companionBreed:'Calico',companionDefinitionPath:'\\Resource\\Catz\\Calico.cat',companionSavedBytes:initial,companionSavedStat:{mtime:1000,ctime:1000},
  beforeCompanionAdmission:async({world,heap,shell,petRegistry,filesystem})=>{
   const index=petRegistry.descriptorRows().findIndex(row=>name(row.field2)===PETZ2),row=petRegistry.descriptorRows()[index],info=petRegistry.infoRows()[index].fieldc,pending=info.field5bc84;assert.ok(pending);assert.equal(row.field318,0x4d3);assert.equal(info.field5bb88,null);
   for(const n of['PetRegistryRefresh','PetPicture','SurfaceDibExport','PetSaveCoordinator','LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzFurWriting','LnzClothingWriting'])world['getNative'+n+'StackBytes']=size=>new Uint8Array(size).fill(0xa5);world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   Object.defineProperty(world,'global6587fc',{configurable:true,get:()=>world.global6587c0.field3c,set:v=>{world.global6587c0.field3c=v;}});
   initializeNativeDirectoryWatcherGlobals(world,heap);
   const frames=heap.stackDiagnostics().frames,task=createNativeApplicationInitialization(world).finishReadinessTask(world.global6587c0,world.showWindow.bind(world));let step=task.next();assert.equal(shell.flag2c,1);
   while(!step.done){assert.equal(step.value.kind,'write');assert.equal(step.value.name,PETZ2);assert.equal(row.field318,0x4d3);commit(filesystem,world,step.value);step=task.next(true);}
   assert.equal(writes.length,1);assert.equal(row.field318,0xacb0003);assert.equal(info.field5bc84,null);assert.throws(()=>heap.bytes(pending),/freed/);assert.ok(info.field5bb88);assert.ok(info.field5bb80);assert.ok(info.field5bb84);assert.equal(heap.stackDiagnostics().frames,frames);
   const bytes=writes[0].bytes,baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(`C:\\Petz5\\Adopted Petz\\${PETZ2}.pet`,0xa1,world.getNativePetSaveFileOpenProtection(),1);
   assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,bytes.length);assert.equal(name(header.subarray(2)),PETZ2);assert.equal(new DataView(header.buffer,header.byteOffset).getInt32(0x318,true),0xacb0003);assert.deepEqual(fresh.field5bbb4.field1c,info.field5bbb4.field1c);
   for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4]]){const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](heap.readPointer(info,offset),a);createNativePetSaveWriting(world)[method](heap.readPointer(fresh,offset),b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method);}
   const dib=heap.readPointer(heap.readPointer(fresh,0x1404),4),pixels=world.globalLock(dib),picture=new DataView(pixels.buffer,pixels.byteOffset,40);assert.equal(picture.getInt32(4,true),108);assert.equal(picture.getInt32(8,true),80);assert.ok(new Set(pixels.subarray(40)).size>16);world.globalUnlock(dib);
   world.destroyNativePetSaveFileInput(input);assert.equal(filesystem.diagnostics().openInputs,0);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);converted={bytes:bytes.length,guid:Array.from(info.field5bbb4.field1c)};
   // Explicit user response at the original platform dialog boundary. The
   // native Case body performs the sex/status stores and subsequent admission.
   world.dialogBoxParamA=(module,id,window,procedure,params)=>{assert.equal(module,shell.field518);assert.equal(id,0xa7);assert.equal(window,shell.field540);assert.equal(procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(name(heap.readPointer(params,0)),PETZ2);assert.equal(params[4],0);dialogCalls++;return 7;};
  },afterLiveTicks:async({world,filesystem,companionActor,companionHeader})=>{assert.ok(converted);assert.equal(dialogCalls,1);const info=companionActor.execution.field4b64;assert.equal(name(info.field5bbb4.field8),PETZ2);assert.equal(info.flag5bbb0,1);assert.equal(info.field5bbb4.flag31,1);assert.equal(companionHeader.field314&0xc00,0);return{commitNativeWrite:intent=>commit(filesystem,world,intent)};}});
 assert.ok(converted);console.log('legacy-conversion',JSON.stringify({...converted,dialog:{id:0xa7,response:7},writes:writes.map(x=>({name:x.name,bytes:x.bytes.length}))}));
});
