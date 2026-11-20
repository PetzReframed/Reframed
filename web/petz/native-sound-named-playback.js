import {NativeSoundNameError} from './native-sound-names.js';
import {createNativeSoundFilePlayback} from './native-sound-file-playback.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSoundCache} from './native-sound-cache.js';
import {createNativeSoundWavePlayback} from './native-sound-wave-playback.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
// Complete XSound::XSoundPlay(filename)48c680..48c7cd. File mixer42f3e0
// is a distinct child from memory mixer42f750; no substitute load is inferred.
export function createNativeSoundNamedPlayback(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native named sound playback requires ${n}.`);const r=world[n].call(world,...a);if(r?.then)throw Error(`Native named sound playback requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function play(actor,out,name,fx,owner){const h=nativeRuntimeMemoryFor(actor),input=call('getNativeSoundNamedPlaybackStackBytes',actor,56);if(!(input instanceof Uint8Array)||input.length!==56)throw Error('Native named sound playback requires56 automatic bytes.');const raw=h.registerStackStorage(input),v=createNativeHeapRecordViews(h,raw),converted=v.record(0,16),result=v.record(16,20),temporary=v.record(36,20),s=actor.execution;
  const shell=()=>call('getShlGlobals'),ssv=()=>call('getNativeShellGlobalStorage').global668a84;
  const finish=()=>{for(const key of['field0','field4','field8','fieldc','field10'])out[key]=result[key];h.releaseStackStorage(raw);return out;};
  try{
   result.field0=0;const enabled=s.flag18;result.field4=0;result.flag8=0;result.fieldc=0;result.field10=0;if(!enabled)return finish();
   let admitted=false;
   if(!nil(shell())&&shell().flag2b!==0){if(!nil(ssv())&&ssv().flag8===0)return finish();}
   else if(!nil(shell())&&shell().flag2e!==0)admitted=true;
   else if(!nil(shell())&&shell().flag3ec===0)return finish();
   if(!admitted){if(nil(shell()))return finish();if(shell().flag3ee!==0){if(shell().flag28===0)return finish();if(shell().field274===5)return finish();}}
   const mixer=s.field28;if(nil(mixer))return finish();
   converted.field0=Math.imul((fx.field0-100)|0,100);const pan=fx.field4,convertedPan=Math.trunc(Math.imul(Math.imul(pan,pan),pan)/100)|0,frequency=fx.field8;converted.field4=convertedPan;const loop=fx.flagc;converted.field8=Math.imul(frequency,10);converted.flagc=Number((Number(loop)&255)!==0);
   const returned=world.playNativeSoundFile42f3e0===undefined?createNativeSoundFilePlayback(world).play(mixer,temporary,name,converted,owner):call('playNativeSoundFile42f3e0',mixer,temporary,name,converted,owner);for(const key of['field0','field4','field8','fieldc','field10'])result[key]=returned[key];return finish();
  }catch(e){if(Number.isInteger(e?.nativeCode)||e instanceof NativeSoundNameError)h.releaseStackStorage(raw);throw e;}
 }
 // XSound::XSoundPlay(name, XMemory&, fx, owner) 48c3a0..48c674: the same gates; CDxSound::PlayCachedSound 42f520 on
 // +28 (not null-tested here); when its handle is invalid, +24 (made on first use: PetzNew(0x20), XMemory(+4)) is
 // XAllocate'd (+4) to the memory's size, both are locked, the bytes copied and both unlocked; then
 // CacheAndPlaySound 42f750(+28, name, XLock(+24), the size, fx, owner) and XUnlock(+24). Frame bytes as play's.
 function playMemory(actor,out,name,memory,fx,owner){const h=nativeRuntimeMemoryFor(actor),input=call('getNativeSoundNamedPlaybackStackBytes',actor,56);if(!(input instanceof Uint8Array)||input.length!==56)throw Error('Native named sound playback requires56 automatic bytes.');const raw=h.registerStackStorage(input),v=createNativeHeapRecordViews(h,raw),converted=v.record(0,16),result=v.record(16,20),temporary=v.record(36,20),s=actor.execution;
  const shell=()=>call('getShlGlobals'),ssv=()=>call('getNativeShellGlobalStorage').global668a84,raw0=createNativeRawMemory(world);
  const finish=()=>{for(const key of['field0','field4','field8','fieldc','field10'])out[key]=result[key];h.releaseStackStorage(raw);return out;};
  const take=r=>{const a=Array.isArray(r)?r:['field0','field4','field8','fieldc','field10'].map(k=>r[k]);['field0','field4','field8','fieldc','field10'].forEach((k,i)=>{result[k]=a[i];});};
  const convert=()=>{const loop=fx.flagc;converted.flagc=Number((Number(loop)&255)!==0);const pan=fx.field4;converted.field4=Math.trunc(Math.imul(Math.imul(pan,pan),pan)/100)|0;converted.field0=Math.imul((fx.field0-100)|0,100);converted.field8=Math.imul(fx.field8,10);};
  try{
   result.field0=0;result.field4=0;result.flag8=0;result.fieldc=0;result.field10=0;if(!s.flag18)return finish();
   let admitted=false;
   if(!nil(shell())&&shell().flag2b!==0){if(!nil(ssv())&&ssv().flag8===0)return finish();}
   else if(!nil(shell())&&shell().flag2e!==0)admitted=true;
   else if(!nil(shell())&&shell().flag3ec===0)return finish();
   if(!admitted){if(nil(shell()))return finish();if(shell().flag3ee!==0){if(shell().flag28===0)return finish();if(shell().field274===5)return finish();}}
   convert();take(world.playNativeCachedSound42f520===undefined?createNativeSoundCache(actor,world).playCachedSound(s.field28,name,converted,owner):call('playNativeCachedSound42f520',s.field28,name,converted,owner));
   if(Number(createNativeSoundCache(actor,world).isValid([result.field0,result.field4,result.field8,result.fieldc,result.field10]))&255)return finish();
   if(nil(s.field24)){const p=call('allocateNativePetConstruction',0x20);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(0x20);e.code=1;throw Object.assign(Error('Native sound memory allocation failed'),{nativeCode:1});}s.field24=raw0.construct(nativeMemoryStorage(p),s.field4);}
   raw0.allocate(s.field24,memory.field8,0);raw0.lock(s.field24,0,0);raw0.lock(memory,0,0);const n=memory.field8>>>0;
   if(n>0)nativeRuntimeMemoryFor(s.field24.field4).bytes(s.field24.field4,0,n).set(nativeRuntimeMemoryFor(memory.field4).bytes(memory.field4,0,n));
   raw0.unlock(memory);raw0.unlock(s.field24);convert();
   const size=s.field24.field8,data=raw0.lock(s.field24,0,0);
   take(createNativeSoundWavePlayback(world).play(s.field28,name,data,size,converted,owner));raw0.unlock(s.field24);return finish();
  }catch(e){if(Number.isInteger(e?.nativeCode)||e instanceof NativeSoundNameError)h.releaseStackStorage(raw);throw e;}
 }
 return{play,playMemory};
}
