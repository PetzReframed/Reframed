import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from '../shared/native-runtime-memory.js';
// Shell47b0a0..47b128, captured CRT_stricmp, live vector/count reloads,
// then original forward DWORD/tail copy including terminating byte.
// Speed (port): with the port's ASCII comparator (no
// compareNativeShellLabelStrings) the scan runs no other code and writes
// nothing, so its count, vector and label reloads would return the values
// first read; they are read once. Slots of a direct base allocation are read
// through its pointer slots (nativeRuntimePointerSlots), others by readPointer.
export function translateNativeShellLabel(shell,buffer,world){
 if(buffer===null||buffer===0)return 0;const heap=nativeRuntimeMemoryFor(shell);if(!heap)throw Error('Native shell label requires shared shell.');
 const data=()=>{const b=heap.bytes(shell);return new DataView(b.buffer,b.byteOffset,b.length);},count=()=>data().getUint32(0x378,true),bytes=p=>p instanceof Uint8Array?p:heap.bytes(p);
 const ascii=(a,b)=>{a=bytes(a);b=bytes(b);for(let i=0;;i++){if(i>=a.length||i>=b.length)throw Error('Native shell label requires terminated ANSI strings.');let x=a[i],y=b[i];if(x>127||y>127)throw Error('Native shell label requires CRT ANSI locale comparator for non-ASCII.');if(x>=65&&x<=90)x+=32;if(y>=65&&y<=90)y+=32;if(x!==y||x===0)return x-y;}};
 let index=0;const n=count();if(n>0&&world.compareNativeShellLabelStrings==null){
  const vector=heap.readPointer(shell,0x374),slots=nativeRuntimePointerSlots(vector);let label=null;
  do{const source=slots!==null&&index<slots.count?slots.read(index*4):heap.readPointer(vector,index*4);if(label===null)label=bytes(buffer);if(ascii(label,source)===0)break;index=(index+1)>>>0;}while(index<n);
 }else if(n>0){const compare=world.compareNativeShellLabelStrings??ascii;do{const source=heap.readPointer(heap.readPointer(shell,0x374),index*4),result=compare.call(world,buffer,source);if(result?.then)throw Error('Native shell label requires synchronous CRT comparison.');if(!Number.isInteger(result))throw Error('Native shell label requires integer CRT comparison result.');if(result===0)break;index=(index+1)>>>0;}while(index<count());}
 if(index===count())return 0;const source=bytes(heap.readPointer(heap.readPointer(shell,0x380),index*4)),size=source.indexOf(0)+1;if(size===0)throw Error('Native shell label requires terminated translation.');const target=bytes(buffer);if(target.length<size)throw Error('Native shell label destination span exceeded.');const from=new DataView(source.buffer,source.byteOffset,source.length),to=new DataView(target.buffer,target.byteOffset,target.length);let offset=0;for(;offset+4<=size;offset+=4)to.setUint32(offset,from.getUint32(offset,true),true);for(;offset<size;offset++)target[offset]=source[offset];return 1;
}
