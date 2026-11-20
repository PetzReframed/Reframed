import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NativeSoundNameError} from './native-sound-names.js';
//431f40..432362. DirectSound receives actual descriptor/out-cell storage;
//success owns the created buffer in the existing static WaveFile row.
export function createNativeWaveBuffer(world){
 const fail=n=>{throw Error(`Native wave buffer requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...args);if(result?.then)fail(`synchronous ${n}`);return result;};
 const nil=x=>x===null||x===0;
 const com=(receiver,slot,...args)=>call('invokeNativeSoundBuffer',receiver,receiver.field0,slot,...args);
 const error=(line,operation)=>{const e=new NativeSoundNameError(`Native wave buffer ${operation} failed.`);e.sourceLine=line;throw e;};
 const checked=(result,line,operation)=>{if((result|0)!==0)error(line,operation);};
 function prepare(mixer,wave,size){
  const heap=nativeRuntimeMemoryFor(mixer);if(!heap||nativeRuntimeMemoryFor(wave)!==heap)fail('shared mixer and wave storage');
  const globals=call('getNativeSoundMixerGlobals'),raw=heap.registerStackStorage(new Uint8Array(0x1228)),views=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x1210,0x1218,0x121c])views.pointers.add(offset);
  const descriptor=views.record(0x1200,20),locals=views.record(0x1214,16);descriptor.field0=0;descriptor.field4=0;descriptor.field8=0;descriptor.fieldc=0;descriptor.field10=null;
  locals.field0=0;locals.field4=null;locals.field8=null;locals.fieldc=0;
  const cell=(object,key)=>Object.defineProperty({},'value',{get:()=>object[key],set:value=>{object[key]=value;}});
  const copy=(destination,source,offset,length)=>{const target=heap.bytes(destination),input=heap.bytes(source);length>>>=0;if(length>target.length||offset+length>input.length){const e=Error('Native sound sample copy access violation.');e.nativeCode=0xc0000005;throw e;}for(let i=0;i<length;i++)target[i]=input[offset+i];};
  try{
   call('enterCriticalSection',globals.field662070);
   try{
    const device=globals.field6620b0;if(nil(device))error(0x563,'device');
    const format=wave.field0;if(nil(format)||nil(wave.field118))error(0x567,'format/sample data');
    descriptor.field10=format;descriptor.field0=20;descriptor.field4=0x181e2;descriptor.field8=nil(size)?wave.field11c:size;
    checked(com(device,0xc,descriptor,cell(wave,'field128'),null),0x573,'CreateSoundBuffer');
    const locked=wave.field128;
    checked(com(locked,0x2c,0,descriptor.field8,cell(locals,'field4'),cell(locals,'fieldc'),cell(locals,'field8'),cell(locals,'field0'),0),0x577,'Lock');
    copy(locals.field4,wave.field118,0,locals.fieldc);
    if(locals.field0!==0)copy(locals.field8,wave.field118,locals.fieldc,locals.field0);
    checked(com(wave.field128,0x4c,locals.field4,locals.fieldc,locals.field8,locals.field0),0x580,'Unlock');
    checked(com(wave.field128,0x3c,wave.field12c),0x581,'SetVolume');
    checked(com(wave.field128,0x40,wave.field130),0x582,'SetPan');
    const buffer=wave.field128,frequency=wave.field134;checked(com(buffer,0x44,frequency),0x583,'SetFrequency');
    const count=globals.field65b390>>>0;if(count<80)globals.field65b390=(count+1)>>>0;
    call('leaveCriticalSection',globals.field662070);heap.releaseStackStorage(raw);return true;
   }catch(e){if(!(e instanceof NativeSoundNameError))throw e;call('leaveCriticalSection',globals.field662070);heap.releaseStackStorage(raw);return false;}
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 return {prepare,hostServices:{prepareNativeSoundBuffer431f40:prepare}};
}
