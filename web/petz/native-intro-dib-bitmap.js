import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Complete43d430..43d4e6, including original early cursor retention on a NULL
// handle or failed GlobalLock. Palette byte count is460070..4600c9's LOWORD.
export function createNativeIntroDibBitmap(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Intro DIB bitmap requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Intro DIB bitmap requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function create(handle,palette){
  world.global662210=call('setCursor',call('loadCursorA',null,32514));if(nil(handle))return null;
  const locked=call('globalLock',handle);if(nil(locked))return null;const b=nativeRuntimeMemoryFor(locked)?.bytes(locked)??locked;if(!(b instanceof Uint8Array))throw Error('Native Intro DIB bitmap requires locked byte storage.');
  const dc=call('getDC',null),select=world.selectPalette;const choose=(...a)=>{if(typeof select!=='function')throw Error('Native Intro DIB bitmap requires selectPalette.');const r=select.call(world,...a);if(r?.then)throw Error('Native Intro DIB bitmap requires synchronous selectPalette.');return r;};let old=null;
  if(!nil(palette)){old=choose(dc,palette,0);call('realizePalette',dc);}
  const d=new DataView(b.buffer,b.byteOffset,b.length),header=d.getUint32(0,true);let colors=header===12?0:d.getUint32(32,true);if(colors===0){const depth=d.getUint16(header===12?10:14,true);colors=depth===1?2:depth===4?16:depth===8?256:0;}
  const offset=header+(Math.imul(colors&65535,header===12?3:4)&65535);if(offset>b.length)throw Error('Native Intro DIB bitmap pixel pointer exceeds locked backing.');
  const bitmap=call('createDIBitmap',dc,b,4,b.subarray(offset),b,0);if(!nil(old))choose(dc,old,0);call('releaseDC',null,dc);call('globalUnlock',handle);call('setCursor',world.global662210);return bitmap;
 }
 return{create,hostServices:{createNativeIntroDibBitmap43d430:create}};
}
