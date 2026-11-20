import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// GUID46cfa0..46d01a: original RPC status plus nil-GUID fallback using shared rand.
export function createNativeSavedGuid(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native saved GUID requires ${n}.`);return world[n](...args);};
 function initialize(destination){const h=nativeRuntimeMemoryFor(destination);if(!h||!(destination instanceof Uint8Array)||destination.length!==16)throw Error('Native saved GUID requires shared16-byte output.');const raw=call('getNativePetSaveStackBytes',24);if(!(raw instanceof Uint8Array)||raw.length!==24)throw Error('Native saved GUID requires24 automatic bytes.');const stack=h.registerStackStorage(raw);
  try{const status=call('uuidCreate',destination),success=status===0||status===0x720;if(world.global6656b0===undefined)throw Error('Native saved GUID requires global6656b0.');if(call('uuidEqual',world.global6656b0,destination,h.bytes(stack,0,4))!==0){const random=world.nextRandom;if(typeof random!=='function')throw Error('Native saved GUID requires nextRandom.');const temporary=h.bytes(stack,4,16);for(let i=0;i<16;i++)temporary[i]=(random.call(world)>>2)&255;const a=new DataView(temporary.buffer,temporary.byteOffset,16),b=new DataView(destination.buffer,destination.byteOffset,16);for(let i=0;i<16;i+=4)b.setUint32(i,a.getUint32(i,true),true);}return success;}finally{h.releaseStackStorage(stack);}
 }
 return{initialize};
}
