import {createNativeGoalTargetClassQueries,supportsNativeGoalTargetClassQuery} from './native-goal-target-class-queries.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalGravityFilter} from './native-goal-gravity-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {randomSample} from './goal-selection.js';
//sinkDrink54a640..54ab49. Both exact case-sensitive Sink comparisons retain
//their native position around the null getter. The first precedes a null check.
export function createNativeGoalSinkDrinkFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native sink-drink filter requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native sink-drink filter requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),child=createNativeGoalGravityFilter(world).child,v=(a,s,...args)=>{const t=a.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual===undefined&&supportsNativeGoalTargetClassQuery(t,s))return createNativeGoalTargetClassQueries(world).invoke(a,t,s,...args);return child(a,t,s,...args);},empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const isSink=a=>{const bytes=a.execution.field3696;for(let i=0;i<5;i++)if(bytes[i]!==[83,105,110,107,0][i])return false;return true;};
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1);
  if((actor.execution.field4900&65535)!==65535&&!low(descriptor.flag19))return 0;
  if(low(v(actor,0x47c))&&!low(descriptor.flag1a)||low(v(actor,0x480))&&!low(descriptor.flag1b))return 0;
  if(mode!==0&&mode!==3)return 0;
  if(!nil(call('getShell'))&&low(call('getShell').flag2b))return 0;if(nil(call('getShell').field30)||!low(v(actor,0x7e8))||!low(v(actor,0x14))||priority!==17)return 0;
  const initial=first.fieldc;if(!isSink(initial)||nil(initial))return 0;
  const selected=first.fieldc;if(selected===empty()||!isSink(selected)||!low(v(actor,0x7f0,selected))||low(v(actor,0x7f4,first.fieldc)))return 0;
  if(mode===3&&!low(v(first.fieldc,0x1e4)))return 0;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGoalSinkDrinkFilterStackBytes',100);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==100)throw Error('Native sink-drink filter requires shared actor and100-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),refs=[];let activeValue=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function ref(offset,target){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));refs.push(r);links.assign(r,target);return r;}
  function retire(inline=false){const r=refs.pop();if(!inline)links.destroy(r,0);else{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}}
  function value(offset,variation){const r=views.record(offset,32);activeValue=r;r.fieldc=100;r.flag10=1;r.flag11=0;r.flag12=0;r.field4=100;r.field8=variation;r.field14=0;r.field18=60;r.field1c=0;r.field0=0x5b68a0;return r;}
  function endValue(){activeValue.field0=0x5b6888;activeValue=null;}
  function trait(offset,variation,index){const r=value(offset,variation),p=v(actor,0x2ec),score=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(p,r,index):call('evaluateNativeSocialGoalTrait530a80',p,r,index);endValue();return score;}
  try{
   const nullRef=ref(20,empty()),target=first.fieldc;let affinity=0;
   if(target!==nullRef.fieldc){const retained=ref(4,target),r=value(36,100),p=v(actor,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(p,r,retained):call('evaluateNativeSocialGoalRelationship530b00',p,r,retained);endValue();retire();}retire();
   if(nil(second.fieldc)){const cleared=ref(20,empty());links.assign(second,cleared.fieldc);retire();}
   else{const nullTarget=ref(4,empty()),different=second.fieldc!==nullTarget.fieldc;retire(true);if(different)return finish(0);}
   priorityOut.field0=((randomSample(()=>call('nextRandom'))>>2)%100)<20?98:99;value28.field0=0;
   const a=trait(36,75,15),b=trait(68,50,5);return finish((a+Math.trunc(b/3)+Math.trunc(affinity/3))|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(activeValue)endValue();while(refs.length)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
