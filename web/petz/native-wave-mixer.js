import {createNativeSoundWavePlayback} from './native-sound-wave-playback.js';
import {createNativeWaveBuffer} from './native-wave-buffer.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeStackWords} from './native-stack-storage.js';
import {NativeSoundNameError} from './native-sound-names.js';
// Mixer42f840..42fc09,969 bytes. Static WaveFile+buffer rows are348 bytes;
// handle DWORDs140..150 alias the existing cache, including byte148 validity.
export const NATIVE_SOUND_NOTIFY_IID=Object.freeze({address:0x5c8f88,bytes:Object.freeze([0x83,0x07,0x21,0xb0,0xcd,0x89,0xd0,0x11,0xaf,0x08,0,0xa0,0xc9,0x25,0xcd,0x16])});
export function createNativeWaveMixer(world){
 const fail=n=>{throw Error(`Native wave mixer requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const nil=x=>x===null||x===0;
 const com=(receiver,slot,...args)=>call('invokeNativeSoundBuffer',receiver,receiver.field0,slot,...args);
 const nativeError=(line,operation)=>{const error=new NativeSoundNameError(`Native mixer ${operation} failed.`);error.sourceLine=line;throw error;};
 //432450..432727: select an unused slot or evict the oldest stopped buffer,
 //preferring stopped over playing. Age comparisons are unsigned, ties keep first.
 function select(mixer){
  const heap=nativeRuntimeMemoryFor(mixer);if(!heap)fail('actual mixer heap');
  const globals=call('getNativeSoundMixerGlobals'),pool=globals.field65b4c0;
  const scratch=heap.registerStackStorage(new Uint8Array(0xa1c)),views=createNativeHeapRecordViews(heap,scratch),status=views.record(0xa0c,4);status.field0=0;
  const output=Object.defineProperty({},'value',{get:()=>status.field0,set:value=>{status.field0=value;}});
  try{
   if((globals.field65b390>>>0)<80){const result=globals.field65b390>>>0;heap.releaseStackStorage(scratch);return result;}
   if(!Array.isArray(pool)||pool.length!==80||nativeRuntimeMemoryFor(pool[0])!==heap)fail('shared80-entry buffer pool');
   const raw=heap.owner(pool[0]),bytes=heap.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
   let selected=80,playing=1;
   for(let index=0;index<80;index++){
    try{
     const buffer=pool[index].field0;
     if(nil(buffer)||(com(buffer,0x24,output)|0)!==0)nativeError(0x5d6,'GetStatus');
     const current=status.field0&1;
     if(selected===80||(!current&&playing)||current===playing&&data.getUint32(index*0x15c+0x13c,true)>data.getUint32(selected*0x15c+0x13c,true)){selected=index;playing=current;}
    }catch(error){if(!(error instanceof NativeSoundNameError))throw error;}
   }
   if(selected>=80)nativeError(0x5f1,'no usable buffer');
   if(playing){
    bytes[selected*0x15c+0x148]=0;bytes[selected*0x15c+0x158]=0;data.setInt32(selected*0x15c+0x154,0,true);
    if((com(pool[selected].field0,0x48)|0)!==0)nativeError(0x5fa,'Stop');
   }
   //Source reloads the buffer after Stop and deliberately leaves the released
   //pointer in its slot until the following CreateSoundBuffer overwrites it.
   com(pool[selected].field0,8);heap.releaseStackStorage(scratch);return selected;
  }catch(error){if(Number.isInteger(error?.nativeCode)||error instanceof NativeSoundNameError)heap.releaseStackStorage(scratch);throw error;}
 }
 function play(mixer,output,wave,fx,owner,notification){
  const heap=nativeRuntimeMemoryFor(mixer);if(!heap)fail('actual mixer heap');
  const globals=call('getNativeSoundMixerGlobals'),pool=globals.field65b4c0;
  if(!Array.isArray(pool)||pool.length!==80||nativeRuntimeMemoryFor(pool[0])!==heap)fail('shared80-entry buffer pool');
  const raw=heap.owner(pool[0]);if(heap.bytes(raw).length!==80*0x15c)fail('complete original static pool');
  // Only the12 local notification/output bytes are observed. All are initialized
  // before calls; the remainder holds native Exceptf formatting temporaries.
  const scratch=heap.registerStackStorage(new Uint8Array(0xa1c)),v=createNativeHeapRecordViews(heap,scratch);v.pointers.add(0xa08);v.pointers.add(0xa0c);
  const notice=v.record(0xa04,8),query=v.record(0xa0c,4);notice.field0=0;notice.field4=null;query.field0=null;
  const outCell=Object.defineProperty({},'value',{get:()=>query.field0,set:value=>{query.field0=value;}});
  const at=(index,offset,size)=>{if((index>>>0)>=80)fail('native pool index within registered static span');return heap.bytes(raw,index*0x15c+offset,size);};
  const row=index=>{const views=createNativeHeapRecordViews(heap,raw),base=index*0x15c;for(const off of [0,0x10c,0x118,0x128,0x150])views.pointers.add(base+off);return views.record(base,0x15c,{bytes:[0x138,0x148,0x158]});};
  const handle=index=>nativeStackWords(at(index,0x140,20));
  let selected=80;
  try{
   try{
    call('enterCriticalSection',globals.field662070);
    selected=(world.selectNativeSoundBuffer432450===undefined?select(mixer):call('selectNativeSoundBuffer432450',mixer))>>>0;
    if(selected>=80)nativeError(0x18b,'buffer selection');
    const slot=row(selected);if(world.assignNativeWaveFile43bae0===undefined)createNativeSoundWavePlayback(world).assign(slot,wave);else call('assignNativeWaveFile43bae0',slot,wave);
    for(const offset of [0,4,8,12]){const value=fx[`field${offset.toString(16)}`];if(!Number.isInteger(value))fail('four actual FX DWORDs including loop padding');slot[`field${(0x12c+offset).toString(16)}`]=value;}
    slot.field154=0;
    if(!(Number(world.prepareNativeSoundBuffer431f40===undefined?createNativeWaveBuffer(world).prepare(mixer,slot,0):call('prepareNativeSoundBuffer431f40',mixer,slot,0))&255))nativeError(0x199,'buffer preparation');
    slot.flag158=0;
    if(!nil(notification)){
     if((com(slot.field128,0,NATIVE_SOUND_NOTIFY_IID,outCell)|0)!==0)nativeError(0x1a1,'notification QueryInterface');
     notice.field4=notification;notice.field0=-1;
     if((com(query.field0,0xc,1,notice)|0)!==0)nativeError(0x1a5,'notification positions');
    }
    const buffer=slot.field128;let result=0x80004005|0;
    if(!nil(buffer)){slot.field13c=0;const loop=heap.bytes(raw,selected*0x15c+0x138,1)[0];if(world.routeNativeSoundBuffer!==undefined){const nameBytes=heap.bytes(raw,selected*0x15c+8,260),end=nameBytes.indexOf(0);if(end<0)fail('terminated copied WaveFile name');call('routeNativeSoundBuffer',buffer,{mixer,name:String.fromCharCode(...nameBytes.subarray(0,end)),owner});}result=com(buffer,0x30,0,0,loop)|0;}
    slot.flag158=0;slot.flag148=Number(result===0);
    if(slot.flag148){
     const live=handle(selected),id=live[0],other=handle(id);
     if(other[0]!==id||other[1]!==live[1]||other[4]!==live[4]||(other[2]&255)===0)slot.flag148=0;
     if(slot.flag148){const generation=(live[1]+1)|0;live[3]=typeof owner==='number'?owner|0:heap.token(owner)|0;live[1]=generation;heap.writePointer(raw,selected*0x15c+0x150,mixer);slot.flag148=1;}
    }
   }catch(error){
    if(!(error instanceof NativeSoundNameError))throw error;
    // Source catches only Exceptf; it neither releases the queried notification
    // interface nor destroys the copied WaveFile/buffer on this path.
    at(selected,0x148,1)[0]=0;
   }
   call('leaveCriticalSection',globals.field662070);
   const source=handle(selected);for(let i=0;i<5;i++)output[i]=source[i];
   heap.releaseStackStorage(scratch);return output;
  }catch(error){if(Number.isInteger(error?.nativeCode)||error instanceof NativeSoundNameError)heap.releaseStackStorage(scratch);throw error;}
 }
 return {play,select,hostServices:{playNativeWaveMixer42f840:play,selectNativeSoundBuffer432450:select}};
}
