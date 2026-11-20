import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeSignedRound} from './color-state.js';
import {nativeTimerRandomSeed} from './goal-selection.js';
// Full490590..490700;490e10 static initializer copies original binary64 pi.
export function createNativeApplicationMathGlobals(heap){return{global669688:Math.PI,global669274:heap.registerStaticStorage(new Uint8Array(257*4)),global668e70:heap.registerStaticStorage(new Uint8Array(257*4)),global669690:null,global6696b0:null};}
export function createNativeApplicationMathInitialization(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native math initialization requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native math initialization requires synchronous ${n}.`);return r;};
 function table(name){const p=world[name],heap=nativeRuntimeMemoryFor(p);if(!heap||heap.bytes(p).length!==1028)throw Error(`Native math initialization requires shared257-DWORD ${name}.`);const b=heap.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);}
 function initialize(){call('srand',nativeTimerRandomSeed(call('timeGetTime'))); //4098f0 diagnostic is RET.
  for(let i=0;i<=256;i++){if(!Number.isFinite(world.global669688))throw Error('Native math initialization requires global669688.');const angle=(i-128)*world.global669688/128;table('global669274').setInt32(i*4,nativeSignedRound(Math.cos(angle)*256),true);table('global668e70').setInt32(i*4,nativeSignedRound(Math.sin(angle)*256),true);}
  world.global669690=nativeRuntimeMemoryFor(world.global669274).bytes(world.global669274,512);
  world.global6696b0=nativeRuntimeMemoryFor(world.global668e70).bytes(world.global668e70,512);
 }
 return{initialize,hostServices:{nativeApplicationInitialize490590:initialize}};
}
