import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeGenomeReading} from './native-genome-reading.js';
import {createNativeAttitudeReading} from './native-attitude-reading.js';
import {createNativeRelationshipReading} from './native-relationship-reading.js';
import {createNativePetIdentityReading} from './native-pet-identity-reading.js';
import {createNativePetzInfoTailReading} from './native-petz-info-tail-reading.js';
import {createNativePetHistoryReading} from './native-pet-history-reading.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetzInfoBaseReading} from './native-petz-info-base-reading.js';
import {createNativeLnzAggregateReading} from './native-lnz-aggregate-reading.js';
// Staged PetzInfo virtual+8 (4db7d0). The original non-pregnant saved-pet
// path includes unborn Genome/LnZ/Ancestry owners; read() composes every stage and
// is the recursive saved-offspring reader of the tail (4dbd3a..4dbe80).
const marker=Uint8Array.from('p.f.magicpetzIII\0',c=>c.charCodeAt(0));
export function createNativePetzInfoReading(world){
 const fail=n=>{throw Error(`Native PetzInfo reading requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 function readPrefix(info,input){const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const raw=h.registerStackStorage(call('getNativePetSaveStackBytes',0x44)),bytes=h.bytes(raw),signature=bytes.subarray(0x30,0x41);
  try{createNativePetzInfoBaseReading(world).readBase(info,input);
   const read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');read.call(world,input,bytes.subarray(0x18,0x1c),4);read.call(world,input,signature,17);
   if(call('isNativePetSaveFailed',input)||marker.some((byte,i)=>byte!==signature[i])){call('setNativePetSaveFailed',input);return false;}
   createNativeLnzAggregateReading(world).read(info.field1414,input);if(call('isNativePetSaveFailed',input))return false;
   call('readNativePetSaveStream',input,signature,17);if(call('isNativePetSaveFailed',input)||marker.some((byte,i)=>byte!==signature[i])){call('setNativePetSaveFailed',input);return false;}
   return true;
  }finally{h.releaseStackStorage(raw);}
 }
 function readHistory(info,input){const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const raw=h.registerStackStorage(call('getNativePetSaveStackBytes',1)),byte=h.bytes(raw);
  try{const read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');for(const offset of [0x5bbb0,0x5bbb1,0x5bbb2])read.call(world,input,h.bytes(info,offset,1),1);read.call(world,input,byte,1);
   const history=createNativePetHistoryReading(world).construct();info.field5bb78=history;createNativePetHistoryReading(world).read(history,input);return byte[0];
  }finally{h.releaseStackStorage(raw);}
 }
 function readGenome(info,input){const raw=call('allocateNativePetConstruction',0x18);let genome=null;if(raw!==null&&raw!==0){try{genome=createNativeGenomeReading(world).construct(raw);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}}info.field5bb88=genome;createNativeGenomeReading(world).read(genome,input);return genome;}
 //4db94c..4dba8e. Preserve native local output-slot8/pending24 and
 // reused incoming stream argument84 (unborn BYTE); constructor EH frees only
 // unpublished pending storage. Successfully published owners remain on read failure.
 function readPregnancy(info,input,unbornFlag){const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const bytes=call('getNativePetSaveStackBytes',88),raw=h.registerStackStorage(bytes);h.bytes(raw,84,1)[0]=Number(unbornFlag)&255;let stage=-1;
  const nil=x=>x===null||x===0,alloc=n=>call('allocateNativePetConstruction',n),genome=createNativeGenomeReading(world),lnz=createNativeLnzObjectConstruction(world),identity=createNativePetIdentityInfo(world);
  function construct(size,which,body){const pending=alloc(size);h.writePointer(raw,24,pending);stage=which;const result=nil(pending)?null:body(pending);stage=-1;return result;}
  try{
   if(world.global66aa28===0xacb0002)info.field5bb8c=h.bytes(raw,84,1)[0]?1:0;else call('readNativePetSaveStream',input,h.bytes(info,0x5bb8c,4),4);
   if(h.bytes(raw,84,1)[0]){
    const child=construct(24,2,genome.construct);info.field5bb90=child;genome.read(child,input);
    let index=0;if(info.field5bb8c>0){h.writePointer(raw,8,h.bytes(info,0x5bba0));do{const child=construct(0x5a764,3,lnz.construct),slot=h.readPointer(raw,8);h.writePointer(slot,0,child);createNativeLnzAggregateReading(world).read(child,input);const previous=h.readPointer(raw,8),count=info.field5bb8c;index++;const owner=h.owner(previous),offset=h.bytes(previous).byteOffset-h.bytes(owner).byteOffset;h.writePointer(raw,8,h.bytes(owner,offset+4));if(index>=count)break;}while(true);}
    const ancestry=construct(52,4,identity.constructAncestry);info.field5bb94=ancestry;createNativePetIdentityReading(world).readAncestry(ancestry,input);const read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');read.call(world,input,h.bytes(info,0x5bb98,4),4);read.call(world,input,h.bytes(info,0x5bb9c,1),1);
   }
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage!==-1)call('freeNativePetConstruction',h.readPointer(raw,24));h.releaseStackStorage(raw);}throw error;}
 }
 function readAttitudes(info,input,unbornFlag){const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');readPregnancy(info,input,unbornFlag);
  const raw=h.registerStackStorage(call('getNativePetSaveStackBytes',17));try{const bytes=h.bytes(raw);call('readNativePetSaveStream',input,bytes,17);if(call('isNativePetSaveFailed',input)||marker.some((byte,i)=>byte!==bytes[i])){call('setNativePetSaveFailed',input);return false;}}finally{h.releaseStackStorage(raw);}
  const reader=createNativeAttitudeReading(world);for(const[kind,offset]of [['sprite',0x5bb80],['behavior',0x5bb84]]){const storage=call('allocateNativePetConstruction',16);let owner=null;if(storage!==null&&storage!==0){try{owner=reader.construct(storage,kind);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',storage);throw error;}}h.writePointer(info,offset,owner);reader.read(owner,input);}return true;
 }
 function readRelationships(info,input){const api=createNativeRelationshipReading(world),owner=api.construct();info.field5bb7c=owner;api.read(owner,input);return owner;}
 function readIdentity(info,input){const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared PetzInfo');const raw=h.registerStackStorage(call('getNativePetSaveStackBytes',0x44)),signature=h.bytes(raw,0x30,15),expected=Uint8Array.from('PfMaGiCpEtZIII\0',c=>c.charCodeAt(0));
  try{call('readNativePetSaveStream',input,signature,15);if(call('isNativePetSaveFailed',input)||expected.some((v,i)=>v!==signature[i])){call('setNativePetSaveFailed',input);return false;}
   const read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');read.call(world,input,h.bytes(info,0x5bc00,4),4);const api=createNativePetIdentityReading(world);info.field5bbb4=api.create('ancestry');api.readAncestry(info.field5bbb4,input);
   info.field5bbb8=api.create('text');api.read(info.field5bbb8,input);info.field5bbbc=api.create('comment');api.read(info.field5bbbc,input);read.call(world,input,h.bytes(raw,4,4),4);const count=()=>{const b=h.bytes(raw,4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};for(let i=0;i<count();i++){const row=api.create('comment');api.read(row,input);createNativePetHistoryReading(world).append(h.bytes(info,0x5bbc0,12),row);}return true;
  }finally{h.releaseStackStorage(raw);}
 }
 const readTail=(info,input)=>createNativePetzInfoTailReading(world).read(info,input,read);
 function read(info,input){if(!readPrefix(info,input))return;const unborn=readHistory(info,input);readGenome(info,input);if(!readAttitudes(info,input,unborn))return;readRelationships(info,input);if(!readIdentity(info,input))return;readTail(info,input);}
 return{read,readPrefix,readHistory,readGenome,readPregnancy,readAttitudes,readRelationships,readIdentity,readTail};
}
