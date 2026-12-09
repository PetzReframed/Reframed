import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeMouseTraitMapping} from './native-mouse-trait-mapping.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeMouseActivity} from './native-mouse-activity.js';
import {createNativeMouseProximity} from './native-mouse-proximity.js';
import {createNativeMousePetProximity} from './native-mouse-pet-proximity.js';
import {createNativeMouseTargetSelection} from './native-mouse-target-selection.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {NATIVE_LAIR_TABLES,isNativeLairTable} from './native-family-room-lair.js';
import {createNativeMouseTarget} from './native-mouse-target.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
// Entire embedded Mouse state1,52ad70..52b770. Stack offsets are relative
// to the original post-prologue ESP; owned arrays retain native unwind order.
export function createNativeMouseIdleState(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Mouse idle requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Mouse idle requires synchronous ${name}.`);return r;},nil=x=>x===0||x===null,low=x=>(Number(x)&255)!==0;
 const state=a=>a.execution??a,invoke=(a,t,slot,...args)=>{
  if(world.invokeNativeMouseActivationVirtual!==undefined)return call('invokeNativeMouseActivationVirtual',a,t,slot,...args);
  if((t?.address??t)===0x5a95bc)return createNativePetBiorhythmUpdate(world).traitVirtual(a,t,slot,...args);
  if(t===NATIVE_LAIR_TABLES.host&&slot===0x14){const heap=nativeRuntimeMemoryFor(a);if(!heap)throw Error('Native Mouse Lair admission requires shared Host.');const owner=createNativeActorStorage(heap,heap.owner(a));if(owner.execution.field3430!==a||!isNativeLairTable(owner.execution.field0))throw Error('Native Mouse Lair admission requires canonical embedded Host owner.');return createNativeLairPhases(world).invokeHost(owner,t,slot,...args);}
  if(t===NATIVE_MOUSE_SPRITE_TABLES.root){
   if(slot===0x4b0)return createNativeMouseTraitMapping(world).map(a,...args);
   if(slot===0x84)return createNativeStackReset(a,world).resetScriptStack(...args);
   if(slot===0x4b4)return createNativeMouseTraitMapping(world).atLeastHalf(a,...args);
   if(slot===0x4a0)return createNativeMouseActivity(world).canActivate(a);
   if(slot===0x45c)return createNativeMouseActivity(world).otherMouse(a);
   if(slot===0x484)return createNativeMouseProximity(world).nearby(a,...args);
   if(slot===0x488)return createNativeMouseProximity(world).close(a,...args);
   if(slot===0x48c)return createNativeMousePetProximity(world).evaluate(a);
   if(slot===0x49c)return createNativeMouseTargetSelection(world).select(a);
   if(slot===0x2b8)return createNativePetGoalPause(world).child(a,t,slot,...args);
   if(slot===0x364||slot===0x318)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x4a4)return createNativeMouseTarget(world).target(a);
   if(slot===0x4ac)return createNativeMouseTarget(world).index();
   if(slot===0xdc)return createNativePetStateGaze(a,world).setGaze(...args);
   if(slot===0xac)return createNativeStoredActions(a,world).pushStoredAction(...args);
   if(slot===0x380)return createNativePetCandidateSelection(world).select(...args);
  }
  if(slot===0x34&&isNativeAlpoDrawPointTable(t)){const p=createNativeFramePointVirtuals(world).invoke(a,t,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}
  if(slot===0x38&&isNativeAlpoDrawPointTable(t))return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);
  if((isNativeFamilyRoomAreaTable(t)||(isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t))||isNativeEditorAreaTable(t))&&slot===0xd0)return createNativeMouseTarget(world).hosts(); //Editor +d0: Area::GetLairList 4ad550
  // Editor+e4 imports false4b2670; +e8 is1000b420: live vector count!=0.
  if(isNativeEditorAreaTable(t)){if(slot===0xe4)return 0;if(slot===0xe8){const h=nativeRuntimeMemoryFor(a),b=h.bytes(a,0xd04,4);return Number(new DataView(b.buffer,b.byteOffset,4).getInt32(0,true)!==0);}}
  // Family Room.env+e4 imports false4b2670; +e8 is its true100034e0.
  if((isNativeNurseryAreaTable(t)||isNativeAdoptionAreaTable(t))&&(slot===0xe4||slot===0xe8))return 0; //Both Adoption slots import4b2670 (false).
  if(isNativeSceneAreaTable(t)&&(slot===0xe4||slot===0xe8))return createNativeSceneAreaVirtuals(world).flags(t,slot);
  if(isNativeFamilyRoomAreaTable(t)&&(slot===0xe4||slot===0xe8))return Number(slot===0xe8);
  if(t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(t)){
   if(slot===0xe4||slot===0xe8)return 0; //4b2670 XOR AL,AL; RET
   if(slot===0xd0){const heap=nativeRuntimeMemoryFor(a),views=createNativeHeapRecordViews(heap,heap.owner(a));views.pointers.add(0x680);return views.record(0x680,12);}
  }
  throw Error(`Native Mouse idle requires virtual +${slot.toString(16)} table ${t?.address?.toString(16)??'unknown'}.`);
 };
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function execute(actor,enter,leave){
  const s=state(actor),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseIdleStackBytes',actor,0x78);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x78)throw Error('Native Mouse idle requires shared actor and0x78 stack bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=o=>views.record(o,8),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),links=createNativeReferenceLink(world);
  let vector=null,predicate=null,predicates=null;
  function dispose(){if(predicate){const p=predicate;predicate=null;try{predicates.destroy(p);}catch(e){if(Number.isInteger(e?.nativeCode)&&vector&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector=null;}throw e;}}if(vector){const p=vector.field0;vector=null;if(!nil(p))call('freeNativePetConstruction',p);}}
  const change=id=>createNativeMouseStateActivation(world).change(actor,id);
  function trait(index,slot,...args){const backing=heap.readPointer(actor,0x3d4c),tv=createNativeHeapRecordViews(heap,backing);tv.pointers.add(index*44);const t=tv.record(index*44,44);return invoke(t,t.field0,slot,...args);}
  function clear(link){if(!nil(link.fieldc)){if(link.field4!==link)links.detach(link);link.fieldc=null;}}
  function chance(index,a,b){const table=s.field0,threshold=invoke(actor,table,0x4b0,index,a,b);return low(invoke(actor,table,0x2b8,threshold));}
  function run(){
   let disabled=false;if(s.flag3d5c){const scene=world.global66a820;disabled=world.nativeSceneOptions?world.nativeSceneOptions.cockroachesDisabled(scene):!low(invoke(scene,state(scene).field0,0xe4));}
   let otherDisabled=false;if(!s.flag3d5c){const scene=world.global66a820;otherDisabled=world.nativeSceneOptions?world.nativeSceneOptions.mouseHolesClosed(scene):!low(invoke(scene,state(scene).field0,0xe8));}
   if(disabled||otherDisabled)return;
   if(low(enter)){s.field31f8=0;s.flag3d64=0;s.field3d68=0;clear(s.field3d70);v(0xdc,0,0,0,2500,0);v(0xac,28,-1,0);if(nil(v(0x380,actor,0,0,2,0,32,-1)))s.flag3da0=1;}
   if(low(leave)){s.flag3da0=0;return;}
   if(s.flag3da1){const table=s.field0;s.flag3da1=0;invoke(actor,table,0x220,cursor(),0);links.assign(s.field3d90,cursor());v(0xb8,10,-1,1,0,-1);change(6);return;}
   if(s.field3d68<0)s.field3d68=0;
   if(s.field3d68>100){
    s.field3d68=0;const target=v(0x4a4);invoke(target,state(target).field0,0x34,point(0x20));v(0x38,point(0x30),point(0x20).field0,point(0x20).field4);trait(0,0x14,5);
    views.pointers.add(0x38);vector=views.record(0x38,12);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
    const local=new Proxy(world,{get(w,k){if(k==='invokeNativeAdjectivePredicateActorVirtual')return createNativePetSocialObjects(world).actorVirtual;if(k==='invokeNativeSceneCandidatePredicate')return (r,t,slot,...a)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(r,t,slot,...a):call(k,r,t,slot,...a);return Reflect.get(w,k);}});
    predicates=createNativeAdjectivePredicate(local);
    predicate=predicates.construct(heap.bytes(raw,0x44,0x34),0);predicates.append(predicate,7,0,7);
    const count=createNativeSceneCandidateQuery(local).query(world.global66a820,vector,predicate,0);
    let candidate=s.flag3d5c?v(0x380,actor,0,0,12,1,2,-1):v(0x380,actor,0,0,12,1,2,8,2,20,-1);
    if(low(v(0x364,candidate)))candidate=null;
    let selected=null;
    if(count<=0){if(!nil(candidate)){selected=candidate;trait(0,0x14,20);trait(1,0x18,20);trait(2,0x18,20);}}
    else{
     for(let i=0;i<count;i++){
      let item=heap.pointerWords(vector.field0)[i];if(low(v(0x364,item)))continue;
      item=heap.pointerWords(vector.field0)[i];v(0x318,point(0x28),item);v(0x34,point(0x30));const dx=(point(0x28).field0-point(0x30).field0)|0,dy=(point(0x28).field4-point(0x30).field4)|0,sum=(Math.imul(dx,dx)+Math.imul(dy,dy))|0,distance=Math.sqrt(sum),rounded=Number.isFinite(distance)?Math.trunc(distance+0.5):0;
      if(rounded<100){trait(0,0x14,10);trait(1,0x18,10);trait(2,0x18,5);}
     }
     const index=(call('nextRandom')>>2)%count;selected=heap.pointerWords(vector.field0)[index];if(low(v(0x364,selected)))selected=null;
    }
    if(!nil(selected)&&!s.flag3da3&&low(v(0x2b8,90))){trait(0,0x10,100);trait(1,0x10,10);trait(2,0x10,10);}
    if(s.flag3d5c)links.assign(s.field3d70,v(0x49c));
    if(chance(2,100,0)&&!nil(selected))links.assign(s.field3d70,selected);
    else if(chance(3,0,100))links.assign(s.field3d70,v(0x49c));else clear(s.field3d70);
    let threshold=0;if(!nil(call('getShlGlobals'))&&call('getShlGlobals').flag2b)threshold=70;
    const wants=chance(1,100,threshold)&&!low(v(0x4b4,1));
    const table=s.field0,traitValue=trait(0,0xc);
    let activate=low(invoke(actor,table,0x2b8,traitValue))&&low(v(0x4a0))&&!nil(s.field3d7c)&&wants&&!low(v(0x48c))&&!low(v(0x484,0));
    if(activate){const captured=s.field0;activate=!low(invoke(actor,captured,0x484,cursor()));}
    if(activate&&(!s.flag3d5c||!nil(candidate))&&state(v(0x45c)).field3d04!==2){
     if(s.flag3d5c&&low(v(0x2b8,25))){trait(1,0x10,100);trait(0,0x10,0);}
     else{s.field3d60=v(0x4ac);v(0x84,2,5);s.field31f8=0;change(2);dispose();return;}
    }
    dispose();
   }else s.field3d68=(s.field3d68+1)|0;
   const mask=world.popNativeMouseIdleScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativeMouseIdleScript',actor);
   if(mask&1){if(s.flag3d64)return;s.flag3d64=1;const scene=world.global66a820,hosts=invoke(scene,state(scene).field0,0xd0),index=s.field3d60;if(hosts.field4>index){const hostActor=heap.pointerWords(hosts.field0)[index],host=state(hostActor).field3430;invoke(host,host.field0,0x14,actor,0);}return;}
   const target=v(0x4a4),targetTable=state(target).field0,table=s.field0,result=invoke(target,targetTable,0x34,point(0x28));invoke(actor,table,0x38,point(0x14),result.field0,result.field4);
  }
  try{run();heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode)){dispose();heap.releaseStackStorage(raw);}throw e;}
 }
 return{execute,invoke};
}
