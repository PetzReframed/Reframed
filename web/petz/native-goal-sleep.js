import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal86 sleep/table5be894,54b2f0..54b933; four-way table54b934.
//380 locals: flag3,EHmask4,refs8/24/40,cleanup address56,GoalToken60.
export function createNativeGoalSleep(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sleep goal requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sleep goal requires synchronous ${n}.`);return r;},children=createNativeGoalChaseFilter(world),managers=createNativePlanCatMoment(world);
 function child(a,t,slot,...args){if(world.invokeNativeSleepGoalVirtual!==undefined)return call('invokeNativeSleepGoalVirtual',a,t,slot,...args);if(known(t)){if(slot===0x270)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);if(slot===0x414)return createNativeTraitMapping(a,world).value(args[1],args[0]);if(slot===0x410)return createNativeTraitMapping(a,world).map(...args);if(slot===0x3a0)return createNativePetGoalPause(world).child(a,t,slot,...args);if(slot===0x138){const info=a.execution.field4b64,h=nativeRuntimeMemoryFor(info);return h?h.bytes(info,0x5bbb2,1)[0]:info.flag5bbb2;}}return children.child(a,t,slot,...args);}
 function manager(a,m,t,slot,...args){if(world.invokeNativeSleepGoalManagerVirtual!==undefined)return call('invokeNativeSleepGoalManagerVirtual',a,m,t,slot,...args);if(slot===0x10&&t?.address===0x5bf1ec)return createNativeGoalInsertion(a,world).addGoal(m,...args);return managers.managerVirtual(a,m,t,slot,...args);}
 function* managerTask(a,m,t,slot,...args){if(world.invokeNativeSleepGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSleepGoalManagerVirtual',a,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* resolveNativeTaskResultTask(createNativeGoalInsertion(a,world).addGoalTask(m,...args));return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(a,m,t,slot,...args));}
 function* executeTask(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSleepGoalStackBytes',380);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==380)throw Error('Native sleep goal requires shared actor and380 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),flags=views.record(0,8),s=actor.execution,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);flags.field4=0;let eh=-1,argsRaw=null,args=[],argumentOwned=false,tempGoal=null;
  const v=(slot,...args)=>child(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50;return manager(actor,r,r.field0,slot,...args);},mTask=function*(slot,...args){const r=s.field3d50;return yield* resolveNativeTaskResultTask(managerTask(actor,r,r.field0,slot,...args));},empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),sample=()=>randomSample(()=>call('nextRandom'))>>2;
  function ref(offset){for(let n=0;n<16;n+=4)views.pointers.add(offset+n);return views.record(offset,16);}
  function construct(offset,target,state){const r=ref(offset);r.field8=r;r.field4=r;eh=state;r.fieldc=null;r.field0={address:0x5b57ec};links.assign(r,target);return r;}
  function retire(r,detach=false){const next=r.field4;r.field0={address:0x5a76ac};if(next!==r){if(detach)links.detach(r);else{next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}}
  function lookup(id,capturedCount=world.global66a860){let count=capturedCount,embedded=false,registry;if(count===undefined){registry=world.global66a85c;if(registry&&Number.isInteger(registry.field4)){count=registry.field4;embedded=true;}}if(!Number.isInteger(count))throw Error('Native sleep goal requires registry count.');if(count<=0)return null;const storage=embedded?registry.field0:world.global66a85c,rows=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage;for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===(id&65535)){const live=embedded?world.global66a85c.field0:world.global66a85c;return(nativeRuntimeMemoryFor(live)?.pointerWords(live)??live)[i];}return null;}
  function assignSecond(target){const old=goal.field64,r=goal.field40.field18;if(target===old)return;if(r.field4!==r)links.detach(r);r.fieldc=target;if(!nil(target)){const base=target.field130,table=r.field0,offset=(base.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(r,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',r,table,target,offset);}}
  function cleanupAddress(){const pointer=heap.readPointer(raw,56),base=heap.owner(pointer),offset=heap.bytes(pointer).byteOffset-base.byteOffset+0x70;if(base===raw)return ref(offset);const projection=createNativeHeapRecordViews(heap,base);for(let n=0;n<16;n+=4)projection.pointers.add(offset+n);const r=projection.record(offset,16),canonical=heap.resolvePointer(heap.token(r));return canonical?.backing?canonical:r;}
  function interaction(t){t.field0={address:0x5b87c8};retire(t.field18);retire(t.field8);}
  function goalException(t){t.field0={address:0x5b8830};const p=t.field40;p.field0={address:0x5b8824};p.fielde4.field0={address:0x5b57ec};retire(p.fielde4);retire(p.fieldd0,true);p.fieldc0.field0={address:0x5b5a3c};retire(p.fieldc0);p.field0={address:0x5b87c8};p.field18.field0={address:0x5b57ec};retire(p.field18);p.field8.field0={address:0x5b57ec};retire(p.field8);interaction(t);}
  function* sleepwalk(){
   const secondTarget=empty();argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let n=0;n<32;n+=4)av.pointers.add(n);const argument=(offset,target)=>{const r=av.record(offset,16);r.field8=r;r.field4=r;try{r.fieldc=null;r.field0={address:0x5b57ec};if(!nil(target)){r.fieldc=target;const base=target.field130,adjusted=(base.field4+0x130)|0;links.link(r,call('resolveReferenceLinkHead',target,adjusted));}}catch(e){if(Number.isInteger(e?.nativeCode))retire(r);throw e;}args.push(r);return r;};views.pointers.add(4);heap.writePointer(raw,4,av.record(16,16));const second=argument(16,secondTarget);eh=5;
   const firstTarget=empty();views.pointers.add(56);heap.writePointer(raw,56,av.record(0,16));const first=argument(0,firstTarget);const priority=goal.field38,token=notifications.projectGoal(views,60);eh=-1;argumentOwned=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,88,priority,first,second,-1,-1,-1);argumentOwned=false;args=[];heap.releaseStackStorage(argsRaw);argsRaw=null;tempGoal=token;eh=6;(yield* mTask(0x10,token));
   token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};views.pointers.add(56);heap.writePointer(raw,56,views.record(204,4));eh=7;p.fielde4.field0={address:0x5b57ec};retire(p.fielde4);retire(p.fieldd0);eh=-1;retire(p.fieldc0);p.field0={address:0x5b883c};interaction(p);token.field0={address:0x5b87c8};token.field18.field0={address:0x5b57ec};retire(token.field18);retire(token.field8);tempGoal=null;
  }
  function* reenter(){(yield* mTask(0xc)).field34=0;(yield* mTask(0x14));}
  function* body(){
   const status=goal.field34;goal.flag139=0;if(status===4){goal.field34=5;return;}if(status===3){
    const phase=goal.field3c;if(phase===0){goal.field3c=1;(yield* reenter());return;}if(phase===1){const dog=v(0x18c,1)===1,roll=sample();if(roll%100<(dog?60:90))goal.field3c=2;(yield* reenter());return;}if(phase===3){goal.field34=5;return;}
    const trait=v(0x414,actor,1),rng=world.nextRandom;if(typeof rng!=='function')throw Error('Native sleep goal requires nextRandom.');const roll=()=>randomSample(()=>rng.call(world))>>2;
    if(trait>=70&&roll()%100<30&&v(0x18c,1)===1){(yield* sleepwalk());return;}
    const physiology=v(0x72c,actor,0),mode=goal.field28,threshold=mode===1?v(0x410,0,90,50):v(0x410,0,75,40);if(physiology<threshold&&roll()%100<50||physiology>90)goal.field3c=3;(yield* reenter());return;
   }
   if(status!==0)return;
   goal.flag138=1;const table=s.field0,holder=child(actor,table,0x340,actor);if(low(child(actor,table,0x270,holder)))v(0x3a0,-1,666);
   flags.flag3=0;const initial=construct(8,empty(),0),current=initial.fieldc,target=goal.field14;eh=-1;let attached=false;
   if(target!==current){const host=target.execution.field3b64;if(!nil(host)){const area=world.castNativeSleepGoalArea===undefined?castNativePetUpdateAttachment(actor,host,world):call('castNativeSleepGoalArea',host,0,0x63bf30,0x643c98,0);if(!nil(area))attached=goal.field3c<3;}}
   retire(initial,true);
   if(attached){goal.field44=80;flags.flag3=1;goal.field3c=2;}else{const mode=goal.field2c;goal.field44=53;goal.field6c=0;goal.field70=0;if(mode===1&&goal.field3c===1)goal.field3c=2;if((s.field4900&65535)===65535&&!low(v(0x138))&&goal.field3c<1)goal.field3c=1;}
   switch(goal.field3c){
    case 0:{goal.field44=34;const primary=goal.field14;links.assign(goal.field40.field8,primary);const dependent=s.field4900&65535;let selected;if(dependent!==65535){selected=construct(40,lookup(dependent),1);flags.field4=1;eh=2;}else{const count=world.global66a860,id=s.field4902&65535;selected=construct(24,lookup(id,count),3);flags.field4=2;eh=4;}assignSecond(selected.fieldc);
     if(flags.field4&2){const mask=flags.field4,next=ref(24).field4;flags.field4=mask&~2;const r=ref(24);r.field0={address:0x5a76ac};if(next!==r)links.detach(r);}if(flags.field4&1)retire(ref(40),true);goal.field68=1;const size=s.field3e04;goal.field70=1;goal.field6c=Math.trunc(size/2)|0;return;}
    case 1:goal.field68=442;return;
    case 2:{const attached=flags.flag3!==0,mode=goal.field28,param=goal.field30;goal.field70=param;goal.field68=(attached?449:448)+(mode===1?0:-3);return;}
    case 3:goal.field68=455;return;
   }
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(eh===0)retire(ref(8));else if(eh===1)retire(ref(40));else if(eh===2){if(flags.field4&1)retire(ref(40));}else if(eh===3){retire(ref(24));if(flags.field4&1)retire(ref(40));}else if(eh===4){if(flags.field4&2)retire(ref(24));if(flags.field4&1)retire(ref(40));}else if(eh===5)retire(heap.readPointer(raw,4));else if(eh===6)goalException(tempGoal);else if(eh===7)retire(cleanupAddress());if(argsRaw)heap.releaseStackStorage(argsRaw);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child};
}
