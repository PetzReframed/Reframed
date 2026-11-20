import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//406280..40636d: one pending 20-byte notice, replacing row zero if nonempty.
//4064c0 initializes only the active prefix; 463ff0 clears the full new block.
// Allocation failure retains the already-published capacity. No EH rollback.
export function createNativeApplicationNotice(world){
 const call=(name,...args)=>{if(typeof world[name]!=="function")throw Error(`Native application notice requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native application notice requires synchronous ${name}.`);return result;};
 function queue(vector,source){
  const heap=nativeRuntimeMemoryFor(vector);if(!heap||nativeRuntimeMemoryFor(source)!==heap)throw Error('Native application notice requires shared vector and source bytes.');
  const view=(pointer,length)=>{const bytes=heap.bytes(pointer,0,length);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
  const copy=(destination,destinationOffset,from,sourceOffset,count)=>{const d=view(destination,destinationOffset+count*20),s=view(from,sourceOffset+count*20);for(let row=0;row<count;row++)for(let word=0;word<20;word+=4)d.setUint32(destinationOffset+row*20+word,s.getUint32(sourceOffset+row*20+word,true),true);};
  const initialize=(pointer,offset,count)=>{const d=view(pointer,offset+count*20);for(let at=0;at<count*20;at+=4)d.setUint32(offset+at,0,true);for(let row=0;row<count;row++)d.setInt32(offset+row*20,-1,true);};
  if(vector.field4!==0){const destination=vector.field0;copy(destination,0,source,0,1);return;}
  const capacity=vector.field8|0;
  if(capacity<1){
   const next=Math.max((capacity<<1),1),old=vector.field0;vector.field8=next;
   const allocated=call('allocateNativePetConstruction',Math.imul(next,20));
   if(allocated===null||allocated===0){const state=call('getRawMemoryErrorState');state.parameter=String(Math.imul(next,20));state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native application notice allocation failed.'),{nativeCode:state.code});}
   heap.bytes(allocated,0,Math.imul(next,20)).fill(0);
   const zeroCount=vector.field4|0;vector.field0=allocated;initialize(allocated,0,zeroCount);
   const copyCount=vector.field4|0,destination=vector.field0;
   if(copyCount>0)copy(destination,0,old,0,copyCount);
   if(old!==null&&old!==0)call('freeNativePetConstruction',old);
  }
  const count=((vector.field4|0)+1)|0,base=vector.field0;vector.field4=count;
  const offset=Math.imul(count-1,20);initialize(base,offset,1);copy(base,offset,source,0,1);
 }
 return{queue,hostServices:{queueNativeAreaNotice:queue,queueNativeCaseNotice406280:queue}};
}
