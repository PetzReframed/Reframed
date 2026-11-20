import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {createNativeBallzAppearance} from './native-ballz-appearance.js';
import {createNativeReferenceLink} from './native-reference-link.js';
//57f840..57f97b. The preview flag gates even forced synchronization.
export function createNativePetSaveSynchronization(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native pet save synchronization requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native pet save synchronization requires synchronous ${name}.`);return value;};
 const shell=()=>call('getShlGlobals');
 function synchronize(actor,force){
  const s=actor.execution;
  if(!nil(shell())&&!shell().field30)return;
  if(s.field39a8&0x200)return;
  if(!(Number(force)&255)&&(nil(shell())||!shell().flag2c))return;
  const id=(s.field3694<<16)>>16;if(id<3000||id>3999)return;
  const now=call('nextUnixTime',null);s.field4b64.field48=now;
  for(let index=0;index<9;index++){
   const info=s.field4b64,heap=nativeRuntimeMemoryFor(info),trait=nativePetzInfoTraits(heap.readPointer(info,0x9b0))[index],table=trait.field0,captured=s.field0;
   const value=world.invokeNativePetSaveSynchronizationVirtual===undefined?createNativePetLocomotionVirtuals(world).invoke(actor,captured,0x72c,actor,index):call('invokeNativePetSaveSynchronizationVirtual',actor,captured,0x72c,actor,index);
   createNativePetBiorhythmUpdate(world).traitVirtual(trait,table,0x10,value);
  }
  const info=s.field4b64,heap=nativeRuntimeMemoryFor(info);
  createNativeBallzAppearance(actor,world).capture(s.field3080,heap.bytes(info,0x9c0,0xa44));
  const index=world.invokeNativePetSaveSynchronizationVirtual===undefined?createNativePetLnzLoading(actor,world).getBreedIndex(0):call('invokeNativePetSaveSynchronizationVirtual',actor,s.field0,0x8fc,0);
  if(index===-1)return;
  const raw=world.global66aa10,h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native pet save synchronization requires registry references.');
  const owner=h.owner(raw),base=h.bytes(raw).byteOffset-h.bytes(owner).byteOffset+index*16,views=createNativeHeapRecordViews(h,owner);for(const n of[0,4,8,12])views.pointers.add(base+n);
  const projected=views.record(base,16),ref=h.resolvePointer(h.token(projected)),target=s.field4b64,links=createNativeReferenceLink(world);
  if(ref.fieldc!==target){links.detach(ref);ref.fieldc=target;if(!nil(target)){const table=ref.field0;if(table?.address===0x5a79ec)links.link(ref,target.field1408);else call('invokeNativePetRegistryReferenceVirtual',ref,table,4,target.field1408);}}
 }
 return{synchronize};
}
