import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
// fierceInfant53cd50..53cfca: mode3 and attached-infant gate, target958,
// two owned temporary references in one32-byte frame. The last inline
// retirement leaves dead temporary bytes intact; native EH uses its destructor.
export function createNativeGoalFierceInfantFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native fierce infant filter requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native fierce infant filter requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const child=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const empty=r=>{if(nil(r.fieldc))return true;const emptyTarget=nullSprite();return r.fieldc===emptyTarget;};
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==3||!call('getShell').field30||!low(v(actor,0x7e8)))return 0;
  if((actor.execution.field4900&65535)===65535||!empty(first))return 0;
  const target=v(actor,0x958,0),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native fierce infant filter requires shared actor.');
  const bytes=call('getNativeGoalFierceInfantFilterStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native fierce infant filter requires exact32-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const offset of[0,4,8,12,16,20,24,28])views.pointers.add(offset);
  let active=null;const finish=result=>{heap.releaseStackStorage(raw);return result;};
  try{
   active=constructNativeSpriteReference(views.record(16,16));links.assign(active,target);links.assign(first,active.fieldc);const retired=active;active=null;links.destroy(retired,0);
   if(empty(first)||!empty(second))return finish(0);
   const emptyTarget=nullSprite();active=constructNativeSpriteReference(views.record(0,16));links.assign(active,emptyTarget);links.assign(second,active.fieldc);
   const next=active.field4;if(next!==active){next.field8=active.field8;active.field8.field4=active.field4;}active=null;
   priorityOut.field0=98;return finish(100);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
