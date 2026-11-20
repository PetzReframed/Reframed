import {createNativePetEmotions} from './native-pet-emotions.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Actor+3d54 is EmotionManager, table5be078; +1c=4ff6c0..4ff704.
// Reuse the complete existing query while projecting its captured30-token heap.
// No allocation, reference insertion, decay or count-based limit belongs here.
export function createNativeDramaTargetValue(world){
 function value(manager,id,target){
  const heap=nativeRuntimeMemoryFor(manager),raw=heap?heap.readPointer(manager,4):manager.field4;
  const storage=Array.isArray(raw)?raw:nativePetTokenArray(raw,'emotion');
  return createNativePetEmotions(null,world).getEmotion({field4:storage},id,target);
 }
 function invoke(manager,table,slot,...args){
  if(table?.address===0x5be078&&slot===0x1c)return value(manager,...args);
  const name='invokeUnknownNativeGoalTargetDramaVirtual';if(typeof world[name]!=='function')throw Error(`Native emotion target value requires ${name}.`);
  const result=world[name](manager,table,slot,...args);if(result?.then)throw Error('Native emotion target value requires synchronous virtual.');return result;
 }
 return{value,invoke,hostServices:{invokeNativeGoalTargetDramaVirtual:invoke}};
}
