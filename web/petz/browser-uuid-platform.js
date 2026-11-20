import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// RPCRT4.UuidEqual, original IAT5a743c. GUIDs remain their exact16 binary
// bytes. The trusted Windows RPC probe verifies RPC_S_OK is written BEFORE
// comparison, including when the status pointer aliases a GUID DWORD.
export function createBrowserUuidPlatform({crypto=globalThis.crypto}={}){
 const guid=value=>{const h=nativeRuntimeMemoryFor(value),bytes=h?h.bytes(value,0,value instanceof Uint8Array?value.length:16):value;if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Browser UUID equality requires complete16-byte GUIDs.');return bytes;};
 function success(status){const heap=nativeRuntimeMemoryFor(status);
  if(heap||status instanceof Uint8Array){const bytes=heap?heap.bytes(status,0,4):status;if(bytes.length<4)throw Error('Browser UUID equality requires DWORD status storage.');new DataView(bytes.buffer,bytes.byteOffset,4).setUint32(0,0,true);}
  else{if(!status||typeof status!=='object')throw Error('Browser UUID equality requires status output.');status.field0=0;}
 }
 function uuidEqual(first,second,status){const a=guid(first),b=guid(second);success(status);for(let i=0;i<16;i++)if(a[i]!==b[i])return 0;return 1;}
 function uuidIsNil(value,status){const bytes=guid(value);success(status);for(const byte of bytes)if(byte!==0)return 0;return 1;}
 function uuidCreate(destination){
  const out=guid(destination);if(typeof crypto?.getRandomValues!=='function')throw Error('Browser UUID creation requires cryptographic randomness.');
  const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);
  // Native GUID.Data3 is little endian: version4 lives in byte7, not byte6.
  bytes[7]=(bytes[7]&15)|64;bytes[8]=(bytes[8]&63)|128;out.set(bytes);return 0;
 }
 return{hostServices:{uuidEqual,uuidIsNil,uuidCreate}};
}
