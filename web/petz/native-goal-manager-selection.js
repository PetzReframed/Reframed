import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor,NativeRuntimeView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens,createNativeInteractionTokens} from './native-petting-cleanup.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {randomSample} from './goal-selection.js';

// GoalManager+48,51c910..51cb72. Inclusive490bc0 draws intentionally favor
// the first nonzero request at a boundary. Request weights sum as signed DWORDs.
export function createNativeGoalManagerSelection(world){
 const fail=name=>{throw Error(`Native goal manager selection requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 function* chooseTask(manager,_flag){
  const heap=nativeRuntimeMemoryFor(manager);if(!heap)fail('shared manager');
  const input=call('getNativeGoalManagerSelectionStackBytes',0x144);if(!(input instanceof Uint8Array)||input.length!==0x144)fail('actual324-byte scratch');
  const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw),cleanup=createNativePetGoalNotification(world),links=createNativeReferenceLink(world);
  let first=null,second=null,constructed=false,token;
  const rowAt=(storage,index,base)=>{const records=createNativeHeapRecordViews(heap,storage,base),offset=Math.imul(index,0x3c);for(const at of [0,8,12,16,20,24,28,32,36])records.pointers.add(offset+at);const row=records.record(offset,0x3c);records.embed(row,'field8',records.record(offset+8,16));records.embed(row,'field18',records.record(offset+0x18,16));return row;};
  // Both scans read only the signed weight. A fixed heap row has no
  // observable bindings here. Recheck storage on each read because the
  // random draw can replace the vector or change its weights.
  function weightAt(storage,index){
   const base=NativeRuntimeView.base(heap,storage),offset=Math.imul(index,0x3c);
   if(base?.fixed&&offset>=0&&offset+0x3c<=base.data.byteLength&&
      Object.getOwnPropertyDescriptor(heap,'bindView')?.value===base.bindView)
    return base.data.getInt32(offset+0x34,true);
   return rowAt(storage,index,base).field34;
  }
  const finish=()=>heap.releaseStackStorage(raw);
  try{
   const count=manager.field8|0;if(count<=0){finish();return;}
   const storage=manager.field4;let total=0;for(let i=0;i<count;i++)total=(total+weightAt(storage,i))|0;
   if(total<=0){finish();return;}
   let draw=(randomSample(()=>call('nextRandom'))>>2)%((total+1)|0),index=-1;
   for(let i=0;i<count&&index===-1;i++){const weight=weightAt(manager.field4,i);if(draw<=weight&&weight!==0)index=i;else draw=(draw-weight)|0;}
   const row=rowAt(manager.field4,index);token=cleanup.projectGoal(views,4);token.field4=row.field4;
   first=constructNativeSpriteReference(token.field8);links.assign(first,row.field8.fieldc);
   second=constructNativeSpriteReference(token.field18);links.assign(second,row.field18.fieldc);
   token.field0={address:0x5b87c8};token.field28=row.field28;token.field2c=row.field2c;token.field30=row.field30;token.field0={address:0x5b883c};
   const plan=token.field40,tokens=createNativeGoalTokens(manager.field10,world);createNativeInteractionTokens(world).construct(plan);plan.field0={address:0x5b883c};plan.field28=-1;plan.field2c=-1;plan.field30=-1;
   for(const [key,address] of [['fieldc0',0x5b5a3c],['fieldd0',0x5b5a3c],['fielde4',0x5b57ec]]){const ref=plan[key];ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0={address};}
   plan.field0={address:0x5b8824};tokens.initializePlan(plan);
   const planTable=plan.field0;token.field0={address:0x5b8830};token.field38=0;token.field34=0;token.field3c=0;token.field134=0;token.flag138=0;token.field13c=0;tokens.initializePlan(plan,planTable);
   constructed=true;first=null;second=null;token.field38=row.field38;
   const table=manager.field0;
   if(world.invokeNativeGoalSelectionManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeGoalSelectionManagerVirtual',manager,table,0x10,token));
   else if(table?.address===0x5bf1ec)yield* createNativeGoalInsertion(manager.field10,world).addGoalTask(manager,token);
   else yield* resolveNativeTaskResultTask(call('invokeUnknownNativeGoalSelectionManagerVirtual',manager,table,0x10,token));
   constructed=false;cleanup.destroyGoal(token);
   if(world.reportRawMemoryDiagnostic!==undefined){call('reportRawMemoryDiagnostic',0x1000,0x64f65c,index);call('reportRawMemoryDiagnostic',0x1000,0x64f644);}
   finish();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructed)cleanup.destroyGoal(token);else{if(second)links.destroy(second,0);if(first)links.destroy(first,0);}finish();}throw error;}
 }
 const choose=(...args)=>runNativeSynchronousTask(chooseTask(...args));
 return{choose,chooseTask,hostServices:{chooseNativeGoalManagerRequest:choose,chooseNativeGoalManagerRequestTask:chooseTask}};
}
