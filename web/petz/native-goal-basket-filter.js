import {createNativeGoalTargetClassQueries,supportsNativeGoalTargetClassQuery} from './native-goal-target-class-queries.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
//inBasket541020..541460. Existing first target is borrowed throughout;
//relationship temporaries precede second-target validation and normalization.
//Verified Basket/Case target240 uses its original class implementation.
export function createNativeGoalBasketFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native basket filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native basket filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>{const t=a.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual===undefined&&supportsNativeGoalTargetClassQuery(t,s))return createNativeGoalTargetClassQueries(world).invoke(a,t,s,...args);return child(a,t,s,...args);},nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant)||low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==0)return 0;if(!low(v(actor,0x7e8))&&(actor.execution.field4900&65535)===65535)return 0;
  if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4)return 0;if(v(first.fieldc,0x18c,0)===5)return 0;}
  const target=first.fieldc;if(nil(target)||target===nullSprite()||low(v(actor,0x35c,target)))return 0;
  if(!low(v(first.fieldc,0x240))||!low(v(actor,0x7f0,first.fieldc))||low(v(actor,0x7f4,first.fieldc)))return 0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native basket filter requires shared actor.');const bytes=call('getNativeGoalBasketFilterStackBytes',100);if(!(bytes instanceof Uint8Array)||bytes.length!==100)throw Error('Native basket filter requires exact100-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),refs=[];let activeValue=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,base,variation){const r=views.record(offset,32);r.field4=base;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;activeValue=r;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,base,variation,index){const r=value(offset,base,variation),personality=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,r,index):call('evaluateNativeSocialGoalTrait530a80',personality,r,index);endValue();return score;}
  try{
   const empty=ref(4,nullSprite());let affinity=0;
   if(first.fieldc!==empty.fieldc){const retained=ref(20,first.fieldc),r=value(36,100,100),personality=v(actor,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,r,retained):call('evaluateNativeSocialGoalRelationship530b00',personality,r,retained);endValue();retire();}retire(true);
   if(!nil(second.fieldc)){const emptyTarget=nullSprite();if(second.fieldc!==emptyTarget)return finish(0);}
   const emptySecond=ref(4,nullSprite());links.assign(second,emptySecond.fieldc);retire(true);priorityOut.field0=98;
   const a=trait(36,100,75,7),b=trait(68,0,50,3);return finish((a+Math.trunc(b/3)+Math.trunc(affinity/3))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
