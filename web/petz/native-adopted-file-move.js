import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Full4d8060..4d8143, basename490480..4904e7 and file predicate441770..4417fb.
// The stat adapter projects only the observed x86 _stat mode WORD at+6;
// no file timestamps or successful physical writes are fabricated.
export function createNativeAdoptedFileMove(world,heap){
 const fail=n=>{throw Error(`Native adopted file move requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const text=p=>{if(typeof p==='string')return p.split('\0')[0];const b=bytes(p);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const write=(out,s)=>{if(s.length>=out.length)fail('bounded native string destination');for(let i=0;i<=s.length;i++)out[i]=i===s.length?0:s.charCodeAt(i);return out;};
 function automatic(size){const b=call('getNativeAdoptedFileMoveStackBytes',size);if(!(b instanceof Uint8Array)||b.length!==size)fail('actual automatic bytes');return heap.registerStackStorage(b);}
 function basename(out,path){out[0]=0;const s=text(path),at=s.lastIndexOf('\\');return write(out,s.slice(at+1));}
 function exists(path){const raw=automatic(0x128);try{const value=text(path);if(!value.length)fail('nonempty native stat path');let input=path;if(value.endsWith('\\'))input=write(heap.bytes(raw,0x24,260),value.slice(0,-1));const status=call('statNativeFileMode',input,heap.bytes(raw,0,36)),b=heap.bytes(raw,6,2),mode=new DataView(b.buffer,b.byteOffset,2).getUint16(0,true);heap.releaseStackStorage(raw);return status===0&&!(mode&0x4000);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function* moveTask(path,directory){const raw=automatic(0x30c),destination=heap.bytes(raw,0,260),name=heap.bytes(raw,0x104,260),source=heap.bytes(raw,0x208,260),modules=createNativeModuleLoading(world);try{modules.resolve(path,source);modules.resolve(directory,destination);call('createDirectoryA',destination,null);basename(name,path);write(destination,text(destination)+'\\'+text(name));if(exists(destination))yield* resolveNativeTaskResultTask(call(world.deleteNativePetFileTask===undefined?'deleteFileA':'deleteNativePetFileTask',destination));const result=yield* resolveNativeTaskResultTask(call(world.moveNativePetFileTask===undefined?'moveFileA':'moveNativePetFileTask',source,destination));heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 const move=(path,directory)=>runNativeSynchronousTask(moveTask(path,directory));
 return{move,moveTask,basename,exists};
}
