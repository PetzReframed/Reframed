import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';
//57f770..57f834. The original blocking save is an explicit generator here.
//The caller must retain its world/scene continuation until durable completion.
//Failures preserve the suspended watcher prefix; the source has no resume EH.
export function createNativeLivePetSave(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native live pet save requires ${n}.`);},call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;},shell=()=>call('getShlGlobals'),global=name=>world[name]===undefined?fail(name):world[name];
 function* save(actor){
  const s=actor.execution??actor;
  if(!nil(shell())&&shell().field30===0)return 0;
  if(s.field39a8&0x200)return 0;
  if(nil(shell()))return 0;
  if(!(Number(shell().flag2c)&255))return 0;
  const table=s.field0;let index;
  if(world.invokeNativeLivePetSaveVirtual!==undefined)index=call('invokeNativeLivePetSaveVirtual',actor,table,0x8fc,1);
  else if(isNativeBreedVtable(table)||table===NATIVE_PET_CONSTRUCTION_VTABLES.root)index=createNativePetLnzLoading(actor,world).getBreedIndex(1);
  else fail('canonical breed-index virtual8fc');
  if(!Number.isInteger(index))fail('signed breed index');if((index|0)<0)return 0;index|=0;
  const before=global('global6597e4');if(!nil(before)){const event=before.field0;before.flag14=1;call('resetEvent',event);}
  const infos=global('global66aa10'),descriptors=global('global66aa00'),heap=nativeRuntimeMemoryFor(infos);if(!heap||nativeRuntimeMemoryFor(descriptors)!==heap)fail('shared registry vectors');
  const info=heap.readPointer(infos,(index<<4)+12),descriptor=nativeLoadInfoRows(descriptors)[index];
  const operation=world.saveNativeLivePetCoordinator===undefined?createNativePetSaveCoordinator(world).save(descriptor,info,1):world.saveNativeLivePetCoordinator(descriptor,info,1);
  if(!operation||typeof operation.next!=='function')fail('save coordinator generator');
  const result=yield* operation;
  if(typeof result!=='boolean'&&!Number.isInteger(result))fail('save result byte');
  const after=global('global6597e4'),answer=Number(result)&255;
  if(!nil(after)){const event=after.field0;after.flag15=1;call('setEvent',event);after.flag14=0;}
  return answer;
 }
 return{save,hostServices:{saveNativePet57f770:save}};
}
