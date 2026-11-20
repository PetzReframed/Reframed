import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGenomeStartup,nativeGenomeValues} from './native-genome-startup.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
// Default descriptors5324f0/532a90, read5338a0, reserve535180 and DataValue4be490.
// The serialized temporary is reused: assignment decays it and never copies its
// timestamp or padding into the destination. This is not a generated genome.
export function createNativeAttitudeReading(world){
 const fail=n=>{throw Error(`Native attitude reading requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared descriptor storage'),startup=createNativeGenomeStartup(null,world),traits=createNativeTraitMapping(null,world);
 const alloc=n=>call('allocateNativePetConstruction',n),free=x=>{if(x!==null&&x!==0)call('freeNativePetConstruction',x);};
 const view=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4);},get=(h,x,o)=>view(h,x,o).getInt32(0,true),put=(h,x,o,v)=>view(h,x,o).setInt32(0,v,true);
 function initialize(raw,start,count){const h=heap(raw);h.bytes(raw,start*32,count*32).fill(0);const rows=nativeGenomeValues(raw,32);for(let i=0;i<count;i++)startup.initializeDataValue(rows[start+i]);}
 function destroy(raw,start,count){const rows=nativeGenomeValues(raw,32);for(let i=0;i<count;i++){const row=rows[start+i],table=row.field0;if(table===0x5b68a0)row.field0=0x5b6888;else call('invokeNativeSavedAttitudeVirtual',row,table,0,0);}}
 function reserve(owner,capacity){const h=heap(owner),old=h.readPointer(owner,4);put(h,owner,12,capacity);const next=alloc(capacity*32);h.writePointer(owner,4,next);initialize(next,0,get(h,owner,8));const count=get(h,owner,8),to=nativeGenomeValues(h.readPointer(owner,4),32),from=nativeGenomeValues(old,32);for(let i=0;i<count;i++)traits.assign(to[i],from[i]);destroy(old,0,get(h,owner,8));free(old);}
 function resize(owner,count){const h=heap(owner),capacity=get(h,owner,12);if(count>capacity)reserve(owner,Math.max(count,Math.max((capacity*2)|0,1)));const previous=get(h,owner,8),raw=h.readPointer(owner,4);if(count>previous)initialize(raw,previous,count-previous);else if(count<previous)destroy(raw,count,previous-count);put(h,owner,8,count);}
 function construct(raw,kind){const count=kind==='sprite'?41:kind==='behavior'?22:fail('sprite or behavior descriptor'),table=kind==='sprite'?0x5bf474:0x5bf44c,h=heap(raw);h.writePointer(raw,4,null);put(h,raw,8,0);put(h,raw,12,count);h.writePointer(raw,4,alloc(count*32));put(h,raw,0,0x5bf444);
  try{const capacity=get(h,raw,12);if(count>capacity)reserve(raw,Math.max(count,Math.max((capacity*2)|0,1)));const previous=get(h,raw,8),data=h.readPointer(raw,4);if(previous<count){initialize(data,previous,count-previous);put(h,raw,8,count);}else if(previous>count)destroy(data,count,previous-count);put(h,raw,0,table);return raw;}
  catch(error){if(Number.isInteger(error?.nativeCode)){destroy(h.readPointer(raw,4),0,get(h,raw,8));free(h.readPointer(raw,4));}throw error;}
 }
 function readValue(row,input){const h=heap(row),read=world.readNativePetSaveStream;if(typeof read!=='function')fail('readNativePetSaveStream');for(const[offset,size]of [[4,8],[18,1],[12,4],[16,1],[17,1],[20,4],[24,4]])read.call(world,input,h.bytes(row,offset,size),size);}
 function read(owner,input){const h=heap(owner),bytes=call('getNativePetSaveStackBytes',0x34);if(!(bytes instanceof Uint8Array)||bytes.length!==0x34)fail('exact stack bytes');const stack=h.registerStackStorage(bytes),local=createNativeHeapRecordViews(h,stack).record(20,32,{unsigned:[28]});let active=false;
  try{call('readNativePetSaveStream',input,h.bytes(stack,0,4),4);resize(owner,get(h,stack,0));startup.initializeDataValue(local);active=true;for(let i=0;i<get(h,stack,0);i++){readValue(local,input);traits.assign(nativeGenomeValues(h.readPointer(owner,4),32)[i],local);}local.field0=0x5b6888;active=false;}
  catch(error){if(active&&Number.isInteger(error?.nativeCode))local.field0=0x5b6888;throw error;}
  finally{h.releaseStackStorage(stack);}
 }
 return{construct,read,readValue,reserve,resize};
}
