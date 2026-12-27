import {nativeRuntimeKnownPointer,nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeHeapRecordHasDirectFields} from './native-actor-storage.js';

//464790 screen offsets;464870 byte lookup tables;469730/469880 resize.
//Global663328 is eight actual12-byte vectors, global663530 an8385-byte array,
//global66561c their initialized byte. constructGlobals performs464190/464270;
//static global storage and its initialization byte belong to the caller.
//Uses the shared CRT nextRandom(), exactly seven samples per8385 entries.
//sqrt/asin use binary64, not an x87 extended precision emulator.
const VECTOR_FIELD0=Object.freeze(['field0']);
export function createNativeScreenSurface(world){
 const fail=n=>{throw new Error(`Native screen surface requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0;
 const bytes=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)fail('shared native allocation');return h.bytes(p);};
 const data=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 const contexts=new WeakMap();
 function vector(storage,index,base=0){
  if(!contexts.has(storage))contexts.set(storage,createNativeHeapRecordViews(nativeRuntimeMemoryFor(storage),storage));
  const c=contexts.get(storage),offset=base+index*12;c.pointers.add(offset);return c.record(offset,12);
 }
 function allocate(size){
  const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
  if(!nil(raw)){bytes(raw).fill(0);return raw;}
  const s=call('getRawMemoryErrorState');s.parameter=String(size|0);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
  throw Object.assign(new Error('Native screen allocation failed.'),{nativeCode:s.code,parameter:s.parameter});
 }
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function constructGlobals(storage){
  let completed=0;
  try{for(let i=0;i<8;i++){const v=vector(storage,i);v.field0=null;v.field4=0;v.field8=0;v.field0=allocate(0);completed++;}}
  catch(e){if(Number.isInteger(e?.nativeCode))while(completed){const v=vector(storage,--completed);free(v.field0);v.field0=null;}throw e;}
  return storage;
 }
 //4680d0/594394 reverse array destruction, including remaining elements
 //after a native exception. The failing element is not retried.
 function destroyGlobals(storage){
  let index=7;const release=i=>{const row=vector(storage,i),old=row.field0;if(!nil(old)){free(old);row.field0=null;}};
  try{for(;index>=0;index--)release(index);}catch(e){if(Number.isInteger(e?.nativeCode))for(index--;index>=0;index--)release(index);throw e;}
 }
 //464150 registration and guarded464170 cleanup of the static byte tables.
 function initializeGlobals(storage){
  world.global663328=storage;constructGlobals(storage);
  call('registerNativeExitHandler',()=>{const guard=global('global665608');if(!(guard&2)){world.global665608=guard|2;destroyGlobals(global('global663328'));}});
  return storage;
 }
 function resize(v,wanted,width){
  if(wanted>v.field8){
   const old=v.field0;v.field8=Math.max(wanted,Math.max((v.field8*2)|0,1));
   const raw=allocate(Math.imul(v.field8,width));const count=v.field4;v.field0=raw;
   bytes(raw).fill(0,0,(Math.imul(count,width))>>>0);
   const copyCount=v.field4,destination=v.field0;
   if(copyCount>0){const src=data(old),dst=data(destination);for(let i=0;i<copyCount;i++)if(width===2)dst.setUint16(i*2,src.getUint16(i*2,true),true);else dst.setUint8(i,src.getUint8(i));}
   void v.field4;free(old);
  }
  const count=v.field4;if(wanted>count)bytes(v.field0).fill(0,count*width,wanted*width);
  v.field4=wanted;return v;
 }
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];};
 const byteVector=i=>vector(global('global663328'),i);
 const getByte=(i,index)=>data(byteVector(i).field0).getInt8(index);
 const putByte=(i,index,n)=>data(byteVector(i).field0).setInt8(index,n);
 const integral=(x,r)=>x*0.5*Math.sqrt(r*r-x*x)+Math.asin(x/r)*r*r*0.5;
 function buildTables(){
  //Both4098f0 logging calls are verified bare RETs.
  for(let i=0;i<8;i++)resize(byteVector(i),0x20c1,1);
  putByte(0,0,0);let index=1;
  for(let size=2;size<=129;size++){
   const radius=size*0.5,half=Math.trunc((size+1)/2);let row=1;
   for(;row<=half;row++){
    const x=radius-row,negativeRoot=-Math.sqrt(radius*radius-x*x);
    let candidate=Math.floor(negativeRoot+radius);
    if(x>=0){
     let area=integral(candidate+1-radius,radius)-integral(negativeRoot,radius)-x;
     //4649d8 advances BOTH pixel boundaries after the first partial span.
     while(area<0.5){candidate++;area=integral(candidate+1-radius,radius)-integral(candidate-radius,radius)-x;}
    }
    putByte(0,index++,candidate);
   }
   let source=index-2*row+size+1;
   for(;row<=size;row++)putByte(0,index++,getByte(0,source--));
  }
  index=0;
  for(let size=1;size<=129;size++){
   const half=Math.trunc((size+1)/2)-1;
   for(let row=0;row<size;row++,index++){
    const base=getByte(0,index);data(global('global663530')).setUint8(index,size-2*base);
    for(let i=1;i<8;i++){
     const span=Math.min(half,i),sample=call('nextRandom');
     if(!Number.isInteger(sample)||sample<0||sample>32767)fail('CRT rand sample');
     const offset=(sample>>2)%(span+1)-Math.trunc(span/2);
     putByte(i,index,base+offset);
    }
   }
  }
 }
 // Once the stride callback returns, ordinary native vectors have stable storage
 // for the whole expansion. Resolve each view once for all 8,385 rows.
 function expandOwnedOffsets(surface,step){
  const source=Object.getOwnPropertyDescriptor(world,'global663328')?.value;
  if(!(source instanceof Uint8Array))return false;
  const sourceOwner=nativeRuntimeSpan(source),surfaceOwner=nativeRuntimeSpan(surface);
  if(!sourceOwner||sourceOwner.length<8*12||!surfaceOwner||surfaceOwner.length<0x2c+8*12)return false;
  if(((sourceOwner.data.byteOffset+sourceOwner.offset)|(surfaceOwner.data.byteOffset+surfaceOwner.offset))&3)return false;
  const buffers=new Set([sourceOwner.bytes.buffer,surfaceOwner.bytes.buffer]);
  const pairs=[];
  for(let i=0;i<8;i++){
   const input=vector(source,i),output=vector(surface,i,0x2c);
   if(!nativeHeapRecordHasDirectFields(input,VECTOR_FIELD0)||!nativeHeapRecordHasDirectFields(output,VECTOR_FIELD0))return false;
   // A replaced, freed or unrecognised pointer goes through the checked loop
   // in row order, including all writes leading up to a possible failure.
   const sourceWord=sourceOwner.data.getUint32(sourceOwner.offset+i*12,true);
   const targetWord=surfaceOwner.data.getUint32(surfaceOwner.offset+0x2c+i*12,true);
   const ownedInput=nativeRuntimeKnownPointer(sourceOwner.memory,sourceWord);
   const ownedOutput=nativeRuntimeKnownPointer(surfaceOwner.memory,targetWord);
   if(!(ownedInput instanceof Uint8Array)||!(ownedOutput instanceof Uint8Array))return false;
   const src=nativeRuntimeSpan(ownedInput),dst=nativeRuntimeSpan(ownedOutput);
   if(!src||!dst||src.backed||dst.backed||src.length<8385||dst.length<8385*2)return false;
   if(!(src.bytes.buffer instanceof ArrayBuffer)||!(dst.bytes.buffer instanceof ArrayBuffer)||src.bytes.buffer.resizable||dst.bytes.buffer.resizable)return false;
   if(buffers.has(src.bytes.buffer)||buffers.has(dst.bytes.buffer)||src.bytes.buffer===dst.bytes.buffer)return false;
   buffers.add(src.bytes.buffer);buffers.add(dst.bytes.buffer);
   pairs.push([src,dst]);
  }
  for(const [src,dst] of pairs){
   let index=0;
   for(let size=1;size<=129;size++){
    let previous=0;
    for(let row=0;row<size;row++,index++){
     const current=src.data.getInt8(src.offset+index);
     dst.data.setInt16(dst.offset+index*2,row===0?current:current+step-previous,true);
     previous=current;
    }
   }
  }
  return true;
 }
 function initializeNativeScreenSurface464790(s){
  if(!(Number(global('global66561c'))&255)){buildTables();world.global66561c=1;}
  for(let i=0;i<8;i++)resize(vector(s,i,0x2c),0x20c1,2);
  const table=s.field0;
  const stride=(table?.address??table)===0x5aa34c?s.field1c:call('invokeNativeScreenSurfaceVirtual',s,table,0x10);
  const step=Math.trunc(stride/3);
  if(expandOwnedOffsets(s,step))return;
  let index=0;
  for(let size=1;size<=129;size++)for(let row=1;row<=size;row++,index++)for(let i=0;i<8;i++){
   const v=vector(s,i,0x2c),b=getByte(i,index);data(v.field0).setInt16(index*2,b,true);
   if(row>1){const destination=vector(s,i,0x2c).field0,prior=getByte(i,index-1),d=data(destination);d.setInt16(index*2,d.getInt16(index*2,true)+step-prior,true);}
  }
 }
 return {constructGlobals,initializeGlobals,destroyGlobals,buildTables,resizeWords:(v,n)=>resize(v,n,2),initializeNativeScreenSurface464790,hostServices:{initializeNativeScreenSurface464790}};
}
