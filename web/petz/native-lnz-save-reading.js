import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// LnZ serialized text owner:46f230 constructor/reset and46f330 stream read.
export function createNativeLnzSaveReading(world){
 const fail=n=>{throw Error(`Native LnZ save reading requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 function clear(lnz){let stream=lnz.field8b4;if(!nil(stream)){const b=call('getNativeLnzOutputStreamBuffer',stream);if(!nil(b))call('freezeNativeLnzOutputStreamBuffer',b,0);}stream=lnz.field8b4;if(!nil(stream)){call('deleteNativeLnzOutputStream',stream,1);lnz.field8b4=null;}}
 function construct(lnz){clear(lnz);const raw=call('allocateNativePetConstruction',0x58);let result=null;
  if(!nil(raw)){try{result=call('constructNativeLnzOutputStream',raw,1);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}}
  lnz.field8b4=result;if(nil(result))fail('dereference of allocated output stream');
  const h=nativeRuntimeMemoryFor(result);if(!h)fail('shared stream receiver');h.writePointer(result,8,Object.freeze({address:0x5aa4cc}));
  call('setNativeLnzOutputStreamBuffer',call('getNativeLnzOutputStreamBuffer',lnz.field8b4),null,0x1400);return result;
 }
 function read(lnz,input){
  const h=nativeRuntimeMemoryFor(lnz);if(!h)fail('shared LnZ');const initial=call('getNativePetSaveStackBytes',4);if(!(initial instanceof Uint8Array)||initial.length!==4)fail('four automatic bytes');const raw=h.registerStackStorage(initial),marker=h.bytes(raw);marker.fill(0);
  try{lnz.flag4=0;construct(lnz);call('readNativePetSaveIntoLnzStream',input,call('getNativeLnzOutputStreamBuffer',lnz.field8b4),0);call('getNativePetSaveCharacter',input);call('readNativePetSaveStream',input,marker,4);
   if(new DataView(marker.buffer,marker.byteOffset,4).getUint32(0,true)!==0x03bbccaa)call('setNativePetSaveFailed',input);
   if(call('isNativePetSaveFailed',input)){clear(lnz);return;}
   call('putNativeLnzOutputStream',lnz.field8b4,0);const text=call('getNativeLnzLoadingText',lnz.field8b4);if(text[0]===0)clear(lnz);
  }finally{h.releaseStackStorage(raw);}
 }
 return{construct,read,clear};
}
