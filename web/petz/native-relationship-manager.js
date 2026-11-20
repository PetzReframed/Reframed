import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { NATIVE_REFERENCE_LINK_BASE_VTABLE, NATIVE_REFERENCE_LINK_VTABLE,
  NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,
  NATIVE_TEXTURE_REFERENCE_LINK_VTABLE, NATIVE_TEXTURE_CACHE_LINK_VTABLE, createNativeReferenceLink } from './native-reference-link.js';

// RelationshipManager5310f0. Its identity rows are36 bytes, category rows20,
// and index/value/time vectors are DWORD arrays. Capacity stores precede
// allocations; copied rows own independent index vectors. No Set substitutes.
export function createNativeRelationshipManager(world) {
  const fail=detail=>{throw new Error(`Native relationship manager requires ${detail}.`);};
  const call=(name,...args)=>{
    if(typeof world?.[name]!=='function')fail(name);
    const value=world[name](...args);
    if(value&&typeof value.then==='function')fail(`synchronous ${name}`);
    return value;
  };
  const contexts=new WeakMap();
  const ctx=raw=>{
    if(!contexts.has(raw)) {
      const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared heap backing');
      contexts.set(raw,createNativeHeapRecordViews(heap,raw));
    }
    return contexts.get(raw);
  };
  const alloc=size=>call('allocateNativePetConstruction',size>>>0);
  const free=raw=>{if(raw!==null&&raw!==0)call('freeNativePetConstruction',raw);};
  function vector(owner,offset) {
    return {
      get pointer(){return owner[`field${offset.toString(16)}`];},
      set pointer(v){owner[`field${offset.toString(16)}`]=v;},
      get count(){return owner[`field${(offset+4).toString(16)}`];},
      set count(v){owner[`field${(offset+4).toString(16)}`]=v;},
      get capacity(){return owner[`field${(offset+8).toString(16)}`];},
      set capacity(v){owner[`field${(offset+8).toString(16)}`]=v;},
    };
  }
  const bytes=raw=>nativeRuntimeMemoryFor(raw).bytes(raw);
  const word=(raw,index)=>new DataView(bytes(raw).buffer,bytes(raw).byteOffset).getInt32(index*4,true);
  const put=(raw,index,value)=>new DataView(bytes(raw).buffer,bytes(raw).byteOffset).setInt32(index*4,value,true);
  function reserve(v,wanted) {
    if(wanted<=v.capacity)return;
    const old=v.pointer;v.capacity=Math.max((v.capacity*2)|0,1,wanted);
    v.pointer=alloc(Math.imul(v.capacity,4));
    bytes(v.pointer).fill(0,0,v.count*4);
    const count=v.count,target=v.pointer;
    for(let i=0;i<count;i++)put(target,i,word(old,i));
    free(old);
  }
  function append(v,value) {
    reserve(v,(v.count+1)|0);
    const index=v.count,pointer=v.pointer;v.count=(index+1)|0;
    put(pointer,index,0);put(pointer,index,value);
  }
  function row(raw,index,size) {
    const c=ctx(raw),base=index*size;c.pointers.add(base+4);
    return c.record(base,size,{words:[size===36?32:16]});
  }
  function constructRows(raw,start,count,size) {
    bytes(raw).fill(0,start*size,(start+count)*size);
    for(let i=0;i<count;i++) {
      const value=row(raw,start+i,size);
      value.field4=null;value.field8=0;value.fieldc=0;
      value.field4=alloc(0);
      if(size===36) { for(const offset of [16,20,24,28])value[`field${offset.toString(16)}`]=0;value.field20=-1; }
      value.field0=size===36?0x5bf46c:0x5bf464;
    }
  }
  function destroyRow(value) {
    value.field0=0x5bf47c;
    if(value.field4!==null&&value.field4!==0) {free(value.field4);value.field4=null;}
  }
  function copyRow(destination,source,size) {
    const v=vector(destination,4),count=source.field8;
    reserve(v,count);
    if(count>v.count)bytes(v.pointer).fill(0,v.count*4,count*4);
    v.count=count;
    const input=source.field4,output=v.pointer;
    for(let i=0;i<count;i++)put(output,i,word(input,i));
    if(size===36)for(const offset of [16,20,24,28])destination[`field${offset.toString(16)}`]=source[`field${offset.toString(16)}`];
    const key=size===36?'field20':'field10';destination[key]=source[key];
  }
  function appendRow(v,size) {
    const wanted=(v.count+1)|0;
    if(wanted>v.capacity) {
      const old=v.pointer;v.capacity=Math.max((v.capacity*2)|0,1,wanted);
      v.pointer=alloc(Math.imul(v.capacity,size));
      constructRows(v.pointer,0,v.count,size);
      const count=v.count,target=v.pointer;
      for(let i=0;i<count;i++)copyRow(row(target,i,size),row(old,i,size),size);
      const destroyCount=v.count;
      for(let i=0;i<destroyCount;i++)destroyRow(row(old,i,size));
      free(old);
    }
    const index=v.count;v.count=(index+1)|0;
    const pointer=v.pointer;constructRows(pointer,index,1,size);
    return row(pointer,index,size);
  }
  function add(raw,reference,category,value,dispatch) {
    const c=ctx(raw),manager=c.record(0,0x48);
    for(const offset of [0xc,0x18,0x24,0x30])c.pointers.add(offset);
    const links=createNativeReferenceLink(world);
    let temporary=null;
    try {
      const identity=new Uint8Array(16);let id=-1;
      if(reference.fieldc!==null&&reference.fieldc!==0) {
        const pet=dispatch.isPet(reference.fieldc),target=reference.fieldc;
        const input=pet?dispatch.guid(target):new Uint8Array(16);
        id=dispatch.identifier(target);
        identity.set(input);
      }
      const identities=vector(manager,0xc),categories=vector(manager,0x18);
      const count=identities.count;let identityIndex=count;
      for(let i=0;i<count;i++) {
        const candidate=row(identities.pointer,i,36);
        if(dispatch.equal(identity,bytes(candidate).subarray(16,32)) && (candidate.field20&0xffff)===(id&0xffff)) {identityIndex=i;break;}
      }
      function appendTemporary(v,size,fill) {
        //533310's temporary owns even the zero-byte allocation.
        temporary={field4:null,field8:0,fieldc:0};temporary.field4=alloc(0);temporary.field0=0x5bf47c;
        fill(temporary);temporary.field0=size===36?0x5bf46c:0x5bf464;
        const result=appendRow(v,size);copyRow(result,temporary,size);
        destroyRow(temporary);temporary=null;
      }
      if(identityIndex===count) {
        identityIndex=identities.count;
        appendTemporary(identities,36,t=>{
          const d=new DataView(identity.buffer);
          for(const offset of [0,4,8,12])t[`field${(offset+16).toString(16)}`]=d.getInt32(offset,true);
          t.field20=id;
        });
      }
      const categoryCount=categories.count,categoryPointer=categories.pointer;let categoryIndex=categoryCount;
      for(let i=0;i<categoryCount;i++)if((row(categoryPointer,i,20).field10&0xffff)===(category&0xffff)) {categoryIndex=i;break;}
      if(categoryIndex===categoryCount)appendTemporary(categories,20,t=>{t.field10=category;});
      const categoryRow=row(categories.pointer,categoryIndex,20),identityRow=row(identities.pointer,identityIndex,36);
      let shared=null;
      outer:for(let i=0;i<identityRow.field8;i++)for(let j=0;j<categoryRow.field8;j++) {
        if(word(identityRow.field4,i)===word(categoryRow.field4,j)){shared=word(identityRow.field4,i);break outer;}
      }
      const values=vector(manager,0x24),times=vector(manager,0x30);
      if(shared!==null) {
        put(values.pointer,shared,(word(values.pointer,shared)+value)|0);
        put(values.pointer,shared,Math.max(-100,Math.min(100,word(values.pointer,shared))));
        const now=call('nextUnixTime',null);
        if(!Number.isInteger(now)||now< -0x80000000||now>0x7fffffff)fail('signed time_t');put(times.pointer,shared,now);
      } else {
        append(vector(identityRow,4),values.count);
        append(vector(row(categories.pointer,categoryIndex,20),4),values.count);
        append(values,Math.max(-100,Math.min(100,value)));
        const now=call('nextUnixTime',null);
        if(!Number.isInteger(now)||now< -0x80000000||now>0x7fffffff)fail('signed time_t');append(times,now);
      }
      links.destroy(reference,0);
    } catch(error) {
      if(Number.isInteger(error?.nativeCode)) {
        if(temporary)destroyRow(temporary);
        links.destroy(reference,0);
      }
      throw error;
    }
  }
  //530fa0 and deleting wrapper530d40. Five vectors unwind in reverse
  // construction order; state4 excludes the already-entered tail vector.
  function destroy(manager) {
    const links=createNativeReferenceLink(world);
    let state=4;
    const release=offset=>{
      const v=vector(manager,offset);
      if(v.pointer!==null&&v.pointer!==0){free(v.pointer);v.pointer=null;}
    };
    function rows(offset,size) {
      const v=vector(manager,offset),storage=v.pointer,count=v.count;
      if(!Number.isInteger(count))fail('destruction count DWORD');
      for(let i=0;i<(count>>>0);i++) {
        const value=row(storage,i,size);
        if([0x5bf46c,0x5bf464,0x5bf47c].includes(value.field0))destroyRow(value);
        else call('destroyNativeRelationshipRow',value,0);
      }
      release(offset);
    }
    function head() {
      manager.field0={address:0x5a76d0};
      state=5;
      while(manager.field4!==manager) {
        const link=manager.field4;
        if(link?.field0===NATIVE_REFERENCE_LINK_BASE_VTABLE)links.detach(link);
        else if([NATIVE_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
          NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,
          NATIVE_TEXTURE_CACHE_LINK_VTABLE].includes(link?.field0))links.unlink(link);
        else call('unlinkReferenceLink',link,link?.field0);
      }
      links.destroy(manager,0);
    }
    manager.field0={address:0x5bf454};
    try {
      // Tail36-byte records invoke535160 ->4098f0(RET) directly, not virtual.
      release(0x3c);
      state=3;release(0x30);
      state=2;release(0x24);
      state=1;rows(0x18,20);
      state=0;rows(0xc,36);
      head();
    } catch(error) {
      if(Number.isInteger(error?.nativeCode)) {
        if(state===5)links.destroy(manager,0);
        else {
          if(state>=4)release(0x30);
          if(state>=3)release(0x24);
          if(state>=2)rows(0x18,20);
          if(state>=1)rows(0xc,36);
          head();
        }
      }
      throw error;
    }
  }
  function deleteManager(manager,flags=1) {
    destroy(manager);
    if(flags&1)free(manager);
    return manager;
  }
  return {add,destroy,deleteManager,vector,row,constructRows,destroyRow,copyRow};
}
