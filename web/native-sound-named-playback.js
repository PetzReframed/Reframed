import {NativeSoundNameError} from './native-sound-names.js';
import {createNativeSoundFilePlayback} from './native-sound-file-playback.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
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
 return{play};
}
