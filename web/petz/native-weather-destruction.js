import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeWeatherSpriteKind,NATIVE_WEATHER_SPRITE_TABLES} from './native-weather-sprite-construction.js';
import {nativeWeatherParticleKind,NATIVE_WEATHER_PARTICLE_TABLES} from './native-weather-particles.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';

const table=address=>Object.freeze({address});
const base=Object.freeze({root:table(0x5bd2e8),host:table(0x5bd2b4),member:table(0x5bd2a4),head:table(0x5bd294)});
// Maker4f0aa0, Rain4f0d60, Snow4f12e0; particles4f04f0/4f07c0.
// A maker owns its vector, and conditionally its particles. Native exceptions
// unwind its current base; scalar wrappers retire the head/free only on return.
export function createNativeWeatherDestruction(world){
 const nil=p=>p===null||p===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native weather destruction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native weather destruction requires synchronous ${n}.`);return r;};
 const alpo=actor=>world.destroyNativeWeatherAlpo===undefined?createNativeAlpoDestruction(world).destroy(actor):call('destroyNativeWeatherAlpo',actor);
 function install(actor,t){const s=actor.execution;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;}
 function destroyBase(actor){const s=actor.execution;install(actor,base);
  try{const raw=s.field3c60;if(!nil(raw)){call('freeNativePetConstruction',raw);s.field3c60=null;}}
  catch(e){if(Number.isInteger(e?.nativeCode))alpo(actor);throw e;}
  alpo(actor);
 }
 function destroyMaker(actor){const s=actor.execution,kind=nativeWeatherSpriteKind(s.field0);if(!kind)throw Error('Native weather destruction requires canonical maker.');install(actor,NATIVE_WEATHER_SPRITE_TABLES[kind]);
  try{if(s.flag3c6d)for(let i=0;i<s.field3c78;i++){const raw=s.field3c60,child=nativeRuntimeMemoryFor(raw).readPointer(raw,i*4);if(!nil(child))invoke(child,child.execution.field0,0,1);}s.field3c78=0;}
  catch(e){if(Number.isInteger(e?.nativeCode))destroyBase(actor);throw e;}
  destroyBase(actor);
 }
 function destroyParticle(actor){world.nativeWeatherDormancy?.forget(actor);const kind=nativeWeatherParticleKind(actor.execution.field0);if(!kind)throw Error('Native weather destruction requires canonical particle.');install(actor,NATIVE_WEATHER_PARTICLE_TABLES[kind]);install(actor,NATIVE_WEATHER_PARTICLE_TABLES.base);alpo(actor);}
 function invoke(actor,captured,slot,flags){
  if(world.invokeNativeWeatherDestructionVirtual!==undefined)return call('invokeNativeWeatherDestructionVirtual',actor,captured,slot,flags);
  const kind=nativeWeatherSpriteKind(captured),particle=nativeWeatherParticleKind(captured);
  if(slot!==0||(!kind&&!particle))return call('invokeUnknownNativeWeatherDestructionVirtual',actor,captured,slot,flags);
  const offset=kind?NATIVE_WEATHER_SPRITE_TABLES[kind].offset:0x3c78;
  if(kind)destroyMaker(actor);else destroyParticle(actor);
  createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+offset.toString(16)]);
  if(flags&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{destroyMaker,destroyParticle,invoke};
}
