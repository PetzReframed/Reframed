import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeRelationshipManager} from './native-relationship-manager.js';
import {createNativePetNewInfo} from './native-pet-new-info.js';
// RelationshipManager533fe0, index-vector533a70 and plain tail records5342f0.
// Reuses the real row constructors/deep copy/destructors of the live manager.
export function createNativeRelationshipReading(world){
 const fail=n=>{throw Error(`Native relationship reading requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},manager=createNativeRelationshipManager(world);
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared manager storage'),alloc=n=>call('allocateNativePetConstruction',n),free=x=>{if(x!==null&&x!==0)call('freeNativePetConstruction',x);};
 const dv=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4);},get=(h,x,o)=>dv(h,x,o).getInt32(0,true),put=(h,x,o,v)=>dv(h,x,o).setInt32(0,v,true);
 function automatic(owner,size){const h=heap(owner),bytes=call('getNativePetSaveStackBytes',size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail('exact stack bytes');return{h,raw:h.registerStackStorage(bytes)};}
 function init(raw,start,count,kind){const h=heap(raw);if(kind===36||kind===20){manager.constructRows(raw,start,count,kind);return;}
  if(kind==='time'){if(count===0)return;const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');for(let i=0;i<count;i++)put(h,raw,(start+i)*4,clock.call(world,null));return;}
  const size=kind==='tail'?36:4;h.bytes(raw,start*size,count*size).fill(0);if(kind==='tail')for(let i=0;i<count;i++){put(h,raw,(start+i)*36+16,1);put(h,raw,(start+i)*36+24,1);}
 }
 function retire(raw,start,count,kind){if(kind!==36&&kind!==20)return;for(let i=0;i<count;i++){const row=manager.row(raw,start+i,kind),table=row.field0;if(table===(kind===36?0x5bf46c:0x5bf464))manager.destroyRow(row);else call('invokeNativeSavedRelationshipVirtual',row,table,0,0);}}
 function reserve(v,wanted,kind){if(wanted<=v.capacity)return;const old=v.pointer,size=kind==='tail'?36:typeof kind==='number'?kind:4;v.capacity=Math.max(wanted,Math.max((v.capacity*2)|0,1));v.pointer=alloc(v.capacity*size);init(v.pointer,0,v.count,kind);const count=v.count,next=v.pointer,h=heap(next);
  for(let i=0;i<count;i++){if(kind===36||kind===20)manager.copyRow(manager.row(next,i,kind),manager.row(old,i,kind),kind);else{const words=kind==='tail'?8:1;for(let k=0;k<words;k++)put(h,next,i*size+k*4,get(h,old,i*size+k*4));if(kind==='tail')h.bytes(next,i*size+32,1)[0]=h.bytes(old,i*size+32,1)[0];}}
  retire(old,0,v.count,kind);free(old);
 }
 function resize(v,count,kind){reserve(v,count,kind);const previous=v.count,raw=v.pointer;if(count>previous)init(raw,previous,count-previous,kind);else if(count<previous)retire(raw,count,previous-count,kind);v.count=count;}
 function readIndexes(row,input){const s=automatic(row,24),v=manager.vector(row,4);try{call('readNativePetSaveStream',input,s.h.bytes(s.raw,20,4),4);resize(v,get(s.h,s.raw,20),'word');for(let i=0;i<get(s.h,s.raw,20);i++){call('readNativePetSaveStream',input,s.h.bytes(s.raw,12,4),4);put(s.h,v.pointer,i*4,get(s.h,s.raw,12));}}finally{s.h.releaseStackStorage(s.raw);}}
 function read(owner,input){const s=automatic(owner,20),read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');const readBytes=(raw,offset,size)=>read.call(world,input,s.h.bytes(raw,offset,size),size);
  try{for(const[offset,kind]of [[12,36],[24,20],[36,'word'],[48,'time'],[60,'tail']]){readBytes(s.raw,16,4);const v=manager.vector(owner,offset);resize(v,get(s.h,s.raw,16),kind);for(let i=0;i<get(s.h,s.raw,16);i++){
    if(kind===36||kind===20){const row=manager.row(v.pointer,i,kind);readIndexes(row,input);if(kind===36)readBytes(row,16,16);readBytes(row,kind===36?32:16,2);}
    else if(kind==='tail'){const raw=v.pointer,base=i*36;readBytes(raw,base,16);for(const pair of [16,24]){const captured=world.readNativePetSaveStream;if(typeof captured!=='function')fail('readNativePetSaveStream');captured.call(world,input,s.h.bytes(raw,base+pair,4),4);captured.call(world,input,s.h.bytes(raw,base+pair+4,4),4);}readBytes(raw,base+32,1);}
    else readBytes(v.pointer,i*4,4);
   }}
  }finally{s.h.releaseStackStorage(s.raw);}
 }
 return{construct:()=>createNativePetNewInfo(null,world).constructRelationships(),read,readIndexes,resize};
}
