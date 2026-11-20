import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
//4780b0..4780d7 and4780e0..4780f6: scalar argument cells passed to the actual
// option reader/writer, including existing-value preservation on read failure.
export function createNativeApplicationScalarOptions(world){
 const reader=createNativeOptionStorage(world),writer=createNativeOptionWriting(world);
 function invoke(owner,value,body){const heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native scalar options require shared settings owner.');const raw=heap.registerStackStorage(new Uint8Array(4)),d=new DataView(raw.buffer,raw.byteOffset,4);d.setInt32(0,value,true);try{body(raw);const result=d.getInt32(0,true);heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function read(owner,name,fallback,readOnly){return invoke(owner,fallback,raw=>reader.read(owner,name,raw,4,3,readOnly));}
 function write(owner,name,value){invoke(owner,value,raw=>writer.write(owner,name,raw,4,3));}
 return{read,write,hostServices:{nativeApplicationSplash4780b0:read,nativeApplicationSplash4780e0:write}};
}
