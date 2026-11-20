import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeGenomeStartup } from './native-genome-startup.js';
import { createNativeRelationshipManager } from './native-relationship-manager.js';

// Owned-record phase4d7d70..4d7e5c of PetzInfo4d7d40, NOT its entire
// destructor. The caller still owns child/vector/LnZ/head/base cleanup and
// its surrounding native SEH. Concrete records preserve original pointers;
// flags&1 releases only the receiver, after its complete member cleanup.
// Trick memory4ee490/4dc7b0 owns two pointer vectors. First-vector records
// own +14 and +8 vector backing; second-vector records are raw allocations.
// Ancestry4eef20/4dc7f0 owns three strings then recursively parent0,parent4.
// Unknown virtual tables require deleteNativePetzInfoOwnedVirtual(record,
// slotOffset,flags); no successful substitution or inferred pointer freeing.
const fail=detail=>{throw new Error(`Native PetzInfo owned destruction requires ${detail}.`);};
const nil=value=>value===null||value===0;
const key=offset=>`field${offset.toString(16)}`;
const pointer=value=>{if(value===undefined)fail('explicit pointer');return value;};
const count=value=>{
  if(!Number.isInteger(value)||value < -0x80000000||value>0xffffffff)fail('count DWORD');
  return value>>>0;
};
const contexts=new WeakMap();
function record(raw,size,offsets) {
  if(!raw||typeof raw!=='object')fail('live owned record');
  if(!(raw instanceof Uint8Array))return raw;
  const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared heap allocation');
  if(!contexts.has(raw))contexts.set(raw,createNativeHeapRecordViews(heap,raw));
  const context=contexts.get(raw);for(const offset of offsets)context.pointers.add(offset);
  return context.record(0,size);
}
const words=raw=>nativeRuntimeMemoryFor(raw)?.pointerWords(raw)??raw;
const address=table=>typeof table==='number'?table:table?.address;
export function createNativePetzInfoOwnedDestruction(actor,world) {
  function call(name,...args) {
    if(typeof world?.[name]!=='function')fail(name);
    const value=world[name].call(world,...args);
    if(value&&typeof value.then==='function')fail(`synchronous ${name}`);
    return value;
  }
  const free=raw=>call('freeNativePetConstruction',raw);
  function release(owner,offset) {
    const name=key(offset),value=pointer(owner[name]);
    if(!nil(value)){free(value);owner[name]=null;}
  }
  function destroyTrickMemory(raw) {
    const memory=record(raw,24,[0,12]);let state=1,entry=null;
    try {
      const first=words(pointer(memory.field0)),firstCount=count(memory.field4);
      for(let i=0;i<firstCount;i++) {
        const allocation=pointer(first[i]);if(nil(allocation))continue;
        entry=record(allocation,32,[8,20]);
        state=2;release(entry,20);
        //519180 is RET8: its element count has no effects.406510 frees +8.
        state=1;release(entry,8);
        free(allocation);first[i]=null;
      }
      const second=words(pointer(memory.fieldc)),secondCount=count(memory.field10);
      for(let i=0;i<secondCount;i++) {
        const allocation=pointer(second[i]);
        if(!nil(allocation)){free(allocation);second[i]=null;}
      }
      state=0;release(memory,12);
      state=-1;release(memory,0);
    } catch(error) {
      //59c400/408/413, state2 -> state1 -> state0. The active record
      // allocation and unvisited pointees deliberately survive native unwind.
      if(Number.isInteger(error?.nativeCode)) {
        if(state===2)release(entry,8);
        if(state>=1)release(memory,12);
        if(state>=0)release(memory,0);
      }
      throw error;
    }
  }
  function deleteTrickMemory(raw,flags=1) {
    destroyTrickMemory(raw);if(flags&1)free(raw);return raw;
  }
  function destroyAncestry(raw) {
    const ancestry=record(raw,0x34,[0,4,8,12,16]);
    for(const offset of [8,12,16])release(ancestry,offset);
    for(const offset of [0,4]) {
      const name=key(offset),parent=pointer(ancestry[name]);
      if(!nil(parent)){destroyAncestry(parent);free(parent);ancestry[name]=null;}
    }
  }
  function deleteAncestry(raw,flags=1) {
    destroyAncestry(raw);if(flags&1)free(raw);return raw;
  }
  function destroyOwnedRecords(info) {
    const genome=createNativeGenomeStartup(actor,world),relationships=createNativeRelationshipManager(world);
    const virtual=(value,slot)=>{
      const h=nativeRuntimeMemoryFor(value),rawTable=value.field0??(h?new DataView(h.bytes(value,0,4).buffer,h.bytes(value,0,4).byteOffset,4).getUint32(0,true):undefined),table=address(rawTable);
      if(slot===8&&table===0x5bf454)relationships.deleteManager(value,1);
      else if(slot===0&&[0x5bf444,0x5bf44c,0x5bf474].includes(table))genome.deleteAttitudes(value,1);
      else call('deleteNativePetzInfoOwnedVirtual',value,slot,1);
    };
    for(const [offset,destroy] of [[0x5bb78,deleteTrickMemory],
      [0x5bb7c,value=>virtual(value,8)],[0x5bb80,value=>virtual(value,0)],
      [0x5bb84,value=>virtual(value,0)],[0x5bb88,genome.deleteGenome],
      [0x5bb90,genome.deleteGenome],[0x5bb94,deleteAncestry],
      [0x5bbb4,deleteAncestry],[0x5bbb8,value=>virtual(value,0)],
      [0x5bbbc,value=>virtual(value,0)]]) {
      const name=key(offset),value=pointer(info[name]);
      if(!nil(value)){destroy(value,1);info[name]=null;}
    }
  }
  return {destroyTrickMemory,deleteTrickMemory,destroyAncestry,deleteAncestry,destroyOwnedRecords};
}
