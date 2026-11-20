import {createNativeLnzMaterializedWriting} from './native-lnz-materialized-writing.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzSaveReading} from './native-lnz-save-reading.js';
// Saved LnZ46f4d0 and aggregate4c7580. Existing original streams are emitted
// with their NUL and sentinel. Materialized geometry uses the complete
// original46f580 writer when there is no saved text stream.
export function createNativeLnzSaveWriting(world){
 const fail=n=>{throw Error(`Native LnZ save writing requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);},nil=x=>x===null||x===0,heap=x=>nativeRuntimeMemoryFor(x)??fail('shared LnZ storage');
 const capture=()=>{const fn=world.writeNativePetSaveStream;if(typeof fn!=='function')fail('writeNativePetSaveStream');return(out,b,n)=>fn.call(world,out,b,n);},sentinel=Uint8Array.of(0xaa,0xcc,0xbb,3);
 const count=bytes=>{if(!(bytes instanceof Uint8Array))fail('ANSI text bytes');const n=bytes.indexOf(0);if(n<0)fail('terminated saved text');return n;};
 // Modifier42a000 initializes18 descriptors (42de60/46d910), then copies
 // 49 DWORDs from each live clothing row, first110-stride then128-stride.
 function writeModifiers(modifier,descriptor){const h=heap(modifier);if(heap(descriptor)!==h)fail('shared modifier descriptor');
  h.bytes(descriptor,0,0xdc8).fill(0);
  const integer=(record,offset)=>{const b=h.bytes(record,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
  for(const[base,size,stride]of[[0,4,0x110],[0xc,0x10,0x128]])for(let i=0;i<integer(modifier,size);i++){
   const row=h.bytes(h.readPointer(modifier,base),i*stride+4,0xc4),id=integer(row,0),live=h.bytes(h.readPointer(modifier,base),i*stride+4,0xc4),target=h.bytes(descriptor,id*0xc4,0xc4);
   for(let n=0;n<0xc4;n+=4)target.set(live.subarray(n,n+4),n);
  }
 }
 function writeLnz(lnz,out){const h=heap(lnz);let stream=h.readPointer(lnz,0x8b4);if(nil(stream)){if(h.bytes(lnz,4,1)[0]===0){call('putNativePetSaveCharacter',out,0);capture()(out,sentinel,4);return;}if(lnz instanceof Uint8Array){const owner=h.owner(lnz),offset=h.bytes(lnz).byteOffset-h.bytes(owner).byteOffset;lnz=createNativeLnzStorage(h,owner,offset);}createNativeLnzSaveReading(world).construct(lnz);stream=h.readPointer(lnz,0x8b4);const materialized=world.writeNativeMaterializedLnz46f580;if(materialized===undefined)createNativeLnzMaterializedWriting(world).write(lnz,stream);else{if(typeof materialized!=='function')fail('writeNativeMaterializedLnz46f580');materialized.call(world,lnz,stream);}call('putNativeLnzOutputStream',h.readPointer(lnz,0x8b4),0);stream=h.readPointer(lnz,0x8b4);}
  const text=call('getNativeLnzLoadingText',stream),length=count(text)+1,write=capture();write(out,text,length);write(out,sentinel,4);
 }
 function writeString(holder,out){const h=heap(holder),write=capture(),text=h.readPointer(holder,0),length=count(h.bytes(text)),initial=call('getNativePetSaveStackBytes',4);if(!(initial instanceof Uint8Array)||initial.length!==4)fail('exact stack bytes');const stack=h.registerStackStorage(initial);try{const b=h.bytes(stack);new DataView(b.buffer,b.byteOffset,4).setInt32(0,length,true);write(out,b,4);const liveLength=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);write(out,h.bytes(h.readPointer(holder,0),0,liveLength),liveLength);}finally{h.releaseStackStorage(stack);}}
 function writeAggregate(owner,out){const h=heap(owner);if(owner instanceof Uint8Array){const base=h.owner(owner),offset=h.bytes(owner).byteOffset-h.bytes(base).byteOffset,c=createNativeHeapRecordViews(h,base),view=createNativeLnzStorage(h,base,offset,0x5a764,c);c.embed(view,"field1e274",createNativeLnzStorage(h,base,offset+0x1e274,0x1e274,c));c.embed(view,"field3c4e8",createNativeLnzStorage(h,base,offset+0x3c4e8,0x1e274,c));c.pointers.add(offset+0x5a760);owner=view;}writeLnz(owner.field1e274,out);writeLnz(owner.field3c4e8,out);if(h.bytes(owner,4,1)[0]!==0){const modifier=h.readPointer(owner,0x3218);if(!nil(modifier)){if(world.writeNativeLnzModifierDescriptors42a000===undefined)writeModifiers(modifier,h.readPointer(owner,0x5a760));else call('writeNativeLnzModifierDescriptors42a000',modifier,h.readPointer(owner,0x5a760));}}const write=capture();write(out,h.bytes(owner,0x5a75c,4),4);const descriptor=h.readPointer(owner,0x5a760);write(out,h.bytes(descriptor,0,0xdc8),0xdc8);write(out,h.bytes(descriptor,0xdd0,4),4);const size=()=>{const b=h.bytes(descriptor,0xdd0,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};for(let i=0;i<size();i++){const row=h.bytes(h.readPointer(descriptor,0xdcc),i*8,8);write(out,h.bytes(row,0,2),2);writeString(h.bytes(row,4,4),out);}}
 return{writeLnz,writeString,writeAggregate,writeModifiers,hostServices:{writeNativeLnzSaveAggregate:writeAggregate}};
}
