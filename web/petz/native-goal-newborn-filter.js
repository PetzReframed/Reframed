import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
//newbornWriggle544610..5448a2. Mode2/3 rechecks live infant status.
//Both nonempty comparisons own a null reference; only second comparison
//retires its temporary inline without rewriting the dead reference storage.
export function createNativeGoalNewbornFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native newborn filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native newborn filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if((mode!==2&&mode!==3)||!low(v(actor,0x47c)))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native newborn filter requires shared actor.');const bytes=call('getNativeGoalNewbornFilterStackBytes',36);if(!(bytes instanceof Uint8Array)||bytes.length!==36)throw Error('Native newborn filter requires exact36-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[4,8,12,16,20,24,28,32])views.pointers.add(n);let active=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function target(destination,offset,inline,missing=nil(destination.fieldc)){const pointer=nullSprite();active=constructNativeSpriteReference(views.record(offset,16));links.assign(active,pointer);let matches=true;if(missing)links.assign(destination,active.fieldc);else matches=destination.fieldc===active.fieldc;const old=active;active=null;if(!inline)links.destroy(old,0);else{const next=old.field4;if(next!==old){next.field8=old.field8;old.field8.field4=old.field4;}}return matches;}
  try{if(!target(first,20,false))return finish(0);const nonempty=!nil(second.fieldc);if(!target(second,nonempty?4:20,nonempty,!nonempty))return finish(0);priorityOut.field0=99;return finish(100);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
