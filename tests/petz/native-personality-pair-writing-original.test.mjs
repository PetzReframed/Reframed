import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePersonalityPairWriting} from '../../web/petz/native-personality-pair-writing.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';

test('original writable male cat personality pair setter preserves live relationships through save reload',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor,descriptor,info})=>{
 world.getNativePersonalityPairWriteStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const manager=info.field5bb7c,read=o=>new DataView(heap.bytes(manager).buffer,heap.bytes(manager).byteOffset).getInt32(o,true),oldCount=read(64),oldRows=heap.readPointer(manager,60),old=heap.bytes(oldRows,0,oldCount*36).slice(),identity=heap.bytes(actor,0x39b4,16).slice(),personality=actor.execution.field3d54;
 const before=heap.stackDiagnostics();createNativePersonalityPairWriting(world).set(personality,identity,{field0:17,field4:-9});assert.deepEqual(heap.stackDiagnostics(),before);
 const rows=heap.readPointer(manager,60),count=read(64);assert.ok(count===oldCount||count===oldCount+1);let selected=-1;
 for(let i=0;i<count;i++){const row=heap.bytes(rows,i*36,36);if(row.slice(0,16).every((v,j)=>v===identity[j]))selected=i;else if(i<oldCount)assert.deepEqual(row.slice(0,33),old.slice(i*36,i*36+33));}
 assert.ok(selected>=0);const row=heap.bytes(rows,selected*36,36),pairOffset=row[32]?24:16;assert.deepEqual([new DataView(row.buffer,row.byteOffset).getInt32(pairOffset,true),new DataView(row.buffer,row.byteOffset).getInt32(pairOffset+4,true)],[17,-9]);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const baseline=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world).writeRelationships(manager,a);createNativePetSaveWriting(world).writeRelationships(loaded.field5bb7c,b);assert.deepEqual(a.copyBytes(),b.copyBytes());
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`tail count ${oldCount}->${count}; selected row ${selected}; post-pair native save/read/retire ${framed.bytes.length} bytes`);
}}));
