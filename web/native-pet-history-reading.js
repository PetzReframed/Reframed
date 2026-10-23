import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativePetNewInfo} from './native-pet-new-info.js';
// Saved history4eeba0 and row4ee9f0. Timestamp constructors run even when
// the following serialized DWORD overwrites their result.
export function createNativePetHistoryReading(world){
 const fail=n=>{throw Error(`Native pet history reading requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared history storage');
 const dv=(h,x,o=0,n=4)=>{const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);};
 const get=(h,x,o)=>dv(h,x,o).getInt32(0,true),put=(h,x,o,v)=>dv(h,x,o).setInt32(0,v,true),alloc=n=>call('allocateNativePetConstruction',n),free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const grow=(h,v,n)=>Math.max(n,Math.max((get(h,v,8)*2)|0,1));
 function automatic(owner,size){const h=heap(owner),initial=call('getNativePetSaveStackBytes',size);if(!(initial instanceof Uint8Array)||initial.length!==size)fail('exact stack bytes');const raw=h.registerStackStorage(initial);return{h,raw,bytes:h.bytes(raw)};}
 function initialize(h,raw,start,count,timestamps){if(!timestamps)h.bytes(raw,start,count*4).fill(0);if(timestamps&&count>0){const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');for(let i=0;i<count;i++)put(h,raw,start+i*4,clock.call(world,null));}}
 function resize(v,capacity,timestamps){const h=heap(v),old=h.readPointer(v,0);put(h,v,8,capacity);const raw=alloc((capacity<<2)>>>0);h.writePointer(v,0,raw);initialize(h,raw,0,get(h,v,4),timestamps);const count=get(h,v,4),next=h.readPointer(v,0);for(let i=0;i<count;i++)put(h,next,i*4,get(h,old,i*4));free(old);}
 function constructRow(){const row=alloc(0x20);if(nil(row))return null;const h=heap(row);let first=false;
  try{put(h,row,0,0x20202020);put(h,row,4,30);h.writePointer(row,8,null);put(h,row,12,0);put(h,row,16,0);h.writePointer(row,8,alloc(0));first=true;h.writePointer(row,20,null);put(h,row,24,0);put(h,row,28,0);h.writePointer(row,20,alloc(0));return row;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(first)free(h.readPointer(row,8));free(row);}throw error;}
 }
 function readRow(row,input){const s=automatic(row,24),h=s.h,read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');const count=()=>dv(h,s.raw,20).getInt32(0,true);
  try{read.call(world,input,h.bytes(row,0,4),4);read.call(world,input,h.bytes(row,4,4),4);
   for(const [offset,timestamps,temporary]of [[8,true,0],[20,false,12]]){
    read.call(world,input,s.bytes.subarray(20,24),4);const desired=count(),v=h.bytes(row,offset,12);if(desired>get(h,v,8))resize(v,grow(h,v,desired),timestamps);const previous=get(h,v,4);if(desired>previous)initialize(h,h.readPointer(v,0),previous*4,desired-previous,timestamps);put(h,v,4,desired);
    for(let i=0;i<count();i++){read.call(world,input,s.bytes.subarray(temporary,temporary+4),4);put(h,h.readPointer(v,0),i*4,get(h,s.raw,temporary));}
   }
  }finally{h.releaseStackStorage(s.raw);}
 }
 function append(v,row){const h=heap(v),needed=(get(h,v,4)+1)|0;if(needed>get(h,v,8))resize(v,grow(h,v,needed),false);const count=(get(h,v,4)+1)|0,raw=h.readPointer(v,0);put(h,v,4,count);h.writePointer(raw,(count-1)*4,null);h.writePointer(raw,(count-1)*4,row);}
 function read(history,input){const s=automatic(history,20),h=s.h,count=()=>get(h,s.raw,0);
  try{call('readNativePetSaveStream',input,s.bytes.subarray(0,4),4);for(let i=0;i<count();i++){const row=constructRow();readRow(row,input);append(h.bytes(history,0,12),row);}
   call('readNativePetSaveStream',input,s.bytes.subarray(0,4),4);for(let i=0;i<count();i++){const row=alloc(0x28);if(!nil(row)){put(h,row,0,call('nextUnixTime',null));h.bytes(row,4,36).fill(0);}const readBytes=world.readNativePetSaveStream;if(typeof readBytes!=='function')fail('readNativePetSaveStream');readBytes.call(world,input,h.bytes(row,4,36),36);readBytes.call(world,input,h.bytes(row,0,4),4);append(h.bytes(history,12,12),row);}
  }finally{h.releaseStackStorage(s.raw);}
 }
 return{construct:()=>createNativePetNewInfo(null,world).constructHistory(),constructRow,readRow,read,resize,append};
}
