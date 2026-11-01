import {createNativeWeatherSpawning} from './native-weather-spawning.js';
import {NATIVE_WEATHER_PARTICLE_TABLES,nativeWeatherParticleKind,createNativeWeatherParticles} from './native-weather-particles.js';
import {NATIVE_WEATHER_SPRITE_TABLES,nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
const nil=x=>x===null||x===0;
// The rain and snow particle Hosts, then the rain and snow maker Hosts, compared
// in that order without building the lookup rows on every dispatch.
export const nativeWeatherUpdateHostKind=t=>t===NATIVE_WEATHER_PARTICLE_TABLES.rain.host||t===NATIVE_WEATHER_PARTICLE_TABLES.snow.host?'particle':t===NATIVE_WEATHER_SPRITE_TABLES.rain.host||t===NATIVE_WEATHER_SPRITE_TABLES.snow.host?'maker':null;
// WeatherParticle4f02b0 and WeatherMaker4f0bc0 retain live virtual/flag reloads.
export function createNativeWeatherUpdate(world,updateScenePhase){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native weather update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native weather update requires synchronous ${n}.`);return r;};
 function virtual(actor,table,slot,...args){if(nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table)){
  const s=actor.execution,views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor);
  if(slot===0x2e0&&nativeWeatherSpriteKind(table))return createNativeWeatherSpawning(world).spawn(actor);
  if(slot===0x28)return views.record(0x140,16);
  if(slot===0x21c)return s.field3c38;
  if(slot===0x228){const r=views.record(0x3bb0,16);return r.field0||r.field4||r.field8||r.fieldc?r:virtual(actor,s.field0,0x28);}
  if(slot===0x1d0)return !nil(virtual(actor,s.field0,0x21c))&&nil(s.field3c48)?1:0;
  if(slot===0x1d4)return nil(virtual(actor,s.field0,0x21c))&&!nil(s.field3c48)?1:0;
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x2b8)return ((call('nextRandom')>>2)%100)<args[0]?1:0;
  if(slot===0x2e8&&nativeWeatherParticleKind(table))return createNativeWeatherParticles(world).reset(actor);
  if(slot===0x2e8&&nativeWeatherSpriteKind(table)){const count=s.field3c78,backing=s.field3c60,heap=nativeRuntimeMemoryFor(actor);for(let i=0;i<count;i++){const particle=heap.readPointer(backing,i*4);if(!particle.execution.flag3c74)return 1;}return 0;}
 }return call('invokeUnknownNativeWeatherUpdateVirtual',actor,table,slot,...args);}
 function base(actor){if(world.runNativeWeatherAlpoUpdate===undefined)return createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();return call('runNativeWeatherAlpoUpdate',actor);}
 // The output point's record is projected only for a falling particle (+3c75), the one path that passes it.
// Port addition (Fast weather, native-weather-dormancy.js): an idle particle is offered for parking.
 function runParticle(actor){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8));base(actor);const s=actor.execution;if(!s.flag3c75){heap.releaseStackStorage(raw);world.nativeWeatherDormancy?.observe(actor);return;}world.nativeWeatherDormancy?.active(actor);const output=createNativeHeapRecordViews(heap,raw).record(0,8);
  if(s.field3c70<((s.field3c68+10)|0)){s.field3c70=(s.field3c70+s.field3c60)|0;if(Number(virtual(actor,s.field0,0x2b8,5))&255){const choice=(call('nextRandom')>>2)%2;s.field3c6c=(s.field3c6c+(choice?1:-1))|0;}virtual(actor,s.field0,0x38,output,s.field3c6c,s.field3c70);}
  if(s.field3c70>=((s.field3c68+10)|0)){virtual(actor,s.field0,0x2e8);if(!s.flag3c74)s.flag3c75=0;}virtual(actor,s.field0,0x1f8);heap.releaseStackStorage(raw);
 }
 function runMaker(actor){base(actor);const s=actor.execution;if(s.flag3c6c&&!s.flag3c7c){s.field3c70=(s.field3c70+1)|0;if(s.field3c70>s.field3c74&&(Number(virtual(actor,s.field0,0x2e8))&255)){s.field3c70=0;virtual(actor,s.field0,0x2e0);}}}
 function invoke(actor,capturedHost,slot){const kind=nativeWeatherUpdateHostKind(capturedHost);if(!kind)throw Error('Native weather update requires canonical captured Host.');if(slot===0)return createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();if(slot===8)return kind==='particle'?runParticle(actor):runMaker(actor);throw Error('Native weather update requires Host phase0/4/8.');}
 return{invoke,virtual,runParticle,runMaker};
}
