import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
// Recursive AncestryInfo4ef490, TextInfo4ba040 and CommentInfo4ba380.
// These readers allocate serialized strings directly; unlike setters they do
// not retire an existing pointer, and a nonpositive length leaves it intact.
export function createNativePetIdentityReading(world){
 const fail=n=>{throw Error(`Native pet identity reading requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},identity=createNativePetIdentityInfo(world);
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared identity storage'),alloc=n=>call('allocateNativePetConstruction',n),get=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 function automatic(owner,size){const h=heap(owner),bytes=call('getNativePetSaveStackBytes',size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail('exact stack bytes');return{h,raw:h.registerStackStorage(bytes)};}
 function create(kind){const raw=alloc(kind==='ancestry'?52:kind==='comment'?16:12);if(raw===null||raw===0)return null;try{return kind==='ancestry'?identity.constructAncestry(raw):kind==='comment'?identity.constructComment(raw):identity.constructText(raw);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}}
 function readAncestry(owner,input){const s=automatic(owner,20),h=s.h,read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');const readBytes=(raw,offset,size)=>read.call(world,input,h.bytes(raw,offset,size),size);
  try{readBytes(owner,28,16);for(const offset of [8,12,16]){readBytes(s.raw,4,4);const length=get(h,s.raw,4);if(length>0){const raw=alloc((length+1)|0);h.writePointer(owner,offset,raw);readBytes(raw,0,get(h,s.raw,4));h.bytes(h.readPointer(owner,offset),get(h,s.raw,4),1)[0]=0;}}
   readBytes(s.raw,8,4);owner.field18=get(h,s.raw,8);readBytes(s.raw,8,4);owner.field14=get(h,s.raw,8);readBytes(owner,44,4);h.bytes(s.raw,3,1)[0]=0;readBytes(s.raw,3,1);const flags=h.bytes(s.raw,3,1)[0];owner.flag31=(flags>>>1)&1;owner.flag30=flags&1;
   for(const offset of [0,4]){readBytes(s.raw,16,1);if(h.bytes(s.raw,16,1)[0]!==0){const child=create('ancestry');h.writePointer(owner,offset,child);readAncestry(child,input);}}
  }finally{h.releaseStackStorage(s.raw);}
 }
 function readText(owner,input,comment=false){const h=heap(owner),read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');read.call(world,input,h.bytes(owner,8,4),4);const length=owner.field8;if(length>0){const raw=alloc((length+1)|0);owner.field4=raw;read.call(world,input,h.bytes(raw,0,owner.field8),owner.field8);h.bytes(owner.field4,owner.field8,1)[0]=0;}
  if(comment){const s=automatic(owner,4);try{read.call(world,input,h.bytes(s.raw),4);owner.fieldc=get(h,s.raw,0);}finally{h.releaseStackStorage(s.raw);}}
 }
 function read(owner,input){const table=owner.field0;if(table===0x5b6430)readText(owner,input);else if(table===0x5b6440)readText(owner,input,true);else call('invokeNativeSavedIdentityVirtual',owner,table,8,input);}
 return{create,readAncestry,readText,read};
}
