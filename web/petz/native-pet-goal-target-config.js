import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
// Pet+814551d70..551e52, ref + nine by-value configuration DWORDs + BYTEflag.
// The nine DWORDs are RelationshipRange: a minimum and a maximum relationship record (words 0-3 and 4-7: field0,
// valid, type, level) and the adult rule (word 8, read by +818). 551d74 loads the minimum type, word 2, into EBX;
// the maximum type is word 6, the levels words 3 and 7. Words 0, 1, 4 and 5 are never read (the goal filters leave
// them unwritten). Both760 calls happen before any readiness/range test, even a minimum type below1.
export function createNativePetGoalTargetConfig(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native target config requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native target config requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 function virtual(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x760)return createNativePetGoalTargetInfo(world).invoke(actor,table,slot,...args);if(slot===0x7f0||slot===0x7f4)return createNativePetGoalTargetReadiness(world).invoke(actor,table,slot,...args);}return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);}
 function check(actor,reference,...args){
  const lower=args[2];if(lower===-1)return true;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native target config requires shared actor.');const bytes=call('getNativePetGoalTargetConfigStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native target config requires32-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),first=views.record(0,16),second=views.record(16,16),finish=value=>{heap.releaseStackStorage(raw);return value;};
  try{
   virtual(actor,0x760,reference.fieldc,first,0);
   virtual(reference.fieldc,0x760,actor,second,0);
   if(lower>=1){
    if(!low(virtual(actor,0x7f0,reference.fieldc)))return finish(false);
    if(low(virtual(actor,0x7f4,reference.fieldc)))return finish(false);
    const a=first.field8;if(a<lower)return finish(false);const upper=args[6];if(a>upper)return finish(false);
    const b=second.field8;if(b<lower||b>upper)return finish(false);
    if(lower<2)return finish(true);
    const c=first.fieldc,min=args[3];if(c<min)return finish(false);const max=args[7];if(c>max)return finish(false);
    const d=second.fieldc;return finish(d>=min&&d<=max);
   }
   if(!low(args[9]))return finish(true);
   const a=first.field8;return finish(a>=lower&&a<=args[6]);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x814)return check(actor,...args);return call('invokeUnknownNativePetGoalTargetConfig',actor,table,slot,...args);}
 return{check,invoke};
}
