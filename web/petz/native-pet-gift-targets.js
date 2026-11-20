import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetPlaySelection} from './native-pet-play-selection.js';
import {randomSample} from './goal-selection.js';
//850572770..572ae5,854572af0..572dd7,858572de0..5730f9,
//8605733f0..5736c0. Each query retains earlier predicate ownership.
export function createNativePetGiftTargets(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native gift targets requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native gift targets requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),predicates=createNativeAdjectivePredicate(world);
 function v(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x83c)return createNativePetPlaySelection(world).invoke(actor,table,slot,...args);if(slot===0x2b8)return((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];if(slot===0x858)return select(actor,slot);}return call('invokeUnknownNativePetGiftTargetVirtual',actor,table,slot,...args);}
 function select(actor,slot){if(![0x850,0x854,0x858,0x860].includes(slot))throw Error('Native gift targets requires supported slot.');const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native gift targets requires shared actor.');const size=slot===0x858||slot===0x860?116:112,raw=heap.registerStackStorage(new Uint8Array(size)),active=[];
  const make=(offset,triples)=>{const p=predicates.construct(heap.bytes(raw,offset,52),0);active.push(p);for(const triple of triples)predicates.append(p,...triple);return p;},retire=()=>{while(active.length)predicates.destroy(active.pop());};
  try{let result;
   if(slot===0x850||slot===0x854){const flag=slot===0x850?1:0,first=make(60,slot===0x850?[[2,0,18]]:[[31,1,1]]),a=v(actor,0x83c,first,flag),second=make(8,slot===0x850?[[2,0,7]]:[[29,1,1]]),b=v(actor,0x83c,second,flag);if(!nil(a))result=nil(b)||low(v(actor,0x2b8,50))?a:b;else result=slot===0x850&&nil(b)?v(actor,0x858):b;}
   else if(slot===0x858){const first=make(64,[[12,1,1]]),a=v(actor,0x83c,first,0);if(!nil(a)&&low(v(actor,0x2b8,50)))result=a;else{const second=make(12,[[8,2,99],[15,2,0],[16,2,0],[18,2,0],[30,2,0]]);result=v(actor,0x83c,second,1);}}
   else{const first=make(12,[[28,1,50],[8,2,99]]),a=v(actor,0x83c,first,0);if(!nil(a)&&low(v(actor,0x2b8,50)))result=a;else{const second=make(64,[[17,1,1],[8,2,99]]);result=v(actor,0x83c,second,0);}}
   retire();heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){retire();heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&[0x850,0x854,0x858,0x860].includes(slot))return select(actor,slot);return call('invokeUnknownNativePetGiftTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
