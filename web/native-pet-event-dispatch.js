import {createNativePetCursorInteraction} from './native-pet-cursor-interaction.js';
import {createNativePetTargetRemoval} from './native-pet-target-removal.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetEventInsertion,nativePetEventRow,NATIVE_PET_EVENT_TABLE} from './native-pet-event-insertion.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetGoalTargetPredicate} from './native-pet-goal-target-predicate.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeGoalManagerRequest} from './native-goal-manager-request.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
//Full Pet+7944ffea0..5008f3. Reaction virtuals retain their individual boundaries.
export function createNativePetEventDispatch(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet event dispatch requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet event dispatch requires synchronous ${n}.`);return r;};
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals'),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite'));
 //501460 tests unsigned(eventId-47) before its five specialized reactions.
 // Ordinary pickup/drop/throw events return without touching state or RNG.
 // Events47..51 retain their explicit specialized implementation boundary.
 function cursorReaction(actor,event,priority){if(((event.field4-47)>>>0)>4)return;return call('executeNativePetCursorReaction501460',actor,event,priority);}
 function child(a,t,s,...args){if(world.invokeNativePetEventDispatchVirtual!==undefined)return call('invokeNativePetEventDispatchVirtual',a,t,s,...args);if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);if([0x10,0x26c].includes(s))return createNativeGoalTargetTypes(world).invoke(a,t,s,...args);if(known(t)){if(s===0x7b0)return cursorReaction(a,...args);if(s===0x7ec)return createNativePetCursorInteraction(world).invoke(a,t,s,...args);if(s===0x508)return createNativePetTargetRemoval(world).invoke(a,t,s,...args);if(s===0x6c0)return createNativePetAlertActions(world).invoke(a,t,s,...args);if([0x47c,0x314,0x3a0,0x2b8].includes(s))return createNativePetGoalPause(world).child(a,t,s,...args);if(s===0x330)return createNativePetTargetMotion(world).invoke(a,t,s,...args);if(s===0x410)return createNativeTraitMapping(a,world).map(...args);if(s===0x270)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);if(s===0x84)return createNativeStackReset(a,world).resetStack(...args);if(s===0x760)return createNativePetGoalTargetInfo(world).invoke(a,t,s,...args);if(s===0x798)return createNativePetGoalTargetPredicate(world).invoke(a,t,s,...args);if(s===0x908)return createNativePetStateLocomotion(world).invoke(a,t,s,...args);}return call('invokeUnknownNativePetEventDispatchVirtual',a,t,s,...args);}
 function manager(a,s,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativePetUpdateGoalManagerVirtual!==undefined)return call('invokeNativePetUpdateGoalManagerVirtual',a,m,t,s,...args);if(t?.address===0x5bf1ec){if(s===0x30)return createNativePetTargetRemoval(world).removeGoals(m,...args);if(s===0x28)return createNativeGoalInsertion(a,world).printGoals(m);if(s===0xc)return createNativeGoalManagerQueries(world).invoke(m,t,s,...args);if(s===0x10)return createNativeGoalInsertion(a,world).addGoal(m,...args);if(s===0x3c)return createNativeGoalManagerRequest(world).invoke(a,m,t,s,...args);}return call('invokeUnknownNativePetEventManagerVirtual',a,m,t,s,...args);}
 //57fa20: target sex selects one of the owner's two parent ancestry pointers.
 function parentMatches(actor,target){const ownerInfo=actor.execution.field4b64,targetInfo=target.execution.field4b64,heap=nativeRuntimeMemoryFor(ownerInfo);if(!heap||nativeRuntimeMemoryFor(targetInfo)!==heap)throw Error('Native parent comparison requires shared PetzInfo.');const sex=heap.bytes(targetInfo,0x5bbb0,1)[0],ancestry=heap.readPointer(ownerInfo,0x5bbb4),parent=heap.readPointer(ancestry,sex?0:4);if(nil(parent))return false;const targetAncestry=heap.readPointer(targetInfo,0x5bbb4),raw=heap.registerStackStorage(new Uint8Array(4)),views=createNativeHeapRecordViews(heap,raw),status=views.record(0,4);status.field0=heap.token(target);let result;try{result=call('uuidEqual',heap.bytes(targetAncestry,0x1c,16),heap.bytes(parent,0x1c,16),status);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}heap.releaseStackStorage(raw);return result!==0;}
 function reset(row){if(row.field0?.address!==0x5be0c4)return call('invokeUnknownNativePetEventVirtual',row,row.field0,4);row.field4=-1;const links=createNativeReferenceLink(world);links.assign(row.field8,null);links.assign(row.field18,null);}
 function destroy(a,storage,index){if(world.destroyNativePetEvent!==undefined)return call('destroyNativePetEvent',a,storage,index,0);const row=nativePetEventRow(storage,index);if(row.field0?.address!==NATIVE_PET_EVENT_TABLE.address)return call('invokeUnknownNativePetEventVirtual',row,row.field0,0,0);return createNativePetEventInsertion(world).destroy(row);}
 function handle(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet event dispatch requires shared actor.');const bytes=call('getNativePetEventDispatchStackBytes',0x2b4);if(!(bytes instanceof Uint8Array)||bytes.length!==0x2b4)throw Error('Native pet event dispatch requires actual0x2b4 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),local=views.record(0,0x2b4),s=actor.execution,links=createNativeReferenceLink(world);let goal=null,argsRaw=null,argsActive=[],argumentOwnership=false;
  const v=(slot,...args)=>child(actor,s.field0,slot,...args),peer=(p,slot,...args)=>child(p,p.execution.field0,slot,...args),row=i=>nativePetEventRow(s.field4b48.field0,i),reaction=(slot,i)=>{const storage=s.field4b48.field0,t=s.field0;return child(actor,t,slot,nativePetEventRow(storage,i),100);};
  function addGoal(offset,id,priority,first,second,value28){argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);const r2=av.record(16,16),r1=av.record(0,16);constructNativeSpriteReference(r2);argsActive.push(r2);links.assign(r2,second);const firstTarget=typeof first==='function'?first():first;constructNativeSpriteReference(r1);argsActive.push(r1);links.assign(r1,firstTarget);const pending=createNativePetGoalNotification(world).projectGoal(views,offset-16);argumentOwnership=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(pending,id,priority,r1,r2,value28,-1,-1);argumentOwnership=false;argsActive=[];goal=pending;heap.releaseStackStorage(argsRaw);argsRaw=null;manager(actor,0x10,goal);createNativePetGoalNotification(world).destroyGoal(goal);goal=null;}
  function body(){local.flag7=s.flag4b54;const reverse=s.field4b4c;
   for(let i=reverse-1;i>=0;i--){local.fieldc=i*40;local.field8=i+1;let current=row(i);if(current.field4===12){const target=current.field8.fieldc,t=s.field0,address=heap.token(current),id=(address&0xffff0000)|(target.execution.field3694&65535);child(actor,t,0x508,target,id);const count=s.field4b4c;for(let j=count-1;j>=0;j--){const item=row(j);if(item.field4>-1&&(item.field8.fieldc===target||item.field18.fieldc===target))reset(item);}local.flag7=1;}current=row(i);if(current.field4>-1&&(nil(current.field8.fieldc)||nil(current.field18.fieldc))){reset(current);local.flag7=1;}local.fieldc=(i-1)*40;local.field8=i;}
   for(let i=0;i<s.field4b4c;i++){local.field10=i;const current=row(i),id=current.field4;local.field0=id;if(id<=-1)continue;const first=current.field8.fieldc,second=current.field18.fieldc;local.field8=second;local.flagc=Number(peer(first,0x18c,0)===4||peer(first,0x18c,0)===5);
    if(id===20&&(manager(actor,0xc).field4===68||manager(actor,0xc).field4===51))v(0x84,0,5);
    if(!nil(s.field3ee4)||s.flag3e0c)continue;
    if((id===3||id===5)&&manager(actor,0xc).field4===102&&manager(actor,0xc).field14===first&&s.field3e2c!==-1){v(0x3a0,-1,666);if(v(0x314,first)<((s.field3e04<<1)|0))v(0x89c,1);}
    if(low(v(0x47c))){if(id===20&&peer(first,0x18c,2)===18&&low(v(0x330,first))){addGoal(0x184,98,99,first,second,-1);continue;}
     if(id===19&&!nil(second)&&second!==empty()&&second!==cursor()&&low(peer(second,0x10))){const pet=known(second.execution.field0)?second:call('castNativePetEventTargetToPet',second);if(!low(world.petEventPairTest57fa20===undefined?parentMatches(actor,pet):call('petEventPairTest57fa20',actor,pet)))peer(second,0x908);}}
    if(s.flag3ea1)continue;
    let bias=peer(first,0x18c,17);if(bias!==0){if(bias===-1)bias=0;if(id===17&&low(peer(first,0x268)))bias=50;}
    if(peer(first,0x18c,18)===100)reaction(0x7b4,i);if(peer(first,0x18c,16)===100)reaction(0x7c4,i);if(bias!==0)reaction(0x7a0,i);
    if(id===9)reaction(0x7c0,i);else if(id===10)reaction(0x7b8,i);else if(id===23)reaction(0x7c8,i);
    if(peer(first,0x18c,30)>=90)reaction(0x7cc,i);if(id===15||id===16)reaction(0x7ac,i);
    if(peer(first,0x18c,2)===37||(v(0x18c,1)===0&&peer(first,0x18c,2)===36))reaction(0x7dc,i);
    if(id===56)reaction(0x7bc,i);else if((id===2||id===3)&&row(i).field18.fieldc===actor)continue;
    if(!nil(v(0x908))&&v(0x908).flag17)continue;if(low(v(0x47c)))continue;
    if(id===48)reaction(0x7a8,i);else if(id===1){if(!low(v(0x26c,first))){const table=s.field0,chance=child(actor,table,0x410,2,75,50);if(low(child(actor,table,0x2b8,chance))||(!nil(shell())&&shell().flag2b)){manager(actor,0x30,first,0);v(0x2dc,-1);manager(actor,0x28);continue;}}}
    else if(id===6){s.field3ed0=(s.field3ed0+5)|0;if(s.field3ed0<6&&v(0x314,first)>s.field3e04)continue;s.field3ed0=0;}
    else if(id===13&&s.flag3ea0&&!nil(first))v(0x6c0,first);
    let secondWorking=second;
    if((nil(shell())||!shell().flag2b)&&!nil(shell().field30)){
     let familiar=low(v(0x26c,second));if(familiar&&!((id>=24&&id<=37)||(id>=38&&id<=42))){if(!low(peer(second,0x47c))||low(v(0x2b8,25))){const out=views.record(0x24,16);v(0x760,second,out,1);if((!out.flag4&&second!==actor)||id===22){addGoal(0x44,33,98,empty,second,360);continue;}}}
     if(peer(first,0x18c,0)===6||low(v(0x270,first))){if(low(v(0x798,first)))local.flagc=1;else{const out=views.record(0x14,16);v(0x760,first,out,1);if((!out.flag4&&first!==actor)||id===22){reaction(0x7d8,i);continue;}}}
    }
    if(secondWorking===cursor())reaction(0x7b0,i);if(low(v(0x26c,secondWorking)))reaction(0x7d0,i);if(low(v(0x798,first)))reaction(0x7d4,i);if(id===52)reaction(0x7a4,i);if(secondWorking===cursor()&&id!==19&&id!==8)v(0x7ec);manager(actor,0x3c,0,id,first,secondWorking,local.fieldc);
   }
   if(local.flag7)manager(actor,0x28);const count=s.field4b4c,storage=s.field4b48.field0;for(let i=0;i<count;i++)destroy(actor,storage,i);s.field4b4c=0;s.flag4b54=0;
  }
  try{body();}catch(e){if(Number.isInteger(e?.nativeCode)){if(goal)createNativePetGoalNotification(world).destroyGoal(goal);if(argsRaw){if(!argumentOwnership)for(let i=argsActive.length-1;i>=0;i--)links.destroy(argsActive[i],0);heap.releaseStackStorage(argsRaw);}heap.releaseStackStorage(raw);}throw e;}heap.releaseStackStorage(raw);
 }
 return{handle,child,destroy,reset,parentMatches};
}
