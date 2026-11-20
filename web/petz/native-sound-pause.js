import {NativeSoundNameError} from './native-sound-names.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//48c830..48c83c forwards its byte to431370..43159f. The original does not
// release the mixer critical section when a COM failure throws Exceptf.
//4098f0 and432c10 are the verified release-build diagnostic no-ops.
export function createNativeSoundPause(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sound pause requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sound pause requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function checked(status,line,operation){if(!Number.isInteger(status))throw Error('Native sound pause requires HRESULT.');if((status|0)!==0){const error=new NativeSoundNameError(`Sound ${operation} failed.`);error.sourceLine=line;error.hresult=status|0;throw error;}}
 const com=(buffer,offset,...args)=>call('invokeNativeSoundBuffer',buffer,buffer.field0,offset,...args);
 // 431457 compares the +150 owning-mixer DWORDs without dereferencing them; a
 // stopped slot keeps the pointer of a mixer that may since have been deleted.
 const owner=row=>{const heap=nativeRuntimeMemoryFor(row);if(!heap)return row.field28;const b=heap.bytes(row,0x28,4);return new DataView(b.buffer,b.byteOffset,4).getUint32(0,true);};
 function pause(value){
  const g=call('getNativeSoundMixerGlobals');if(g.field662058===undefined)throw Error('Native sound pause requires explicit primary buffer.');if(nil(g.field662058))return;
  call('enterCriticalSection',g.field662070);const status={value:0};
  for(let index=0;index<(g.field65b390>>>0);index++){
   const row=g.field65b4c0?.[index];if(!row)throw Error('Native sound pause requires original buffer pool.');
   if(value&255){const buffer=row.field0;checked(nil(buffer)?0x80004005:com(buffer,0x24,status),0x487,'GetStatus');if(status.value&1){row.flag30=1;checked(com(row.field0,0x48),0x48a,'Stop');}}
   else if(row.flag20){const originalIndex=row.field18,original=g.field65b4c0[originalIndex];if(!original)throw Error('Native sound pause requires original handle target.');if(original.field18!==originalIndex||original.field1c!==row.field1c||owner(original)!==owner(row)||!original.flag20)row.flag20=0;
    if(row.flag20&&row.flag30){row.flag30=0;const loop=row.flag10===1||row.field2c===1?1:0;checked(com(row.field0,0x30,0,0,loop),0x498,'Play');}
   }
  }
  call('leaveCriticalSection',g.field662070);
 }
 //48c840 forwards to4312a0. Focus muting writes volume on every live
 // buffer; it does not stop playback or alter the per-buffer pause flags.
 function mute(value){
  const g=call('getNativeSoundMixerGlobals');if(g.field662058===undefined)throw Error('Native sound mute requires explicit primary buffer.');if(nil(g.field662058))return;
  call('enterCriticalSection',g.field662070);const volume=(value&255)?-10000:0;
  for(let index=0;index<(g.field65b390>>>0);index++){
   const row=g.field65b4c0?.[index];if(!row)throw Error('Native sound mute requires original buffer pool.');
   checked(com(row.field0,0x3c,volume),0x470,'SetVolume');
  }
  call('leaveCriticalSection',g.field662070);
 }
 return{pause,mute,hostServices:{nativeApplicationMessage48c830:pause,nativeApplicationMessage48c840:mute}};
}
