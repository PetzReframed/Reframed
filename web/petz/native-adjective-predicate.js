import {nativeRuntimeMemoryFor,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
// Each column has a pointer, a count and a capacity. Keep the names
// constant while reading the live fields again after allocation callbacks.
const adjectives=['field10','field14','field18'],operators=['field1c','field20','field24'],thresholds=['field28','field2c','field30'];
const columns=[adjectives,operators,thresholds];
export const NATIVE_ADJECTIVE_PREDICATE_TABLE=Object.freeze({address:0x5b1554});
//4b6510/4cf360 construction,4b9240 append,49e130 destruction,
//4ca170 predicate and4ca4b0 comparator. Three actual owned DWORD vectors.
//52d350 reuses a retired predicate's stack address: construction must retain
//the heap's canonical receiver identity for its reconstructed self pointers.
export function createNativeAdjectivePredicate(world){
 const fail=n=>{throw new Error(`Native adjective predicate requires ${n}.`);};
 const call=(n,...a)=>{const f=world[n];if(typeof f!=='function')fail(n);const v=f.apply(world,a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const nil=v=>v===null||v===0,links=createNativeReferenceLink(world);
 // A DataView over the owning heap's bytes(p); the heap's own byte access
 // reuses one per allocation instead of a new view per DWORD.
 const data=p=>nativeRuntimeByteDataView(p)??fail('actual shared vector bytes');
 function alloc(size){const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native adjective allocation failure.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function construct(raw,mode=0){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<0x34)fail('shared0x34 record');const owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const o of [0,4,8,16,28,40])views.pointers.add(offset+o);const projected=views.record(offset,0x34),r=heap.resolvePointer(heap.token(projected));r.field8=r;r.field4=r;r.field0={address:0x5b1574};r.fieldc=mode;let stage=-1;
  try{for(const [items,used,limit] of columns){r[items]=null;r[used]=0;r[limit]=0;r[items]=alloc(0);stage++;}r.field0=NATIVE_ADJECTIVE_PREDICATE_TABLE;r.fieldc=mode;return r;}catch(e){if(Number.isInteger(e?.nativeCode)){for(let i=stage;i>=0;i--){const key=columns[i][0];free(r[key]);r[key]=null;}links.destroy(r,0);}throw e;}
 }
 function appendWord(r,[items,used,limit],value){
  const wanted=(r[used]+1)|0;
  if(wanted>r[limit]){
   const old=r[items],capacity=Math.max(1,(r[limit]*2)|0,wanted);
   r[limit]=capacity;const replacement=alloc(capacity*4),zero=r[used];r[items]=replacement;
   for(let i=0;i<zero;i++)data(replacement).setInt32(i*4,0,true);
   const count=r[used],destination=r[items];
   for(let i=0;i<count;i++)data(destination).setInt32(i*4,data(old).getInt32(i*4,true),true);
   free(old);
  }
  const index=r[used];r[used]=(index+1)|0;data(r[items]).setInt32(index*4,0,true);
  const word=typeof value==='function'?value():value;data(r[items]).setInt32(index*4,word|0,true);
 }
 function append(r,adjective,operator,threshold){appendWord(r,adjectives,adjective);appendWord(r,operators,operator);appendWord(r,thresholds,threshold);}
 // Module vector appends take a DWORD pointer and dereference it after any
 // reallocation/free callbacks (Adoption3590/3690/3450).
 function appendPointers(r,adjective,operator,threshold){appendWord(r,adjectives,()=>data(adjective).getInt32(0,true));appendWord(r,operators,()=>data(operator).getInt32(0,true));appendWord(r,thresholds,()=>data(threshold).getInt32(0,true));}
 const actorVirtual=(actor,slot,...args)=>call('invokeNativeAdjectivePredicateActorVirtual',actor,(actor.execution??actor).field0,slot,...args);
 function compare(r,actor,index){const offset=Math.imul(index,4),op=data(r.field1c).getInt32(offset,true);if((op>>>0)>5)return false;const thresholds=r.field28,adjective=data(r.field10).getInt32(offset,true),value=actorVirtual(actor,0x18c,adjective),threshold=data(thresholds).getInt32(offset,true);switch(op){case 0:return value===threshold;case 1:return value>=threshold;case 2:return value<=threshold;case 3:return value!==threshold;default:{const difference=(value-threshold)|0,mask=difference>>31,absolute=((difference^mask)-mask)|0;return absolute<(op===4?10:20);}}}
 function invoke(r,table,slot,...args){if(table===NATIVE_ADJECTIVE_PREDICATE_TABLE){if(slot===0x18)return r.field14;if(slot===0x14)return compare(r,...args);if(slot===0xc)return test(r,...args);}return call('invokeUnknownNativeAdjectivePredicateVirtual',r,table,slot,...args);}
 function test(r,actor){const count=invoke(r,r.field0,0x18);if(nil(actor)||(Number(actorVirtual(actor,0x68))&255))return null;const mode=r.fieldc;if(![0,1,2].includes(mode))return null;for(let i=0;i<count;i++){const value=(Number(invoke(r,r.field0,0x14,actor,i))&255)!==0;if(mode===0&&!value||mode===2&&value)return null;if(mode===1&&value)return actor;}return mode===1?null:actor;}
 function destroy(r){const steps=['field28','field1c','field10'].map(key=>()=>{free(r[key]);r[key]=null;});steps.push(()=>{r.field0={address:0x5a76d0};try{while(r.field4!==r)links.unlink(r.field4);}catch(e){if(Number.isInteger(e?.nativeCode)){r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);}throw e;}r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);});let i=0;try{for(;i<steps.length;i++)steps[i]();}catch(e){if(Number.isInteger(e?.nativeCode))for(i++;i<steps.length;i++)steps[i]();throw e;}}
 return {construct,append,appendPointers,test,compare,invoke,destroy};
}
