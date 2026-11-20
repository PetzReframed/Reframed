import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
// propUsed546740..546b3d. Native owner argument is reused for live affinity
// at scratch+116. Existing second targets are deliberately preserved.
export function createNativeGoalPropUsedFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native propUsed filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native propUsed filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>child(a,a.execution.field0,s,...args),nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
  if((actor.execution.field4900&65535)!==65535&&!low(descriptor.flag19))return 0;
  if(low(v(actor,0x47c))&&!low(descriptor.flag1a))return 0;
  if(low(v(actor,0x480))&&!low(descriptor.flag1b))return 0;
  if(mode!==0)return 0;
  if(!nil(call('getShell'))&&low(call('getShell').flag2b))return 0;
  if(nil(call('getShell').field30)||!low(v(actor,0x7e8)))return 0;
  if(_priority!==17&&_priority!==18)return 0;
  const target=first.fieldc;if(nil(target)||target===nullSprite())return 0;
  if(!low(v(actor,0x7f0,target))||low(v(actor,0x7f4,first.fieldc)))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native propUsed filter requires shared actor.');const bytes=call('getNativeGoalPropUsedFilterStackBytes',120);if(!(bytes instanceof Uint8Array)||bytes.length!==120)throw Error('Native propUsed filter requires exact120-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),refs=[];let activeValue=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   const affinity=views.record(116,4),empty=ref(20,nullSprite());
   if(first.fieldc!==empty.fieldc){const retained=ref(4,first.fieldc),r=value(36,100,100),personality=v(actor,0x2ec);affinity.field0=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);endValue();retire();}else affinity.field0=0;retire();
   if(nil(second.fieldc)){const emptySecond=ref(4,nullSprite());links.assign(second,emptySecond.fieldc);retire(true);}
   const sample=(call('nextRandom')>>2)%100;priorityOut.field0=98+(sample>=60?1:0);
   const a=trait(36,100,75,10),b=trait(68,0,100,2);return finish((a+Math.trunc(b/3)+Math.trunc((affinity.field0|0)/3))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
