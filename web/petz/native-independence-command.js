import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {NATIVE_INDEPENDENCE_DIALOG} from './native-independence-dialog.js';
// Complete411770..411a23. Dialog result and individual save result are ignored.
// The original28-byte frame spans both modal input and durable acknowledgement.
export function createNativeIndependenceCommand(world){
 const fail=n=>{throw Error(`Native independence command requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShlGlobals'),options=()=>call('getPetLifecycleGlobals'),row=i=>nativeLoadInfoRows(global('global66aa00'))[i];
 function* runTask(index){
  const initialCount=global('global66aa04'),heap=call('getNativeRuntimeMemory'),supplied=call('getNativeIndependenceCommandStackBytes',28);if(!(supplied instanceof Uint8Array)||supplied.length!==28)fail('28-byte automatic storage');
  const raw=heap.registerStackStorage(supplied),views=createNativeHeapRecordViews(heap,raw);for(const at of[0,12,16,20,24])views.pointers.add(at);const vector=views.record(0,12),filter=views.record(12,16),frames=createNativeWorldFrameOutput(world);let stage=-1;
  const info=()=>heap.readPointer(global('global66aa10'),Math.imul(index,16)+12);
  try{
   if(index>=initialCount||!nil(shell().field550)){heap.releaseStackStorage(raw);return;}
   let other=0;if(global('global66aa04')>0){const compare=world.stricmp;if(typeof compare!=='function')fail('stricmp');for(;other<global('global66aa04');other++){if(other===index)continue;const base=global('global66aa00'),a=heap.bytes(base,Math.imul(index,0x430)+2,256),b=heap.bytes(base,Math.imul(other,0x430)+2,256);if(compare.call(world,a,b)===0)break;}}
   const duplicate=other<global('global66aa04');{const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;{const o=options();o.field34=(o.field34+1)|0;}
   const parent=shell().field540,module=shell().field518,result=yield Object.freeze({kind:'dialog',module,id:186+Number(duplicate),parent,procedure:NATIVE_INDEPENDENCE_DIALOG,param:(index+(duplicate?65536:0))|0});
   if(!Number.isInteger(result))fail('DialogBoxParamA integer result');{const s=shell();s.field550=(s.field550-1)|0;}
   if(duplicate){const name=global('global658e10');createNativePetIdentityInfo(world).setAncestryName(info().field5bbb4,name);const source=nativeRuntimeMemoryFor(name)?.bytes(name)??name,n=source.indexOf(0),dest=row(index).field2;if(n<0||n+1>dest.length)fail('bounded terminated name');dest.set(source.subarray(0,n+1));}
   {const w=global('global6597e4');if(!nil(w)){const event=w.field0;w.flag14=1;call('resetEvent',event);}}
   const savedInfo=info(),descriptor=row(index);
   yield* resolveNativeTaskResultTask(world.saveNativeAdoptedPet4d9d20===undefined?createNativePetSaveCoordinator(world).save(descriptor,savedInfo,1):call('saveNativeAdoptedPet4d9d20',descriptor,savedInfo,1));
   {const w=global('global6597e4');if(!nil(w)){const event=w.field0;w.flag15=1;call('setEvent',event);w.flag14=0;}}
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);stage=0;
   frames.constructPredicate(filter,0);filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;stage=1;
   createNativeSceneCandidateQuery(world).enumerate({get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0},vector,filter,0);
   stage=2;frames.destroyPredicate(filter);stage=0;
   const count=vector.field4,storage=vector.field0;if(count>0){const id=row(index).field0&65535;for(let i=0;i<count;i++)if((heap.readPointer(storage,i*4).execution.field3694&65535)===id)break;}
   stage=-1;if(!nil(storage))call('freeNativePetConstruction',storage);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)frames.destroyPredicate(filter);if(stage>=0&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{runTask,run:index=>runNativeSynchronousTask(runTask(index))};
}
