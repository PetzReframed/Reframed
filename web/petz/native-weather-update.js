import {createNativeWeatherSpawning} from './native-weather-spawning.js';
import {fitOutdoorWeatherParticle} from './native-wide-weather.js';
import {NATIVE_WEATHER_PARTICLE_TABLES,nativeWeatherParticleKind,createNativeWeatherParticles} from './native-weather-particles.js';
import {NATIVE_WEATHER_SPRITE_TABLES,nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeRuntimeMemoryFor,nativeByteDataView,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeHeapRecordHasDirectFields} from './native-actor-storage.js';
import {castNativeStartupAlpoSprite} from './native-pet-startup-world-references.js';
import {runNativeAlpoInputPhase} from './native-alpo-update-phases.js';
import {runNativeAlpoHistoryPhase} from './native-pet-update-phases.js';
import {runNativeAlpoUpdate} from './native-pet-update.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {nativeTextureBitmapSpan} from './native-texture-bitmap-storage.js';
const nil=x=>x===null||x===0;
const unknownHost=()=>1;
const midpoint=(a,b)=>{const sum=(a+b)|0;return ((sum-(sum>>31))|0)>>1;};
const PARTICLE_DRAW_FIELDS=Object.freeze([
 'field0','flag137','flag13c','field140','field144','field148','field14c','flag3665','field3b64',
 'field3bb0','field3bb4','field3bb8','field3bbc','flag3bcc',
]);
const PARTICLE_REFRESH_FIELDS=Object.freeze([
 'field0','field140','field144','field148','field14c','flag3690','field3c24',
]);
const actorSpans=new WeakMap();
function particleSpan(actor){
 if(!actor||typeof actor!=='object'||'backing' in actor)return null;
 let span=actorSpans.get(actor);
 if(span!==undefined){
  if(!span.life.freed&&span.direct()&&span.bytes.length>=0x3c84)return span;
  actorSpans.delete(actor);
 }
 span=nativeRuntimeSpan(actor);
 if(!span||span.life.freed||(span.backed&&span.held!==undefined)||span.offset!==0||span.length<0x3c84||!span.direct()||(span.bytes.byteOffset&3))return null;
 actorSpans.set(actor,span);
 return span;
}
// The rain and snow particle Hosts, then the rain and snow maker Hosts, compared
// in that order without building the lookup rows on every dispatch.
export const nativeWeatherUpdateHostKind=t=>t===NATIVE_WEATHER_PARTICLE_TABLES.rain.host||t===NATIVE_WEATHER_PARTICLE_TABLES.snow.host?'particle':t===NATIVE_WEATHER_SPRITE_TABLES.rain.host||t===NATIVE_WEATHER_SPRITE_TABLES.snow.host?'maker':null;
// WeatherParticle4f02b0 and WeatherMaker4f0bc0 retain live virtual/flag reloads.
export function createNativeWeatherUpdate(world,updateScenePhase){
 let sceneMembership,spawning,particles;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native weather update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native weather update requires synchronous ${n}.`);return r;};
 function virtual(actor,table,slot,...args){if(nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table)){
  // The record views are built for the two slots that project a record
  // (rain pass): every caller dispatches a live actor whose execution record
  // it has read, so building them for the other slots changed nothing.
  const s=actor.execution,views=()=>createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor);
  if(slot===0x2e0&&nativeWeatherSpriteKind(table))return (spawning??=createNativeWeatherSpawning(world)).spawn(actor);
  if(slot===0x28)return views().record(0x140,16);
  if(slot===0x21c)return s.field3c38;
  if(slot===0x228){const r=views().record(0x3bb0,16);return r.field0||r.field4||r.field8||r.fieldc?r:virtual(actor,s.field0,0x28);}
  if(slot===0x1d0)return !nil(virtual(actor,s.field0,0x21c))&&nil(s.field3c48)?1:0;
  if(slot===0x1d4)return nil(virtual(actor,s.field0,0x21c))&&!nil(s.field3c48)?1:0;
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x1f8){
   sceneMembership??=createNativeToySceneMembership(world);
   return sceneMembership.refresh(actor);
  }
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x2b8)return ((call('nextRandom')>>2)%100)<args[0]?1:0;
  if(slot===0x2e8&&nativeWeatherParticleKind(table))return (particles??=createNativeWeatherParticles(world)).reset(actor);
  if(slot===0x2e8&&nativeWeatherSpriteKind(table)){const count=s.field3c78,backing=s.field3c60,heap=nativeRuntimeMemoryFor(actor);for(let i=0;i<count;i++){const particle=heap.readPointer(backing,i*4);if(!particle.execution.flag3c74)return 1;}return 0;}
 }return call('invokeUnknownNativeWeatherUpdateVirtual',actor,table,slot,...args);}
 function base(actor){if(world.runNativeWeatherAlpoUpdate===undefined)return runNativeAlpoUpdate(actor,world,updateScenePhase);return call('runNativeWeatherAlpoUpdate',actor);}
 // Port addition (Fast weather, on): AlpoSprite::RunUpdate 4a7670 for a particle
 // with no child Host (+3438), no holder (+3c38) and not physical (+3669) is the
 // empty child phase, the cursor read and nothing else (the cursor is never the
 // null holder); a null cursor keeps the general body.
 function particleBase(actor){
  if(world.runNativeWeatherAlpoUpdate===undefined&&world.nativeWeatherDormancy?.enabled&&typeof world.getCursorSprite==='function'){
   const span=particleSpan(actor);
   const b=span?span.bytes:nativeRuntimeMemoryFor(actor).bytes(actor);
   if(b.length>=0x3c84&&b[0x3438]===0&&b[0x3669]===0&&(span?span.data:nativeByteDataView(b)).getInt32(0x3c38,true)===0){const cursor=world.getCursorSprite(actor);if(cursor?.then)throw Error('Native weather update requires synchronous getCursorSprite.');if(cursor!==null)return;}
  }
  return base(actor);
 }
 // Port addition (Fast weather, on): RunAlways 4a7500 for a particle, on its
 // bytes, when its child Host is empty, the ring has room (no reallocation) and
 // the rectangle is the plain +140 (no getPettingSpriteRect service).
 function particleHistory(actor){
  if(!world.nativeWeatherDormancy?.enabled||world.getPettingSpriteRect!==undefined)return false;
  const span=particleSpan(actor);
  if(span){
   const b=span.bytes,d=span.data;if(b[0x3438]!==0)return false;
   let held=d.getInt32(0x3ba4,true);if(held>=8)held=(held-1)|0;
   const count=(held+1)|0;if(count>d.getInt32(0x3ba8,true)||count<1)return false;
   const word=d.getUint32(0x3ba0,true);if(word===0)return false;
   const storage=(span.resolveWord??span.resolvePointer)(word);
   if(storage===null||!(storage instanceof Uint8Array))return false;
   const ringSpan=nativeRuntimeSpan(storage);
   if(!ringSpan||ringSpan.memory!==span.memory||ringSpan.bytes!==storage||ringSpan.length<count*16)return false;
   const ring=ringSpan.bytes,h=ringSpan.data;
   b[0x3666]=1;b[0x3690]=1;b[0x3b9c]=0;d.setInt32(0x3ba4,count,true);
   if(count>1)ring.copyWithin(16,0,(count-1)*16);
   h.setInt32(0,d.getInt32(0x140,true),true);h.setInt32(4,d.getInt32(0x144,true),true);h.setInt32(8,d.getInt32(0x148,true),true);h.setInt32(12,d.getInt32(0x14c,true),true);
   return true;
  }
  const heap=nativeRuntimeMemoryFor(actor),b=heap.bytes(actor);if(b.length<0x3c84||b[0x3438]!==0)return false;
  const d=nativeByteDataView(b);let held=d.getInt32(0x3ba4,true);if(held>=8)held=(held-1)|0;
  const count=(held+1)|0;if(count>d.getInt32(0x3ba8,true)||count<1)return false;
  const storage=heap.readPointer(b,0x3ba0);if(storage===null||!(storage instanceof Uint8Array)||heap.owner(storage)!==storage)return false;
  const ring=heap.bytes(storage);if(ring.length<count*16)return false;
  b[0x3666]=1;b[0x3690]=1;b[0x3b9c]=0;d.setInt32(0x3ba4,count,true);
  if(count>1)ring.copyWithin(16,0,(count-1)*16);
  const h=nativeByteDataView(ring);h.setInt32(0,d.getInt32(0x140,true),true);h.setInt32(4,d.getInt32(0x144,true),true);h.setInt32(8,d.getInt32(0x148,true),true);h.setInt32(12,d.getInt32(0x14c,true),true);
  return true;
 }
 // The output point's record is projected only for a falling particle (+3c75), the one path that passes it.
 // Port addition (Fast weather, native-weather-dormancy.js): an idle particle is offered for parking.
 const fastParticlePoint={field0:0,field4:0};
 function fastParticleSetDrawPoint(actor,s,x,y){
  if(!world.nativeWeatherDormancy?.enabled||world.dispatchNativeAlpoDrawPoint!==undefined)return false;
  const span=particleSpan(actor);
  if(span){
   if(!nativeHeapRecordHasDirectFields(s,PARTICLE_DRAW_FIELDS))return false;
   const b=span.bytes,d=span.data;if(b[0x3665]!==0)return false;
   const resolve=span.resolveWord??span.resolvePointer;
   if(!nativeWeatherParticleKind(resolve(d.getUint32(0,true))))return false;
   const hostWord=d.getUint32(0x3b64,true);
   if(hostWord!==0){const host=resolve(hostWord);if(!nil(host)&&!nil(castNativeStartupAlpoSprite(host,unknownHost)))return false;}
   b[0x3bcc]=1;
   d.setInt32(0x3bb0,0,true);d.setInt32(0x3bb4,0,true);d.setInt32(0x3bb8,0,true);d.setInt32(0x3bbc,0,true);
   const left=d.getInt32(0x140,true),top=d.getInt32(0x144,true),right=d.getInt32(0x148,true),bottom=d.getInt32(0x14c,true);
   const mx=midpoint(right,left),my=midpoint(bottom,top);
   const dx=(x-mx)|0,dy=(y-my)|0;
   const nl=(left+dx)|0,nt=(top+dy)|0,nr=(right+dx)|0,nb=(bottom+dy)|0;
   d.setInt32(0x144,nt,true);d.setInt32(0x140,nl,true);d.setInt32(0x148,nr,true);d.setInt32(0x14c,nb,true);
   b[0x137]=1;b[0x13c]=1;
   const rx=midpoint(nr,nl),ry=midpoint(nb,nt);
   world.noteWideRoomMove?.(actor,mx,my,rx,ry);
   fastParticlePoint.field0=rx;fastParticlePoint.field4=ry;
   return true;
  }
  if(!nativeWeatherParticleKind(s.field0)||!nativeHeapRecordHasDirectFields(s,PARTICLE_DRAW_FIELDS))return false;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)return false;
  const b=heap.bytes(actor);if(b.length<0x3c84||b[0x3665]!==0)return false;
  const host=s.field3b64;
  if(!nil(host)&&!nil(castNativeStartupAlpoSprite(host,unknownHost)))return false;
  const d=nativeByteDataView(b);
  b[0x3bcc]=1;
  d.setInt32(0x3bb0,0,true);d.setInt32(0x3bb4,0,true);d.setInt32(0x3bb8,0,true);d.setInt32(0x3bbc,0,true);
  const left=d.getInt32(0x140,true),top=d.getInt32(0x144,true),right=d.getInt32(0x148,true),bottom=d.getInt32(0x14c,true);
  const mx=midpoint(right,left),my=midpoint(bottom,top);
  const dx=(x-mx)|0,dy=(y-my)|0;
  const nl=(left+dx)|0,nt=(top+dy)|0,nr=(right+dx)|0,nb=(bottom+dy)|0;
  d.setInt32(0x144,nt,true);d.setInt32(0x140,nl,true);d.setInt32(0x148,nr,true);d.setInt32(0x14c,nb,true);
  b[0x137]=1;b[0x13c]=1;
  const rx=midpoint(nr,nl),ry=midpoint(nb,nt);
  world.noteWideRoomMove?.(actor,mx,my,rx,ry);
  fastParticlePoint.field0=rx;fastParticlePoint.field4=ry;
  return true;
 }
 // Refresh 4a7f70 on a particle whose filmstrip queue is empty only clears
 // +3690 and sets film+118 when no scene or playback hook is installed.
 function fastRefreshParticle(actor,s){
  if(!world.nativeWeatherDormancy?.enabled||world.invokeNativeToySceneVirtual!==undefined||world.stepNativeToyFilmstrip435da0!==undefined)return false;
  const g=world.global662140;if(g!==undefined&&typeof g!=='number')return false;
  const span=particleSpan(actor);
  if(!span||!nativeHeapRecordHasDirectFields(s,PARTICLE_REFRESH_FIELDS))return false;
  const b=span.bytes,d=span.data,resolve=span.resolveWord??span.resolvePointer;
  if(!nativeWeatherParticleKind(resolve(d.getUint32(0,true))))return false;
  if(b[0x3690]===0)return true;
  const filmWord=d.getUint32(0x3c24,true);
  if(filmWord===0){b[0x3690]=0;return true;}
  const film=resolve(filmWord);
  if(nil(film)){b[0x3690]=0;return true;}
  const filmSpan=nativeTextureBitmapSpan(film);
  if(filmSpan&&!filmSpan.life.freed&&filmSpan.direct()){
   const stackWord=filmSpan.data.getUint32(0x114,true);
   if(stackWord===0)return false;
   const stack=(filmSpan.resolveWord??filmSpan.resolvePointer)(stackWord);
   const stackSpan=stack instanceof Uint8Array?nativeRuntimeSpan(stack):null;
   if(stackSpan&&!stackSpan.life.freed&&stackSpan.bytes===stack&&!(stack.byteOffset&3)&&stackSpan.length>=0xa4&&Object.hasOwn(stack,'field90')){
    if(stackSpan.data.getInt32(0x90,true)<=stackSpan.data.getInt32(0x98,true)){
     b[0x3690]=0;filmSpan.bytes[0x118]=1;return true;
    }
    return false;
   }
  }
  return false;
 }
 function runParticle(actor){
  const fastMode=Boolean(world.nativeWeatherDormancy?.enabled&&world.dispatchNativeAlpoDrawPoint===undefined);
  const heap=fastMode?null:nativeRuntimeMemoryFor(actor);
  const raw=fastMode?null:heap.registerStackStorage(new Uint8Array(8));
  const output=fastMode?fastParticlePoint:createNativeHeapRecordViews(heap,raw).record(0,8);
  particleBase(actor);const s=actor.execution;
  if(!s.flag3c75){world.nativeWeatherDormancy?.observe(actor);if(raw!==null)heap.releaseStackStorage(raw);return;}
  world.nativeWeatherDormancy?.active(actor);
  const fastPoint=fastMode&&Boolean(nativeWeatherParticleKind(s.field0));
  let fallHeap=heap,fallRaw=raw,fallOutput=output;
  if(fastMode&&!fastPoint){fallHeap=nativeRuntimeMemoryFor(actor);fallRaw=fallHeap.registerStackStorage(new Uint8Array(8));fallOutput=createNativeHeapRecordViews(fallHeap,fallRaw).record(0,8);}
  fitOutdoorWeatherParticle(actor,world);
  if(s.field3c70<((s.field3c68+10)|0)){
   s.field3c70=(s.field3c70+s.field3c60)|0;
   const t0=s.field0;
   const drift=nativeWeatherParticleKind(t0)||nativeWeatherSpriteKind(t0)?((call('nextRandom')>>2)%100)<5:(Number(virtual(actor,t0,0x2b8,5))&255)!==0;
   if(drift){const choice=(call('nextRandom')>>2)%2;s.field3c6c=(s.field3c6c+(choice?1:-1))|0;}
   if(!fastPoint||!fastParticleSetDrawPoint(actor,s,s.field3c6c,s.field3c70))virtual(actor,s.field0,0x38,fallOutput,s.field3c6c,s.field3c70);
  }
  if(s.field3c70>=((s.field3c68+10)|0)){virtual(actor,s.field0,0x2e8);if(!s.flag3c74)s.flag3c75=0;}
  if(!fastRefreshParticle(actor,s))virtual(actor,s.field0,0x1f8);
  if(fallRaw!==null)fallHeap.releaseStackStorage(fallRaw);
 }
 function runMaker(actor){base(actor);const s=actor.execution;if(s.flag3c6c&&!s.flag3c7c){s.field3c70=(s.field3c70+1)|0;if(s.field3c70>s.field3c74&&(Number(virtual(actor,s.field0,0x2e8))&255)){s.field3c70=0;virtual(actor,s.field0,0x2e0);}}}
 // Port addition (Fast weather): a particle with no input flag (+3667), no holder,
 // held or carried reference (+3c38, +3c48, +3c58) and no child Host (+3438)
 // gets nothing from Alpo input 4a7070 but its temporary vector, so the phase
 // is skipped while the setting is on (native-weather-dormancy.js).
 function inputless(actor){
  const span=particleSpan(actor);
  if(span){const b=span.bytes,d=span.data;return b[0x3667]===0&&b[0x3438]===0&&d.getInt32(0x3c38,true)===0&&d.getInt32(0x3c48,true)===0&&d.getInt32(0x3c58,true)===0;}
  const heap=nativeRuntimeMemoryFor(actor),b=heap.bytes(actor),d=nativeByteDataView(b);return b.length>=0x3c84&&b[0x3667]===0&&b[0x3438]===0&&d.getInt32(0x3c38,true)===0&&d.getInt32(0x3c48,true)===0&&d.getInt32(0x3c58,true)===0;
 }
 function invoke(actor,capturedHost,slot){const kind=nativeWeatherUpdateHostKind(capturedHost);if(!kind)throw Error('Native weather update requires canonical captured Host.');if(slot===0&&kind==='particle'&&world.nativeWeatherDormancy?.enabled&&inputless(actor))return;if(slot===0)return runNativeAlpoInputPhase(actor,world,updateScenePhase,virtual);if(slot===4&&kind==='particle'&&particleHistory(actor))return;if(slot===4)return runNativeAlpoHistoryPhase(actor,world,updateScenePhase);if(slot===8)return kind==='particle'?runParticle(actor):runMaker(actor);throw Error('Native weather update requires Host phase0/4/8.');}
 return{invoke,virtual,runParticle,runMaker};
}
