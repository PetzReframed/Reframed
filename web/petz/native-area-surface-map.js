import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {clearWideRoomSurfaceHorizons,wideRoomSurfaceHorizonAt,wideRoomSurfaceHorizonSegments} from './native-wide-room-surface-map.js';
export const NATIVE_AREA_SURFACE_MAP_TABLE=Object.freeze({address:0x5bc124});

// Positions outside the native map use its nearest column or row. Material
// lookup remains independent of temporary floor-height corrections.
export function surfaceMapIndex(index,count){
 return Math.min(Math.max(index,0),count-1);
}
export function surfaceMapMaterial(pixels,columns,cellSize,x,y){
 const rows=Math.trunc(pixels.length/columns);
 const column=surfaceMapIndex(Math.trunc(x/cellSize),columns);
 const row=surfaceMapIndex(Math.trunc(y/cellSize),rows);
 return new DataView(pixels.buffer,pixels.byteOffset,pixels.byteLength).getUint8(row*columns+column);
}

// Shared by gameplay and the debug horizon. Temporary floor corrections do not
// rewrite the original map or its cached Classic values.
export function surfaceMapHorizonAt(map,x){
 const extra=wideRoomSurfaceHorizonAt(map,x);if(extra!==undefined)return extra;
 const heap=nativeRuntimeMemoryFor(map),bytes=heap.bytes(map,0,32),data=new DataView(bytes.buffer,bytes.byteOffset,32);
 const values=heap.bytes(heap.readPointer(map,24)),rows=new DataView(values.buffer,values.byteOffset,values.byteLength);
 return rows.getInt32(surfaceMapIndex(Math.trunc(x/data.getInt32(20,true)),Math.min(data.getInt32(16,true),values.byteLength/4))*4,true);
}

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
  result.field8=null;result.fieldc=0;result.field10=0;result.field14=0;result.field18=null;result.field1c=null;result.field4=-1;result.field0=NATIVE_AREA_SURFACE_MAP_TABLE;
  const supplied=call('getNativeAreaSurfaceMapScratch',32),heap=nativeRuntimeMemoryFor(raw),owner=nativeRuntimeMemoryFor(supplied),owned=owner===null||owner===undefined;
  if(owned&&(!(supplied instanceof Uint8Array)||supplied.length<32)||!owned&&(owner!==heap||heap.bytes(supplied).length<32))fail('32-byte automatic storage in SurfaceMap heap');
  const scratch=owned?heap.registerStackStorage(supplied):supplied;
  try{const value=constructBody(raw,path,library,result,scratch);if(owned)heap.releaseStackStorage(scratch);return value;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(scratch);throw error;}
 }
 function constructBody(raw,path,library,result,scratch){
  const memory=rawOps.construct(scratch,library);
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
 function destroy(value,flags=0){const s=storage(value);const first=s.field8;clearWideRoomSurfaceHorizons(value);s.field0=NATIVE_AREA_SURFACE_MAP_TABLE;free(first);free(s.field18);free(s.field1c);if(flags&1)free(nativeRuntimeMemoryFor(value).owner(value));return value;}
 // SurfaceMap::GetLowestHorizonAt4eb590..4eb60f scans inclusive columns.
 function lowestHorizon(value,left,right){
  const s=storage(value),r=call('getShlGlobals').field2ac;
  const clamp=x=>Math.min(Math.max(x|0,r.field0??r.left),(r.field8??r.right)-1);
  const divisor=s.field14;if(divisor===0)fail('nonzero native signed DIV divisor');
  const column=x=>surfaceMapIndex(Math.trunc(clamp(x)/divisor),s.field10);
  const first=column(left),last=column(right),rows=view(s.field18);let result=-1;
  const extra=wideRoomSurfaceHorizonSegments(value);
  if(extra.length){
   if(first>last)return result;
   const from=clamp(left),to=clamp(right);result=surfaceMapHorizonAt(value,from);
   const sample=x=>{if(x>from&&x<=to)result=Math.max(result,surfaceMapHorizonAt(value,x));};
   for(let i=first;i<=last;i++)sample(i*divisor);
   for(const [start,end]of extra){sample(start);sample(end);}
   return result;
  }
  for(let i=first;i<=last;i++)result=Math.max(result,rows.getInt32(i*4,true));
  return result;
 }
 // 4eb560: the cached average horizon (field4, -1 until computed): the unsigned sum of the
 // field10 column horizons divided (unsigned) by their count.
 function averageHorizon(value){
  const s=storage(value);
  const extra=wideRoomSurfaceHorizonSegments(value);
  if(extra.length){
   const count=s.field10,cell=s.field14,width=count*cell,bounds=call('getShlGlobals').field2ac;
   const left=Math.min(0,bounds.field0??bounds.left),right=Math.max(width,bounds.field8??bounds.right),edges=new Set([left,right]);
   for(let i=0;i<=count;i++)edges.add(i*cell);
   for(const [start,end]of extra){if(start>left&&start<right)edges.add(start);if(end>left&&end<right)edges.add(end);}
   const ordered=[...edges].sort((a,b)=>a-b);let total=0;
   for(let i=1;i<ordered.length;i++)total+=(surfaceMapHorizonAt(value,ordered[i-1])>>>0)*(ordered[i]-ordered[i-1]);
   return Math.floor(total/(right-left))|0;
  }
  if(s.field4===-1){const count=s.field10>>>0,rows=view(s.field18);let total=0;for(let i=0;i<count;i++)total=(total+rows.getUint32(i*4,true))>>>0;if(count===0)fail('nonzero native unsigned DIV divisor');s.field4=Math.floor(total/count)|0;}
  return s.field4;
 }
 // SurfaceMap virtual8,4eb450..4eb55c, including the original material switch.
 function bounceAt(value,point,amount){
  const s=storage(value),r=call('getShlGlobals').field2ac,left=r.field0??r.left,top=r.field4??r.top,right=r.field8??r.right,bottom=r.fieldc??r.bottom;
  let x=Math.min(Math.max(point.field0,left),right),y=Math.min(Math.max(point.field4,top),bottom);
  if(x===right)x--;if(y===bottom)y--;
  const divisor=s.field14;if(divisor===0)fail('nonzero native signed DIV divisor');
  const material=surfaceMapMaterial(bytes(s.field8),s.field10,divisor,x,y);
  if(material===1||material===2||material===5)return amount*0.005;
  if(material===3||material===8)return amount*0.01;
  return 0;
 }
 return {construct,read,destroy,lowestHorizon,bounceAt,averageHorizon};
}
