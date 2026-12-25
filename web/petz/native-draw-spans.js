import {nativeRuntimeSpan} from '../shared/native-runtime-memory.js';

// Validated-once storage for the Ballz drawing fast paths. A span is the live
// owner state nativeRuntimeSpan returns; every read and write below still
// repeats the owner's freed check (the same failure as a record field or a
// checked byte access) but skips the owner lookup, record projection and
// layout dispatch. A caller validates its spans before its first access and
// uses its unchanged checked path whenever validation returns null.
//
// Record spans mirror a plain record projection of the given length over the
// value's owner: it fits when value's offset plus length is inside the owner.
// Its DWORD fields are scalar except the pointer slots the caller names, and
// a pointer slot reads as the record does: the heap's token lookup when the
// word is aligned and the heap's readPointer is its own, else readPointer.
const TYPED_ARRAY=Object.getPrototypeOf(Uint8Array.prototype);
const typedOffset=Object.getOwnPropertyDescriptor(TYPED_ARRAY,'byteOffset').get;
const typedLength=Object.getOwnPropertyDescriptor(TYPED_ARRAY,'length').get;

export function nativeDrawRecordSpan(value,length){
 const span=nativeRuntimeSpan(value);
 return span&&span.offset+length<=typedLength.call(span.bytes)?span:null;
}
// View spans mirror nativeByteDataView(bytes(value)): reads must end inside
// value's own bytes, which the caller checks against span.length.
export function nativeDrawViewSpan(value,end){
 const span=nativeRuntimeSpan(value);
 return span&&end<=span.length?span:null;
}
// span.access() for a span of nativeRuntimeSpan, called only once its
// owner's lifetime flag is set: otherwise it would only return the bytes.
const live=span=>{if(span.life.freed)span.access();};
export function spanInt(span,offset){live(span);return span.data.getInt32(span.offset+offset,true);}
export function spanWord(span,offset){live(span);return span.data.getInt16(span.offset+offset,true);}
export function spanByte(span,offset){live(span);return span.data.getUint8(span.offset+offset);}
export function spanSetInt(span,offset,value){live(span);span.data.setInt32(span.offset+offset,value,true);}
export function spanSetByte(span,offset,value){live(span);span.data.setUint8(span.offset+offset,value);}
export function spanPointer(span,offset){
 live(span);const absolute=span.offset+offset,bytes=span.bytes;
 if(!(absolute&3)&&!(typedOffset.call(bytes)&3)&&absolute+4<=typedLength.call(bytes)&&span.direct())return span.resolvePointer(span.data.getUint32(absolute,true));
 return span.memory.readPointer(bytes,absolute);
}

// Each lock, stride read or unlock sees the current surface, even after a
// palette callback changes its pixels, table or heap accessors.
const surfacePointers=Object.freeze([0,0x94]);
export function nativeDrawSurfaceSlot(surface,slot,record,fallback){
 const view=nativeDrawRecordSpan(surface,0xa0);
 const fields=view?null:record(surface,0xa0,surfacePointers);
 const table=view?spanPointer(view,0):fields.field0;
 if(table?.address!==0x5aa34c)return fallback(surface,table,slot);
 if(slot===4)return view?spanPointer(view,0x94):fields.field94;
 if(slot===0x10)return view?spanInt(view,0x1c):fields.field1c;
 // The standard surface's unlock (slot 8) has no effect.
}
