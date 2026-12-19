import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAdoptionThumbnails} from './native-adoption-thumbnails.js';
import {createNativeAdoptedPetsDirectoryUpdate} from './native-adopted-pets-directory-update.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {createNativeAreaDirectoryRefresh} from './native-area-directory-refresh.js';
import {createNativeCatalogDirectoryRefresh} from './native-catalog-directory-refresh.js';

// A replacement can change pictures without adding a directory entry.
// Only loaded closets need refreshing. Others read the catalog on entry.
export function dirtyNativeItemShelves(world,clothes){
 const restored=world.restoredClosets?.get(clothes?'Clothes Closet':'Toy Closet');
 if(restored)nativeRuntimeMemoryFor(restored).bytes(restored,0x3cc8,1)[0]=1;
 if(clothes){
  const actor=world.global66ab98;
  if(actor)nativeRuntimeMemoryFor(actor).bytes(actor,0x3cc8,1)[0]=1;
 }else if(world.global66ab54?.execution)world.global66ab54.execution.flag3de0=1;
}

// Complete41c010..41c18b. Acknowledgement follows successful refresh and uses
// the current global owner, which a completed refresh can replace. Native acknowledgement stays suspended
// while an adopted-pet save owns the continuation.
export function createNativeDirectoryChangeMessages(world){
 const slots=['global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'];
 const paths=['\\Adopted Petz','\\Resource\\Toyz','\\Resource\\Clothes','\\Resource\\Dogz','\\Resource\\Catz','\\Resource\\Area'].map(s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));
 const fail=name=>{throw Error(`Native directory change messages require ${name}.`);};
 const global=name=>world[name]===undefined?fail(name):world[name];
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 function invoke(address,owner,...args){
  const name=`nativeApplicationMessage${address.toString(16)}`;
  if(world[name+'Task']!==undefined)return call(name+'Task',owner,...args);
  if(world[name]!==undefined)return call(name,owner,...args);
  if(address===0x41c510)return createNativeAdoptedPetsDirectoryUpdate(world).updateTask(owner,...args);
  if(address===0x4de4b0)return createNativeAdoptionThumbnails(world).load(owner);
  if(address===0x4ce860)return createNativeOberonAreaLoading(world).load(owner);
  if(address===0x408db0)return createNativeGotoMenu(world).build(owner);
  if(address===0x4bb1b0)return createNativeAreaDirectoryRefresh(world).enumerate(owner);
  if(address===0x41dab0)return createNativeAreaDirectoryRefresh(world).refresh(owner,...args);
  if(address===0x41d490)return createNativeCatalogDirectoryRefresh(world).toys(owner,...args);
  if(address===0x41d7a0)return createNativeCatalogDirectoryRefresh(world).breeds(owner,...args);
  return call(name,owner,...args);
 }
 function* dispatchTask(threadId){
  for(let index=0;index<slots.length;index++){
   const owner=global(slots[index]);if(owner===null||owner===0||(owner.field10>>>0)!==(threadId>>>0))continue;
   if(index===0)yield* resolveNativeTaskResultTask(invoke(0x41c510,owner,paths[index]));
   else if(index<=2){
    yield* resolveNativeTaskResultTask(invoke(0x41d490,owner,paths[index],index-1));
    dirtyNativeItemShelves(world,index===2);
   }else if(index<=4){
    yield* resolveNativeTaskResultTask(invoke(0x41d7a0,owner,paths[index],index===3?1:0));
    if(call('getShlGlobals').field274===0)yield* resolveNativeTaskResultTask(invoke(0x4de4b0,global('global66aacc')));
   }else{
    yield* resolveNativeTaskResultTask(invoke(0x4bb1b0,global('global66a360')));
    yield* resolveNativeTaskResultTask(invoke(0x41dab0,global(slots[index]),paths[index]));
    yield* resolveNativeTaskResultTask(invoke(0x4ce860,global('global66a810')));
    yield* resolveNativeTaskResultTask(invoke(0x408db0,global('global658868')));
   }
   call('setEvent',global(slots[index]).field4);return;
  }
 }
 const dispatch=(...args)=>runNativeSynchronousTask(dispatchTask(...args));
 return{dispatch,dispatchTask,hostServices:{nativeApplicationMessage41c010:dispatch,nativeApplicationMessage41c010Task:dispatchTask}};
}
