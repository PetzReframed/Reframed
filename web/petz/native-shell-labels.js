import {nativeByteDataView,nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from '../shared/native-runtime-memory.js';
// Shell47b0a0..47b128, captured CRT_stricmp, live vector/count reloads,
// then original forward DWORD/tail copy including terminating byte.
// Speed (port): with the port's ASCII comparator (no
// compareNativeShellLabelStrings) the scan runs no other code and writes
// nothing, so its count, vector and label reloads would return the values
// first read; they are read once. Slots of a direct base allocation are read
// through its pointer slots (nativeRuntimePointerSlots), others by readPointer.
// Module-level helpers and cached byte DataViews avoid per-call closure and
// DataView allocations on repeated label lookups.
function viewOf(bytes){
 return Object.getPrototypeOf(bytes)===Uint8Array.prototype&&!Object.hasOwn(bytes,'buffer')&&
  !Object.hasOwn(bytes,'byteOffset')&&!Object.hasOwn(bytes,'byteLength')&&!Object.hasOwn(bytes,'length')&&
  bytes.buffer instanceof ArrayBuffer&&!bytes.buffer.resizable
  ?nativeByteDataView(bytes):new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
}
const bytesOf=(heap,p)=>p instanceof Uint8Array?p:heap.bytes(p);
function asciiCompare(heap,a,b){
 a=bytesOf(heap,a);b=bytesOf(heap,b);
 for(let i=0;;i++){
  if(i>=a.length||i>=b.length)throw Error('Native shell label requires terminated ANSI strings.');
  let x=a[i],y=b[i];
  if(x>127||y>127)throw Error('Native shell label requires CRT ANSI locale comparator for non-ASCII.');
  if(x>=65&&x<=90)x+=32;if(y>=65&&y<=90)y+=32;
  if(x!==y||x===0)return x-y;
 }
}
export function translateNativeShellLabel(shell,buffer,world){
 if(buffer===null||buffer===0)return 0;
 const heap=nativeRuntimeMemoryFor(shell);
 if(!heap)throw Error('Native shell label requires shared shell.');
 const n=viewOf(heap.bytes(shell)).getUint32(0x378,true);
 if(n===0)return 0;
 let index=0;
 if(world.compareNativeShellLabelStrings==null){
  const vector=heap.readPointer(shell,0x374),slots=nativeRuntimePointerSlots(vector);
  let label=null;
  do{
   const source=slots!==null&&index<slots.count?slots.read(index*4):heap.readPointer(vector,index*4);
   if(label===null)label=bytesOf(heap,buffer);
   if(asciiCompare(heap,label,source)===0)break;
   index=(index+1)>>>0;
  }while(index<n);
  if(index===n)return 0;
 }else{
  const compare=world.compareNativeShellLabelStrings;
  do{
   const source=heap.readPointer(heap.readPointer(shell,0x374),index*4),result=compare.call(world,buffer,source);
   if(result?.then)throw Error('Native shell label requires synchronous CRT comparison.');
   if(!Number.isInteger(result))throw Error('Native shell label requires integer CRT comparison result.');
   if(result===0)break;
   index=(index+1)>>>0;
  }while(index<viewOf(heap.bytes(shell)).getUint32(0x378,true));
  if(index===viewOf(heap.bytes(shell)).getUint32(0x378,true))return 0;
 }
 const values=heap.readPointer(shell,0x380),vSlots=nativeRuntimePointerSlots(values);
 const source=bytesOf(heap,vSlots!==null&&index<vSlots.count?vSlots.read(index*4):heap.readPointer(values,index*4));
 const size=source.indexOf(0)+1;
 if(size===0)throw Error('Native shell label requires terminated translation.');
 const target=bytesOf(heap,buffer);
 if(target.length<size)throw Error('Native shell label destination span exceeded.');
 const from=viewOf(source),to=viewOf(target);
 let offset=0;
 for(;offset+4<=size;offset+=4)to.setUint32(offset,from.getUint32(offset,true),true);
 for(;offset<size;offset++)target[offset]=source[offset];
 return 1;
}
