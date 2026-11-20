import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetLocomotionVirtuals} from '../../web/petz/native-pet-locomotion-virtuals.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';

export function verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert,inspectSavedBytes=null}){
 const info=actor.execution.field4b64,prior=info.field48;
 assert.equal(actor.execution.field39a8&0x200,0,'writable native admission');assert.ok(world.getShlGlobals().field30,'active shell permits synchronization');
 const values=Array.from({length:9},(_,i)=>Math.min(100,Math.max(0,createNativePetLocomotionVirtuals(world).invoke(actor,actor.execution.field0,0x72c,actor,i))));
 createNativePetSaveSynchronization(world).synchronize(actor,1);
 assert.equal(info.field48,world.nextUnixTime(null));assert.notEqual(info.field48,prior,'live actor synchronization updates original save timestamp');assert.deepEqual(nativePetzInfoTraits(info.field9b0.field0).map(t=>t.field4),values);assert.equal(heap.bytes(info,0x9c0,1)[0],1);
 const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);assert.notDeepEqual(framed.bytes,original);if(inspectSavedBytes)inspectSavedBytes(framed.bytes);
 const baseline=heap.diagnostics(),frames=heap.stackDiagnostics().frames,loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const first=heap.readPointer(info,offset),second=heap.readPointer(loaded,offset);assert.notEqual(first,second);const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](first,a);createNativePetSaveWriting(world)[method](second,b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method);}
 // The trick table PetzInfo+50..+9b0 (and the +8 refresher count) is saved and read as raw bytes.
 assert.deepEqual(heap.bytes(loaded,8,4),heap.bytes(info,8,4));assert.deepEqual(heap.bytes(loaded,0x50,0x960),heap.bytes(info,0x50,0x960),'learned trick rows survive save and reload');
 assert.deepEqual(heap.bytes(loaded,0x9c0,2),heap.bytes(info,0x9c0,2));assert.deepEqual(heap.bytes(loaded,0x9c4,0xa40),heap.bytes(info,0x9c4,0xa40));assert.deepEqual(heap.bytes(loaded,0x5bc44,64),heap.bytes(info,0x5bc44,64));
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(heap.stackDiagnostics().frames,frames);
 return{saved:true,reloaded:true,savedBytes:framed.bytes.length,liveTimestamp:info.field48};
}
