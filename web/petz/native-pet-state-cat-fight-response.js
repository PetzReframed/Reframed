import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetCatFightHelpers} from './native-pet-cat-fight-helpers.js';
import {createNativePetState62} from './native-pet-state62.js';
import {createNativePetStateWrestling} from './native-pet-state-wrestling.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// State83/table5bde5c, complete4f9c30..4fa2b1.148 native local bytes.
export function createNativePetStateCatFightResponse(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native cat fight response requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native cat fight response requires synchronous ${n}.`);return r;};
 function invoke(a,t,slot,...args){if(world.invokeNativeCatFightResponseVirtual!==undefined)return call('invokeNativeCatFightResponseVirtual',a,t,slot,...args);if(known(t)&&slot===0x384)return createNativePetSocialObjects(world).query(a,...args);if([0x298,0x2a4,0x274,0x34c,0x28].includes(slot))return createNativePetState62(world).invoke(a,t,slot,...args);return createNativePetCatFightHelpers(world).invoke(a,t,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatFightResponseStackBytes',actor,148);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==148)throw Error('Native cat fight response requires shared actor and148 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,links=createNativeReferenceLink(world),vectors=createNativeSocialCandidateQuery(world),refs=createNativePetStartupWorldReferences(world);
  views.pointers.add(4);const vector=views.record(4,12),status=views.record(16,4),rect=views.record(56,16),point=views.record(104,8),velocity=views.record(112,16),sound=views.record(128,20);let vectorActive=false,active=null;
  const v=(slot,...a)=>invoke(actor,s.field0,slot,...a),sample=()=>randomSample(()=>call('nextRandom'))>>2,range=(a,b)=>a+sample()%(b-a+1),choose=(a,b)=>sample()%2===1?b:a,query=(a,slot)=>createNativePetStateWrestling(world).stateQuery(a,slot),next=n=>world.newNativeCatFightResponseState===undefined?createNativePetState(actor,world).newStateTask(n):call('newNativeCatFightResponseState',actor,n);
  const ref=at=>{for(const n of[0,4,8,12])views.pointers.add(at+n);return refs.caseReference(views.record(at,16));};
  function retire(r,inline=false){const following=r.field4;active=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(following!==r){if(inline){following.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}else links.detach(r);}}
  function retireVector(){const count=vector.field4,storage=vector.field0;vectorActive=false;vectors.destroyRows(storage,count);const allocation=vector.field0;if(!nil(allocation)){call('freeNativePetConstruction',allocation);vector.field0=null;}}
  function cast(host,area){if(nil(host))return null;if(world.castNativeCatFightResponseHost!==undefined)return call('castNativeCatFightResponseHost',host,area?'Area':'AlpoSprite');if(area)return castNativeStartupArea(host,world);const memory=nativeRuntimeMemoryFor(host),owner=memory?createNativeActorStorage(memory,memory.owner(host)):actor;return call('castNativeHost',owner,host,'AlpoSprite');}
  function objects(){
   const table=s.field0,target=s.field4b1c,r=invoke(actor,table,0x328,rect,target),own=v(0x28);
   let left=own.field0;const peerLeft=r.field0;if(left>=peerLeft)left=peerLeft;let top=own.field4;const peerTop=r.field4;if(top>=peerTop)top=peerTop;let right=own.field8;const peerRight=r.field8;if(right<=peerRight)right=peerRight;let bottom=own.fieldc;const peerBottom=r.fieldc;if(bottom<=peerBottom)bottom=peerBottom;
   vector.field0=null;vector.field4=0;vector.field8=0;const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native cat fight vector allocation failed.'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;vectorActive=true;
   const count=v(0x384,1,0,vector,1,0);let found=false;
   for(let index=0;index<count&&!found;index++){
    const target=vectors.refAt(vector.field0,index).fieldc;if(nil(target))continue;
    const p=v(0x318,point,target),x=p.field0;if(x<left||x>=right)continue;const y=p.field4;if(y<top||y>=bottom)continue;
    if(low(v(0x350))){
     const host=vectors.refAt(vector.field0,index).fieldc.execution.field3b64,furniture=cast(host,false),reference=ref(72),same=furniture===reference.fieldc;retire(reference);
     if(same&&!low(v(0x34c))){
      const candidate=vectors.refAt(vector.field0,index).fieldc;if(world.moveNativeCatFightResponseObject===undefined)createNativeSceneMembership(world).addToCurrent(world.global66a810,candidate,-1);else call('moveNativeCatFightResponseObject',world.global66a810,candidate,-1);
      const first=range(-20,20),second=range(-20,20),moving=ref(56),owner=moving.fieldc,root=owner.execution.field0;active=moving;invoke(owner,root,0x298,velocity,first,second);retire(moving);
      const sounding=ref(36),soundOwner=sounding.fieldc,soundTable=soundOwner.execution.field0;active=sounding;const id=5+sample()%7;invoke(soundOwner,soundTable,0x2a4,sound,id,0,100,0,0);retire(sounding,true);
     }
    }
    const host=vectors.refAt(vector.field0,index).fieldc.execution.field3b64;if(!nil(cast(host,true))){
     const table=s.field0,target=vectors.refAt(vector.field0,index).fieldc,ball=invoke(actor,table,0xe8,3,0);invoke(actor,table,0x394,target,ball,-1,0,1,0);found=true;
     const attached=vectors.refAt(vector.field0,index).fieldc;invoke(attached,attached.execution.field0,0x274,actor);
    }
   }
   retireVector();
  }
  function* bodyTask(){
   if(low(enter)){
    const table=s.field0;s.flag3ea0=0;s.field4b68=0;invoke(actor,table,0x3ac);const flag=s.flag4b6c,peer=s.field4b1c;
    if(!low(flag)){v(0x84,2,5);v(0xbc);createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,normalizePetzAngle((peer.execution.field31f8+64)|0));v(0xb4,0);const root=s.field0;invoke(actor,root,0x820,choose(32,24));}
    const root=s.field0;s.flag4b6c=1;const action=invoke(actor,root,0x4c4,peer);s.field4b30=action;if(action!==0){v(0x8b8,action);v(0x8b8,97);}
   }
   if(low(exit)){const state=query(actor,0xc);if(state!==82&&state!==84)(yield* resolveNativeTaskResultTask(world.invokeNativeCatFightResponseVirtual!==undefined?call('invokeNativeCatFightResponseVirtual',actor,s.field0,0x4c0,0):createNativePetCatFightHelpers(world).invokeTask(actor,s.field0,0x4c0,0)));return;}
   if(!nil(v(0x100))&&sample()%100<25)v(0x3a0,300,666);
   if(query(s.field4b1c,8)!==82){(yield* resolveNativeTaskResultTask(next(84)));return;}
   const angle=s.field4b1c.execution.field499c;if(angle!==0)createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,normalizePetzAngle((s.field31f8+angle)|0));
   if(low(v(0x4a0,status)))return;
   if(sample()%100<10){v(0xb4,0);const table=s.field0,selection=sample()%3,id=selection===1?56:selection===2?24:55;invoke(actor,table,0x820,id);}
   if(!(status.flag0&1))return;
   if(nil(v(0x100)))objects();
   const action=v(0x4c4,s.field4b1c);s.field4b30=action;
   if(sample()%100<25&&s.field4b30!==0){v(0x84,2,5);v(0xbc);const target=s.field4b1c;invoke(target,target.execution.field0,0x3a0,-1,666);const peer=s.field4b1c,table=s.field0,peerBall=invoke(peer,peer.execution.field0,0xe8,16,0),ball=v(0xe8,20,0);invoke(actor,table,0x394,peer,ball,peerBall,1,0);(yield* resolveNativeTaskResultTask(next(82)));return;}
   const selected=s.field4b30;if(selected!==0){v(0x8b8,selected);if(low(v(0x4a0,status)))return;}s.field4b68=(s.field4b68+1)|0;
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);if(vectorActive)retireVector();heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
