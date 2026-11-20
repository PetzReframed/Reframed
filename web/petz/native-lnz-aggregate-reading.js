import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzSaveReading} from './native-lnz-save-reading.js';
import {copyNativeLoadInfoBytes} from './native-breed-load-info.js';
// Aggregate4c7320, descriptor resize4c8d30/4c8ca0, owned string4912b0.
export function createNativeLnzAggregateReading(world){
 const fail=n=>{throw Error(`Native LnZ aggregate reading requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared storage');
 const view=(h,x,o,n)=>{const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);};
 const get=(h,x,o)=>view(h,x,o,4).getInt32(0,true),set=(h,x,o,v)=>view(h,x,o,4).setInt32(0,v,true);
 const alloc=n=>call('allocateNativePetConstruction',n),free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function destroyRow(h,raw,offset){const p=h.readPointer(raw,offset+4);if(!nil(p)){free(p);h.writePointer(raw,offset+4,null);}}
 function initializeRows(h,raw,start,count){h.bytes(raw,start,count*8).fill(0);for(let i=0;i<count;i++){const o=start+i*8;view(h,raw,o,2).setUint16(0,0xffff,true);const p=alloc(1);h.writePointer(raw,o+4,p);h.bytes(p,0,1)[0]=0;}}
 function copyString(h,destination,offset,source){const input=h.bytes(source),end=input.indexOf(0);if(end<0)fail('terminated owned string');const next=alloc(end+1),liveEnd=input.indexOf(0);copyNativeLoadInfoBytes(h.bytes(next),input,liveEnd+1);const previous=h.readPointer(destination,offset);if(!nil(previous)){free(previous);h.writePointer(destination,offset,null);}h.writePointer(destination,offset,next);}
 function resize(vector,capacity){const h=heap(vector),old=h.readPointer(vector,0);set(h,vector,8,capacity);const allocation=alloc((capacity<<3)>>>0);h.writePointer(vector,0,allocation);initializeRows(h,allocation,0,get(h,vector,4));const next=h.readPointer(vector,0);
  let remaining=get(h,vector,4);for(let i=0;remaining>0;i++,remaining--){view(h,next,i*8,2).setUint16(0,view(h,old,i*8,2).getUint16(0,true),true);copyString(h,next,i*8+4,h.readPointer(old,i*8+4));}
  remaining=get(h,vector,4);for(let i=0;remaining!==0;i++,remaining--)destroyRow(h,old,i*8);free(old);
 }
 function readString(slot,input){const h=heap(slot),initial=call('getNativePetSaveStackBytes',4),stack=h.registerStackStorage(initial),bytes=h.bytes(stack);bytes.fill(0);const read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');
  try{read.call(world,input,bytes,4);const previous=h.readPointer(slot,0);if(!nil(previous)){free(previous);h.writePointer(slot,0,null);}const length=()=>new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true);const p=alloc((length()+1)>>>0);h.writePointer(slot,0,p);read.call(world,input,h.bytes(p,0,length()),length());h.bytes(h.readPointer(slot,0),length(),1)[0]=0;}finally{h.releaseStackStorage(stack);}
 }
 function read(aggregate,input){const h=heap(aggregate),stack=h.registerStackStorage(call('getNativePetSaveStackBytes',12)),scratch=h.bytes(stack);try{
  const text=createNativeLnzSaveReading(world);text.read(aggregate.field1e274,input);text.read(aggregate.field3c4e8,input);
  const readBytes=world.readNativePetSaveStream;if(typeof readBytes!=='function')fail('readNativePetSaveStream');readBytes.call(world,input,h.bytes(aggregate,0x5a75c,4),4);
  if(world.global66aa28===undefined)fail('global66aa28');const descriptor=h.readPointer(aggregate,0x5a760),size=world.global66aa28===0x0acb0003?0xdc8:0xd04;readBytes.call(world,input,h.bytes(descriptor,0,size),size);
  const vector=h.bytes(descriptor,0xdcc,12);readBytes.call(world,input,scratch.subarray(0,4),4);const count=new DataView(scratch.buffer,scratch.byteOffset,4).getInt32(0,true),capacity=get(h,vector,8);
  if(count>capacity)resize(vector,Math.max(count,Math.max((capacity+capacity)|0,1)));
  const oldCount=get(h,vector,4);if(count>oldCount)initializeRows(h,h.readPointer(vector,0),oldCount*8,count-oldCount);else{const backing=h.readPointer(vector,0);for(let i=count;i<oldCount;i++)destroyRow(h,backing,i*8);}
  set(h,vector,4,count);for(let i=0;i<get(h,vector,4);i++){const raw=h.readPointer(vector,0),row=h.bytes(raw,i*8,8);call('readNativePetSaveStream',input,row.subarray(0,2),2);readString(row.subarray(4),input);}
 }finally{h.releaseStackStorage(stack);}}
 return{read,resize,readString};
}
