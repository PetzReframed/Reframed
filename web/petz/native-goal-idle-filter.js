import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
//Idle descriptor540a40..540c92: mode3, empty targets, priority75/weight50.
//No RNG or shell reads occur in this filter; its Execute body is separate.
export function createNativeGoalIdleFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native idle filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native idle filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const empty=r=>{if(nil(r.fieldc))return true;const target=nullSprite();return r.fieldc===target;};
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==3||!empty(first))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native idle filter requires shared actor.');const bytes=call('getNativeGoalIdleFilterStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native idle filter requires exact32-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[0,4,8,12,16,20,24,28])views.pointers.add(n);let active=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function clear(destination,offset,inline){const target=nullSprite();active=constructNativeSpriteReference(views.record(offset,16));links.assign(active,target);links.assign(destination,active.fieldc);const old=active;active=null;if(!inline)links.destroy(old,0);else{const next=old.field4;if(next!==old){next.field8=old.field8;old.field8.field4=old.field4;}}}
  try{clear(first,16,false);if(!empty(second))return finish(0);clear(second,0,true);priorityOut.field0=75;return finish(50);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
