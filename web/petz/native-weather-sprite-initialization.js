import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {createNativeWeatherParticles} from './native-weather-particles.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';

// SnowMaker4f13f0 and RainMaker4f0e70: preserve each completed particle and
// vector publication if a subsequent constructor/resource operation fails.
export function createNativeWeatherSpriteInitialization(world){
 const fail=n=>{throw Error(`Native weather maker initialization requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const particles=createNativeWeatherParticles(world);
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function allocate(size){const p=call('allocateNativePetConstruction',Math.max(size,1));if(p===null||p===0){const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native weather allocation failed'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 function initialize(actor,id,flag){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),captured=s.field0,kind=nativeWeatherSpriteKind(captured);if(!kind||!heap)fail('canonical shared maker');
  s.flag3c7c=Number(flag)&255;const bytes=call('getNativeWeatherMakerInitializationScratch',actor,0x444);if(!(bytes instanceof Uint8Array)||bytes.length!==0x444)fail('actual automatic bytes');const stack=heap.registerStackStorage(bytes);
  try{
   const info=createNativeBreedLoadInfo(world).construct(heap.bytes(stack,8,0x430),id,kind==='snow'?'Snow_Maker':'Rain_Maker');
   use('initializeNativeWeatherMakerAlpo',(a,t,descriptor)=>{
    if(!nativeWeatherSpriteKind(t))fail('captured maker table');
    const local=new Proxy(world,{get(target,key){if(['isAlpoInitializationPet','getAlpoInitializationId','setAdjValue'].includes(key))return (a,...values)=>{if(a!==actor||!nativeWeatherSpriteKind(a.execution.field0))fail('live maker table');if(key==='isAlpoInitializationPet')return false;if(key==='getAlpoInitializationId')return 209;a.execution[`field${(0x3ac4+values[0]*4).toString(16)}`]=values[1];};return Reflect.get(target,key);}});
    return createNativeAlpoInitialization(a,local).initAlpoSprite(descriptor,4);
   },actor,captured,info);
   if(!s.flag3c6d||s.flag3c7c)return true;
   for(let i=0;i<s.field3c84;i++){
    const raw=allocate(0x3c84);let particle;
    try{particle=use('constructNativeWeatherParticle',(r,k,x,y)=>particles.construct(r,k,x,y),raw,kind,-1,-1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}
    const table=particle.execution.field0,library=s.field4,nextId=call('mapNativeLoadInfoId',1000);
    use('initializeNativeWeatherParticle',(a,t,id,l)=>particles.initialize(a,t,id,l,i),particle,table,nextId,library);
    particle.execution.flag3c75=0;particle.execution.flag3c74=0;
    const required=(s.field3c64+1)|0;
    if(required>s.field3c68){const capacity=Math.max(required,Math.imul(s.field3c68,2),1),old=s.field3c60;s.field3c68=capacity;const replacement=allocate(Math.imul(capacity,4));s.field3c60=replacement;
     const count=s.field3c64;if(count>0){const from=heap.pointerWords(old),to=heap.pointerWords(s.field3c60);for(let j=0;j<count;j++)to[j]=from[j];}call('freeNativePetConstruction',old);
    }
    s.field3c64=(s.field3c64+1)|0;const words=heap.pointerWords(s.field3c60);words[s.field3c64-1]=null;words[s.field3c64-1]=particle;s.field3c78=(s.field3c78+1)|0;
   }
   return true;
  }finally{heap.releaseStackStorage(stack);}
 }
 return{initialize};
}
