import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {registerOutdoorWeatherParticle,fitOutdoorWeatherParticle} from './native-wide-weather.js';
import {WIDE_ROOM_WING} from './wide-room-geometry.js';
const table=address=>Object.freeze({address});
const tables=(root,host,member,head,vb,hostVb)=>Object.freeze({root:table(root),host:table(host),member:table(member),head:table(head),vb:Object.freeze({address:vb,field0:-0x130,field4:0x3b48}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:0x844})});
export const NATIVE_WEATHER_PARTICLE_TABLES=Object.freeze({base:tables(0x5bc8ec,0x5bc8b8,0x5bc8a8,0x5bc898,0x5bcbe0,0x5bcbd8),rain:tables(0x5bcc40,0x5bcc0c,0x5bcbfc,0x5bcbec,0x5bcf34,0x5bcf2c),snow:tables(0x5bcf94,0x5bcf60,0x5bcf50,0x5bcf40,0x5bd288,0x5bd280)});
export const nativeWeatherParticleKind=t=>NATIVE_WEATHER_PARTICLE_TABLES.rain.root===t?'rain':NATIVE_WEATHER_PARTICLE_TABLES.snow.root===t?'snow':null;
// WeatherParticle4f0140, Rain4f03c0/4f0560, Snow4f0690/4f0830.
// Automatic LoadInfo bytes are supplied explicitly; published library and
// Filmstrip ownership survives later failures. Only Filmstrip ctor has EH.
export function createNativeWeatherParticles(world){
 const fail=n=>{throw new Error(`Native weather particles require ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 function construct(raw,kind,x=-1,y=-1){
  const t=NATIVE_WEATHER_PARTICLE_TABLES[kind],heap=nativeRuntimeMemoryFor(raw);if(!t||kind==='base'||!heap||heap.bytes(raw).length!==0x3c84)fail('rain/snow shared0x3c84 allocation');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw),tail=v.record(0x3c60,24);
  for(let o=0x3c60;o<0x3c78;o+=4){const key=`field${(o-0x3c60).toString(16)}`;Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  for(const o of [0x3c74,0x3c75]){const key=`flag${(o-0x3c60).toString(16)}`;Object.defineProperty(s,`flag${o.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  for(const o of [0x3c78,0x3c7c,0x3c80])v.pointers.add(o);
  const head=v.record(0x3c78,12);Object.defineProperty(s,'field3c78',{configurable:true,value:head});s.field130=t.vb;s.field3434=t.hostVb;head.field8=head;head.field4=head;head.field0=table(0x5a76d0);
  try{use('constructNativeWeatherParticleAlpo',(a)=>createNativeAlpoConstruction(a,world).construct(0),actor);}
  catch(e){if(Number.isInteger(e?.nativeCode)){const links=createNativeReferenceLink(world);while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw e;}
  const install=t=>{s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=t.head;};
  install(NATIVE_WEATHER_PARTICLE_TABLES.base);s.field3c60=1;for(const o of [0x3c64,0x3c68,0x3c6c,0x3c70])s[`field${o.toString(16)}`]=0;s.flag3c74=0;s.flag3c75=0;
  install(t);s.field3c68=y;s.field3c64=x;for(const o of [0x3665,0x3667,0x3669,0x366a])s[`flag${o.toString(16)}`]=0;s.flag3668=1;s.field3c6c=0;s.field3c70=0;s.flag3c74=0;s.flag3c75=0;s.field3c60=kind==='rain'?4:1;return actor;
 }
 function shellField(shell,offset){const heap=nativeRuntimeMemoryFor(shell);if(heap){const raw=heap.bytes(shell,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}if(typeof shell.field2ac==='object')return shell.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]];return shell[`field${offset.toString(16)}`];}
 function reset(actor){
  const s=actor.execution,wide=fitOutdoorWeatherParticle(actor,world);
  const value=call('nextRandom')>>2,divisor=s.field3c64|0;
  if(divisor===0)throw Object.assign(new Error('Native particle IDIV by zero.'),{nativeCode:0xc0000094});
  s.field3c70=0;
  s.field3c6c=wide?Math.floor(value*divisor/8192)-WIDE_ROOM_WING:(value%divisor)|0;
 }
 function invoke(actor,captured,slot,...args){
  if(world.invokeNativeWeatherParticleVirtual!==undefined)return call('invokeNativeWeatherParticleVirtual',actor,captured,slot,...args);
  if(nativeWeatherParticleKind(captured)){
   if(slot===0x2e8)return reset(actor);
   if(slot===0x1f4){
    const local=new Proxy(world,{get(target,key){if(['isAlpoInitializationPet','getAlpoInitializationId','setAdjValue'].includes(key))return (a,...values)=>{if(a!==actor||!nativeWeatherParticleKind(a.execution.field0))fail('canonical live weather virtual');if(key==='isAlpoInitializationPet')return false;if(key==='getAlpoInitializationId')return 209;a.execution[`field${(0x3ac4+values[0]*4).toString(16)}`]=values[1];};return Reflect.get(target,key);}});
    return createNativeAlpoInitialization(actor,local).initAlpoSprite(...args);
   }
  }
  return call('invokeUnknownNativeWeatherParticleVirtual',actor,captured,slot,...args);
 }
 function initialize(actor,captured,id,library,poolIndex){
  const kind=nativeWeatherParticleKind(captured);if(!kind)fail('canonical captured particle initializer');const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=call('getNativeWeatherParticleLoadInfoStackBytes',actor,0x430);if(!(raw instanceof Uint8Array)||raw.length!==0x430)fail('0x430 automatic bytes');
  const stack=heap.registerStackStorage(raw),table=s.field0;
  try{const info=createNativeBreedLoadInfo(world).construct(stack,id,kind==='rain'?'RainDrop':'SnowFlake');invoke(actor,table,0x1f4,info,4);}finally{heap.releaseStackStorage(stack);}
  s.field4=nil(library)?null:use('cloneNativeWeatherParticleLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
  const allocation=call('allocateNativePetConstruction',0x150);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native particle Filmstrip allocation failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(allocation).bytes(allocation).fill(0);
  let strip;try{strip=use('constructNativeWeatherParticleFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  s.field3c24=strip;use('loadNativeWeatherParticleFilmstrip',(r,p)=>createNativeFilmstripLoading(world).load(r,p),strip,kind==='rain'?'\\Art\\Sprites\\Weather\\MedRain.spr':'\\Art\\Sprites\\Weather\\Snow.spr');
  use('resetNativeWeatherParticleFilmstrip',(r,v)=>createNativeFilmstripPlayback(world).reset(r,v),s.field3c24,0);
  use('registerNativeWeatherParticle',a=>createNativePetUtilitySprites(a,world).register(a),actor);
  if(s.field3c64<0||s.field3c68<0){const shell=call('getShlGlobals'),left=shellField(shell,0x2ac),top=shellField(shell,0x2b0),width=(shellField(shell,0x2b4)-left)|0,height=shellField(shell,0x2b8);s.field3c64=width;s.field3c68=(height-top)|0;}
  if(poolIndex!==undefined&&world.wideRoomActive){
   const classic=world.wideWeatherClassicSize?.();
   if(classic){s.field3c64=classic.width;s.field3c68=classic.height;}
   registerOutdoorWeatherParticle(actor,poolIndex,s.field3c64,s.field3c68,heap.owner(actor));
  }
  invoke(actor,s.field0,0x2e8);use('moveNativeWeatherParticleToCurrent',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);s.flag3b78=1;return true;
 }
 return {construct,initialize,reset,invoke};
}
