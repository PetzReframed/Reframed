import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePersonalityPeerDeparture} from '../../web/petz/native-personality-peer-departure.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';

// Select an existing original identity to exercise DeleteSpriteKey directly.
// This is a component regression, not a naturally selected departure event.
// It needs a learned association table as the original game saved it (an anonymous key and a named key
// sharing its categories); a newly adopted pet has neither, so it reads the saved test male cat (savedPets).
test('original Pouncer forgetting preserves association indexes and compatible learned values',context=>runSavedPetWorldOriginal(true,context,{savedPets:true,tickCount:10,afterLiveTicks:({world,heap,actor,descriptor,info})=>{
 world.getNativePersonalityPeerDepartureStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const manager=info.field5bb7c,word=(p,n)=>{const b=heap.bytes(p,n,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},list=(p,at)=>{const q=heap.readPointer(p,at+4);return Array.from({length:word(p,at+8)},(_,i)=>word(q,i*4));},identityAt=(p,at)=>Array.from(heap.bytes(p,at+16,18)),rows=()=>{const p=heap.readPointer(manager,12);return Array.from({length:word(manager,16)},(_,i)=>({identity:identityAt(p,i*36),indexes:list(p,i*36)}));},plain=offset=>{const p=heap.readPointer(manager,offset);return Array.from({length:word(manager,offset+4)},(_,i)=>word(p,i*4));};
 const before=rows(),anonymous=before.findIndex(r=>r.identity.slice(0,16).every(x=>x===0)&&r.identity[16]===255&&r.identity[17]===255);assert.ok(anonymous>=0,'original anonymous association key');
 const categoryBase=heap.readPointer(manager,24),categories=Array.from({length:word(manager,28)},(_,i)=>list(categoryBase,i*20)),categoryOf=index=>categories.findIndex(xs=>xs.includes(index)),chosen=before.findIndex(r=>r.identity.some((x,i)=>i<16&&x!==0)&&r.indexes.length>1&&r.indexes.every(index=>before[anonymous].indexes.some(other=>categoryOf(index)===categoryOf(other))));assert.ok(chosen>=0,'original named key with shared categories');
 const values=plain(36),times=plain(48),expectedValues=values.slice(),expectedIndexes=before[anonymous].indexes.slice(),nativeIndexes=expectedIndexes.slice();
 for(const index of before[chosen].indexes){const group=categoryOf(index),at=expectedIndexes.findIndex(other=>categoryOf(other)===group);assert.ok(at>=0);const destination=expectedIndexes[at];expectedValues[destination]=Math.max(-100,Math.min(100,(expectedValues[destination]+values[index])|0));
  // Original531fa4..531fae adds pool indexes and writes at the category ordinal.
  nativeIndexes[group]=(nativeIndexes[at]+index)|0;
 }
 assert.notDeepEqual(nativeIndexes,expectedIndexes,'original arithmetic corrupts the anonymous index list on actual saved data');
 const key=world.allocateNativePetConstruction(20);heap.bytes(key).fill(0);heap.bytes(key).set(before[chosen].identity);const baseline=heap.stackDiagnostics();createNativePersonalityPeerDeparture(world).rewriteManager(manager,key);world.freeNativePetConstruction(key);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const expectedRows=before.filter((_,i)=>i!==chosen).map(r=>({identity:r.identity,indexes:r===before[anonymous]?expectedIndexes:r.indexes}));assert.deepEqual(rows(),expectedRows);assert.deepEqual(plain(36),expectedValues);assert.deepEqual(plain(48),times);assert.deepEqual(Array.from({length:word(manager,28)},(_,i)=>list(heap.readPointer(manager,24),i*20)),categories);for(const row of rows())for(const index of row.indexes)assert.ok(index>=0&&index<expectedValues.length);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const a=createNativePetSaveOutput(),b=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(manager,a);writer.writeRelationships(loaded.field5bb7c,b);assert.deepEqual(a.copyBytes(),b.copyBytes());assert.notEqual(loaded.field5bb7c,manager);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic(`original key ${before[chosen].identity[16]+256*before[chosen].identity[17]}, ${before.length}->${rows().length} keys; original index arithmetic ${JSON.stringify(nativeIndexes)}, retained indexes ${JSON.stringify(expectedIndexes)}; corrected pool values and compatible ${framed.bytes.length}-byte save/reload`);
}}));
