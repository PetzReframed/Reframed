import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {NATIVE_PETZ_INFO_VTABLES} from './native-petz-info-construction.js';

// Actual saved-state readers4dc3a0,45b930,457ab0. These restore native storage;
// they do not inspect/re-encode a save or discard its remaining payload.
// readNativePetSaveStream(stream,destination,length) is the CRT istream::read
// platform boundary. A short read leaves untouched destination bytes intact.
export function createNativePetzInfoBaseReading(world){
 const fail=n=>{throw Error(`Native PetzInfo base reading requires ${n}.`);};
 const heap=value=>nativeRuntimeMemoryFor(value)??fail('shared storage');
 const reader=()=>{const fn=world.readNativePetSaveStream;if(typeof fn!=='function')fail('readNativePetSaveStream');return(stream,out,n)=>{const r=fn.call(world,stream,out,n);if(r?.then)fail('synchronous stream read');};};
 function automatic(owner,size){const h=heap(owner),initial=world.getNativePetSaveStackBytes?.(size);if(!(initial instanceof Uint8Array)||initial.length!==size)fail(`${size} automatic bytes`);const raw=h.registerStackStorage(initial);return{raw,h,bytes:h.bytes(raw)};}
 function readTrait(trait,stream){const read=reader();read(stream,heap(trait).bytes(trait,4,4),4);}
 function readAppearance(value,stream){
  const h=heap(value),read=reader(),stack=automatic(value,8),count=new DataView(stack.bytes.buffer,stack.bytes.byteOffset,8);
  try{
   read(stream,h.bytes(value,0,1),1);read(stream,h.bytes(value,1,1),1);read(stream,h.bytes(value,4,4),4);
   for(const [offset,stride] of [[8,1],[0x208,4],[0x244,4]]){
    read(stream,stack.bytes.subarray(4,8),4);
    for(let i=0;i<count.getInt32(4,true);i=(i+1)|0)read(stream,h.bytes(value,offset+i*stride,stride),stride);
   }
  }finally{stack.h.releaseStackStorage(stack.raw);}
 }
 function readBase(info,stream){
  const h=heap(info),read=reader(),stack=automatic(info,20);
  try{
   // Native deliberately discards rather than validates this first marker.
   read(stream,stack.bytes.subarray(0,17),17);
   for(const [offset,size] of [[4,1],[8,4],[12,4],[16,4],[20,4],[24,4],[28,4],[36,4],[40,4],[44,1],[48,4],[52,4],[56,4],[60,4],[64,4],[68,4],[72,4],[76,4],[80,0x960]])read(stream,h.bytes(info,offset,size),size);
   for(let i=0;i<9;i++){
    // The backing pointer and each trait table are reloaded for every call.
    const raw=h.readPointer(info,0x9b0),trait=nativePetzInfoTraits(raw)[i],table=trait.field0;
    if(table===NATIVE_PETZ_INFO_VTABLES.trait||table?.address===0x5a95bc)readTrait(trait,stream);
    else{if(typeof world.invokeNativePetSaveTraitVirtual!=='function')fail('invokeNativePetSaveTraitVirtual');world.invokeNativePetSaveTraitVirtual(trait,table,0x3c,stream);}
   }
   read(stream,h.bytes(info,0x9bc,4),4);
   readAppearance(h.bytes(info,0x9c0,0xa44),stream);
  }finally{stack.h.releaseStackStorage(stack.raw);}
 }
 return{readBase,readTrait,readAppearance};
}
