import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE} from './native-reference-link.js';

//4b9970..4b9b55: borrowed scene snapshot -> owning16-byte SpriteReference rows.
//4b9460 constructs rows;4b9b60 destroys/frees an old buffer;4b9ba0 grows it.
//The fifth C argument (excluded reference) is never read by this native body.
//All32 automatic bytes are initialized before use; no arbitrary scratch input
//is needed. Native EH retires the active temporary reference and pointer vector,
//but leaves all completed stores and references in the caller's output intact.
export function createNativeSocialCandidateQuery(world){
 const fail=name=>{throw new Error(`Native social candidate query requires ${name}.`);};
 const nil=value=>value===null||value===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const heapFor=value=>nativeRuntimeMemoryFor(value)??fail('shared heap storage');
 const links=createNativeReferenceLink(world),sceneQuery=createNativeSceneCandidateQuery(world);
 const cache=new WeakMap();
 function refAt(raw,index){
  const heap=heapFor(raw),owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-owner.byteOffset+Math.imul(index,16);
  let views=cache.get(owner);if(!views){views=createNativeHeapRecordViews(heap,owner);cache.set(owner,views);}
  for(const at of [0,4,8,12])views.pointers.add(offset+at);
  const projected=views.record(offset,16),reference=heap.resolvePointer(heap.token(projected));
  // Publishing vector.field0 may have already made the raw allocation the
  // canonical pointer at offset0. Intrusive links must read/write that same
  // object through bytes, rather than attach detached JS fields to it.
  if(reference instanceof Uint8Array&&reference!==projected)for(const at of [0,4,8,12])if(Object.getOwnPropertyDescriptor(reference,`field${at.toString(16)}`)?.configurable!==false)Object.defineProperty(reference,`field${at.toString(16)}`,{
   configurable:true,enumerable:true,get:()=>heap.readPointer(owner,offset+at),set:value=>heap.writePointer(owner,offset+at,value),
  });
  return reference;
 }
 function allocate(size){
  const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native social candidate allocation failed.'),{nativeCode:state.code,parameter:state.parameter});}
  heapFor(raw).bytes(raw).fill(0);return raw;
 }
 const free=raw=>{if(!nil(raw))call('freeNativePetConstruction',raw);};
 function constructReference(ref,table){ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=table;return ref;}
 function constructRows(raw,index,count,table=NATIVE_SPRITE_REFERENCE_LINK_VTABLE){
  heapFor(raw).bytes(raw,Math.imul(index,16),Math.imul(count,16)>>>0).fill(0);
  for(let i=0;i<(count>>>0);i++){constructReference(refAt(raw,index+i),table);}
 }
 function destroyRows(raw,count){
  for(let i=0;i<(count>>>0);i++){
   const ref=refAt(raw,i),table=ref.field0;
   if(table===NATIVE_SPRITE_REFERENCE_LINK_VTABLE||table===NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE)links.destroy(ref,0);
   else call('invokeNativeSocialCandidateReferenceVirtual',ref,table,8,0);
  }
 }
 function reserve(output,capacity,table=NATIVE_SPRITE_REFERENCE_LINK_VTABLE){
  const old=output.field0;output.field8=capacity;
  const next=allocate(Math.imul(capacity,16)),initial=output.field4;output.field0=next;
  constructRows(next,0,initial,table);
  const count=output.field4,destination=output.field0;
  for(let i=0;i<count;i++)links.assign(refAt(destination,i),refAt(old,i).fieldc);
  destroyRows(old,output.field4);free(old);
 }
 function appendNull(output,table=NATIVE_SPRITE_REFERENCE_LINK_VTABLE){
  const needed=(output.field4+1)|0;
  if(needed>output.field8)reserve(output,Math.max(1,(output.field8*2)|0,needed),table);
  const count=(output.field4+1)|0,raw=output.field0;output.field4=count;
  constructRows(raw,count-1,1,table);return refAt(raw,count-1);
 }
 function collect(scene,output,filter,flags,hostMethod,table=NATIVE_SPRITE_REFERENCE_LINK_VTABLE){
  const heap=nativeRuntimeMemoryFor(output)??heapFor(output.field0),raw=heap.registerStackStorage(new Uint8Array(hostMethod?36:32)),views=createNativeHeapRecordViews(heap,raw),shift=hostMethod?4:0;
  for(const at of [4,16,20,24,28])views.pointers.add(at+shift);
  if(hostMethod){views.pointers.add(0);views.record(0,4).field0=scene;}
  const temporary=views.record(4+shift,12),reference=views.record(16+shift,16);let ready=false,active=false;
  try{
   temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(0);ready=true;
   if(flags&16){flags^=16;destroyRows(output.field0,output.field4);output.field4=0;}
   const before=output.field4;new DataView(raw.buffer,raw.byteOffset,raw.length).setInt32(shift,before,true);
   sceneQuery.enumerate(scene,temporary,filter,flags);
   if(temporary.field4!==0){
    const capacity=Math.max((output.field4*2)|0,(output.field4+temporary.field4)|0);
    if(capacity>output.field8)reserve(output,capacity,table);
    for(let index=0;index<temporary.field4;index++){
     // A live base allocation's slot reads as its pointerWords element does
     // (without building that accessor array for each fresh temporary).
     const words=temporary.field0,slots=nativeRuntimePointerSlots(words),target=slots!==null&&index<slots.count?slots.read(index*4):heapFor(words).pointerWords(words)[index];
     constructReference(reference,table);active=true;links.assign(reference,target);
     const destination=appendNull(output,table);links.assign(destination,reference.fieldc);links.destroy(reference,0);active=false;
    }
   }
   const count=(output.field4-before)|0;free(temporary.field0);heap.releaseStackStorage(raw);return count;
  }catch(error){
   if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(reference,0);if(ready)free(temporary.field0);heap.releaseStackStorage(raw);}
   throw error;
  }
 }
 const query=(scene,output,filter,flags=0,_ignoredExclude)=>collect(scene,output,filter,flags,false);
 const hostChildren=(host,output,filter,flags=0)=>collect(host,output,filter,flags,true);
 const petCandidates=(scene,output,filter,flags=0,_ignoredExclude)=>collect(scene,output,filter,flags,false,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE);
 return {query,hostChildren,petCandidates,appendNull,reserve,refAt,constructRows,destroyRows,hostServices:{enumerateNativeSocialCandidates:query}};
}
