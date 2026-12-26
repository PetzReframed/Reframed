import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGoalManagerCandidates,nativeGoalRequestRow} from './native-goal-manager-candidates.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalManagerSelection} from './native-goal-manager-selection.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
// GoalManager+3c51c260..51c44e. Relationship checks retain temporary native
// SpriteRef rings; first normal retirement intentionally leaves dead links.
const isBasePetAddress=address=>address===0x5b7e28||address===0x5b88c0||address===0x5b92d8;
const goalRequestByWorld=new WeakMap();
export function createNativeGoalManagerRequest(world){
 if(world&&(typeof world==='object'||typeof world==='function')){
  const existing=goalRequestByWorld.get(world);
  if(existing)return existing;
 }
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal manager request requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native goal manager request requires synchronous ${name}.`);return value;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const nullSprite=()=>('global66acf8' in world?world.global66acf8:call('getNativeNullSprite'));
 let locomotion,candidates,selection,personalityStartup,linksService;
 const ownerVirtual=(actor,slot,...args)=>world.invokeNativeGoalRequestOwnerVirtual===undefined?
   slot===0x2ec&&(isNativeBreedVtable(actor.execution.field0)||isBasePetAddress(actor.execution.field0?.address))?actor.execution.field3d44:
   slot===0x908?(locomotion??=createNativePetStateLocomotion(world)).invoke(actor,actor.execution.field0,slot,...args):call('invokeUnknownNativeGoalRequestOwnerVirtual',actor,actor.execution.field0,slot,...args)
   :call('invokeNativeGoalRequestOwnerVirtual',actor,actor.execution.field0,slot,...args);
 function clear(manager){
  const count=manager.field8>>>0,storage=manager.field4,heap=nativeRuntimeMemoryFor(storage);
  for(let i=0;i<count;i++){
   const row=heap?nativeGoalRequestRow(storage,i):storage[i];
   if(world.invokeNativeGoalRequestRowDestructor===undefined)(candidates??=createNativeGoalManagerCandidates(world)).destroyRow(row,row.field0,0);
   else call('invokeNativeGoalRequestRowDestructor',row,row.field0,0,0);
  }
  manager.field8=0;
 }
 function invoke(actor,manager,table,slot,...args){
  if(table?.address===0x5bf1ec){
   if(slot===0x3c)return request(manager,...args);
   if(slot===0x4c)return clear(manager);
   if(slot===0x40)return world.enumerateNativeGoalManagerCandidates===undefined?(candidates??=createNativeGoalManagerCandidates(world)).enumerate(manager,...args):call('enumerateNativeGoalManagerCandidates',manager,...args);
   if(slot===0x48)return world.chooseNativeGoalManagerRequest===undefined?(selection??=createNativeGoalManagerSelection(world)).choose(manager,...args):call('chooseNativeGoalManagerRequest',manager,...args);
  }
  return call('invokeUnknownNativeGoalRequestManagerVirtual',actor,manager,table,slot,...args);
 }
 function checkTarget(manager,actor,scratch,target,destructor){
  let heap=scratch.heap;
  if(!heap){
   heap=nativeRuntimeMemoryFor(manager)||nativeRuntimeMemoryFor(actor);
   if(!heap)throw Error('Native goal manager request requires shared temporary storage.');
   scratch.heap=heap;
  }
  if(scratch.raw===null){
   const bytes=call('getNativeGoalManagerRequestStackBytes',16);
   if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native goal manager request requires exact16-byte scratch.');
   const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);
   views.pointers.add(0);views.pointers.add(4);views.pointers.add(8);views.pointers.add(12);
   scratch.raw=raw;scratch.ref=views.record(0,16);
  }
  const links=(linksService??=createNativeReferenceLink(world));
  const ref=constructNativeSpriteReference(scratch.ref);
  scratch.active=ref;links.assign(ref,target);
  const personality=ownerVirtual(manager.field10,0x2ec);
  const result=low(world.checkNativeGoalRequestRelationship5300d0===undefined?(personalityStartup??=createNativePersonalityStartup(world)).knows(personality,ref):call('checkNativeGoalRequestRelationship5300d0',personality,ref));
  scratch.active=null; // native EH state is -1 before normal retirement stores.
  if(destructor)links.destroy(ref,0);
  else{const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}
  return result;
 }
 function* requestTask(manager,mode,priority,first,second,flag){
  const actor=manager.field10;
  if(!nil(ownerVirtual(actor,0x908))&&low(ownerVirtual(actor,0x908).flag17))return;
  let scratch=null;
  try{
   if(!nil(first)&&first!==nullSprite()&&!low(flag)){
    scratch={heap:null,raw:null,ref:null,active:null};
    if(!checkTarget(manager,actor,scratch,first,false)){if(scratch.raw!==null)scratch.heap.releaseStackStorage(scratch.raw);return;}
   }
   if(!nil(second)&&second!==nullSprite()){
    scratch??={heap:null,raw:null,ref:null,active:null};
    if(!checkTarget(manager,actor,scratch,second,true)){if(scratch.raw!==null)scratch.heap.releaseStackStorage(scratch.raw);return;}
   }
   invoke(actor,manager,manager.field0,0x4c);
   invoke(actor,manager,manager.field0,0x40,mode,priority,first,second);
   yield* invokeTask(actor,manager,manager.field0,0x48,0);
   if(scratch!==null&&scratch.raw!==null)scratch.heap.releaseStackStorage(scratch.raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)&&scratch!==null){if(scratch.active)(linksService??=createNativeReferenceLink(world)).destroy(scratch.active,0);if(scratch.raw!==null)scratch.heap.releaseStackStorage(scratch.raw);}throw error;}
 }
 function* invokeTask(actor,manager,table,slot,...args){
  if(table?.address===0x5bf1ec){if(slot===0x3c)return yield* requestTask(manager,...args);if(slot===0x48){if(world.chooseNativeGoalManagerRequestTask!==undefined)return yield* resolveNativeTaskResultTask(call('chooseNativeGoalManagerRequestTask',manager,...args));if(world.chooseNativeGoalManagerRequest!==undefined)return yield* resolveNativeTaskResultTask(call('chooseNativeGoalManagerRequest',manager,...args));return yield* (selection??=createNativeGoalManagerSelection(world)).chooseTask(manager,...args);}}
  return yield* resolveNativeTaskResultTask(invoke(actor,manager,table,slot,...args));
 }
 const request=(...args)=>runNativeSynchronousTask(requestTask(...args));
 const api={request,requestTask,invoke,invokeTask,clear};
 if(world&&(typeof world==='object'||typeof world==='function'))goalRequestByWorld.set(world,api);
 return api;
}
