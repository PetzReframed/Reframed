import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {createNativePersonalityPairWriting} from './native-personality-pair-writing.js';
import {randomSample} from './goal-selection.js';
// Pet+764575400..5755b3: initialize a social role, learn the target, then store
// the role against its live GUID. The self-target branch consumes no RNG.
export function createNativePetSocialPair(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native social pair requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native social pair requires synchronous ${name}.`);return result;};
 const fallback=createNativePetGoalTargetInfo(world),links=createNativeReferenceLink(world);
 const child=(a,slot,...args)=>world.invokeNativeSocialPairVirtual===undefined?fallback.child(a,a.execution.field0,slot,...args):call('invokeNativeSocialPairVirtual',a,a.execution.field0,slot,...args);
 function initialize(actor,peer){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetSocialPairStackBytes',actor,24);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native social pair requires shared actor and24 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),pair=views.record(0,8);for(const at of[8,12,16,20])views.pointers.add(at);let retained=null;
  pair.field0=1;pair.field4=0;
  try{
   if(peer!==actor){
    const roll=1+(randomSample(()=>call('nextRandom'))>>2)%16,other=child(peer,0x18c,1),own=child(actor,0x18c,1),same=own===other;
    if(!same)child(actor,0x18c,1);
    pair.field0=roll<=(same?8:6)?1:roll<=(same?13:9)?2:0;
   }
   const reference=constructNativeSpriteReference(views.record(8,16));retained=reference;links.assign(reference,peer);
   const personality=child(actor,0x2ec);
   if(world.learnNativeSocialPair===undefined)createNativePersonalityStartup(world).learn(personality,reference);else call('learnNativeSocialPair',personality,reference);
   const next=reference.field4;retained=null;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;}
   const guid=nativeRuntimeMemoryFor(peer).bytes(peer,0x39b4,16),live=child(actor,0x2ec);
   if(world.writeNativeSocialPair===undefined)createNativePersonalityPairWriting(world).set(live,guid,pair);else call('writeNativeSocialPair',live,guid,pair);
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{initialize};
}
