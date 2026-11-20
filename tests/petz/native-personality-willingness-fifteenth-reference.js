// Reference copy of web/petz/native-personality-willingness.js before the fifteenth speed pass; compared with the current module by a *-fifteenth-fast.test.mjs.
import {nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeGenomeValues,nativeGenomeValueAt,createNativeGenomeStartup} from '../../web/petz/native-genome-startup.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativeDataValueComparison} from '../../web/petz/native-data-value-comparison.js';
// Personality52fcd0/52fd00. Temporary22-entry BehaviorAttitudes owns actual
// zeroed DataValues, destroyed before relationship adjustment5318a0.
export function createNativePersonalityWillingness(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native personality willingness requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native personality willingness requires synchronous ${name}.`);return value;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const pointer=(owner,offset)=>{const heap=nativeRuntimeMemoryFor(owner);return heap?heap.readPointer(owner,offset):owner[`field${offset.toString(16)}`];};
 const scalar=(owner,offset,word=false)=>{const heap=nativeRuntimeMemoryFor(owner);if(!heap)return owner[`field${offset.toString(16)}`];const b=heap.bytes(owner),v=new DataView(b.buffer,b.byteOffset,b.byteLength);return word?v.getUint16(offset,true):v.getInt32(offset,true);};
 const at=(raw,index,stride)=>{const heap=nativeRuntimeMemoryFor(raw);if(!heap)return raw[index];return createNativeHeapRecordViews(heap,raw).record(index*stride,stride);};
 const integerAt=(raw,index)=>scalar(raw,index*4);
 // The span of a live base allocation of a heap whose methods are its own, or
 // null (a freed allocation has none, so it takes the record path and its
 // failure). at(rows,i,36) is then a fresh record over rows' bytes i*36..+36:
 // its bytes() are that range and its scalars read it; a callback may free it,
 // so a read after one repeats the freed check.
 const identitySpan=raw=>{const span=raw!==null&&typeof raw==='object'?nativeRuntimeSpan(raw):null;return span!==null&&span.bytes===raw&&span.direct()?span:null;};
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const divide=(value,divisor)=>{if(divisor===0||(value===-2147483648&&divisor===-1))throw Object.assign(Error('Native willingness integer divide fault.'),{nativeCode:0xc0000094});return Math.trunc(value/divisor)|0;};
 function compare(attitudes,other){ //5323d0; non-wildcard DataValue material remains explicit.
  // The comparison keeps no state between calls, so one serves the loop.
  let total=0,weights=0,count=0,comparison=null;
  for(let i=0;i<scalar(attitudes,8);i++){
   let row=nativeGenomeValueAt(pointer(attitudes,4),32,i);if(row.fieldc===0||row.field4===-1)continue;
   let opposite=nativeGenomeValueAt(pointer(other,4),32,i);if(opposite.field4===-1)continue;
   opposite=nativeGenomeValueAt(pointer(other,4),32,i);
   row=nativeGenomeValueAt(pointer(attitudes,4),32,i);
   const score=world.compareNativePersonalityDataValue4be290===undefined?(comparison??=createNativeDataValueComparison(world)).compare(row,opposite):call('compareNativePersonalityDataValue4be290',row,opposite);
   row=nativeGenomeValueAt(pointer(attitudes,4),32,i);const weight=row.fieldc===0?0:row.flag10===2?(row.fieldc-divide(Math.imul(row.fieldc,score),100))|0:divide(Math.imul(row.fieldc,score),100);
   weights=(weights+weight)|0;total=(total+Math.imul(weight,score))|0;count++;
  }
  return count>0&&weights>0?divide(total,weights):50; //static5b684c.
 }
 function classId(token){const id=token.field4;if(id===-1)return 20000;const registry=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');const descriptor=id>=0&&id<registry.field4?registry.field0[id]:null;if(nil(descriptor)||descriptor===undefined)throw Object.assign(Error('Native willingness goal descriptor access violation.'),{nativeCode:0xc0000005});return descriptor.field28&65535;}
 const types=createNativeGoalTargetTypes(world);
 function targetVirtual(target,slot,...args){const table=target.execution.field0;if(world.invokeNativeWillingnessTargetVirtual!==undefined)return call('invokeNativeWillingnessTargetVirtual',target,table,slot,...args);return types.invoke(target,table,slot,...args);}
 function adjustment(manager,token,time){ //5318a0..531b18.
  time.field0=0;
  const target=token.field14;
  if(!nil(target)&&target!==nullSprite()){
   let guid;if(low(targetVirtual(target,0x26c,target))){const liveTarget=token.field14,heap=nativeRuntimeMemoryFor(liveTarget.execution);guid=heap?heap.bytes(liveTarget.execution).subarray(0x39b4,0x39c4):liveTarget.execution.field39b4;}else guid=new Uint8Array(16);
   const id=targetVirtual(token.field14,0x188)&65535,count=scalar(manager,0x10),copy=new Uint8Array(guid);
   if(count<=0)return 0;let index=0;
   for(;index<count;index++){const rows=pointer(manager,0xc),span=identitySpan(rows),offset=Math.imul(index,36);
    if(span!==null&&offset+36<=span.length){if(call('uuidEqual',copy,rows.subarray(offset+16,offset+32),{})!==0){if(span.life.freed)span.access();if(span.data.getUint16(offset+32,true)===id)break;}continue;}
    const row=at(rows,index,36),heap=nativeRuntimeMemoryFor(row),bytes=heap?heap.bytes(row).subarray(16,32):row.field10;if(call('uuidEqual',copy,bytes,{})!==0&&scalar(row,32,true)===id)break;}
   if(index===count)return 0;
   const goal=classId(token),n=scalar(manager,0x1c);if(n<=0)return 0;const categories=pointer(manager,0x18);let category=0;
   while(category<n&&scalar(at(categories,category,20),16,true)!==goal)category++;
   if(category===n)return 0;
   const categoryRow=at(categories,category,20),identityRow=at(pointer(manager,0xc),index,36);
   if(scalar(identityRow,8)<=0)return 0;const size=scalar(categoryRow,8);
   for(let i=0;i<scalar(identityRow,8);i++){
    if(size<=0)continue;
    const indices=pointer(identityRow,4),candidates=pointer(categoryRow,4),entry=integerAt(indices,i);
    for(let j=0;j<size;j++)if(integerAt(candidates,j)===entry){const liveIndices=pointer(identityRow,4),values=pointer(manager,0x24);return integerAt(values,integerAt(liveIndices,i));}
   }
   return 0;
  }
  const goal=classId(token),count=scalar(manager,0x1c);if(count<=0)return 0;
  const rows=pointer(manager,0x18);let index=0;while(index<count&&scalar(at(rows,index,20),16,true)!==goal)index++;
  if(index===count)return 0;
  const row=at(rows,index,20),size=scalar(row,8);let total=0;
  for(let i=0;i<size;i++){
   const liveRow=at(pointer(manager,0x18),index,20),values=pointer(manager,0x24),entry=integerAt(pointer(liveRow,4),i);
   total=(total+integerAt(values,entry))|0;
   const stamp=integerAt(pointer(manager,0x30),entry);if(stamp>time.field0)time.field0=stamp;
  }
  return divide(total,size);
 }
 function evaluate(personality,token){const stamp=call('nextUnixTime',null);if(!Number.isInteger(stamp)||stamp<-2147483648||stamp>2147483647)throw Error('Native willingness requires signed time_t.');return evaluateAt(personality,token,{field0:stamp});}
 function evaluateAt(personality,token,time){
  const owner=pointer(personality,0x14),heap=nativeRuntimeMemoryFor(personality)||nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native willingness requires shared personality.');
  const bytes=call('getNativePersonalityWillingnessStackBytes',16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native willingness requires exact16-byte scratch.');
  const stack=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,stack);views.pointers.add(4);const temporary=views.record(0,16);
  let owned=false;
  const cleanup=()=>createNativeGenomeStartup(owner,world).deleteAttitudes(temporary,0);
  try{
   temporary.field4=null;temporary.field8=0;temporary.fieldc=22;
   temporary.field4=call('allocateNativePetConstruction',0x2c0);if(nil(temporary.field4)){call('handleNativePersonalityAllocationFailure463ff0',0x2c0);throw Error('Native allocation failure handler returned.');}
   heap.bytes(temporary.field4).fill(0);temporary.field0=0x5bf444;owned=true;
   const rows=nativeGenomeValues(temporary.field4,32);
   for(let i=0;i<22;i++){const row=rows[i];row.fieldc=100;row.flag10=1;row.flag11=0;row.flag12=0;row.field0=0x5b6888;row.field4=-1;row.field8=0;row.field14=0;row.field18=60;row.field1c=0;row.field0=0x5b68a0;}
   temporary.field8=22;temporary.field0=0x5bf44c;
   const actor=pointer(personality,0x14),score=compare(actor.execution.field4b64.field5bb84,temporary);
   owned=false;cleanup();
   const liveOwner=pointer(personality,0x14),sum=(score+adjustment(liveOwner.execution.field4b64.field5bb7c,token,time))|0;
   heap.releaseStackStorage(stack);return Math.max(0,Math.min(100,sum));
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(owned)cleanup();heap.releaseStackStorage(stack);}throw error;}
 }
 return{evaluate,evaluateAt,compare,adjustment};
}
