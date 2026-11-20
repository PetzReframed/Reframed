import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan31 givingGifts:55b040..55b7c0, phase tables55b7c0/55b824.
// The24 local bytes and reused incoming actor/plan-ID word stay aliased.
// Persistent SpriteRef vectors belong to the pets, never this stack frame.
export function createNativePlanGivingGifts(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native giving-gifts plan requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native giving-gifts plan requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanPickUpSprite(world),vectors=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world);
 function owner(a,t,slot,...args){if(world.invokeNativeGivingGiftsOwnerVirtual!==undefined)return call('invokeNativeGivingGiftsOwnerVirtual',a,t,slot,...args);if(known(t)){if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0xf8||slot===0x330)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);}return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeGivingGiftsOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeGivingGiftsOwnerVirtual',a,t,slot,...args));if(known(t)){if(slot===0x384)return yield* resolveNativeTaskResultTask(createNativePetSocialObjects(world).query(a,...args));if(slot===0x374)return yield* resolveNativeTaskResultTask(createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args));if(slot===0xf8||slot===0x330)return yield* resolveNativeTaskResultTask(createNativePetCaseZSort(world).invoke(a,t,slot,...args));}return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* managerTask(a,m,t,slot,...args){if(world.invokeNativeGivingGiftsManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeGivingGiftsManagerVirtual',a,m,t,slot,...args));if(slot===0x34)return yield* resolveNativeTaskResultTask(createNativePetAreaExit(world).invoke(a,m,t,slot,...args));return yield* resolveNativeTaskResultTask(base.managerVirtualTask(a,m,t,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGivingGiftsPlanStackBytes',28);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==28)throw Error('Native giving-gifts plan requires shared actor and28 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),saved=views.record(24,4),s=actor.execution,state=plan.field34; saved.field0=plan.field4;
  const point=at=>views.record(at,8),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50;return managerTask(actor,receiver,receiver.field0,slot,...args);},jump=phase=>m(0x68,plan,phase),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
  function append(vector){const needed=(vector.field4+1)|0;if(needed>vector.field8)vectors.reserve(vector,Math.max(1,(vector.field8*2)|0,needed));const count=vector.field4,storage=vector.field0,next=(count+1)|0;vector.field4=next;vectors.constructRows(storage,next-1,1);links.assign(vectors.refAt(storage,next-1),plan.field14);}
  function* choose(){
   if(v(0x384,0,0,s.field48e0,1,0)<=0){(yield* resolveNativeTaskResultTask(jump(72)));return;}
   let chosen=null,found=false,offset=0;const initial=s.field48e0.field4;saved.field0=0;if(initial<=0){(yield* resolveNativeTaskResultTask(jump(72)));return;}
   for(;;){if(found)break;const data=s.field48e0.field0,target=heap.readPointer(data,offset+12);if(nil(target)){(yield* resolveNativeTaskResultTask(jump(72)));return;}const count=s.field48ec.field4;chosen=target;found=true;if(count>0){const visited=s.field48ec.field0;for(let i=0;i<count;i++)if(chosen===heap.readPointer(visited,i*16+12))found=false;}
    const index=(saved.field0+1)|0,limit=s.field48e0.field4;offset=(offset+16)|0;saved.field0=index;if(index>=limit)break;
   }
   if(!found||nil(chosen)){(yield* resolveNativeTaskResultTask(jump(72)));return;}links.assign(plan.field8,chosen);const out=v(0x318,point(16),actor);plan.field70=out.field0;plan.field74=out.field4;(yield* resolveNativeTaskResultTask(jump(8)));
  }
  function* requestTask(action){const peer=plan.field24,target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,action,0,target,peer,1));}
  function* finish(){
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1){if(low(v(0x358,plan.field24))||low(v(0x330,plan.field24))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}const peer=plan.field24;if(low(peer.execution.flag3e0c)){(yield* resolveNativeTaskResultTask(m(0x58)));return;}
    if(plan.field38>=4){const peerManager=peer.execution.field3d50,current=manager(actor,peerManager,peerManager.field0,0xc);if(current.field44!==plan.field4){(yield* resolveNativeTaskResultTask(m(0x58)));return;}}
    const phase=plan.field38;if(phase>=8&&phase<40&&(low(v(0x358,plan.field14))||low(v(0x330,plan.field14)))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}
   }
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  function* body(){
   if(state===0){plan.field34=1;const count=s.field48ec.field4,storage=s.field48ec.field0;vectors.destroyRows(storage,count);s.field48ec.field4=0;plan.field58=0;plan.field54=v(0x374,actor);v(0x3a0,-1,666);
    if(plan.field28===0){const peer=plan.field24,table=peer.execution.field0,ball=owner(peer,table,0xe8,10);owner(peer,table,0xf8,point(0),ball);const y=point(0).field4,helper=s.field4aec,x=point(0).field0;owner(helper,helper.execution.field0,0x38,point(16),x,y);const ownTable=s.field0,ownBall=owner(actor,ownTable,0xe8,10);owner(actor,ownTable,0xf8,point(8),ownBall);const other=plan.field24.execution.field4aec,otherY=point(8).field4,otherX=point(8).field0;owner(other,other.execution.field0,0x38,point(16),otherX,otherY);(yield* resolveNativeTaskResultTask(jump(40)));return;}
   }
   switch(plan.field38){
    case 0:(yield* vTask(0x720,plan.field24,1,0));break;
    case 4:yield* choose();return;
    case 8:{v(0x740);const width=s.field3e04;s.flag3d70=1;s.field3d5c=((width-(width>>31))|0)>>1;(yield* vTask(0x6b8,plan.field14));break;}
    case 10:if(!low(v(0x398))){(yield* resolveNativeTaskResultTask(jump(56)));return;}break;
    case 12:v(0x744);(yield* vTask(0x6e8,plan.field14));break;
    case 15:case 59:(yield* resolveNativeTaskResultTask(jump(8)));return;
    case 16:v(0x748);{const table=s.field0;(yield* ownerTask(actor,table,0x6d0,plan.field14,90,0,0));}break;
    case 20:v(0x740);{const table=s.field0;s.field3d68=32;s.flag3d71=0;(yield* ownerTask(actor,table,0x6b8,s.field4aec));}break;
    case 24:{v(0x744);const ball=v(0xe8,10),table=s.field0;s.field3cb0=ball;s.field3c78=ball;s.field3c80=plan.field54;s.field3c70=20;(yield* ownerTask(actor,table,0x654,s.field4aec,-1));break;}
    case 27:case 62:(yield* resolveNativeTaskResultTask(jump(20)));return;
    case 28:(yield* vTask(0x678,78,0));break;
    case 32:append(s.field48ec);append(plan.field24.execution.field48ec);plan.field58=(plan.field58+1)|0;(yield* requestTask(507));break;
    case 34:case 42:(yield* resolveNativeTaskResultTask(jump(40)));return;
    case 40:(yield* vTask(0x720,plan.field24,1,0));break;
    case 41:{const peerManager=plan.field24.execution.field3d50,current=manager(actor,peerManager,peerManager.field0,0xc),phase=current.field78;if(phase>=20&&phase<40){v(0x84,0,5);(yield* resolveNativeTaskResultTask(jump(44)));return;}break;}
    case 44:(yield* requestTask(505));break;
    case 48:(yield* vTask(0x720,plan.field24,27,0));break;
    case 49:{const peerManager=plan.field24.execution.field3d50,current=manager(actor,peerManager,peerManager.field0,0xc);if(current.field78>=32){v(0x84,0,5);(yield* resolveNativeTaskResultTask(jump(52)));return;}break;}
    case 50:(yield* resolveNativeTaskResultTask(jump(48)));return;
    case 52:(yield* requestTask(504));break;
    case 54:if((randomSample(()=>call('nextRandom'))>>2)%100<50){(yield* resolveNativeTaskResultTask(m(0x34,0,0)));const index=plan.field58,storage=s.field48ec.field0,table=s.field0,target=heap.readPointer(storage,Math.imul(index,16)+12),other=empty();owner(actor,table,0x790,21,target,other);(yield* resolveNativeTaskResultTask(jump(72)));return;}plan.field58=(plan.field58+1)|0;(yield* resolveNativeTaskResultTask(jump(4)));return;
    case 56:plan.field4c=0;v(0x744);{const table=s.field0;s.field3c6c=74;(yield* ownerTask(actor,table,0x654,plan.field14,-1));}break;
    case 60:v(0x748);{const flag=plan.field28,table=s.field0;s.field3cbc=flag;(yield* ownerTask(actor,table,0x6d0,plan.field14,76,0,0));}break;
    case 72:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
   }
   yield* finish();
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
