import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
// MarkTerritory542cc0..542f8d: mode3 and ordered null references, followed
// by trait2/7 scoring and signed truncation of the wrapped sum.
export function createNativeGoalMarkTerritoryFilter(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native territory descriptor requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native territory descriptor requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const inherited=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>inherited(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const heap=nativeRuntimeMemoryFor(owner),bytes=call('getNativeGoalMarkTerritoryFilterStackBytes',64);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==64)throw Error('Native territory descriptor requires shared owner and64-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let active=null,data=null;
  const finish=n=>{heap.releaseStackStorage(raw);return n;};
  function reset(destination,inline){const target=empty();for(const x of[0,4,8,12])views.pointers.add(x);const r=constructNativeSpriteReference(views.record(0,32));active=r;links.assign(r,target);links.assign(destination,r.fieldc);active=null;if(inline){if(r.field4!==r){r.field4.field8=r.field8;r.field8.field4=r.field4;}}else{r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);}}
  try{
   const actor=known(owner.execution.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),child=descriptor.flag1b,infant=descriptor.flag1a,attached=descriptor.flag19;
   if((actor.execution.field4900&65535)!==65535&&!low(attached))return finish(0);if(low(v(actor,0x47c))&&!low(infant))return finish(0);if(low(v(actor,0x480))&&!low(child))return finish(0);if(mode!==3)return finish(0);
   if(nil(shell().field30)||!low(v(actor,0x7e8)))return finish(0);
   if(!nil(first.fieldc)){const target=empty();if(first.fieldc!==target)return finish(0);}reset(first,false);
   if(!nil(second.fieldc)){const target=empty();if(second.fieldc!==target)return finish(0);}reset(second,true);
   priorityOut.field0=25;
   const score=(offset,index)=>{for(let n=offset;n<offset+32;n+=4)views.pointers.delete(n);data=views.record(offset,32);data.fieldc=100;data.flag10=1;data.flag11=0;data.flag12=0;data.field4=50;data.field8=50;data.field14=0;data.field18=60;data.field1c=0;data.field0=0x5b68a0;
    const personality=v(actor,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,data,index):call('evaluateNativeSocialGoalTrait530a80',personality,data,index);data.field0=0x5b6888;data=null;return result;};
   const sum=(score(0,2)+score(32,7))|0;return finish(((sum-(sum>>31))|0)>>1);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(data)data.field0=0x5b6888;if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw e;}
 }
 return{filter};
}
