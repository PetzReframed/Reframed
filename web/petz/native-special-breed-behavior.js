import {nativeSpecialBreedBehavior} from './native-special-breed-initialization.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {getNativeBreedVtableEvidence,isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_BREED_GENOME_EVIDENCE} from './native-breed-genome.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePlanRunAround} from './native-plan-run-around.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetState62} from './native-pet-state62.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeCursorMove} from './native-cursor-move.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// The Bunny and Pig breed modules' own goal, plan and state bodies, registered by
// their breed initialization (native-special-breed-initialization.js). Tables are
// {module, rva} identities; slot 0 (teardown) and slot 8 (clone) live with the
// registration. Goal +4 Execute, +c Filter (nine arguments: owner, context,
// priority, priority out, first and second targets, +28, +2c, +30); plan and
// state +4 Execute.
// Bunny.cat goal 5554 (class 0x4e94): Filter 10001c30 is `xor eax,eax; ret 0x24`,
// so the goal is never chosen; its Execute 10001c40 and plan 5544's 10001d30 are
// unreachable from the registry.
// Pig.dog (byte evidence in tests/petz/test_native_special_breed_behavior.py):
//  goal 8e08 GoalRooting          Filter 10003d30, Execute 10004080 -> plan 8dbc
//  goal 8df4 GoalNaughtyMakeAMess Filter 10002c40, Execute 10002ed0 -> EXE plan 58
//  goal 8de0 GoalPigRollOnGround  Filter 10002fa0, Execute 10003240 -> plan 8dac
//  goal 8dcc GoalPigPushWithNose  Filter 10003590, Execute 10003a70 -> EXE plan 69
//  plan 8dbc PlanRooting 10004260 (helper 10004780), plan 8dac PlanPigRollOnGround
//  10003300 (Region copy 100059c0/10005a70), state 8d9c StatePigSwatting 100049c0.
// Each Pig filter first rejects non-pigs exactly as the module does (IsDog,
// IsCat, then the PigSprite RTTI cast), so cats and dogs are never touched.
export function createNativeSpecialBreedBehavior(world){
 const fail=detail=>{throw Error(`Native special breed behavior requires ${detail}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const row=(descriptor,kind)=>{const found=nativeSpecialBreedBehavior(descriptor?.field0);if(!found||found.kind!==kind)fail(`a canonical Bunny or Pig ${kind} table`);return found;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const pet=owner=>known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x1000c850,0x1000c870,1); //__RTDynamicCast CharacterSprite->PetSprite
 const isPig=a=>getNativeBreedVtableEvidence(a?.execution?.field0)?.name==='Pig.dog'; //__RTDynamicCast PetSprite->PigSprite
 // Pet +14 IsCat / +18 IsDog: the module bodies of each breed (Pig/Bunny answer false).
 function species(a,slot){const t=a.execution.field0,evidence=getNativeBreedVtableEvidence(t),breed=evidence&&NATIVE_BREED_GENOME_EVIDENCE.find(r=>r.name===evidence.name);if(breed)return slot===0x14?breed.cat:breed.dog;if(t?.address===0x5b88c0)return Number(slot===0x14);if(t?.address===0x5b92d8)return Number(slot===0x18);return 0;}
 const child=createNativeGoalGiftFilter(world).child,fv=(a,slot,...args)=>slot===0x14||slot===0x18?species(a,slot):child(a,a.execution.field0,slot,...args);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?createNativePetStartupWorldReferences(world).cursor():call('getNativeCursorSprite4ba5a0');
 const shell=()=>call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>((draw()%((hi-lo+1)|0))+lo)|0; //CRT rand, rand2 490bc0
 const links=createNativeReferenceLink(world);
 // Owner, manager and Area virtuals reach the recovered EXE bodies.
 const base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,slot,...args){const t=a.execution.field0;if(world.invokeNativeSpecialBreedOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSpecialBreedOwnerVirtual',a,t,slot,...args));if(known(t)){if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);
  // Pig's own +3b8 100048c0 aim body (42, 42, 0, 0) (native-breed-friendly-expression.js), and the imported EXE
  // bodies: +35c IsSpriteInStrongContainer1 4b5c00, +6c0 LookAtSprite1 4f4a30, +820 MapAndPlayPetSound
  // 56e230, +6d8 PlayDogAction4 4f4dc0.
  if(slot===0x3b8)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
  if(slot===0x35c)return createNativePetTargetGate(world).invoke(a,t,slot,...args);
  if(slot===0x6c0||slot===0x820)return createNativePetAlertActions(world).invoke(a,t,slot,...args);
  if(slot===0x6d8)return yield* resolveNativeTaskResultTask(createNativePlanRunAround(world).ownerVirtualTask(a,t,slot,...args));}
 return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 const owner=(a,slot,...args)=>runNativeSynchronousTask(ownerTask(a,slot,...args));
 function* managerTask(a,slot,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeSpecialBreedManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSpecialBreedManagerVirtual',a,m,t,slot,...args));return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(a,m,t,slot,...args));}
 const permissions=createNativeAreaPermissions(world);
 const region=(scene,index)=>world.invokeNativeSpecialBreedAreaVirtual===undefined?permissions.invoke(scene,scene.field0,0xb0,index):call('invokeNativeSpecialBreedAreaVirtual',scene,scene.field0,0xb0,index);
 const count=r=>nil(r.field2c)?r.field4:(world.invokeNativeSpecialBreedPermissionVirtual===undefined?permissions.modifier(r.field2c,r.field2c.field0,8,r.field30):call('invokeNativeSpecialBreedPermissionVirtual',r.field2c,r.field2c.field0,8,r.field30));
 function frame(a,size,body){const heap=nativeRuntimeMemoryFor(a);if(!heap)fail('a shared actor');const raw=heap.registerStackStorage(new Uint8Array(size)),views=createNativeHeapRecordViews(heap,raw),live=[];
  const reference=at=>{for(const n of[0,4,8,12])views.pointers.add(at+n);const r=constructNativeSpriteReference(views.record(at,16));live.push(r);return r;};
  const release=(r,inline)=>{live.splice(live.lastIndexOf(r),1);if(inline){const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}else links.destroy(r,0);};
  try{const result=body({heap,raw,views,reference,release});heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode)){while(live.length)links.destroy(live.pop(),0);heap.releaseStackStorage(raw);}throw error;}}
 // A target that is set and not the Empty sprite rejects; otherwise it becomes
 // the Empty sprite through a temporary (the first through the assignment
 // 10005790 and a linked destructor, the second inline).
 const vacant=r=>nil(r.fieldc)||r.fieldc===empty();
 function clear(f,destination,at,inline){const t=f.reference(at);links.assign(t,empty());links.assign(destination,t.fieldc);f.release(t,inline);}
 // The common prefix of 8e08, 8df4 and 8dcc: attached, infant and child gates.
 function attachedGates(d,a){if((a.execution.field4900&65535)!==65535&&!low(d.flag19))return true;if(low(fv(a,0x47c))&&!low(d.flag1a))return true;if(low(fv(a,0x480))&&!low(d.flag1b))return true;return false;}
 const kindOf=r=>nil(r.fieldc)?null:fv(r.fieldc,0x18c,0);
 const pigOnly=a=>!low(fv(a,0x18))&&!low(fv(a,0x14))&&isPig(a);
 function dataValue(r,first,second){Object.assign(r,{field4:first,field8:second,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0,field0:0x5b68a0});return r;} //DataValue 4be0f0
 function matchTrait(a,value,index){const personality=fv(a,0x2ec);return world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,value,index):call('evaluateNativeSocialGoalTrait530a80',personality,value,index);}
 function matchSprite(a,value,ref){const personality=fv(a,0x2ec);return world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,value,ref):call('evaluateNativeSocialGoalRelationship530b00',personality,value,ref);}

 function filter(descriptor,ownerArg,context,_priority,priorityOut,first,second){
  const {breed,rva}=row(descriptor,'goal');
  if(breed==='Bunny.cat'&&rva===0x5554)return 0; //10001c30: xor eax,eax; ret 0x24
  if(breed!=='Pig.dog')fail(`the ${breed} goal ${rva.toString(16)} Filter`);
  const a=pet(ownerArg),d=descriptor;
  if(rva===0x8df4){ //10002c40 GoalNaughtyMakeAMess
   if(attachedGates(d,a)||(context!==2&&context!==3)||nil(shell().field30)||!low(fv(a,0x7e8))||!pigOnly(a))return 0;
   if(!vacant(first))return 0;
   return frame(a,0x20,f=>{clear(f,first,0x10,false);if(!vacant(second))return 0;clear(f,second,0,true);priorityOut.field0=0x62;return 100;});
  }
  if(rva===0x8de0){ //10002fa0 GoalPigRollOnGround
   if((context!==3&&context!==2)||!low(fv(a,0x7e8)))return 0;
   const k=kindOf(first);if(k===4||k===5)return 0;
   if(!pigOnly(a)||!vacant(first))return 0;
   const scene=world.global66a820; //[g_Oberon +10]
   if(count(region(scene,8))===0)return 0;
   return frame(a,0x20,f=>{clear(f,first,0x10,false);if(!vacant(second))return 0;clear(f,second,0,true);priorityOut.field0=0x62;return 100;});
  }
  if(rva===0x8e08){ //10003d30 GoalRooting
   if(attachedGates(d,a)||(context!==0&&context!==1&&context!==3)||nil(shell().field30))return 0;
   const k=kindOf(first);if(k===4||k===5)return 0;
   if(!pigOnly(a)||!vacant(first))return 0;
   return frame(a,0x20,f=>{clear(f,first,0x10,false);if(!vacant(second))return 0;clear(f,second,0,true);
    const hunger=fv(a,0x72c,a,1),energy=fv(a,0x72c,a,0);
    if(hunger<10&&energy>20){priorityOut.field0=0x62;return Math.trunc(1.2*75)|0;}
    priorityOut.field0=0x4b;return Math.trunc(1*75)|0;});
  }
  if(rva===0x8dcc){ //10003590 GoalPigPushWithNose
   if(attachedGates(d,a)||(context!==3&&context!==2))return 0;
   {const s=shell();if(!nil(s)&&low(s.flag2b))return 0;}
   if(nil(shell().field30)||!low(fv(a,0x7e8)))return 0;
   const k=kindOf(first);if(k===4||k===5)return 0;
   if(!pigOnly(a))return 0;
   let target=first.fieldc;
   if(!nil(target)&&target!==empty()){
    if(low(fv(a,0x358,target))||fv(first.fieldc,0x18c,8)>0x50||first.fieldc===cursor())return 0;
    target=first.fieldc;
   }else{const chosen=fv(a,0x85c);links.assign(first,nil(chosen)?null:chosen);target=first.fieldc;if(nil(target))return 0;}
   if(!low(fv(a,0x7f0,target))||low(fv(a,0x7f4,first.fieldc)))return 0;
   return frame(a,0x70,f=>{
    const blank=f.reference(0x10);links.assign(blank,empty());let affinity=0;
    if(first.fieldc!==blank.fieldc){const r=f.reference(0);links.assign(r,first.fieldc);const value=dataValue(f.views.record(0x20,32),100,100);affinity=matchSprite(a,value,r);value.field0=0x5b6888;f.release(r,true);}
    f.release(blank,true);
    if(!vacant(second))return 0;
    clear(f,second,0,true);
    priorityOut.field0=0x62;
    const v1=dataValue(f.views.record(0x20,32),100,50),s1=matchTrait(a,v1,10);v1.field0=0x5b6888;
    const v2=dataValue(f.views.record(0x40,32),100,75),s2=matchTrait(a,v2,1);v2.field0=0x5b6888;
    return (s2+Math.trunc(s1/3)+Math.trunc(affinity/3))|0;
   });
  }
  return fail(`the Pig goal ${rva.toString(16)} Filter`);
 }

 function* executeGoalTask(descriptor,ownerArg,token){
  const {breed,rva}=row(descriptor,'goal');
  if(breed!=='Pig.dog')fail(`the ${breed} goal ${rva.toString(16)} Execute`);
  const status=token.field34;
  if(rva===0x8df4){ //10002ed0: no owner cast
   if(status===0){token.flag138=1;token.field44=0x3a;}else if(status>2&&status<=4)token.field34=5;return;
  }
  const a=pet(ownerArg),s=a.execution;
  if(rva===0x8de0){ //10003240
   if(status===0){owner(a,0x3a0,5,0x29a);token.flag138=1;token.field44=s.field4bd8;}else if(status>2&&status<=4)token.field34=5;return;
  }
  if(rva===0x8e08){ //10004080
   if(status===0){token.flag138=1;const sub=token.field3c;
    if(sub===0){owner(a,0x3a0,5,0x29a);token.field44=s.field4bdc;if(!nil(token.field14))links.assign(token.field8,null);if(draw()%100<0x46)token.field68=1;}
    else if(sub===1){token.field44=0x40;links.assign(token.field40.field8,nil(token.field14)?null:token.field14);token.field68=0;token.field6c=1;}
    return;}
   if(status===3){
    if(token.field3c!==0){if(draw()%100>=0x5a){token.field34=5;return;}token.field3c=0;token.field34=0;yield* managerTask(a,0x14);return;}
    if(token.field68===1){token.field34=5;return;}
    if(nil(token.field14))return;
    token.field3c=1;token.field34=0;yield* managerTask(a,0x14);return;
   }
   if(status===4)token.field34=5;return;
  }
  if(rva===0x8dcc){ //10003a70
   if(status===0){
    if(low(owner(a,0x35c,token.field14))){token.field34=5;return;}
    token.field44=0x45;
    let source=token.field14;
    if(!nil(token.field24)){const differs=frame(a,0x10,f=>{const t=f.reference(0);links.assign(t,empty());const result=token.field24!==t.fieldc;f.release(t,true);return result;});if(differs)source=token.field24;}
    links.assign(token.field40.field8,nil(source)?null:source);
    links.assign(token.field40.field18,nil(token.field24)?null:token.field24);
    token.field98=0;return;
   }
   if(status===3){owner(a,0x3b8);token.field34=5;return;}
   if(status===4)token.field34=5;return;
  }
  return fail(`the Pig goal ${rva.toString(16)} Execute`);
 }

 // Region operator= of 10003401..10003431: the rectangle vector (100059c0, rows
 // of 16 bytes), the word vector (10005a70), +18, the bounds rectangle, +2c, +30.
 function copyRegion(to,from){
  const grow=(record,pointerKey,countKey,capacityKey,stride,wanted)=>{const old=record[pointerKey],live=record[countKey];record[capacityKey]=wanted;const next=call('allocateNativePetConstruction',Math.imul(wanted,stride));record[pointerKey]=next;const h=nativeRuntimeMemoryFor(next);if(h&&live>0){h.bytes(next,0,Math.imul(live,stride)).fill(0);if(!nil(old))h.bytes(next,0,Math.imul(live,stride)).set(nativeRuntimeMemoryFor(old).bytes(old,0,Math.imul(live,stride)));}if(!nil(old))call('freeNativePetConstruction',old);};
  const vector=(pointerKey,countKey,capacityKey,stride)=>{const n=from[countKey];if(n>to[capacityKey])grow(to,pointerKey,countKey,capacityKey,stride,Math.max(n,Math.max(Math.imul(to[capacityKey],2),1)));
   const h=nativeRuntimeMemoryFor(to[pointerKey]);if(n>to[countKey])h.bytes(to[pointerKey],Math.imul(to[countKey],stride),Math.imul(n-to[countKey],stride)).fill(0);
   to[countKey]=n;if(n>0)h.bytes(to[pointerKey],0,Math.imul(n,stride)).set(nativeRuntimeMemoryFor(from[pointerKey]).bytes(from[pointerKey],0,Math.imul(n,stride)));};
  vector('field0','field4','field8',16);vector('fieldc','field10','field14',4);
  to.field18=from.field18;to.field1c=from.field1c;to.field24=from.field24;to.field20=from.field20;to.field28=from.field28;
  to.field2c=from.field2c;to.field30=from.field30;
 }
 const rect=(pointer,offset)=>{const h=nativeRuntimeMemoryFor(pointer),b=h.bytes(pointer,offset,16),dv=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>dv.getInt32(n,true));};
 const translate=(point,angle,distance)=>createNativePetLocomotionCase(world).translate(point,angle,distance); //ProjectPoint 490880
 function* tail(a,plan,saved){if(saved!==plan.field4)return;const r=plan.field38%4;if(r===2){plan.field34=5;yield* managerTask(a,0x50,plan);}else if(r===3)yield* managerTask(a,0x58);}
 // 10004780: a point ahead (rand2(-15,15) of the heading, +3e04 away), else
 // behind (+0x80), inside the Shell's +2ac rectangle.
 function rootingPoint(a,point){
  const s=a.execution,start=owner(a,0x318,{},a),x0=start.field0,y0=start.field4;point.field0=x0;point.field4=y0;
  const heading=owner(a,0x374,a),bounds=()=>{const sh=shell();return[sh.field2ac.left,sh.field2b0,sh.field2b4,sh.field2b8];},inside=()=>{const [l,t,r,b]=bounds();return point.field0>=l&&point.field0<r&&point.field4>=t&&point.field4<b;};
  translate(point,normalizePetzAngle((rand2(-15,15)+heading)|0),s.field3e04);
  if(!inside()){point.field0=x0;point.field4=y0;translate(point,normalizePetzAngle((rand2(-15,15)+heading+0x80)|0),s.field3e04);}
  return inside()?1:0;
 }
 function* executePlanTask(descriptor,input,plan){
  const {breed,rva}=row(descriptor,'plan');
  if(breed!=='Pig.dog')fail(`the ${breed} plan ${rva.toString(16)} Execute`);
  const a=pet(input),s=a.execution,saved=plan.field4;
  if(rva===0x8dac){ //10003300 PlanPigRollOnGround
   if(plan.field34===0)plan.field34=1;
   const phase=plan.field38;
   if(phase===0){
    const scene=world.global66a820;let permission=region(scene,0);
    if(count(permission)<=0){copyRegion(permission,region(scene,8));if(count(permission)<=0){yield* managerTask(a,0x58);return;}}
    const size=count(permission),index=draw()%size;
    const [left,top,right,bottom]=nil(permission.field2c)?rect(permission.field0,Math.imul(index,16)):(()=>{const r=world.invokeNativeSpecialBreedPermissionVirtual===undefined?permissions.modifier(permission.field2c,permission.field2c.field0,0x10,permission.field30):call('invokeNativeSpecialBreedPermissionVirtual',permission.field2c,permission.field2c.field0,0x10,permission.field30);return[r.field0,r.field4,r.field8,r.fieldc];})();
    s.field4b78=left;s.field4b80=right;s.field4b7c=top;s.field4b84=bottom;
    plan.field70=rand2(s.field4b78,s.field4b80);plan.field74=rand2(s.field4b7c,s.field4b84);
    owner(a,0x740);yield* ownerTask(a,0x6b4,plan.field70,plan.field74);
   }else if(phase===4){plan.field4c=0;yield* ownerTask(a,0x6e0,0x1aa,0,plan.field14,plan.field24,1);}
   else if(phase===8){const goal=yield* managerTask(a,0xc);owner(a,0x8a8,goal.field14,empty(),1,0);yield* managerTask(a,0x54);return;}
   yield* tail(a,plan,saved);return;
  }
  if(rva===0x8dbc){ //10004260 PlanRooting
   if(plan.field34===0){plan.field34=1;if(plan.field28===1)plan.field38=8;}
   const phase=plan.field38;
   const finishGoal=function*(){const goal=yield* managerTask(a,0xc);owner(a,0x8a8,goal.field14,empty(),1,0);yield* managerTask(a,0x54);};
   switch(phase){
    case 0:{const point={get field0(){return plan.field70;},set field0(x){plan.field70=x;},get field4(){return plan.field74;},set field4(y){plan.field74=y;}};
     if(!rootingPoint(a,point)){yield* managerTask(a,0x58);return;}
     owner(a,0x740);s.field3d84=4;s.flag3d71=0;owner(a,0x3ac);s.flag3d74=1;s.field3d68=0x40;yield* ownerTask(a,0x6b4,plan.field70,plan.field74);break;}
    case 1:{
     if(shell().field368%10!==0||plan.field40<=0)break;
     const raw=call('allocateNativePetConstruction',1);nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);const vector={field0:raw,field4:0,field8:0};
     // The rows are intrusive reference links: read them through the canonical row objects the query wrote.
     const rows=createNativeSocialCandidateQuery(world),at=(p,i)=>rows.refAt(p,i);
     const retire=()=>{const p=vector.field0;rows.destroyRows(p,vector.field4);if(!nil(p))call('freeNativePetConstruction',p);vector.field0=null;};
     const found=(yield* ownerTask(a,0x384,0,0,vector,1,0));
     if(found<=0){yield* finishGoal();retire();return;}
     for(let i=0;i<vector.field4;i++){const target=at(vector.field0,i).fieldc;
      if(owner(a,0x314,target)<s.field3e04){const toward=owner(a,0x31c,target,a),facing=owner(a,0x374,a);let delta=normalizePetzAngle((facing-toward)|0);if(delta<0)delta=(-delta)|0;
       if(delta<0x20){const goal=yield* managerTask(a,0xc);links.assign(goal.field8,target);links.assign(plan.field8,target);yield* managerTask(a,0x68,plan,4);retire();return;}}
     }
     retire();break;}
    case 2:yield* managerTask(a,0x68,plan,0);return;
    case 4:{const target=plan.field14;plan.flag6c=Number(fv(target,0x18c,8)<=0x1e&&fv(target,0x18c,4)===-1);
     if(draw()%100<0x50&&low(plan.flag6c)){yield* finishGoal();return;}
     yield* ownerTask(a,0x6e0,0x183,0,plan.field14,a,1);owner(a,0x6c0,plan.field14);break;}
    case 6:if(low(plan.flag6c)){yield* finishGoal();return;}owner(a,0x820,7);yield* managerTask(a,0x68,plan,0);return;
    case 7:yield* managerTask(a,0x58);return;
    case 8:{const point={field0:0,field4:0};if(!low(owner(a,0x544,point))){yield* managerTask(a,0x68,plan,0xc);return;}owner(a,0x740);yield* ownerTask(a,0x6b4,point.field0,point.field4);break;}
    case 12:yield* ownerTask(a,0x6d8,0x668,0,plan.field14,plan.field24);break;
    case 16:yield* finishGoal();return;
   }
   yield* tail(a,plan,saved);return;
  }
  return fail(`the Pig plan ${rva.toString(16)} Execute`);
 }

 // StatePigSwatting 100049c0: the Petz 4 swatting state, against the EXE's
 // StateSwatting 578bb0 (native-pet-state62.js): it ends through manager +5c(4)
 // when the target is too far (+614 above 60, or 100 when the target is on a
 // shelf), needs a held target on a shelf to touch it, bats it at speed 10,
 // uses action 79 (+8c4) for every category, keeps its direction, and restarts
 // its own state (+4be0) where the EXE restarts 62 or enters 63.
 function* executeStateTask(descriptor,input,enter,exit){
  const {breed,rva}=row(descriptor,'state');
  if(breed!=='Pig.dog'||rva!==0x8d9c)fail(`the ${breed} state ${rva.toString(16)} Execute`);
  const a=pet(input),s=a.execution,heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(0x110)),views=createNativeHeapRecordViews(heap,raw),refs=createNativePetStartupWorldReferences(world);let active=null;
  const inv=createNativePetState62(world).invoke,v=(slot,...args)=>inv(a,s.field0,slot,...args),target=(slot,...args)=>{const t=s.field4b1c;return inv(t,t.execution.field0,slot,...args);};
  const local=(at,size=4)=>views.record(at,size),percent=()=>draw()%100;
  const m=function*(slot,...args){const r=s.field3d50;if(world.invokeNativeSpecialBreedStateManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSpecialBreedStateManagerVirtual',r,r.field0,slot,...args));if(slot===0xc&&r.field0?.address===0x5bf1ec)return r.field14[0];return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(a,r,r.field0,slot,...args));};
  const newState=id=>world.newNativeSpecialBreedState===undefined?createNativePetState(a,world).newStateTask(id):call('newNativeSpecialBreedState',a,id);
  const ref=at=>{for(const n of[0,4,8,12])views.pointers.add(at+n);const r=refs.caseReference(local(at,16));active=r;return r;}; //Get_g_Case 4e0950
  const retire=r=>{const next=r.field4;active=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r)links.detach(r);};
  const rectangle=r=>[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom];
  const trait=index=>{const traitRow=nativePetzInfoTraits(s.field4b64.field9b0.field0)[index],t=traitRow.field0;return t?.address===0x5a95bc?traitRow.field4:call('invokeNativeSpecialBreedTraitVirtual',traitRow,t,0xc);};
  function* finish(){if(low(s.flag4b6c)&&percent()<0x4b){yield* m(0x5c,3);return;}yield* resolveNativeTaskResultTask(newState(s.field4be0));}
  function* contact(){
   s.flag4b6c=1;const held=low(v(0x348,s.field4b1c)),caseOpen=held&&low(v(0x34c));
   if(!held||!low(v(0x350))){yield* m(0x5c,4);return;}
   const own=rectangle(v(0x28)),r=ref(0x48),other=rectangle(inv(r.fieldc,r.fieldc.execution.field0,0x28));retire(r);
   const overlap=own[0]<other[2]&&own[1]<other[3]&&own[2]>other[0]&&own[3]>other[1]&&((other[3]-own[3])|0)>10;
   const roll=draw(),facing=v(0x374,a);let direction=normalizePetzAngle(s.field4940===0?(facing+roll%0x32)|0:(facing-roll%0x32)|0);
   const point=local(0x14,8);
   if(s.field4b1c===cursor()&&cursor().execution.field3cbc<0x20d0){const p=v(0x318,local(0xa8,8),s.field4b1c);point.field0=p.field0;point.field4=p.field4;translate(point,direction,0x32);(world.moveNativeSpecialBreedCursor45f250===undefined?createNativeCursorMove(world).move(world.global663238,point):call('moveNativeSpecialBreedCursor45f250',world.global663238,point));yield* finish();return;}
   direction=(-direction)|0;point.field4=0;point.field0=0;
   if(caseOpen||overlap){translate(point,direction,0x19);const c=ref(0x98);inv(c.fieldc,c.fieldc.execution.field0,0x298,local(0xd8,16),point.field0,point.field4);retire(c);const c2=ref(0x68);inv(c2.fieldc,c2.fieldc.execution.field0,0x2a4,local(0xf8,20),5+draw()%7,0,100,0,0);retire(c2);yield* finish();return;}
   const probe=ref(0x88),differs=s.field4b1c!==probe.fieldc;retire(probe);
   if(differs){const move=local(0x24,8);move.field0=0;move.field4=0;translate(move,direction,10);const c=ref(0x58);inv(c.fieldc,c.fieldc.execution.field0,0x298,local(0xc8,16),move.field0,move.field4);retire(c);const c2=ref(0x78);inv(c2.fieldc,c2.fieldc.execution.field0,0x2a4,local(0xe8,20),5+draw()%7,0,100,0,0);retire(c2);
    const id=(yield* m(0xc)).field4;if(![0x66,0x29,0x3d].includes(id)&&!(percent()<0x46)){yield* finish();return;}}
   if(target(0x18c,0)!==6){yield* finish();return;}
   createNativeSceneMembership(world).addToCurrent(world.global66a810,s.field4b1c,-1); //MoveAlpoToHere 4cdec0
   translate(point,direction,10);target(0x260);
   {const t=s.field4b1c,random=(draw()%256-128)|0;inv(t,t.execution.field0,0x1f0,10,random);}
   target(0x274,a);if(target(0x18c,2)===0x20)target(0x2a8,1,-1);
   void s.field4b1c.execution.field3694;v(0x374,a); //debug 100052f0 is RET; its arguments are still read
   yield* m(0x5c,3);
  }
  function* select(){
   if(!(local(0x20).field0&1))return;
   const ball=v(0xe8,4);let category=v(0x618,s.field4b1c,ball);if(nil(shell().field30))category=2;
   const action=category>=1&&category<=8?0x4f:-1;
   if(percent()<0x4b)v(0x820,0x1f);
   v(0x8c4,action);v(0x8dc,1,1);
   if(category!==s.field4948){s.field4948=category;s.flag4944=0;}
   s.field4b68=(s.field4b68+(s.field4948===8?2:1))|0;
   if(percent()<0x14&&!nil(shell().field30))s.field494c=(percent()>=0x32?1:0)+1;
   const limit=Math.trunc(trait(0)/20);
   if(s.field4b68>limit&&percent()<0x32){yield* m(0x5c,4);return;}
   if(low(v(0x270,s.field4b1c))){const t=s.field4b1c,machine=t.stateMachine??t.execution.field3d00;if((world.invokeNativeSpecialBreedTargetStateVirtual===undefined?machine.field4:call('invokeNativeSpecialBreedTargetStateVirtual',t,machine,machine.field0,8))===1){yield* m(0x5c,4);return;}}
   v(0x4a0,local(0x20));
  }
  function* body(){
   if(low(enter)){s.flag4944=0;s.flag4b6c=0;const moving=low(v(0x330,s.field4b1c));if(percent()<0x32&&(s.field4b1c===cursor()||moving))v(0x3b0);else v(0xdc,1,s.field4b1c,0,0x9c4,0);
    const roll=draw();s.field4948=0;s.field494c=1;s.field4b68=0;s.field4940=Number(roll%100>=0x32);}
   if(low(exit)||low(v(0x4a0,local(0x20))))return;
   if(s.field3068&(1<<7)){ //IsCued(7) 47e620
    const ball=v(0xe8,4);v(0x3d4,ball,local(0xb0,8),s.field4b1c,local(0xb8,8),local(0x34),local(0xc0,8));v(0xdc,1,s.field4b1c,0,0x9c4,0);
    const where=local(0x34).field0;
    if(where>=0&&where<=3){const distance=v(0x614);
     if(distance>0x3c&&(!low(v(0x358,s.field4b1c))||distance>=0x64)){yield* m(0x5c,4);return;}
     yield* contact();return;}
   }
   yield* select();
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,executeGoalTask,executePlanTask,executeStateTask};
}
