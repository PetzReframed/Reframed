import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePaintActorView} from './native-paint-lifecycle.js';
import {createNativeFilmstripColorRemap} from './native-filmstrip-color-remap.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUse} from './native-toy-use.js';
import {createNativePaintContact} from './native-paint-contact.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
// Sprite_PBru49d3b0. Actor factory remains gated while Paint/Added bodies
// and their pet-color dependencies are being recovered.
export function createNativePaintBrush(world,virtual){
 const fail=n=>{throw Error('Native Paint Brush requires '+n+'.');},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;};
 function frame(a,n,body){const h=nativeRuntimeMemoryFor(a),bytes=call('getNativePaintBrushStackBytes',a,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const v=(a,slot,...args)=>{if(typeof virtual!=='function')fail('actual virtual dispatch');return virtual(a,a.execution.field0,slot,...args);};
 function setColor(a,color){nativePaintActorView(a,'brush');const s=a.execution,film=s.field3c24,destination=(Math.imul(color,10)+10)|0;s.field3c6c=color|0;const remap=createNativeFilmstripColorRemap(world);remap.remap(film,80,destination,10);remap.remap(s.field3c60,80,destination,10);v(a,0x4c,1);return s.field3c6c;}
 function used(a,target){if(a.execution.field3c68===0)v(a,0x2f4);return createNativeToyUse(world,virtual).use(a,target);}
 function* runUpdateTask(a,base){nativePaintActorView(a,'brush');const h=nativeRuntimeMemoryFor(a);if(typeof world.getNativePaintBrushStackBytes!=='function')fail('automatic byte provider');const bytes=world.getNativePaintBrushStackBytes(a,8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)fail('eight automatic bytes');const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw);try{if(typeof base!=='function')fail('actual inherited Alpo update');yield* resolveNativeTaskResultTask(base(a));const s=a.execution,n=(s.field3c68-1)|0;views.record(0,4).field0=0;views.record(4,4).field0=n;const counter=n<0?views.record(0,4).field0:views.record(4,4).field0;s.field3c68=counter;const holder=s.field3c38;if(!nil(holder)&&counter===0)v(a,0x2f4);v(a,0x1f8);h.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const runUpdate=(a,base)=>runNativeSynchronousTask(runUpdateTask(a,base));
 //49dea0 owns12 automatic bytes while growing all three adjective vectors.
 function appendColorPredicate(a,predicate){return frame(a,12,(h,raw,views)=>{
  const scratch=views.record(0,12),data=p=>{const b=h.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
  for(const[index,offset,value]of[[0,16,2],[1,28,0],[2,40,20]]){const key=n=>'field'+(offset+n).toString(16),wanted=(predicate[key(4)]+1)|0,capacity=predicate[key(8)];
   if(wanted>capacity){const doubled=capacity<<1;if(index===0){scratch.field8=wanted;scratch.field4=doubled;scratch.field0=1;}else if(index===1){scratch.field4=wanted;scratch.field8=doubled;}else{scratch.field8=wanted;}const required=Math.max(wanted,doubled,1),old=predicate[key(0)];predicate[key(8)]=required;const next=call('allocateNativePetConstruction',Math.imul(required,4));if(nil(next))fail('non-returning native allocation failure');h.bytes(next).fill(0);const count=predicate[key(4)];predicate[key(0)]=next;for(let i=0;i<count;i++)data(next).setInt32(i*4,0,true);const live=predicate[key(4)],destination=predicate[key(0)];for(let i=0;i<live;i++)data(destination).setInt32(i*4,data(old).getInt32(i*4,true),true);if(!nil(old))call('freeNativePetConstruction',old);}
   const count=(predicate[key(4)]+1)|0,backing=predicate[key(0)];predicate[key(4)]=count;data(backing).setInt32((count-1)*4,0,true);data(backing).setInt32((count-1)*4,value,true);
  }
 });}
 function added(a,host){return frame(a,52,(h,raw)=>{
  if(world.invokeNativePaintBrushBaseAdded===undefined)createNativeToySceneMembership(world).added(a,host);else call('invokeNativePaintBrushBaseAdded',a,host);
  const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeAdjectivePredicateActorVirtual')return virtual;const x=o[k];return typeof x==='function'?x.bind(world):x;}}),adjectives=createNativeAdjectivePredicate(adapter),predicate=adjectives.construct(raw,0);let owned=true,matched;
  const cast=()=>call('castNativeHost',a,host,'AlpoSprite');
  try{appendColorPredicate(a,predicate);matched=adjectives.test(predicate,cast());owned=false;adjectives.destroy(predicate);}catch(e){if(owned&&Number.isInteger(e?.nativeCode))adjectives.destroy(predicate);throw e;}
  if(!nil(matched)){const parent=cast(),table=parent.execution.field0,own=a.execution.field0,color=virtual(parent,table,0x2ec);return virtual(a,own,0x2ec,color);}
 });}
 return{setColor,used,runUpdateTask,runUpdate,added,paint:a=>createNativePaintContact(world,virtual).paint(a,'brush')};
}
