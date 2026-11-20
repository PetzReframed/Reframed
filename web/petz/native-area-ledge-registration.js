import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Area::AddLedge4ae2e0 and RemoveLedge4ae3c0. The vector borrows ledges;
// neither routine constructs or destroys them. Missing removal is corrected:
// the original uses index -1, writing before the vector and decrementing count.
export function createNativeAreaLedgeRegistration(world){
 const nil=x=>x===null||x===0;
 function call(name,...args){if(typeof world[name]!=='function')throw Error(`Native Area ledges require ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Area ledges require synchronous ${name}.`);return result;}
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(nil(raw)){const error=call('getRawMemoryErrorState');error.parameter=String(size|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Area ledge allocation failed.'),{nativeCode:error.code});}
  nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;
 }
 function add(area,ledge){
  const heap=nativeRuntimeMemoryFor(area);
  if(!heap)throw Error('Native Area ledges require shared Area storage.');
  const bytes=call('getNativeAreaLedgeStackBytes',12);
  if(!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native Area ledges require exact12 automatic bytes.');
  const frame=heap.registerStackStorage(bytes),locals=new DataView(bytes.buffer,bytes.byteOffset,12);
  try{addBody(area,ledge,locals);heap.releaseStackStorage(frame);}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(frame);throw error;}
 }
 function addBody(area,ledge,locals){
  if(nil(ledge))return;
  const required=(area.field65c+1)|0;
  const previousCapacity=area.field660;
  if(required>previousCapacity){
   const doubled=previousCapacity<<1;
   locals.setInt32(4,doubled,true);locals.setInt32(8,required,true);locals.setInt32(0,1,true);
   const capacity=Math.max(required,Math.max(doubled,1)),old=area.field658;
   area.field660=capacity;
   const fresh=allocate(Math.imul(capacity,4)),zeroCount=area.field65c;
   area.field658=fresh;
   const freshHeap=nativeRuntimeMemoryFor(fresh);
   for(let i=0;i<zeroCount;i++)freshHeap.writePointer(fresh,i*4,null);
   const copyCount=area.field65c,target=area.field658;
   for(let i=0;i<copyCount;i++)nativeRuntimeMemoryFor(target).writePointer(target,i*4,nativeRuntimeMemoryFor(old).readPointer(old,i*4));
   if(!nil(old))call('freeNativePetConstruction',old);
  }
  const count=(area.field65c+1)|0,raw=area.field658;
  area.field65c=count;
  const heap=nativeRuntimeMemoryFor(raw),offset=Math.imul(count-1,4);
  heap.writePointer(raw,offset,null);heap.writePointer(raw,offset,ledge);
 }
 function remove(area,ledge){
  const count=area.field65c,raw=area.field658;let index=-1;
  for(let i=0;i<count;i++)if(nativeRuntimeMemoryFor(raw).readPointer(raw,i*4)===ledge){index=i;break;}
  if(index<0)return;
  while(index<(area.field65c-1|0)){
   const current=area.field658,heap=nativeRuntimeMemoryFor(current);index++;
   heap.writePointer(current,(index-1)*4,heap.readPointer(current,index*4));
  }
  area.field65c=(area.field65c-1)|0;
 }
 return{add,remove};
}
