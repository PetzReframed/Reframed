import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeGenomeValues,nativeGenomeValueAt} from './native-genome-startup.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePersonalityWillingness} from './native-personality-willingness.js';
import {createNativeDataValueComparison} from './native-data-value-comparison.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
//530b00 relationship score,531760 identity average,532840 sprite attitudes.
export function createNativePersonalityGoalScoring(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native relationship scoring requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native relationship scoring requires synchronous ${name}.`);return r;};
 const nil=x=>x===0||x===null,low=x=>(Number(x)&255)!==0;
 const ptr=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.readPointer(o,n):o[`field${n.toString(16)}`];};
 const scalar=(o,n,word=false)=>{const h=nativeRuntimeMemoryFor(o);if(!h)return o[`field${n.toString(16)}`];const b=h.bytes(o),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return word?d.getUint16(n,true):d.getInt32(n,true);};
 const row=(raw,i,size)=>nativeRuntimeMemoryFor(raw)?createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw).record(i*size,size):raw[i];
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 // Neither factory keeps state between these calls, so one of each serves.
 const social=createNativePetSocialObjects(world),types=createNativeGoalTargetTypes(world);
 function virtual(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativePersonalityGoalTargetVirtual!==undefined)return call('invokeNativePersonalityGoalTargetVirtual',actor,table,slot,...args);if(slot===0x26c||slot===0x10||slot===0x20||slot===0x1c||slot===0x188)return types.invoke(actor,table,slot,...args);if(slot===0x18c)return social.actorVirtual(actor,table,slot,...args);return call('invokeUnknownNativePersonalityGoalTargetVirtual',actor,table,slot,...args);}
 function construct(r,base=-1,maximum=0,bitset=0){r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=bitset;r.field4=base;r.field8=maximum;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
 // The span of a live base allocation of a heap whose methods are its own, or
 // null (a freed allocation has none, so it takes the record path and its
 // failure). row(rows,i,36) is then a fresh record over rows' bytes i*36..+36:
 // its bytes() are that range and its scalars read it; a callback may free it,
 // so a read after one repeats the freed check.
 const identitySpan=raw=>{const span=raw!==null&&typeof raw==='object'?nativeRuntimeSpan(raw):null;return span!==null&&span.bytes===raw&&span.direct()?span:null;};
 function lookup(manager,reference,time){
  time.field0=0;const target=reference.fieldc;let guid;
  if(low(virtual(target,0x26c,target))){const live=reference.fieldc,h=nativeRuntimeMemoryFor(live.execution);guid=h?h.bytes(live.execution).subarray(0x39b4,0x39c4):live.execution.field39b4;}else guid=new Uint8Array(16);
  const id=virtual(reference.fieldc,0x188)&65535,copy=new Uint8Array(16);copy.set(guid.subarray(0,4));const count=scalar(manager,0x10);copy.set(guid.subarray(4),4);
  let index=0;for(;index<count;index++){const rows=ptr(manager,0xc),span=identitySpan(rows),at=Math.imul(index,36);
   if(span!==null&&at+36<=span.length){if(call('uuidEqual',copy,rows.subarray(at+16,at+32),{})!==0){if(span.life.freed)span.access();if(span.data.getUint16(at+32,true)===id)break;}continue;}
   const r=row(rows,index,36),h=nativeRuntimeMemoryFor(r),bytes=h?h.bytes(r).subarray(16,32):r.field10;if(call('uuidEqual',copy,bytes,{})!==0&&scalar(r,32,true)===id)break;}
  if(index>=count)return 0;
  const size=scalar(row(ptr(manager,0xc),index,36),8);let total=0;
  for(let i=0;i<size;i++){const rows=ptr(manager,0xc),values=ptr(manager,0x24),entry=scalar(ptr(row(rows,index,36),4),i*4);total=(total+scalar(values,entry*4))|0;const stamp=scalar(ptr(manager,0x30),entry*4);if(stamp>time.field0)time.field0=stamp;}
  if(size===0)throw Object.assign(Error('Native relationship average divide fault.'),{nativeCode:0xc0000094});return Math.trunc(total/size)|0;
 }
 function destroyAttitudes(value){value.field0=0x5bf444;const count=value.field8,storage=value.field4;for(let i=0;i<count;i++){const r=nativeGenomeValueAt(storage,32,i),table=r.field0;if(table===0x5b68a0||table?.address===0x5b68a0)r.field0=0x5b6888;else call('invokeNativeGoalAttitudeDestructor',r,table,0,0);}const live=value.field4;if(!nil(live)){call('freeNativePetConstruction',live);value.field4=null;}}
 // A live base allocation of a heap whose byte, pointer and view methods are
 // its own, as nativeRuntimeSpan describes it: a fresh plain record over it
 // reads and writes its DWORDs and bytes through span.data, and once
 // span.life.freed is set span.access() raises the failure a record access
 // raises. Null for anything else.
 const direct=(raw,heap)=>{const span=nativeRuntimeSpan(raw);return span!==null&&span.bytes===raw&&span.memory===heap&&span.direct()?span:null;};
 function spriteAttitudes(destination,reference){
  const heap=nativeRuntimeMemoryFor(destination),bytes=call('getNativeSpriteAttitudesStackBytes',100);if(!(bytes instanceof Uint8Array)||bytes.length!==100)throw Error('Native sprite attitudes requires100-byte scratch.');
  // The record views and the trait mapping touch nothing until used, so they
  // are made on first use (the stores below go through spans when they can).
  const stack=heap.registerStackStorage(bytes);let views=null,mapping=null,owned=false,data=null;
  const at=offset=>(views??=createNativeHeapRecordViews(heap,stack)).record(offset,32);
  try{destination.field4=null;destination.field8=0;destination.fieldc=41;destination.field4=call('allocateNativePetConstruction',0x520);if(nil(destination.field4)){call('handleNativePersonalityAllocationFailure463ff0',0x520);throw Error('Native allocation failure returned.');}heap.bytes(destination.field4).fill(0);destination.field0=0x5bf444;owned=true;
   // Direct stores: a fresh allocation and a fresh frame have no pointer slots,
   // and every value stored is a number until a callback returns another
   // kind, which ends them. They are the record stores, in their order.
   const values=destination.field4,V=direct(values,heap),S=direct(stack,heap);let fast=V!==null&&S!==null&&V.length>=41*32;
   if(fast){if(V.life.freed)V.access();const d=V.data;for(let o=0;o<41*32;o+=32){d.setInt32(o+12,100,true);d.setUint8(o+16,1);d.setUint8(o+17,0);d.setUint8(o+18,0);d.setInt32(o+4,-1,true);d.setInt32(o+8,0,true);d.setInt32(o+20,0,true);d.setInt32(o+24,60,true);d.setInt32(o+28,0,true);d.setInt32(o,0x5b68a0,true);}}
   else{const rows=nativeGenomeValues(values,32);for(let i=0;i<41;i++)construct(rows[i]);}
   destination.field8=41;destination.field0=0x5bf474;
   const s=S?.data,live=()=>{if(S.life.freed)S.access();};
   const put=(o,base=-1,maximum=0,bitset=0)=>{live();s.setInt32(o+12,100,true);s.setUint8(o+16,1);s.setUint8(o+17,0);s.setUint8(o+18,bitset);s.setInt32(o+4,base,true);s.setInt32(o+8,maximum,true);s.setInt32(o+20,0,true);s.setInt32(o+24,60,true);s.setInt32(o+28,0,true);s.setInt32(o,0x5b68a0,true);return o;};
   for(let i=0;i<37;i++){
    if(fast){
     // data is the frame offset of the DataValue (4, 36 or 68).
     if(i<8){data=put(4,-1,0,1);if(virtual(reference.fieldc,0x18c,i)!==-1){const state=virtual(reference.fieldc,0x18c,i);live();if(s.getInt32(8,true)===-1)s.setInt32(8,0,true);const field4=s.getInt32(8,true),value=field4|1<<state;live();s.setInt32(8,value,true);}}
     else if(virtual(reference.fieldc,0x18c,i)!==-1){const state=virtual(reference.fieldc,0x18c,i);if(state===null||typeof state==='object'){fast=false;data=construct(at(36),state,0);}else data=put(36,state,0);}
     else data=put(68);
    }else{
     if(i<8){data=construct(at(4),-1,0,1);if(virtual(reference.fieldc,0x18c,i)!==-1){const state=virtual(reference.fieldc,0x18c,i);if(data.field4===-1)data.field4=0;data.field4|=1<<state;}}
     else if(virtual(reference.fieldc,0x18c,i)!==-1){const state=virtual(reference.fieldc,0x18c,i);data=construct(at(36),state,0);}
     else data=construct(at(68));
    }
    const target=destination.field4;
    if(fast&&target===values){
     // mapping.assign(row i, DataValue): its decay returns at once unless
     // flag12 is 0 and +14 is not, which keeps the mapping.
     live();const flag=s.getUint8(data+18);
     if(flag===0&&s.getInt32(data+20,true)!==0)(mapping??=createNativeTraitMapping(null,world)).assign(nativeGenomeValues(target,32)[i],at(data));
     else{const d=V.data,o=i*32;if(V.life.freed)V.access();d.setUint8(o+18,flag);d.setInt32(o+4,s.getInt32(data+4,true),true);if(flag===0)d.setInt32(o+8,s.getInt32(data+8,true),true);d.setInt32(o+12,s.getInt32(data+12,true),true);d.setUint8(o+16,s.getUint8(data+16));d.setUint8(o+17,s.getUint8(data+17));d.setInt32(o+20,s.getInt32(data+20,true),true);d.setInt32(o+24,s.getInt32(data+24,true),true);}
     live();s.setInt32(data,0x5b6888,true);data=null;
    }else{
     if(typeof data==='number')data=at(data);
     fast=false;(mapping??=createNativeTraitMapping(null,world)).assign(nativeGenomeValues(target,32)[i],data);data.field0=0x5b6888;data=null;
    }
   }
   heap.releaseStackStorage(stack);return destination;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(typeof data==='number')at(data).field0=0x5b6888;else if(data)data.field0=0x5b6888;if(owned)destroyAttitudes(destination);heap.releaseStackStorage(stack);}throw error;}
 }
 function relationship(personality,comparison,reference){
  const heap=nativeRuntimeMemoryFor(personality);if(!heap)throw Error('Native relationship scoring requires shared personality.');const bytes=call('getNativePersonalityGoalScoringStackBytes',56);if(!(bytes instanceof Uint8Array)||bytes.length!==56)throw Error('Native relationship scoring requires56-byte scratch.');
  const stack=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,stack);views.pointers.add(12);const attitudes=views.record(8,16),local=views.record(24,32),time=views.record(4,4);let owned=false,active=false;
  const cleanup=()=>destroyAttitudes(attitudes);
  try{time.field0=call('nextUnixTime',null);const target=reference.fieldc;let score=50;
   if(target!==empty()&&!nil(target)){
    if(!low(virtual(target,0x26c,target))){spriteAttitudes(attitudes,reference);owned=true;
     const proxy=Object.create(world);proxy.compareNativePersonalityDataValue4be290=(a,b)=>createNativeDataValueComparison(world).compare(a,b);
     score=createNativePersonalityWillingness(proxy).compare(ptr(personality,20).execution.field4b64.field5bb80,attitudes);owned=false;cleanup();}
    score=Math.max(0,Math.min(100,(score+lookup(ptr(personality,20).execution.field4b64.field5bb7c,reference,time))|0));
   }
   construct(local,score,0);active=true;const result=createNativeDataValueComparison(world).compare(local,comparison);active=false;local.field0=0x5b6888;heap.releaseStackStorage(stack);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)local.field0=0x5b6888;if(owned)cleanup();heap.releaseStackStorage(stack);}throw error;}
 }
 return{relationship,lookup,spriteAttitudes,destroyAttitudes};
}
