import {createNativePetTargetRemoval} from './native-pet-target-removal.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeEventLinks} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
export const NATIVE_PET_EVENT_TABLE=Object.freeze({address:0x5be0c4});
// Six distinct links on a new stack frame. Stored event rows can already
// have aliases, so they still use the ordinary record projections.
function eventRefs(heap,raw){
 const views=createNativeHeapRecordViews(heap,raw),project=createNativeEventLinks(heap,raw,views.pointers);
 if(!project)return [nativePetEventRow(raw),reference(views,40),reference(views,56),reference(views,72),reference(views,88)];
 const link=offset=>canonicalReference(project(offset));
 views.pointers.add(0);
 const event=views.record(0,40);
 views.embed(event,'field8',link(8));
 views.embed(event,'field18',link(24));
 return [event,link(40),link(56),link(72),link(88)];
}
function reference(views,offset){
 for(let n=0;n<16;n+=4)views.pointers.add(offset+n);
 return canonicalReference(views.record(offset,16));
}
function canonicalReference(projected){
 const heap=nativeRuntimeMemoryFor(projected),canonical=heap.resolvePointer(heap.token(projected));
 if(canonical!==projected)for(let n=0;n<16;n+=4){
  const key=`field${n.toString(16)}`;
  Object.defineProperty(canonical,key,{configurable:true,get:()=>projected[key],set:v=>{projected[key]=v;}});
 }
 return canonical;
}
export function nativePetEventRow(storage,index=0){const heap=nativeRuntimeMemoryFor(storage);if(!heap)throw Error('Native pet event requires shared storage.');const owner=heap.owner(storage),views=createNativeHeapRecordViews(heap,owner),at=heap.bytes(storage).byteOffset-owner.byteOffset+index*40;views.pointers.add(at);const row=views.record(at,40);views.embed(row,'field8',reference(views,at+8));views.embed(row,'field18',reference(views,at+24));return row;}
//7904ffd90, event constructors4ffb30/519320, insertion4ffc80 and reserve504040.
export function createNativePetEventInsertion(world){
 const nil=x=>x===null||x===0,links=createNativeReferenceLink(world),call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native pet event requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native pet event requires synchronous ${n}.`);return r;};
 function inlineRetire(ref){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}
 function destroy(row){row.field0={address:0x5b87c8};links.destroy(row.field18,0);links.destroy(row.field8,0);}
 function construct(row){constructNativeSpriteReference(row.field8);constructNativeSpriteReference(row.field18);row.field0={address:0x5b87c8};row.field4=-1;row.field0=NATIVE_PET_EVENT_TABLE;}
 function copy(to,from){to.field4=from.field4;links.assign(to.field8,from.field8.fieldc);links.assign(to.field18,from.field18.fieldc);}
 function equal(a,b){return a.field4===b.field4&&a.field8.fieldc===b.field8.fieldc&&a.field18.fieldc===b.field18.fieldc;}
 function constructRows(raw,count){nativeRuntimeMemoryFor(raw).bytes(raw,0,count*40).fill(0);for(let i=0;i<count;i++)construct(nativePetEventRow(raw,i));}
 function reserve(vector,capacity){const old=vector.field0;vector.field8=capacity;const size=Math.imul(capacity,40)>>>0,raw=call('allocateNativePetConstruction',Math.max(size,1));if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native event allocation failed'),{nativeCode:state.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);vector.field0=raw;constructRows(raw,vector.field4);const count=vector.field4,to=vector.field0;for(let i=0;i<count;i++)copy(nativePetEventRow(to,i),nativePetEventRow(old,i));const retired=vector.field4;for(let i=0;i<retired;i++){const row=nativePetEventRow(old,i);if(row.field0?.address!==0x5be0c4)call('invokeUnknownNativePetEventDestructor',row,row.field0,0,0);else destroy(row);}if(!nil(old))call('freeNativePetConstruction',old);}
 function append(actor,event){const vector=actor.execution.field4b48;if(event.field4===11){actor.execution.flag4b54=1;const target=event.field8.fieldc,table=actor.execution.field0,heap=nativeRuntimeMemoryFor(actor),address=(heap.token(actor)+0x4b48)>>>0,id=(address&0xffff0000)|(target.execution.field3694&65535);if(world.invokeNativePetEventOwnerVirtual!==undefined)call('invokeNativePetEventOwnerVirtual',actor,table,0x508,target,id);else createNativePetTargetRemoval(world).invoke(actor,table,0x508,target,id);return;}
  const attachment=actor.execution.field3b64;if(nil(attachment)||nil(castNativeStartupArea(attachment,world)))return;let first=-1,index=0;
  for(;index<vector.field4;index++){if(equal(nativePetEventRow(vector.field0,index),event))break;if(first<0&&nativePetEventRow(vector.field0,index).field4<=-1)first=index;}
  if(index<vector.field4)return;if(first>=0){copy(nativePetEventRow(vector.field0,first),event);return;}
  const needed=(vector.field4+1)|0;if(needed>vector.field8)reserve(vector,Math.max(1,(vector.field8*2)|0,needed));const count=(vector.field4+1)|0,storage=vector.field0;vector.field4=count;const row=nativePetEventRow(storage,count-1);nativeRuntimeMemoryFor(storage).bytes(storage,(count-1)*40,40).fill(0);construct(row);copy(row,event);
 }
 function insert(actor,id,first,second){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet event requires shared actor.');const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));if(nil(first))first=empty();if(nil(second))second=empty();const raw=heap.registerStackStorage(new Uint8Array(104)),[event,outerFirst,outerSecond,innerFirst,innerSecond]=eventRefs(heap,raw),active=[];let ready=false;
  const make=(r,target)=>{constructNativeSpriteReference(r);active.push(r);links.assign(r,target);};
  const retire=r=>{
   inlineRetire(r);
   const index=active.indexOf(r);
   if(index>=0)active.copyWithin(index,index+1);
   active.pop();
  };
  try{make(outerSecond,second);make(outerFirst,first);make(innerSecond,outerSecond.fieldc);make(innerFirst,outerFirst.fieldc);event.field4=id;make(event.field8,innerFirst.fieldc);make(event.field18,innerSecond.fieldc);event.field0={address:0x5b87c8};retire(innerFirst);retire(innerSecond);event.field0=NATIVE_PET_EVENT_TABLE;retire(outerFirst);retire(outerSecond);ready=true;append(actor,event);retire(event.field18);retire(event.field8);}catch(error){if(Number.isInteger(error?.nativeCode)){if(ready)event.field0={address:0x5b87c8};for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 function invoke(actor,table,slot,...args){if(slot===0x790&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return insert(actor,...args);return call('invokeUnknownNativePetEventOwnerVirtual',actor,table,slot,...args);}
 return{insert,invoke,append,reserve,destroy,copy};
}
