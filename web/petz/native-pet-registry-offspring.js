import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoStorage,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativePetRegistryIdentity} from './native-pet-registry-identity.js';
import {nativePigsBunniesFilePath} from './native-pigs-bunnies.js';
//4d96ac..4d9817: child registration inside4d93d0. The temporary descriptor
// is fully copied before use. Registry owns the appended reference; no save
// file is written.4c9140 rebuilds the breed path, not descriptor flags.
export function createNativePetRegistryOffspring(world){
 const fail=n=>{throw Error(`Native pet registry offspring requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared owner'),bytes=(x,o,n)=>heap(x).bytes(x,o,n),pointer=(x,o)=>heap(x).readPointer(x,o),nil=x=>x===null||x===0;
 const get=(x,o)=>{const b=bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},put=(x,o,v)=>{const b=bytes(x,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
 function string(value){const b=value instanceof Uint8Array?value:bytes(value);const end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return b.subarray(0,end+1);}
 function copyText(destination,value){const source=string(value);if(source.length>destination.length)fail('bounded ANSI destination');copyNativeLoadInfoBytes(destination,source,source.length);}
 function rebuildPath(info){
  const species=info.field310,breed=string(info.field102),prefix=species===1?'\\Resource\\Dogz\\':'\\Resource\\Catz\\',extension=species===1?'.dog':'.cat';
  const output=info.field202;let at=0;const write=n=>{if(at>=output.length)fail('bounded breed path');output[at++]=n;};
  //Port switches (native-pigs-bunnies.js): a saved dependent pig or bunny follows its moved breed file while its animal is on.
  const path=nativePigsBunniesFilePath(`C:\\Petz${prefix}${String.fromCharCode(...breed.subarray(0,-1))}${extension}`,world.nativePigsBunniesPaths??world.nativePigsBunnies).slice(7);
  for(const c of path)write(c.charCodeAt(0));write(0);return info;
 }
 function appendTime(vector,modified){
  const needed=(vector.field4+1)|0;
  if(needed>vector.field8){
   const capacity=Math.max(needed,1,vector.field8<<1),old=vector.field0;vector.field8=capacity;
   const requested=capacity<<2,raw=call('allocateNativePetConstruction',Math.max(requested>>>0,1));
   if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter=String(requested);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native offspring timestamp allocation failed'),{nativeCode:e.code});}
   heap(raw).bytes(raw).fill(0);const zeroCount=vector.field4;vector.field0=raw;for(let i=0;i<zeroCount;i++)put(raw,i*4,0);
   const count=vector.field4,destination=vector.field0;for(let i=0;i<count;i++)put(destination,i*4,get(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);
  }
  const count=vector.field4,storage=vector.field0;vector.field4=(count+1)|0;put(storage,count*4,0);put(storage,count*4,get(modified,0));
 }
 function register(registry,parent,childIndex,header,timestamps,modified,destination=null){
  const h=heap(parent),offset=0x5bc10+childIndex*16,child=pointer(parent,offset);if(nil(child))return;
  const owns=destination===null,raw=owns?h.registerStackStorage(new Uint8Array(0x430)):destination,copy=nativeLoadInfoStorage(raw);
  try{
   copyNativeLoadInfoBytes(copy,header,0x430);
   const ancestry=pointer(child,0x5bbb4);copyNativeLoadInfoBytes(copy.field320,bytes(ancestry,0x1c,16),16);copy.field0=-1;
   copyText(copy.field2,pointer(pointer(child,0x5bbb4),8));copyText(copy.field102,pointer(pointer(child,0x5bbb4),12));
   const display=world.resolveNativeSavedBreedDisplay4bb9b0===undefined?createNativeLoadInfoReading(world).resolveBreedDisplay(copy.field102,copy.field310):call('resolveNativeSavedBreedDisplay4bb9b0',copy.field102,copy.field310);
   copyText(copy.field330,display);rebuildPath(copy);
   bytes(pointer(parent,offset),0x5bbb2,1)[0]=1;
   createNativePetRegistryIdentity(world).reconcile(copy,pointer(parent,offset),modified,timestamps,childIndex);
   copyNativeLoadInfoBytes(registry.appendDescriptor(),copy,0x430);
   const reference=registry.appendInfo();registry.assignInfo(reference,pointer(parent,offset));
   appendTime(timestamps,modified);
  }catch(error){if(owns&&Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
  if(owns)h.releaseStackStorage(raw);
 }
 return{register,rebuildPath,appendTime,hostServices:{registerNativePetRegistryOffspring4d96ac:register}};
}
