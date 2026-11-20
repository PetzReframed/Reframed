import {NativeSoundNameError} from './native-sound-names.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeStackWords} from './native-stack-storage.js';
import {createNativeSoundCache} from './native-sound-cache.js';
import {createNativeSoundWavePlayback} from './native-sound-wave-playback.js';
import {createNativeWaveFileLoading} from './native-wave-file-loading.js';
import {createNativeWaveMixer} from './native-wave-mixer.js';
// Mixer42f3e0..42f513. Cached handles are validated before constructing the
// temporary WaveFile; its native load failure returns the invalid cached handle.
export function createNativeSoundFilePlayback(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sound file playback requires ${n}.`);const r=world[n].call(world,...a);if(r?.then)throw Error(`Native sound file playback requires synchronous ${n}.`);return r;};
 function play(mixer,out,path,fx,owner){const h=nativeRuntimeMemoryFor(mixer),input=call('getNativeSoundFilePlaybackStackBytes',336);if(!(input instanceof Uint8Array)||input.length!==336)throw Error('Native sound file playback requires336 automatic bytes.');const raw=h.registerStackStorage(input),result=nativeStackWords(h.bytes(raw,0,20)),temporary=nativeStackWords(h.bytes(raw,20,20)),waves=createNativeSoundWavePlayback(world),cache=createNativeSoundCache(mixer,world);let active=false,wave;
  const name=path===null||path===0?null:{get value(){if(typeof path==='string')return path.split('\0')[0];const bytes=path instanceof Uint8Array?path:h.bytes(path),end=bytes.indexOf(0);if(end<0)throw Error('Native sound file playback requires terminated filename.');return String.fromCharCode(...bytes.subarray(0,end));}};
  try{
   const found=world.playNativeSoundFileCache===undefined?cache.playCachedSound(mixer,name,fx,owner):call('playNativeSoundFileCache',mixer,name,fx,owner);for(let i=0;i<5;i++)result[i]=found[i];
   if(!cache.isValid(result)){
    wave=waves.construct(h.bytes(raw,40,296));active=true;
    const loaded=world.loadNativeWaveFilePath===undefined?createNativeWaveFileLoading(world).load(wave,path):call('loadNativeWaveFilePath',wave,path);
    if(Number(loaded)&255){const returned=world.playNativeWaveMixer42f840===undefined?createNativeWaveMixer(world).play(mixer,temporary,wave,fx,owner,0):call('playNativeWaveMixer42f840',mixer,temporary,wave,fx,owner,0);for(let i=0;i<5;i++)result[i]=returned[i];}
    active=false;waves.destroy(wave);
   }
   for(let i=0;i<5;i++)out['field'+(i*4).toString(16)]=result[i];h.releaseStackStorage(raw);return out;
  }catch(e){if(Number.isInteger(e?.nativeCode)||e instanceof NativeSoundNameError){if(active)waves.destroy(wave);h.releaseStackStorage(raw);}throw e;}
 }
 return{play};
}
