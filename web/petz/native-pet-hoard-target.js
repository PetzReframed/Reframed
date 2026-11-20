import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
// Pet+940 57fed0..580423: hoard-target search. Predicate rows (adjective,
// operator, threshold): (0,0,6), (2,3,27), (2,3,16), (8,2,99). On a shelf with a
// 50% roll it first takes the Case host's matches (4c0c90) the pet's +35c does
// not reject; otherwise, or when none survive, the scene's matches (41b990)
// whose rounded distance (+944) from +4904/+4908 exceeds 5b7da8 (150). One
// survivor is picked by (rand>>2)%count; none returns null.
// Pet+944 57fe10: rounded distance from an unsigned 32-bit sum of squares.
export const NATIVE_HOARD_DISTANCE_THRESHOLD=150;
export function nativePetDistance944(x1,y1,x2,y2){
 const dx=Math.abs((x1-x2)|0)|0,dy=Math.abs((y1-y2)|0)|0,squared=(Math.imul(dy,dy)+Math.imul(dx,dx))>>>0,distance=Math.sqrt(squared);
 if(!(distance>0))return 0;const integral=Math.trunc(distance);return distance-integral<0.5?integral:(integral+1)|0;
}
export function createNativePetHoardTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native hoard target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native hoard target requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function child(a,slot,...args){const t=a.execution.field0;
  if(world.invokeNativePetHoardTargetVirtual!==undefined)return call('invokeNativePetHoardTargetVirtual',a,t,slot,...args);
  if(known(t)){
   if(slot===0x350)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x2b8)return Number(draw()%100<args[0]);
   if(slot===0x35c)return createNativePetTargetGate(world).invoke(a,t,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(a,...args);
   if(slot===0x944)return nativePetDistance944(...args);
  }
  return call('invokeUnknownNativePetHoardTargetVirtual',a,t,slot,...args);
 }
 function find(actor){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native hoard target requires shared actor.');
  const children=createNativeGoalChaseFilter(world),inherited=children.child;
  const local=new Proxy(world,{get(w,key){if(key==='invokeNativeAdjectivePredicateActorVirtual')return (a,t,slot,...args)=>slot===0x68?scene.invokeActor(a,slot):inherited(a,t,slot,...args);if(key==='invokeNativeSceneCandidatePredicate')return (p,t,slot,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,slot,...args):call(key,p,t,slot,...args);return Reflect.get(w,key);}});
  const predicates=createNativeAdjectivePredicate(local),scene=createNativeSceneCandidateQuery(local),links=createNativeReferenceLink(world),s=actor.execution;
  const allocate=()=>{const raw=call('allocateNativePetConstruction',1);nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;};
  const at=(raw,i)=>nativeRuntimeMemoryFor(raw).readPointer(raw,i*4);
  const candidates={field0:allocate(),field4:0,field8:0},kept=[],raw=heap.registerStackStorage(new Uint8Array(0x34));
  let predicate=null;
  try{
   predicate=predicates.construct(raw,0);
   for(const [adjective,operator,threshold] of [[0,0,6],[2,3,27],[2,3,16],[8,2,99]])predicates.append(predicate,adjective,operator,threshold);
   let count=0;
   if(low(child(actor,0x350))&&low(child(actor,0x2b8,50))){
    const temporary=createNativePetStartupWorldReferences(world).caseReference();
    count=scene.enumerate(temporary.fieldc.execution.field3430,candidates,predicate,0);links.destroy(temporary,0);
   }
   for(let i=0;i<count;i++){const sprite=at(candidates.field0,i);if(!low(child(actor,0x35c,sprite)))kept.push(sprite);}
   if(!kept.length){
    candidates.field4=0;count=scene.query(world.global66a820,candidates,predicate,0);
    for(let i=0;i<count;i++){const sprite=at(candidates.field0,i),point=child(actor,0x318,{},sprite);if(child(actor,0x944,point.field0,point.field4,s.field4904,s.field4908)>NATIVE_HOARD_DISTANCE_THRESHOLD)kept.push(sprite);}
   }
   return kept.length?kept[draw()%kept.length]:null;
  }finally{
   if(predicate)predicates.destroy(predicate);heap.releaseStackStorage(raw);if(!nil(candidates.field0))call('freeNativePetConstruction',candidates.field0);
  }
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x940)return find(actor);return call('invokeUnknownNativePetHoardTargetVirtual',actor,table,slot,...args);}
 return{find,invoke};
}
