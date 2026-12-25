import { createNativeLoadStringA } from './native-load-string.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeMemoryResourceLoading } from './native-memory-resource-loading.js';
import { createNativeMemoryDestruction } from './native-memory-destruction.js';
import { createNativeResourceLibrary } from './native-resource-library.js';

// GetDefaultLoadInfoFromDLL463880, LoadInfo4c8f70/4c9090 and DLL GetLoadInfo.
// Original byte ranges and all 32 forwarding exports are pinned by
// tests/petz/test_native_breed_load_info.py. The vector owns calloc storage; raw
// resource memory owns a cloned library, while parse borrows its input library.
// getLoadInfo additionally deletes that input after the parser returns.
// Caller supplies initial automatic bytes through getNativeLoadInfoStackBytes;
// padding306..307 is deliberately never initialized by the native constructor.
// Win32 LoadStringA uses numeric RT_STRING lookup; non-ASCII ANSI conversion and
// locale-sensitive stricmp require explicit platform callbacks when reached.
const SIZE=0x430, nil=value=>value===null||value===0;
const fail=name=>{throw new Error(`Native breed LoadInfo requires ${name}.`);};
const rowsCache=new WeakMap(),infoCache=new WeakMap();
// A custom item has its own catalog and save identity. Keep selector behavior
// and the internal filmstrip and clothing names from the verified template.
const itemAliases=new WeakMap();
export function registerNativeItemAlias(module,template,id,name,sprayEffect){
  itemAliases.set(module,{template,id,name,sprayEffect});
}
export function nativeItemAlias(module){
  return itemAliases.get(module)??null;
}
export function nativeToySprayEffect(actor){
  return itemAliases.get(actor.execution.field4?.field10)?.sprayEffect;
}
// A dispenser's class belongs to the template, but selector 1 must use the
// same file as selector 0. The Small library retains the actual download.
export function nativeToyDispenserPath(actor){
  const s=actor.execution;
  if(itemAliases.has(s.field4?.field10))return string(s.field3896);
  return '\\Resource\\'+s.field0.module.container.replaceAll('/','\\');
}
function backing(value){const result=value instanceof Uint8Array?value:value?.backing;if(!(result instanceof Uint8Array))fail('byte backing');return result;}
function ansi(value){
  if(typeof value==='string'){
    const text=value.split('\0',1)[0];if([...text].some(char=>char.charCodeAt(0)>255))fail('ANSI bytes');
    return Uint8Array.from([...text].map(char=>char.charCodeAt(0)).concat(0));
  }
  return backing(value);
}
function length(value){const end=value.indexOf(0);if(end<0)fail('terminated ANSI bytes');return end;}
function string(value){return String.fromCharCode(...value.subarray(0,length(value)));}
// REP MOVSD captures each DWORD immediately before its corresponding store.
export function copyNativeLoadInfoBytes(destination,source,count){
  destination=backing(destination);source=backing(source);
  if(count<0||count>source.length||count>destination.length)fail('bounded native copy');
  const input=new DataView(source.buffer,source.byteOffset,source.byteLength),output=new DataView(destination.buffer,destination.byteOffset,destination.byteLength);
  let i=0;for(;i+4<=count;i+=4){const word=input.getUint32(i,true);output.setUint32(i,word,true);}
  for(;i<count;i++)destination[i]=source[i];
}
function strcpy(destination,source){
  if(typeof source==='string'){
    const end=source.indexOf('\0'),size=end<0?source.length:end;
    for(let i=0;i<size;i++)if(source.charCodeAt(i)>255)fail('ANSI bytes');
    const bytes=backing(destination);
    if(size>=bytes.length)fail('bounded native copy');
    for(let i=0;i<size;i++)bytes[i]=source.charCodeAt(i);
    bytes[size]=0;
    return;
  }
  source=backing(source);copyNativeLoadInfoBytes(destination,source,length(source)+1);
}
export function nativeLoadInfoStorage(value){
  if(infoCache.has(value))return infoCache.get(value);
  const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('shared heap LoadInfo');
  const bytes=backing(value);if(bytes.length<SIZE)fail('0x430 bytes');
  const owner=heap.owner(value),offset=bytes.byteOffset-heap.bytes(owner).byteOffset;
  const views=createNativeHeapRecordViews(heap,owner),info=views.record(offset,SIZE,{words:[0,0x31c,0x31e]});
  for(const [offset,size]of[[2,256],[0x102,256],[0x202,260],[0x320,16],[0x330,256]])views.embed(info,`field${offset.toString(16)}`,bytes.subarray(offset,offset+size));
  infoCache.set(value,info);return info;
}
export function nativeLoadInfoRows(value){
  if(nil(value))return value;if(rowsCache.has(value))return rowsCache.get(value);
  const bytes=backing(value),heap=nativeRuntimeMemoryFor(value);if(!heap||bytes.length%SIZE)fail('LoadInfo vector backing');
  const result=Array.from({length:bytes.length/SIZE},(_,index)=>nativeLoadInfoStorage(heap.bytes(value,index*SIZE,SIZE)));
  Object.defineProperty(result,'backing',{value:bytes});heap.bindView(result,value);rowsCache.set(value,result);return result;
}
export function createNativeBreedLoadInfo(world,explicitHeap=null,adaptRecordId=null){
  const call=(name,...args)=>{
    if(typeof world?.[name]!=='function')fail(name);const result=world[name](...args);
    if(result?.then)fail(`synchronous ${name}`);return result;
  };
  function construct(value,id=-1,name=null){
    const info=nativeLoadInfoStorage(value),bytes=info.backing,data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
    data.setInt16(0,-1,true);bytes.fill(0,2,0x306);
    for(const offset of[0x308,0x30c,0x310])data.setInt32(offset,-1,true);
    data.setInt32(0x314,0,true);data.setInt32(0x318,0x0acb0003,true);
    data.setInt16(0x31c,0,true);data.setInt16(0x31e,0,true);
    if(!nil(name)){strcpy(info.field2,name);strcpy(info.field102,name);}
    info.field320.fill(0);
    info.field0=(id&65535)===65535?-1:call('mapNativeLoadInfoId',id);
    info.field330.fill(0);if(!nil(name))strcpy(info.field330,name);
    return info;
  }
  function variant(info,name,id,flags){
    info.field0=id;strcpy(info.field2,name);strcpy(info.field102,name);strcpy(info.field330,name);
    info.field308=(info.field308+1)|0;info.field314=flags;return info;
  }
  function loadString(module,id,destination,capacity){
    if(world.loadNativeLoadInfoString!==undefined)return call('loadNativeLoadInfoString',module,id,destination,capacity);
    return createNativeLoadStringA(world).loadStringA(module,id,destination,capacity);
  }
  function allocate(heap,size){
    const allocation=call('allocateNativePetConstruction',Math.max(size>>>0,1));
    if(!nil(allocation)){heap.bytes(allocation).fill(0);return allocation;}
    const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;
    call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
    throw Object.assign(new Error(`Native LoadInfo allocation failed (${state.code}).`),{nativeCode:state.code,code:state.code,parameter:state.parameter});
  }
  function append(vector,source,heap){
    const needed=(vector.field4+1)|0;
    if(needed>vector.field8){
      const capacity=Math.max(needed,1,(vector.field8*2)|0),old=vector.field0;
      vector.field8=capacity;
      const allocation=allocate(heap,Math.imul(capacity,SIZE)>>>0);vector.field0=allocation;
      const destination=nativeLoadInfoRows(allocation),count=vector.field4;
      for(let i=0;i<count;i++){destination[i].backing.fill(0);construct(destination[i]);}
      for(let i=0;i<vector.field4;i++)copyNativeLoadInfoBytes(destination[i],nativeLoadInfoRows(old)[i],SIZE);
      if(!nil(old))call('freeNativePetConstruction',old);
    }
    vector.field4=(vector.field4+1)|0;
    const destination=nativeLoadInfoRows(vector.field0)[vector.field4-1];if(!destination)fail('published vector row');
    destination.backing.fill(0);construct(destination);copyNativeLoadInfoBytes(destination,source,SIZE);
  }
  function parse(vector,type,path,library){
    const heap=explicitHeap??nativeRuntimeMemoryFor(vector)??nativeRuntimeMemoryFor(library);if(!heap)fail('shared runtime heap');
    const stackBytes=backing(call('getNativeLoadInfoStackBytes',0x450));if(stackBytes.length!==0x450)fail('0x450 stack bytes');
    const stack=heap.registerStackStorage(stackBytes),info=construct(heap.bytes(stack,0x20,SIZE));
    const raw=createNativeRawMemory(world),memory=heap.bytes(stack,0,0x20);
    let constructed=false;
    const done=success=>{constructed=false;createNativeMemoryDestruction(world).destroy(memory);heap.releaseStackStorage(stack);return success;};
    try{
      raw.construct(memory,library);constructed=true;
      info.field310=type;info.field308=0;strcpy(info.field202,path);
      const module=call('getRawMemoryLibraryHandles',library)[0];
      loadString(module,1000,info.field2,256);loadString(module,1001,info.field102,256);
      if(loadString(module,1004,info.field330,256)===0)strcpy(info.field330,info.field102);
      if(createNativeMemoryResourceLoading(world).load(memory,10,1003,0,0)!==0)return done(false);
      const resource=backing(raw.lock(memory,false,false)),data=new DataView(resource.buffer,resource.byteOffset,resource.length);
      const count=data.getInt32(0,true);if(count<1||memory.field8!==((Math.imul(count,72)+4)|0))return done(false);
      info.field0=data.getInt16(0x44,true);
      // Explicit compatibility callers adapt a descriptor ID before the native
      // duplicate check. The default original parser and source bytes are unchanged.
      const alias=type===2&&itemAliases.get(module);
      if(adaptRecordId!==null)info.field0=adaptRecordId(alias?.template??module,0,resource.subarray(4,36),info.field0);
      if(alias){
        // The registry permits a second record for reviewed dispensers.
        // Only the primary gets a custom ID. The child keeps its template
        // type and name and is resolved by the alias path and selector.
        if(count>2)return done(false);
        info.field0=alias.id;
        strcpy(info.field2,alias.name);strcpy(info.field102,alias.name);strcpy(info.field330,alias.name);
      }
      const pathname=string(ansi(path)),slash=pathname.lastIndexOf('\\');
      let basename=slash>=0&&slash+1<pathname.length?pathname.slice(slash+1):pathname;
      const dot=basename.lastIndexOf('.');if(dot>=0)basename=basename.slice(0,dot);
      const compare=(left,right)=>{
        if(world.compareNativeLoadInfoNames!==undefined)return call('compareNativeLoadInfoNames',left,right)===0;
        if([...left,...right].some(char=>char.charCodeAt(0)>=128))fail('compareNativeLoadInfoNames for non-ASCII ANSI names');
        return left.toLowerCase()===right.toLowerCase();
      };
      if(!compare(basename,string(info.field102)))return done(false);
      for(let i=0;i<vector.field4;i++)if(nativeLoadInfoRows(vector.field0)[i].field0===info.field0)return done(false);
      if(type===2){const dot=pathname.lastIndexOf('.'),extension=dot<0?'':pathname.slice(dot+1),clothing=info.field0>=15000;
        if((compare(extension,'toy')&&clothing)||(compare(extension,'clo')&&!clothing))return done(false);}
      info.field314=data.getInt32(0x48,true);
      if(!(info.field314&1)&&!nil(call('getShlGlobals'))&&call('getShlGlobals').field30===0)return done(false);
      append(vector,info,heap);
      for(let index=1;index<data.getInt32(0,true);index++){
        const offset=4+index*72;
        const originalId=data.getInt32(offset+64,true),id=adaptRecordId===null?originalId:adaptRecordId(alias?.template??module,index,resource.subarray(offset,offset+32),originalId);
        variant(info,resource.subarray(offset+32),id,data.getInt32(offset+68,true));
        append(vector,info,heap);
      }
      raw.unlock(memory);return done(true);
    }catch(error){
      if(Number.isInteger(error?.nativeCode)){
        if(constructed)createNativeMemoryDestruction(world).destroy(memory);
        heap.releaseStackStorage(stack);
      }
      throw error;
    }
  }
  // Every original DLL forwards463880 then deletes the supplied library. EAX
  // is the deletion result when nonnull; the wrapper does not preserve AL.
  function getLoadInfo(vector,type,path,library){
    const result=parse(vector,type,path,library);
    return nil(library)?result:createNativeResourceLibrary(world).deleteLibrary(library,1);
  }
  return {parse,getLoadInfo,construct,variant,loadString};
}
