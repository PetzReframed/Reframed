import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetState9} from './native-pet-state9.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetCasePosition} from './native-pet-case-position.js';
import {createNativePetBiorhythmPosition} from './native-pet-biorhythm-position.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetBasketHelpers} from './native-pet-basket-helpers.js';
import {createNativePlanBatchJ} from './native-plan-batch-j.js';
import {createNativePetState11Actions} from './native-pet-state11-actions.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAlpoPhysicsArea,NATIVE_LEDGE_REFERENCE_TABLE} from './native-alpo-physics-area.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {randomSample} from './goal-selection.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';

// State10 StateDropped (descriptor 5be178, execute 508f30..50a638): a pet the
// player let go of (State 9 releases into it) falls, lands and picks its next
// state. Entry (508f95..509f6e) decides where the drop lands, in this order:
// Door put-away (Plan goal 34 at the utility sprite), the dependant/mother
// arms, the Door itself (State 13), a basket under the pet (+3f8, State 17), a
// ledge under it (+95c, State 49), then the landing action from the mouse
// speed and the pet's height above the floor. Updates (50a28d..50a61d) keep a
// newborn on its ball 15, follow the script's bit 0/6 events and, when a
// script completes, land (0x85) or leave through +4ec or State 11.
// Pet +3f8 4b8310 (basket under the pet), +95c 580c70 (ledge under balls 6
// and 8) and +954 5808c0 (BumpNearbyToys) are implemented here.
export function createNativePetState10(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native dropped state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native dropped state requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const held=createNativePetState9(world),links=createNativeReferenceLink(world),areaCalls=createNativeAlpoPhysicsArea(world);
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const roll=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 // 490a00/490a60: one CRT draw, shifted, picks among two or four arguments.
 const pick=(...choices)=>choices[(randomSample(()=>call('nextRandom'))>>2)%choices.length];
 const sword=(o,n)=>{const h=nativeRuntimeMemoryFor(o);if(h){const b=h.bytes(o,n,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const value=o['field'+n.toString(16)];return typeof value==='object'&&value!==null?value[['left','top','right','bottom'][(n-0x2ac)>>2]]:value;};
 const half=n=>((n-(n>>31))|0)>>1;
 function invoke(a,t,slot,...args){
  if(world.invokeNativeState10Virtual!==undefined)return call('invokeNativeState10Virtual',a,t,slot,...args);
  if(known(t)){
   if(slot===0x354)return createNativePetCasePosition(world).test(a,...args);
   if(slot===0x930)return a.execution.flag3e14; //4cfe90
   if(slot===0x3b0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args); //4b7420 CharacterSprite::LookAtUser
   if(slot===0x984)return createNativePetBiorhythmPosition(world).invoke(a,t,slot,...args); //5817b0
   if(slot===0x480||slot===0x37c||slot===0x374||slot===0x364)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args); //+364 4b5e80 IsSpriteAboveHorizon1
   if(slot===0x138){const info=a.execution.field4b64,heap=nativeRuntimeMemoryFor(info);return heap?heap.bytes(info,0x5bbb2,1)[0]:info.flag5bbb2;} //4cfe10 -> PetzInfo 4db360
   if(slot===0x4ac||slot===0x72c||slot===0x8c0)return createNativePetBasketHelpers(world).invoke(a,t,slot,...args);
   if(slot===0x40c)return createNativePlanBatchJ(world).ownerVirtual(a,t,slot,...args);
   if(slot===0x4ec)return createNativePetState11Actions(world).invoke(a,t,slot,...args);
   if(slot===0x27c){const b=nativeRuntimeMemoryFor(a).bytes(a,0x3bd0,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);} //420b50
   if(slot===0x3f8)return basketUnder(a);
   if(slot===0x408)return pillowUnder(a);
   if(slot===0x95c)return ledgeUnder(a,...args);
   if(slot===0x954)return bumpNearbyToys(a);
   if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);
   if(slot===0x314)return createNativePetGoalPause(world).child(a,t,slot,...args);
  }
  // GetGrabable 420940 (+3667), SetSpeed 420b60 (+3bd0) and SetAngle 420b80 (+3bd8):
  // one body each in all 612 AlpoSprite classes, pets included.
  if((slot===0x214||slot===0x280||slot===0x288)&&(known(t)||isNativeAlpoSpriteTable(t))){
   const b=nativeRuntimeMemoryFor(a).bytes(a);if(slot===0x214)return b[0x3667];
   new DataView(b.buffer,b.byteOffset,b.byteLength).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return args[0];
  }
  return held.invoke(a,t,slot,...args);
 }
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 const manager=(a,slot,...args)=>{const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeState10ManagerVirtual!==undefined)return call('invokeNativeState10ManagerVirtual',a,m,t,slot,...args);if(t?.address===0x5bf1ec){if(slot===0x34)return createNativePetAreaExit(world).invoke(a,m,t,slot,...args);if(slot===0xc)return createNativeGoalManagerQueries(world).invoke(m,t,slot,...args);}return call('callNativePetManagerVirtual',m,slot,...args);};
 // GoalToken 51a460(id, priority, first, second, +28, +2c, +30): the caller builds the second
 // target's reference first (higher on the stack); the mother's goals target Empty, then her newborn.
 function* addGoalTask(a,id,priority,first,second,v28,v2c,v30){
  const heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(0x160)),views=createNativeHeapRecordViews(heap,raw),notifications=createNativePetGoalNotification(world);
  for(let n=0;n<32;n+=4)views.pointers.add(n);
  const active=[];let token=null,owned=false;
  try{
   const firstRef=views.record(0,16),secondRef=views.record(16,16);
   constructNativeSpriteReference(secondRef);active.push(secondRef);links.assign(secondRef,second);
   constructNativeSpriteReference(firstRef);active.push(firstRef);links.assign(firstRef,first);
   token=notifications.projectGoal(views,0x20);owned=true;
   createNativeGoalTokens(a,world).constructParameterizedGoal(token,id,priority,firstRef,secondRef,v28,v2c,v30);active.length=0;
   const m=a.execution.field3d50;
   if(world.invokeNativeState10ManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeState10ManagerVirtual',a,m,m.field0,0x10,token));
   else yield* createNativeGoalInsertion(a,world).addGoalTask(m,token);
   notifications.destroyGoal(token);token=null;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(token&&owned)notifications.destroyGoal(token);for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(raw);}throw error;}
 }
 // 4d32b0: the pet whose +3694 word matches, from the shared pet list 66a85c/66a860.
 function petById(id){const storage=world.global66a85c??[],list=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage,count=world.global66a860??list.length;for(let i=0;i<count;i++){const p=list[i];if(p&&((p.execution.field3694<<16)>>16)===id)return p;}return null;}
 // +4900 GetDependentID 4d32a0: on a mother, her newborn's +3694 word; -1 on any other pet.
 const dependentId=a=>(a.execution.field4900<<16)>>16;
 const same=(x,y)=>(nil(x)?null:x)===(nil(y)?null:y);
 // The pets out that still depend on this parent: PetzInfo +5bbb2 set and the parent's ID in +4902. The list also holds
 // sprites that are no pets, so each row is checked by its table first.
 function youngOf(a){const storage=world.global66a85c??[],list=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage,count=world.global66a860??list.length,id=a.execution.field3694&65535,found=[];for(let i=0;i<count;i++){const p=list[i];if(p&&p!==a&&isNativeBreedVtable(p.execution.field0)&&low(v(p,0x138))&&(p.execution.field4902&65535)===id)found.push(p);}return found;}
 function banner(row){const storage=world.global66a240.execution.field3650;if(world.global647d28===undefined)throw Error('Native dropped state requires global647d28 banner storage.');nativeRuntimeMemoryFor(world.global647d28).bytes(world.global647d28,0,576).set(nativeRuntimeMemoryFor(storage).bytes(storage,row*576,576));}
 // _stricmp(Area +32a, "Nursery") == 0, for the ASCII Area names.
 function nursery(){
  if(world.stricmp!==undefined)return call('stricmp',world.global66a820.field32a,'Nursery')===0;
  const area=world.global66a820;let value=area.field32a;if(value===undefined){const h=nativeRuntimeMemoryFor(area);if(h)value=h.bytes(area).subarray(0x32a);}
  if(typeof value==='string')return value.split(' ')[0].toLowerCase()==='nursery';
  const end=value.indexOf(0);if(end<0||value.subarray(0,end).some(c=>c>127))throw Error('Native dropped state requires a terminated ASCII Area name.');
  return String.fromCharCode(...value.subarray(0,end)).toLowerCase()==='nursery';
 }
 function floor(point){const area=world.global66a820;return world.invokeNativeState10AreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,point):call('invokeNativeState10AreaVirtual',area,area.field0,0xbc,point);}
 // 4b8310: the first basket (+240, predicate 5b63e4) of the current Area whose
 // relative rectangle, raised by 50, holds the pet's own +318 point.
 function basketUnder(a){
  const heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);
  const vector=views.record(0,12);vector.field0=null;vector.field4=0;vector.field8=0;
  const free=()=>{if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}};
  try{
   vector.field0=call('allocateNativePetConstruction',0);
   const predicate={field0:{address:0x5b63e4},field4:null,field8:null,fieldc:0};
   const count=createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);
   const candidates=count>0?heap.pointerWords(vector.field0).slice(0,count):[];let found=null;
   for(const candidate of candidates){
    const p=v(a,0x318,{},a),r=v(a,0x328,{},candidate),top=(r.field4-50)|0,bottom=(r.fieldc-50)|0;
    if(p.field0>=r.field0&&p.field0<r.field8&&p.field4>=top&&p.field4<bottom){found=candidate;break;}
   }
   free();heap.releaseStackStorage(raw);return found;
  }catch(error){if(Number.isInteger(error?.nativeCode)){free();heap.releaseStackStorage(raw);}throw error;}
 }
 // Pet +408, GetPillowWeWereDroppedOn 4b87e0..4b8ac7. Both adjectives
 // (8 and 23) must be >=75. The pet centre's x and bottom+15 must lie in
 // the candidate's half-open relative rectangle, extended down by 40.
 function pillowUnder(a){
  const heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(0x60)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(8);
  const point=views.record(0,8),vector=views.record(8,12),rect=views.record(20,16);vector.field0=null;vector.field4=0;vector.field8=0;
  const proxy=Object.create(world),predicates=createNativeAdjectivePredicate(proxy),social=createNativePetSocialObjects(world);
  proxy.invokeNativeAdjectivePredicateActorVirtual=(actor,table,slot,...args)=>social.actorVirtual(actor,table,slot,...args);
  proxy.invokeNativeSceneCandidatePredicate=(p,t,slot,...args)=>predicates.invoke(p,t,slot,...args);
  let predicate=null;
  const free=()=>{const p=vector.field0;vector.field0=null;if(!nil(p))call('freeNativePetConstruction',p);};
  try{
   v(a,0x34,point);point.field4=(v(a,0x28).fieldc+15)|0;
   vector.field0=call('allocateNativePetConstruction',1);
   if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native dropped pillow allocation failure.'),{nativeCode:e.code});}
   predicate=predicates.construct(views.record(36,52),0);predicates.append(predicate,8,1,75);predicates.append(predicate,23,1,75);
   const count=world.queryNativeDroppedPillows===undefined?createNativeSceneCandidateQuery(proxy).query(world.global66a820,vector,predicate,0,0):call('queryNativeDroppedPillows',world.global66a820,vector,predicate,0,0);
   let found=null;
   for(let i=0;i<count;i++){
    v(a,0x328,rect,heap.pointerWords(vector.field0)[i]);rect.fieldc=(rect.fieldc+40)|0;
    if(point.field0>=rect.field0&&point.field0<rect.field8&&point.field4>=rect.field4&&point.field4<rect.fieldc){found=heap.pointerWords(vector.field0)[i];break;}
   }
   const retiring=predicate;predicate=null;predicates.destroy(retiring);free();heap.releaseStackStorage(raw);return found;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)predicates.destroy(predicate);free();heap.releaseStackStorage(raw);}throw error;}
 }
 // 5808c0..580a87 BumpNearbyToys, at the landing's cue 6 when trait 5 is 0 and
 // no pillow is under the pet: each row of the pet's +384(1,0,list,1,0) list
 // closer than 100 (+314), hosted by an Area (+3b64 cast Host 63bf30 -> Area
 // 643c98) and grabbable (+214) gets +288 SetAngle(atan2 of its +318 point
 // minus the pet's; the 0.0 at 5a9590 when they coincide), +280 SetSpeed(5.0)
 // and its own +274 SetUsed(pet). The rows (+8(0)) and vector (463fe0) go last.
 function bumpNearbyToys(a){
  const heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(28)),views=createNativeHeapRecordViews(heap,raw),rows=createNativeSocialCandidateQuery(world);views.pointers.add(16);
  const target=views.record(0,8),self=views.record(8,8),vector=views.record(16,12);vector.field0=null;vector.field4=0;vector.field8=0;let live=false;
  const cleanup=()=>{live=false;rows.destroyRows(vector.field0,vector.field4);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{
   const storage=call('allocateNativePetConstruction',1);
   if(nil(storage)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native bump allocation failure.'),{nativeCode:e.code});}
   heap.bytes(storage).fill(0);vector.field0=storage;live=true;
   const count=v(a,0x384,1,0,vector,1,0),row=i=>rows.refAt(vector.field0,i).fieldc,at=(i,slot,...args)=>{const sprite=row(i);return invoke(sprite,sprite.execution.field0,slot,...args);};
   for(let i=0;i<count;i++){
    if(nil(row(i))||v(a,0x314,row(i))>=100)continue;
    const host=row(i).execution.field3b64;if(nil(host)||nil(castNativePetUpdateAttachment(a,host,world))||!low(at(i,0x214)))continue;
    v(a,0x318,target,row(i));v(a,0x318,self,a);
    const dy=(target.field4-self.field4)|0,dx=(target.field0-self.field0)|0;
    at(i,0x288,dy===0&&dx===0?0:Math.atan2(dy,dx));at(i,0x280,5);at(i,0x274,a);
   }
   cleanup();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live)cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 // 580c70: the first ledge of the Area (+ac) whose top lies within 150 below
 // ball 8 and whose span, widened by 20, holds balls 6 and 8. Writes a ledge
 // reference (5b5a3c) into out.
 function ledgeUnder(a,out){
  const heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);
  const vector=views.record(0,12);vector.field0=null;vector.field4=0;vector.field8=0;
  const rows=()=>{const records=createNativeHeapRecordViews(heap,heap.owner(vector.field0));return Array.from({length:vector.field4},(_,i)=>{for(const n of[0,4,8,12])records.pointers.add(i*16+n);return heap.resolvePointer(heap.token(records.record(i*16,16)));});};
  const cleanup=()=>{if(!nil(vector.field0)){for(const row of rows())areaCalls.destroy(row,0);call('freeNativePetConstruction',vector.field0);vector.field0=null;}};
  try{
   vector.field0=call('allocateNativePetConstruction',0);
   const area=world.global66a820;areaCalls.invoke(area,area.field0,0xac,vector,0,0);
   const six=v(a,0xf8,{},v(a,0xe8,6)),eight=v(a,0xf8,{},v(a,0xe8,8));let found=null;
   for(const row of rows()){const ledge=row.fieldc,left=(ledge.fieldc-20)|0,right=(ledge.field14+20)|0,top=(ledge.field10-150)|0,bottom=ledge.field10;
    if(six.field0>left&&six.field0<right&&eight.field0>left&&eight.field0<right&&eight.field4>top&&eight.field4<bottom){found=ledge;break;}}
   out.field8=out;out.field4=out;out.fieldc=null;out.field0=NATIVE_LEDGE_REFERENCE_TABLE;areaCalls.assign(out,found);
   cleanup();heap.releaseStackStorage(raw);return out;
  }catch(error){if(Number.isInteger(error?.nativeCode)){cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 // Ledge occupant vector (+1c, count +20, capacity +24): 4b9330 growth, then 481e80.
 function addOccupant(ledge,pet){
  const heap=nativeRuntimeMemoryFor(pet),projections=new WeakMap();
  const row=(base,index)=>{base=heap.owner(base);let record=projections.get(base);if(!record){record=createNativeHeapRecordViews(heap,base);projections.set(base,record);}for(const n of[0,4,8,12])record.pointers.add(index*16+n);return heap.resolvePointer(heap.token(record.record(index*16,16)));};
  for(let i=0;i<ledge.field20;i++)if(row(ledge.field1c,i).fieldc===pet)return;
  const needed=(ledge.field20+1)|0;
  if(needed>ledge.field24){
   const old=ledge.field1c;ledge.field24=Math.max(needed,Math.max(1,ledge.field24<<1));const next=call('allocateNativePetConstruction',Math.max(ledge.field24<<4,1));heap.bytes(next).fill(0);ledge.field1c=row(next,0);
   for(let i=0;i<ledge.field20;i++)constructNativeSpriteReference(row(next,i));
   for(let i=0;i<ledge.field20;i++)links.assign(row(next,i),row(old,i).fieldc);
   for(let i=0;i<ledge.field20;i++)links.destroy(row(old,i),0);
   if(!nil(old))call('freeNativePetConstruction',old);
  }
  const index=ledge.field20;ledge.field20=(index+1)|0;const added=row(ledge.field1c,index);heap.bytes(added,0,16).fill(0);constructNativeSpriteReference(added);links.assign(added,pet);
 }
 function* newStateTask(a,state){return yield* createNativePetState(a,world).newStateTask(state);}
 function* executeTask(input,enter,exit){
  const a=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=a.execution;
  const onShelf=low(v(a,0x354,a,1)),fudgers=createNativeFudgerControls(a,world),status={field0:0};
  if(low(enter)){
   fudgers.setDriftTarget(0x1e0,0);s.field4b30=0;s.flag214=1;s.flag3ea0=1;s.flag4915=1;
   const ball=v(a,0xf8,{},v(a,0xe8,0xf));s.field4b70=ball.field0;s.field4b74=ball.field4;
   // 508ff1: dropped by the Door while the pet may leave: Plan goal 34 toward the utility sprite.
   if(low(v(a,0x930))&&low(v(a,0x3e4))){
    const anchor={get field0(){return s.field4b70;},set field0(x){s.field4b70=x;},get field4(){return s.field4b74;},set field4(y){s.field4b74=y;}};
    v(a,0x984,input,anchor);const utility=s.field4aec;createNativeAlpoDrawPoint(utility,world).setDrawPoint({},s.field4b70,s.field4b74); //utility +38 = Alpo SetDrawPt 4a80a0
    manager(a,0x34,-1,0);v(a,0x3a0,5,0x29a);s.flag4b8a=1;
    yield* addGoalTask(a,34,99,s.field4aec,empty(),s.field3e04,-1,-1);
   }
   // 509108: a mother outside the Nursery.
   if(dependentId(a)!==-1&&!nursery()){
    // Port addition: a parent released by the Door goes into the Case with its young (the Door outcome below). The
    // original lets it through only while it carries its newborn. Otherwise it copies banner row 19 and sends the
    // parent to fetch the newborn (509108), which leaves no way to put a family away now that it may stay outside
    // the Nursery.
    if(!low(v(a,0x3e4))){
     const newborn=petById(dependentId(a)),p=v(a,0x318,{},newborn),q=v(a,0x318,{},a);
     if(nativeRoundedPointDistance({x:q.field0,y:q.field4},{x:p.field0,y:p.field4})>((s.field3e04<<1)|0))yield* addGoalTask(a,34,99,empty(),petById(dependentId(a)),-1,-1,-1);
    }
   }
   // 5095cb: a dependent newborn (+138 GetIsDependent) dropped by the Door.
   if(low(v(a,0x138))&&low(v(a,0x3e4))&&!low(s.flag490c)){
    banner(18);
    if(low(v(a,0x480))){manager(a,0x34,-1,0);yield* addGoalTask(a,68,99,empty(),empty(),5,-1,-1);}
   }
   // 5096e5: dropped on the Door: it goes through (State 13).
   // Port addition: a parent also goes through in the Nursery, and its young that are out are put away with it
   // (Pet +6c). A newborn it carries (+3ef4) goes along through State 13 instead (+4b88), as in the original.
   if((!nursery()||dependentId(a)!==-1)&&low(v(a,0x3e4))&&!low(v(a,0x138))&&!low(v(a,0x930))){
    s.flag214=1;fudgers.setFudgerNow(0x1e0,0x80);v(a,0x4a0,status);
    if(dependentId(a)!==-1){const carried=nil(s.field3ef4)?null:s.field3ef4;if(carried!==null)s.flag4b88=1;for(const young of youngOf(a))if(!same(young,carried))createNativeActorRemoval(world).invoke(young,young.execution.field0,0x6c,1);}
    return yield* newStateTask(a,13);
   }
   // 50978f: dropped on a basket.
   const basket=v(a,0x3f8);
   if(!nil(basket)&&v(a,0x4ac,basket)!==0&&!low(v(a,0x138))&&dependentId(a)===-1){links.assign(s.field4b10,basket);return yield* newStateTask(a,17);}
   // 509821: dropped over a ledge.
   const heap=nativeRuntimeMemoryFor(a),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);
   try{const found=v(a,0x95c,views.record(0,16));areaCalls.assign(s.field495c,found.fieldc);areaCalls.destroy(found,0);heap.releaseStackStorage(raw);}
   catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
   const ledge=s.field4968;
   if(!nil(ledge)&&ledge.fieldc<=ledge.field14&&ledge.field10<=ledge.field18&&!low(v(a,0x47c))&&dependentId(a)===-1&&low(ledge.flag29)){addOccupant(ledge,a);return yield* newStateTask(a,49);}
   // 50996f: a mother dropped carrying her newborn.
   if(dependentId(a)!==-1&&same(petById(dependentId(a)),s.field3ef4)){manager(a,0x34,-1,0);yield* addGoalTask(a,10,99,empty(),petById(dependentId(a)),1,-1,-1);}
   // 509ae2: the landing from the mouse speed and the height above the floor.
   const sh=shell(),speed=nativeRoundedPointDistance({x:sword(sh,0x2f8),y:sword(sh,0x2fc)},{x:sword(sh,0x300),y:sword(sh,0x304)});
   let wall=false,queued=true;
   if(v(a,0x18c,1)===0&&sword(shell(),0x30)!==0&&!low(v(a,0x47c))){
    if(speed>40&&speed<150){
     const dx=(sword(shell(),0x2f8)-sword(shell(),0x300))|0,x=(v(a,0x318,{},a).field0+Math.imul(dx,3))|0;
     if(v(a,0x374,a)>0&&Math.abs((x-sword(shell(),0x2ac))|0)<s.field3e04)wall=true;
     else if(v(a,0x374,a)<0&&Math.abs((x-sword(shell(),0x2b4))|0)<s.field3e04)wall=true;
     if(wall)queued=false;
    }
   }
   if(queued)v(a,0x90,0x40000062,0x40000063);
   const r=v(a,0x28),height=(r.fieldc-r.field4)|0,centre=v(a,0x34,{}),above=(floor(centre)-centre.field4)|0;
   let heading=v(a,0x37c,{field0:sword(shell(),0x300),field4:sword(shell(),0x304)},{field0:sword(shell(),0x2f8),field4:sword(shell(),0x2fc)});if(heading===0x7fff)heading=0;
   if(above>Math.trunc(height/2)||onShelf||((heading>0x50||heading<-0x50)&&speed>0x32)){s.field4b30=0x84;v(a,0x8b8,0x84);}
   const nearBottom=((sword(shell(),0x2b8)-v(a,0x318,{},a).field4)|0)<(s.field3e08<<2);
   // The original screen-bottom heuristic can classify visible floor as air
   // in a tall viewport. Keep long feet-first landings above the scene floor.
   const nearGround=nearBottom||above<=0;
   let cling=false;
   if(s.field4b30!==0x84&&v(a,0x18c,1)===0&&sword(shell(),0x30)!==0&&Math.abs(speed)>30){
    if(wall)cling=true;
    else if(!low(v(a,0x47c))){v(a,0x8c0,pick(0x20b,0x181));cling=null;}
   }else if(wall)cling=true;
   if(cling===true&&!low(v(a,0x47c))){
    // 509e44: a cat thrown at a view edge clings to the wall.
    if(!nil(s.field3364))links.assign(s.field3358,null);
    const setup=createNativeFudgerSetup(a,world);setup.resetStackFudger(0xa80);setup.resetStackFudger(0xb38);
    const x=v(a,0x374,a)>0?(sword(shell(),0x2ac)+4)|0:(sword(shell(),0x2b4)-4)|0,y=(v(a,0x318,{},a).field4+s.field3e08)|0,ball=v(a,0xe8,4);
    const angle=v(a,0x374,a)<=0?-0x40:0x40;
    v(a,0x90,0x40000007,0,angle,0x40000007,1,0,0x40000007,2,0,0x40000004,ball,x,y,0x40000063);
    v(a,0x8c0,0x20c);v(a,0x8c0,0x130);v(a,0x820,pick(0x20,0x19,0x15,0x18));
   }else if(cling!==null&&s.field4b30!==0x84){
    // 509fa8: the landing action.
    if(sword(shell(),0x30)===0)v(a,0x8b8,0x257);
    else{
     let feet=false;
     if(!nearGround&&!low(v(a,0x47c))){
      if(v(a,0x414,a,5)===0)feet=true;
      else if(v(a,0x72c,a,1)>0x62&&roll()<10)feet=true;
      else if(v(a,0x72c,a,2)>0x4b){const chance=v(a,0x40c,2,0,10);if(roll()<chance)feet=true;}
      if(!feet&&v(a,0x18c,1)===0&&roll()<25&&v(a,0x414,a,0)<20&&v(a,0x414,a,1)>80&&v(a,0x414,a,2)<20)feet=true;
     }
     if(feet)v(a,0x8b8,0x7e);
     else if(s.field3e80===100){v(a,0x8b8,0x83);manager(a,0x34,-1,0);yield* addGoalTask(a,86,98,empty(),empty(),1,1,0);}
     else if(low(v(a,0x47c))){
      v(a,0x3bc);
      if(s.flag4b8a===1){s.flag4b8a=0;v(a,0x8b8,0x1ad);}
      else if(s.flag4b89===1){s.flag4b89=0;v(a,0x3bc);v(a,0x8b8,0x83);}
      else{v(a,0x3bc);v(a,0x8b8,0x76);}
     }else v(a,0x8b8,0x7d);
    }
   }
  }
  // 509f6e
  if(low(exit)){v(a,0x600);s.field3e80=0;s.flag4915=0;s.field3b6c=0x32;return;}
  if(!low(enter))s.flag4915=0;
  if(low(v(a,0x4a0,status)))return;
  if(low(v(a,0x47c))){
   v(a,0x3bc);
   if(s.field4b30!==0x84&&s.field4b30!==0x85&&!low(v(a,0x364,a))){
    s.field4b74=(s.field4b74+1)|0;const p=v(a,0xf8,{},v(a,0xe8,0xf)),r=v(a,0x328,{},a),dx=(s.field4b70-p.field0)|0,dy=(s.field4b74-p.field4)|0;
    v(a,0x2c,{field0:(r.field0+dx)|0,field4:(r.field4+dy)|0,field8:(r.field8+dx)|0,fieldc:(r.fieldc+dy)|0});
   }
  }
  if(onShelf)s.field3b6c=20000;
  const events=s.field3068|0;
  if(events&1){
   const target=v(a,0x408);links.assign(s.field3f08,target);
   const sprite=s.field3f14;if(!nil(sprite)){links.assign(sprite.execution.field3b7c,a);sprite.execution.field3b8c=nil(a)?-1:0;invoke(sprite,sprite.execution.field0,0x274,a);}
  }
  if(events&64&&v(a,0x414,a,5)===0){
   const target=v(a,0x408);links.assign(s.field3f08,target);
   if(nil(s.field3f14)){v(a,0x3a0,-1,0x29a);v(a,0x954);}
  }
  if(status.field0&1){
   if(s.field4b30===0x84){
    const r=v(a,0x28),height=(r.fieldc-r.field4)|0,centre=v(a,0x34,{}),above=(floor(centre)-centre.field4)|0;
    if(above<=Math.trunc(height/3)&&!onShelf&&!(v(a,0x27c)>10)){s.field4b30=0x85;v(a,0x8b8,0x85);}
    else{s.field4b30=0x84;v(a,0x8b8,0x84);}
    v(a,0x4a0,status);
   }else if(s.field3e80===100)v(a,0x4ec,1);
   else if(!low(v(a,0x47c))&&manager(a,0xc).field4!==0x4a)return yield* newStateTask(a,11);
   else v(a,0x4ec,1);
  }
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,addGoalTask,basketUnder,pillowUnder,ledgeUnder,bumpNearbyToys};
}
