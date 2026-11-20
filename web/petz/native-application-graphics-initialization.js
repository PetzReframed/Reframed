import {createNativeApplicationMathInitialization} from './native-application-math-initialization.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {constructNativeWorldRenderer} from './native-world-renderer-construction.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeDisplaySurface} from './native-display-surface.js';
// Entire4f1e90..4f1f88. Published globals survive subsequent native errors;
// only the current unpublished placement receiver belongs to this unwind.
export function createNativeApplicationGraphicsInitialization(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native graphics initialization requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native graphics initialization requires synchronous ${n}.`);return r;};
 const use=(address,f,...args)=>world[`nativeApplicationInitialize${address}`]===undefined?f(...args):call(`nativeApplicationInitialize${address}`,...args);
 function initialize(){let temporary=null,constructing=false;
  const allocate=size=>{const p=call('allocateNativePetConstruction',size);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const s=call('getRawMemoryErrorState');s.parameter=String(size);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native graphics allocation failed'),{nativeCode:s.code});};
  function construct(size,address,fn){temporary=allocate(size);constructing=true;const value=nil(temporary)?null:use(address,fn,temporary);constructing=false;return value;}
  try{
   world.global663238=construct(0x13c,'45e970',p=>createNativeWorldCursor(world).constructManager(p));
   use('45ea00',p=>createNativeWorldCursor(world).initializeManager(p),world.global663238);
   use('490590',()=>createNativeApplicationMathInitialization(world).initialize());
   world.global663500=construct(0xac,'4641c0',p=>createNativeWorldRendererSurfaces(world).constructSurface(p));
   const renderer=construct(0xbc,'48daa0',p=>constructNativeWorldRenderer(p,world));
   const display=world.global663500;world.global668e30=renderer;
   use('4643a0',p=>createNativeDisplaySurface(world).initialize(p),display);
   const enabled=call('getShlGlobals').flag2a?0:1;
   use('48dd40',(r,b,s)=>createNativeWorldRendererSurfaces(world).initialize(r,b,s),world.global668e30,enabled,1);
   return 0;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&constructing&&!nil(temporary))call('freeNativePetConstruction',temporary);throw error;}
 }
 return{initialize,hostServices:{nativeApplicationInitialize4f1e90:initialize}};
}
