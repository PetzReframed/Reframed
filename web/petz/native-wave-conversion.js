import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NativeSoundNameError} from './native-sound-names.js';

//WaveFile::Convert43c480..43c877. ACM platform calls are explicit synchronous
//imports; this body never supplies successful codec/stream handles itself.
//Native error paths deliberately retain stream/temporary allocations where
//the original has no cleanup. Conversion copies requested capacity, not used count.
export function createNativeWaveConversion(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native wave conversion requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native wave conversion requires synchronous ${n}.`);return r;};
 const fault=()=>{const e=Error('Native wave conversion access violation.');e.nativeCode=0xc0000005;throw e;};
 const bytes=(p,n)=>{const heap=nativeRuntimeMemoryFor(p);if(!heap)fault();const b=heap.bytes(p);if(n!==undefined&&n>b.length)fault();return n===undefined?b:b.subarray(0,n);};
 const word=(p,o)=>{const b=bytes(p,o+2);return new DataView(b.buffer,b.byteOffset,b.length).getUint16(o,true);};
 // Both ranges are already checked; without overlap one copy equals the DWORD-then-byte loop.
 const copy=(d,s,n)=>{const source=bytes(s,n),dest=bytes(d,n);if(source.buffer!==dest.buffer||source.byteOffset+n<=dest.byteOffset||dest.byteOffset+n<=source.byteOffset){dest.set(source);return;}let i=0;for(;i+4<=n;i+=4)dest.set(Uint8Array.from(source.subarray(i,i+4)),i);for(;i<n;i++)dest[i]=source[i];};
 const alloc=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));bytes(p,Math.max(n>>>0,1)).fill(0);return p;};
 const free=p=>call('freeNativePetConstruction',p);
 const error=line=>{const e=new NativeSoundNameError(`ACM wave conversion failed at line${line.toString(16)}.`);e.sourceLine=line;e.sourceAddress=0x63e2f4;throw e;};
 function convert(wave){
  if(word(wave.field0,0)===1)return 1;
  const heap=nativeRuntimeMemoryFor(wave),scratch=call('getNativeWaveConversionStackBytes',0x464);if(!(scratch instanceof Uint8Array)||scratch.length!==0x464)throw Error('Native wave conversion requires exact scratch.');
  const raw=heap.registerStackStorage(scratch),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(8);v.pointers.add(0x1c);v.pointers.add(0x2c);
  const size=v.record(0,4),metric=v.record(4,4),handle=v.record(8,4),header=v.record(0x10,0x54);metric.field0=0;
  const done=value=>{heap.releaseStackStorage(raw);return value;};
  try{
   call('acmMetrics',null,0x32,metric);metric.field0=Math.max(metric.field0>>>0,20);const destinationFormat=alloc(metric.field0),formatView=new DataView(bytes(destinationFormat).buffer,bytes(destinationFormat).byteOffset,bytes(destinationFormat).length);
   formatView.setUint16(0,1,true);formatView.setUint16(2,1,true);formatView.setUint32(4,22050,true);formatView.setUint16(14,wave.field124,true);
   if(call('acmFormatSuggest',null,wave.field0,destinationFormat,metric.field0,0xf0000)!==0){free(destinationFormat);return done(0);}
   const opened=call('acmStreamOpen',handle,null,wave.field0,destinationFormat,null,0,0,0);
   if(opened!==0){free(destinationFormat);if(opened===0x200)return done(0);error(0x1bc);}
   if(call('acmStreamSize',handle.field0,wave.field11c,size,0)!==0){free(destinationFormat);error(0x1c5);}
   header.backing.fill(0);header.field0=0x54;header.fieldc=wave.field118;header.field10=wave.field11c;
   const converted=alloc(size.field0);header.field1c=converted;header.field20=size.field0;bytes(converted,size.field0>>>0).fill(0);
   if(call('acmStreamPrepareHeader',handle.field0,header,0)!==0||header.field4!==0x20000)error(0x1da);
   if(call('acmStreamConvert',handle.field0,header,0)!==0)error(0x1df);
   if(call('acmStreamUnprepareHeader',handle.field0,header,0)!==0)error(0x1e4);
   if(call('acmStreamClose',handle.field0,0)!==0)error(0x1e9);
   if(wave.field118!==null&&wave.field118!==0){free(wave.field118);wave.field118=null;}
   const replacement=alloc(size.field0);wave.field118=replacement;copy(replacement,header.field1c,size.field0>>>0);
   const formatSize=word(destinationFormat,0)===1?16:word(destinationFormat,16)+18;copy(wave.field0,destinationFormat,formatSize);
   const buffer=header.field1c;wave.field11c=size.field0;free(buffer);free(destinationFormat);return done(1);
  }catch(e){if(e instanceof NativeSoundNameError||Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 return {convert};
}
