import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetSavePreparation} from './native-pet-save-preparation.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';

// Complete4da0f0..4da2be. Durable writes suspend explicitly. The caller must
// hold the world stable until this generator finishes, including retry dialogs.
// A canceled individual save does not stop the original remaining-pet loop.
export function createNativePetSaveAll(world){
 const fail=n=>{throw Error(`Native pet save-all requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n];
 function* saveAll(){
  const prepared=world.prepareNativePetsForSave4d9f00===undefined?createNativePetSavePreparation(world).prepare():call('prepareNativePetsForSave4d9f00');
  if(!(Number(prepared)&255))return;
  const path=call('resolveNativeShellPath479330','\\Adopted Petz\\',0);call('createDirectoryA',path,null);
  let count=global('global66aa04');
  for(let index=0;index<count;index++){
   const vector=global('global66aa10'),heap=nativeRuntimeMemoryFor(vector);if(!heap)fail('shared info vector');
   const info=heap.readPointer(vector,index*16+12);
   if(nil(info)||heap.bytes(info,0x5bbb2,1)[0])continue;
   const descriptor=nativeLoadInfoRows(global('global66aa00'))[index];
   if(world.saveNativePetForShutdown===undefined)yield* createNativePetSaveCoordinator(world).save(descriptor,info,0);
   else{const save=world.saveNativePetForShutdown(descriptor,info,0);if(!save||typeof save.next!=='function')fail('save generator');yield* save;}
   // Count is reloaded only after a save call, not after a skipped row.
   count=global('global66aa04');
  }
  if(count<global('global66aa08'))call('getNativePetRegistry').reserveDescriptors(count);
  const infos=global('global66aa14');if(infos<global('global66aa18'))call('getNativePetRegistry').reserveInfos(infos);
 }
 return{saveAll};
}
