import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Complete adjusted Host RunClicks1d40..1e39 (249B). The first fifteen
// calls return before Alpo input; all later calls reach the base after gating. The Haunted Box's
// RunClicks 100021f0 is the same body without that +3ccc count (its +3ccc is never read).
export function createNativeEnchantedBoxInput(world,updateScenePhase){
 const nil=x=>x===null||x===0;
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native Enchanted Box input requires ${name}.`);const value=fn.call(world,...args);if(value?.then)throw Error(`Native Enchanted Box input requires synchronous ${name}.`);return value;};
 function virtual(actor,table,slot,...args){if(world.invokeNativeEnchantedBoxInputVirtual!==undefined)return call('invokeNativeEnchantedBoxInputVirtual',actor,table,slot,...args);if(isNativeEnchantedBoxTable(table)){
   const s=actor.execution;
   if(slot===0x21c)return s.field3c38;
   if(slot===0x28||slot===0x228){const h=nativeRuntimeMemoryFor(actor),owner=h.owner(actor),base=h.bytes(actor).byteOffset-h.bytes(owner).byteOffset,r=createNativeHeapRecordViews(h,owner).record(base+(slot===0x28?0x140:0x3bb0),16);return slot===0x28||r.field0||r.field8||r.field4||r.fieldc?r:virtual(actor,s.field0,0x28);}
   if(slot===0x1d0)return !nil(virtual(actor,s.field0,0x21c))&&nil(s.field3c48)?1:0;
   if(slot===0x1d4)return nil(virtual(actor,s.field0,0x21c))&&!nil(s.field3c48)?1:0;
  }return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);}
 function* runClicksTask(actor){
  const s=actor.execution,counted=!isNativeHauntedBoxTable(s.field0),count=counted?s.field3ccc:15;if(count<15){s.field3ccc=(count+1)|0;return;}
  if(nil(virtual(actor,s.field0,0x21c))&&nil(world.global66a088.fieldc)&&nil(world.global66a098.fieldc)){
   const host=s.field3b64;
   if(!nil(host)&&!nil(world.castNativeEnchantedBoxInputArea===undefined?call('castNativeHost',actor,host,'Area'):call('castNativeEnchantedBoxInputArea',host))){
    const getter=world.getShlGlobals;if(typeof getter!=='function')throw Error('Native Enchanted Box input requires getShlGlobals.');
    if(getter.call(world).flag2da!==0&&getter.call(world).flag2db===0){
     const mouse=getter.call(world),x=mouse.field2f8;
     if(x>=s.field3c94&&x<s.field3c9c){const y=mouse.field2fc;if(y>=s.field3c98&&y<s.field3ca0){s.flag3c90=1;getter.call(world).field514=10;if(counted)s.field3ccc=0;}}
    }
   }
  }
  if(world.runNativeEnchantedBoxBaseInput!==undefined)return yield* resolveNativeTaskResultTask(call('runNativeEnchantedBoxBaseInput',actor,updateScenePhase));
  return createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
 }
 const runClicks=actor=>runNativeSynchronousTask(runClicksTask(actor));
 return{runClicks,runClicksTask,virtual};
}
