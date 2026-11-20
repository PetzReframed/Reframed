import {createNativeSavedGuid} from './native-saved-guid.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//4d9190..4d93c7: duplicate GUID repair. Counters are the original QPC low
// DWORD, not wall-clock milliseconds. Existing files are never written here.
export function createNativePetRegistryIdentity(world){
 const fail=n=>{throw Error(`Native pet registry identity requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},nil=x=>x===null||x===0;
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared registry owners'),ptr=(x,o)=>heap(x).readPointer(x,o),bytes=(x,o,n)=>heap(x).bytes(x,o,n),get=(x,o)=>{const b=bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},put=(x,o,v)=>{const b=bytes(x,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
 const item=i=>ptr(world.global66aa10,i*16+12),guid=i=>bytes(world.global66aa00,i*0x430+0x320,16),copy=(target,source)=>{const out=bytes(target,0x1c,16),a=new DataView(source.buffer,source.byteOffset,16),b=new DataView(out.buffer,out.byteOffset,16);for(let i=0;i<16;i+=4)b.setUint32(i,a.getUint32(i,true),true);};
 function reconcile(header,info,modified,timestamps,childIndex){
  if(world.global66aa04===undefined)fail('global66aa04');if(world.global66aa04<=0)return;
  const h=heap(header),initial=call('getNativePetRegistryIdentityStackBytes',12);if(!(initial instanceof Uint8Array)||initial.length!==12)fail('automatic counter and argument slot');const scratch=h.registerStackStorage(initial),identity=bytes(header,0x320,16),equal=world.uuidEqual;if(typeof equal!=='function')fail('uuidEqual');h.writePointer(scratch,8,header);
  try{for(let i=0;i<world.global66aa04;i++){
   if(equal.call(world,guid(i),identity,h.bytes(scratch,8,4))===0)continue;
   call('queryPerformanceCounter',h.bytes(scratch,0,8));const offset=((childIndex+0x5bc1)<<4)|0;
   if(new DataView(modified.buffer,modified.byteOffset,4).getInt32(0,true)<get(timestamps.field0,i*4)){
    (world.initializeNativeSavedGuid46cfa0??createNativeSavedGuid(world).initialize).call(world,guid(i));copy(ptr(item(i),0x5bbb4),guid(i));put(item(i),0x9bc,get(scratch,0));
    const child=ptr(item(i),offset);if(!nil(child))copy(ptr(ptr(child,0x5bbb4),0),guid(i));
    if(bytes(item(i),0x5bbb2,1)[0]){const previous=ptr(world.global66aa10,i*16-4),offspring=ptr(previous,offset);copy(ptr(offspring,0x5bbb4),guid(i));}
   }else{
    (world.initializeNativeSavedGuid46cfa0??createNativeSavedGuid(world).initialize).call(world,identity);copy(ptr(info,0x5bbb4),identity);put(info,0x9bc,get(scratch,0));
    const child=ptr(info,offset);if(!nil(child))copy(ptr(ptr(child,0x5bbb4),0),identity);
    if(bytes(info,0x5bbb2,1)[0]){const parent=ptr(world.global66aa10,(world.global66aa04-childIndex)*16-4),offspring=ptr(parent,offset);copy(ptr(offspring,0x5bbb4),identity);}
   }
   return;
  }}finally{h.releaseStackStorage(scratch);}
 }
 return{reconcile};
}
