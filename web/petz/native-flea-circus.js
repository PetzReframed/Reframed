import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

export const NATIVE_FLEA_CIRCUS=Object.freeze({container:'Toyz/Flea Circus.toy',sha256:'9b6cdd5b5286f6b8b0a0c3b36ad17a14d4bfaf4e71887a3437dcbd71890af549',prefix:'Sprite_Flea_X1',size:0x3c74,head:0x3c68,tables:Object.freeze([0x24a0,0x246c,0x245c,0x244c]),vb:Object.freeze([0x2794,0x278c]),auxiliary:0x27a0});
export const NATIVE_FLEA_CIRCUS_SLOTS=Object.freeze([0x2e4]);
// Original Sprite_Flea_X1 has no extra owned actor or state: its flea act is
// the original film queue and three sound choices, gated by the shell clock.
export function createNativeFleaCircus(world,dispatch){
 const fail=n=>{throw Error('Native Flea Circus requires '+n+'.');};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;};
 const virtual=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args),playback=createNativeFilmstripPlayback(world);
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),bytes=call('getNativeFleaCircusStackBytes',a,n);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function frame(a,n,body){const f=automatic(a,n);try{const result=body(f);f.h.releaseStackStorage(f.raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function withConstructionFrame(raw,body){const h=nativeRuntimeMemoryFor(raw),a=createNativeActorStorage(h,h.owner(raw),'alpo');return frame(a,8,f=>{f.views.record(0,4).field0=0;f.h.writePointer(f.raw,4,a);return body(()=>{f.views.record(0,4).field0=1;});});}
 function tail(a){const s=a.execution;s.flag365d=1;s.flag365c=0;s.flag365e=0;s.flag3660=0;s.flag366a=1;s.flag3667=1;s.field366c=5;return a;}
 function random(fn){if(typeof fn!=='function')fail('CRT rand');const r=fn.call(world);if(!Number.isInteger(r)||r<0||r>32767)fail('CRT rand result');return r>>2;}
 function properties(a,first){if(!(Number(first)&255))return;for(const pair of[[2,59],[6,4],[7,8],[8,100]])v(a,0x190,...pair);const rng=world.nextRandom;for(const[i,base,mod]of[[9,40,11],[10,28,5]]){const table=a.execution.field0;virtual(a,table,0x190,i,base+random(rng)%mod);}}
 function destroy(a,base){return frame(a,4,f=>{f.h.writePointer(f.raw,0,a);return base(a,true);});}
 function* runUpdateTask(a,runToy){const f=automatic(a,276);try{
  yield*resolveNativeTaskResultTask(runToy(a));const s=a.execution,film=s.field3c24,source=film.field10,bytes=source instanceof Uint8Array?source:f.h.bytes(source),end=bytes.indexOf(0);if(end<0||end>=256)fail('bounded terminated film group');const name=f.h.bytes(f.raw,20,256);name.set(bytes.subarray(0,end+1));const group=String.fromCharCode(...name.subarray(0,end));s.flag3667=Number(group==='RestingA'||group==='GrabbedA');
  if(group==='RestingA'&&(call('getShlGlobals').field368|0)%20===0){const rng=world.nextRandom;if(random(rng)%100<1){const table=s.field0,index=random(rng)%3;virtual(a,table,0x2a4,f.views.record(0,20),index,0,100,0,0);const firstFilm=s.field3c24,imported=world.selectNativeToyFilmstrip4351a0,push=imported===undefined?playback.selectNamed:(...args)=>imported.call(world,...args);push(firstFilm,'AnimatingA');push(s.field3c24,'AnimatingA');push(s.field3c24,'RestingA');}}
  f.h.releaseStackStorage(f.raw);
 }catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function invoke(a,table,slot,...args){if(nativeFamilyRoomToyKind(table)!=='fleacircus')fail('canonical Flea Circus table');if(slot===0x2e4)return properties(a,...args);fail('slot0x'+slot.toString(16));}
 return{withConstructionFrame,tail,properties,destroy,runUpdateTask,runUpdate:(...args)=>runNativeTask(runUpdateTask(...args)),invoke};
}
