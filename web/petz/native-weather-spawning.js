import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeWeatherParticleKind,createNativeWeatherParticles} from './native-weather-particles.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {fitOutdoorWeatherParticle} from './native-wide-weather.js';
const snowNames=['MedSnowFall1','MedSnowFall2','MedSnowFall3','MedSnowFall4','LiteSnowFall','SnowflakeBiganim'];
// RainMaker4f1060 / SnowMaker4f15e0: activate a real pooled particle, or
// construct/initialize one on the original nonpooled snow branch.
export function createNativeWeatherSpawning(world){
 const fail=n=>{throw Error(`Native weather spawning requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native weather allocation failure'),{nativeCode:e.code});}
 function invoke(actor,table,slot,...args){if(world.invokeNativeWeatherSpawnVirtual!==undefined)return call('invokeNativeWeatherSpawnVirtual',actor,table,slot,...args);if(nativeWeatherParticleKind(table)){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);}return call('invokeUnknownNativeWeatherUpdateVirtual',actor,table,slot,...args);}
 function spawn(actor){
  const s=actor.execution,kind=nativeWeatherSpriteKind(s.field0),heap=nativeRuntimeMemoryFor(actor);if(!kind||!heap)fail('canonical maker');
  let particle,created=false;
  if(kind==='snow'&&!s.flag3c6d){const raw=allocate(0x3c84);try{particle=createNativeWeatherParticles(world).construct(raw,'snow',-1,-1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}const library=s.field4,table=particle.execution.field0,id=call('mapNativeLoadInfoId',1000);createNativeWeatherParticles(world).initialize(particle,table,id,library);created=true;}
  else{const count=s.field3c78;if(count<=0)return 1;const backing=s.field3c60;for(let i=0;i<count;i++){const candidate=heap.readPointer(backing,i*4),state=candidate.execution;if(!state.flag3c74&&!state.flag3c75){particle=heap.readPointer(backing,i*4);break;}}if(!particle)return 1;}
  world.nativeWeatherDormancy?.wake(particle); //port addition (Fast weather): the original path from here on
  fitOutdoorWeatherParticle(particle,world);
  const p=particle.execution,rainFilm=kind==='rain'?p.field3c24:null;p.flag3c74=1;p.flag3c75=1;
  const choice=kind==='snow'?(call('nextRandom')>>2)%6:-1;
  use('resetNativeToyFilmstrip435b00',(film,n)=>createNativeFilmstripPlayback(world).reset(film,n),kind==='rain'?rainFilm:p.field3c24,0);
  const name=kind==='rain'?'MedRainFall':snowNames[choice];
  use('selectNativeToyFilmstrip4351a0',(film,n)=>createNativeFilmstripPlayback(world).selectNamed(film,n),p.field3c24,name);
  const initial=call('getNativeWeatherSpawnStackBytes',16);if(!(initial instanceof Uint8Array)||initial.length!==16)fail('16 automatic rectangle bytes');const stack=heap.registerStackStorage(initial),rect=createNativeHeapRecordViews(heap,stack).record(0,16);
  try{
   use('getNativeWeatherSpawnRectangle',(film,out,n)=>createNativeFilmstripFrames(world).namedRectangle(film,out,n),p.field3c24,rect,name);
   let rectTable;
   if(created){const y=p.field3c68,oldY=p.field3c70,width=p.field3c64,left=rect.field0,dy=(y-oldY)|0,dx=(p.field3c6c+width)|0,top=(rect.field4+dy)|0;rect.field0=(left+dx)|0;rect.field8=(rect.field8+dx)|0;const bottom=(rect.fieldc+dy)|0;rectTable=p.field0;rect.fieldc=bottom;rect.field4=top;}
   else{const dx=(p.field3c6c+p.field3c64)|0,left=rect.field0,dy=(p.field3c68-p.field3c70)|0,right=rect.field8;rect.field0=(left+dx)|0;const bottom=rect.fieldc,top=rect.field4;rect.fieldc=(bottom+dy)|0;rectTable=p.field0;rect.field4=(top+dy)|0;rect.field8=(right+dx)|0;}
   invoke(particle,rectTable,0x2c,rect);
   const speed=p.field3c60,table=p.field0;p.flag3c74=1;const b=heap.bytes(particle,0x3bd0,8);new DataView(b.buffer,b.byteOffset,8).setFloat64(0,speed,true);invoke(particle,table,0x1f8);
  }finally{heap.releaseStackStorage(stack);}
  if(created){const required=(s.field3c64+1)|0;if(required>s.field3c68){const capacity=Math.max(required,1,s.field3c68<<1),old=s.field3c60;s.field3c68=capacity;const replacement=allocate(capacity<<2),zeroCount=s.field3c64;s.field3c60=replacement;const to=heap.pointerWords(replacement);for(let i=0;i<zeroCount;i++)to[i]=null;const count=s.field3c64;for(let i=0;i<count;i++)to[i]=heap.pointerWords(old)[i];if(!nil(old))call('freeNativePetConstruction',old);}const at=s.field3c64;s.field3c64=(at+1)|0;const words=heap.pointerWords(s.field3c60);words[at]=null;words[at]=particle;s.field3c78=(s.field3c78+1)|0;}
  return 1;
 }
 return{spawn};
}
