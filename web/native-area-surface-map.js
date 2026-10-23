import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';

//SurfaceMap4eaff0 binary constructor, XMemory fread4914c0 and4eae90 deletion.
//Header order: field14, widthfieldc, heightfield10 (signed DWORDs), then
//width*height bytes, then two height-DWORD arrays. No image format is inferred.
//Short reads leave calloc bytes intact and advance only by copied bytes.
//getNativeAreaSurfaceMapScratch(0x20) provides actual automatic XMemory storage.
export function createNativeAreaSurfaceMap(world){
 const fail=n=>{throw new Error(`Native Area SurfaceMap requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0;
 const bytes=p=>{const heap=nativeRuntimeMemoryFor(p);if(!heap)fail('actual shared bytes');return heap.bytes(p);};
 const view=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 const rawOps=createNativeRawMemory(world),destruction=createNativeMemoryDestruction(world);
 function storage(raw){const c=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);for(const n of [0,8,24,28])c.pointers.add(n);return c.record(0,32);}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.code=1;state.parameter=String(n|0);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('SurfaceMap allocation failure.'),{nativeCode:state.code,parameter:state.parameter});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function read(memory,destination,size,count){
  const alreadyLocked=!nil(memory.field4);
  if(!alreadyLocked)rawOps.lock(memory,0,0);
  let amount=Math.imul(size,count);const total=memory.field8,position=memory.field14;
  if(((position+amount)|0)>total)amount=(total-position)|0;
  const length=amount>>>0;let i=0;
  const source=length?view(memory.field4):null,target=length?view(destination):null;
  for(;i+4<=length;i+=4){const word=source.getUint32(position+i,true);target.setUint32(i,word,true);}
  for(;i<length;i++)target.setUint8(i,source.getUint8(position+i));
  if(!alreadyLocked)rawOps.unlock(memory);
  memory.field14=(memory.field14+amount)|0;
  if((size>>>0)===0)fail('nonzero native unsigned DIV divisor');
  return Math.floor((amount>>>0)/(size>>>0));
 }
 function construct(raw,path,library){
  const result=storage(raw);
  result.field8=null;result.fieldc=0;result.field10=0;result.field14=0;result.field18=null;result.field1c=null;result.field4=-1;result.field0={address:0x5bc124};
  const scratch=call('getNativeAreaSurfaceMapScratch',32),memory=rawOps.construct(scratch,library);
  try{
   const status=world.loadRawMemoryFile===undefined?createNativeMemoryLoading(world).load(memory,path,'rb',0,1):call('loadRawMemoryFile',memory,path,'rb',0,1);
   if(status===0){
    read(memory,bytes(raw).subarray(20,24),4,1);read(memory,bytes(raw).subarray(12,16),4,1);read(memory,bytes(raw).subarray(16,20),4,1);
    const pixels=allocate(Math.imul(result.field10,result.fieldc));const count=Math.imul(result.field10,result.fieldc);result.field8=pixels;read(memory,pixels,1,count);
    const first=allocate(result.field10<<2),firstCount=result.field10;result.field18=first;read(memory,first,4,firstCount);
    const second=allocate(result.field10<<2),secondCount=result.field10;result.field1c=second;read(memory,second,4,secondCount);
   }
  }catch(e){if(Number.isInteger(e?.nativeCode))destruction.destroy(memory);throw e;}
  destruction.destroy(memory);return result;
 }
 function destroy(value,flags=0){const s=storage(value);const first=s.field8;s.field0={address:0x5bc124};free(first);free(s.field18);free(s.field1c);if(flags&1)free(nativeRuntimeMemoryFor(value).owner(value));return value;}
 return {construct,read,destroy};
}
