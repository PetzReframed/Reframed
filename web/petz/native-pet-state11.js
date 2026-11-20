import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetState11Actions} from './native-pet-state11-actions.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {randomSample} from './goal-selection.js';
// State11/table5be188, complete50a6e0..50ad07. Original automatic frame178.
export function createNativePetState11(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native state11 requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native state11 requires synchronous ${n}.`);return r;};
 function child(a,t,slot,...args){if(world.invokeNativeState11Virtual!==undefined)return call('invokeNativeState11Virtual',a,t,slot,...args);if(known(t)){if(slot===0x4e4||slot===0x4ec)return createNativePetState11Actions(world).invoke(a,t,slot,...args);if(slot===0x420)return createNativeScriptSpriteSelection(world).invoke(a,t,slot,...args);if(slot===0x488)return createNativePetTrickSelection(a,world).youngAge();}return createNativePetStateLocomotion(world).invoke(a,t,slot,...args);}
 function manager(actor,slot,...args){const m=actor.execution.field3d50;if(world.invokeNativeState11ManagerVirtual!==undefined)return call('invokeNativeState11ManagerVirtual',m,m.field0,slot,...args);if(m.field0?.address===0x5bf1ec){if(slot===0xc)return m.field14[0];if(slot===0x10)return createNativeGoalInsertion(actor,world).addGoal(m,...args);}return call('invokeUnknownNativeState11ManagerVirtual',m,m.field0,slot,...args);}
 function* managerTask(actor,slot,...args){const m=actor.execution.field3d50;if(world.invokeNativeState11ManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeState11ManagerVirtual',m,m.field0,slot,...args));if(m.field0?.address===0x5bf1ec&&slot===0x10)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeState11ManagerVirtual',m,m.field0,slot,...args));}
 function edge(shell,offset){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return typeof shell.field2ac==='object'?shell.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]:shell['field'+offset.toString(16)];}
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native state11 requires shared actor.');
  const bytes=call('getNativeState11StackBytes',0x178);if(!(bytes instanceof Uint8Array)||bytes.length!==0x178)throw Error('Native state11 requires376 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,links=createNativeReferenceLink(world),frames=createNativeWorldFrameOutput(world),active=[];
  const push=fn=>{const owner={fn,live:true};active.push(owner);return owner;},retire=o=>{o.live=false;o.fn();};
  const v=(slot,...args)=>child(actor,s.field0,slot,...args),m=(slot,...args)=>manager(actor,slot,...args),shell=()=>call('getShlGlobals');
  const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  const alloc=()=>{const p=call('allocateNativePetConstruction',1);if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native state11 allocation failure'),{nativeCode:e.code});};
  function referenceRows(vector){const storage=vector.field0,count=vector.field4,rv=createNativeHeapRecordViews(heap,storage);for(let i=0;i<count;i++){for(const offset of[0,4,8,12])rv.pointers.add(i*16+offset);links.destroy(heap.resolvePointer(heap.token(rv.record(i*16,16))),0);}free(vector.field0);vector.field0=null;}
  function vector(offset,refs){views.pointers.add(offset);const result=views.record(offset,12);result.field0=null;result.field4=0;result.field8=0;result.field0=alloc();return{value:result,owner:push(()=>{if(refs)referenceRows(result);else{free(result.field0);result.field0=null;}})};}
  function* addGoal(){
   const cleanup=createNativePetGoalNotification(world),token=cleanup.projectGoal(views,0x38),flag=Number(v(0x72c,actor,0)<40),empty=('global66acf8'in world)?world.global66acf8:call('getNativeNullSprite');
   const argBytes=call('getNativeState11StackBytes',32);if(!(argBytes instanceof Uint8Array)||argBytes.length!==32)throw Error('Native state11 requires32 argument bytes.');const argumentRaw=heap.registerStackStorage(argBytes),av=createNativeHeapRecordViews(heap,argumentRaw);for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
   let first=null,second=null;try{second=constructNativeSpriteReference(av.record(16,16));links.assign(second,empty);first=constructNativeSpriteReference(av.record(0,16));links.assign(first,s.field3f08.fieldc);const a=first,b=second;first=null;second=null;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,86,98,a,b,flag,0,1);heap.releaseStackStorage(argumentRaw);}catch(e){if(Number.isInteger(e?.nativeCode)){if(first)links.destroy(first,0);if(second)links.destroy(second,0);heap.releaseStackStorage(argumentRaw);}throw e;}
   const owner=push(()=>cleanup.destroyGoal(token));yield* managerTask(actor,0x10,token);retire(owner);links.assign(s.field3f08,null);v(0x4ec,views.record(0x10,4).field0);
  }
  function* body(){
   const idle=Number(!s.field3d50.flag20);views.record(0x10,4).flag0=idle;
   if(low(enter)){
    links.assign(s.field3f18,null);s.flag4b6c=0;const candidates=vector(0x14,false);
    for(const offset of[0x28,0x2c,0x30])views.pointers.add(offset);const filter=views.record(0x28,16);frames.constructPredicate(filter,0);filter.field0=NATIVE_PET_SCENE_PREDICATE;filter.fieldc=0;const predicateOwner=push(()=>frames.destroyPredicate(filter));
    if(world.queryNativeState11Candidates===undefined)createNativeSceneCandidateQuery(world).query(world.global66a820,candidates.value,filter,0);else call('queryNativeState11Candidates',world.global66a820,candidates.value,filter,0);
    retire(predicateOwner);
    for(let i=0;i<candidates.value.field4&&nil(s.field3f24);i++){const target=heap.readPointer(candidates.value.field0,i*4);if(target!==actor&&target!==s.field3ef4&&low(v(0x4e4,target)))links.assign(s.field3f18,heap.readPointer(candidates.value.field0,i*4));}
    const peers=vector(0,true),count=Number(v(0x420,peers.value,-1))&255;
    for(let i=0;i<count&&nil(s.field3f24);i++){const target=heap.readPointer(peers.value.field0,i*16+12);if(target!==actor&&target!==s.field3ef4&&low(v(0x4e4,target)))links.assign(s.field3f18,heap.readPointer(peers.value.field0,i*16+12));}
    if(!nil(s.field3f24)){v(0xdc,1,s.field3f24,0,2500,0);const action=v(0x8b4,9);if(world.pushNativeState11Transition!==undefined)call('pushNativeState11Transition',actor,action);else createNativeActionTransitions(actor,world).pushTransitionToAction(action);}
    else if(views.record(0x10,4).flag0){
     if(!nil(s.field3f14)&&m(0xc).field38<=98){yield* addGoal();retire(peers.owner);retire(candidates.owner);return;}
     links.assign(s.field3f08,null);s.flag3ea0=1;for(const offset of[0x28,0x2c,0x30])views.pointers.delete(offset);const point=views.record(0x28,16);v(0x318,point,actor);
     const first=shell(),second=shell(),left=edge(first,0x2ac),right=edge(first,0x2b4),x=point.field0,otherLeft=edge(second,0x2ac),mid=(Math.trunc(((right-left)|0)/2)+otherLeft)|0,leftSide=x<mid,angle=v(0x374,actor),random=world.nextRandom;
     const percent=()=>{if(typeof random!=='function')throw Error('Native state11 requires captured RNG.');return(randomSample(()=>random.call(world))>>2)%100;};
     if((angle < -96||angle>96)&&percent()<75){const trait=nativePetzInfoTraits(s.field4b64.field9b0.field0)[0],table=trait.field0,age=table?.address===0x5a95bc?trait.field4:call('invokeNativeState11TraitVirtual',trait,table,0xc);v(0x8b8,(age>=50?64:66)+Number(leftSide));v(0x8b8,68);}
     else if(percent()<75&&!nil(shell().field30))v(0x8b8,479);
    }
    retire(peers.owner);retire(candidates.owner);
   }
   if(low(exit)){if(nil(s.field3f24))v(0x600);return;}
   const result=views.record(0x24,4);if(low(v(0x4a0,result)))return;
   if((result.field0&1)&&!nil(s.field3f24)){
    if(low(v(0x4e4,s.field3f24))){const table=s.field0,young=low(child(actor,table,0x488));child(actor,table,0x8b8,young?19:20);if(low(v(0x4a0,result)))return;}
    else links.assign(s.field3f18,null);
   }
   if(nil(s.field3f24)&&!s.flag4b6c){const idle=views.record(0x10,4).field0,table=s.field0;s.flag4b6c=1;child(actor,table,0x4ec,idle);}
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){for(let i=active.length-1;i>=0;i--)if(active[i].live){active[i].live=false;active[i].fn();}heap.releaseStackStorage(raw);}throw error;}
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child};
}
