import {createNativeTreasureChest} from './native-treasure-chest.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeCaseHostAdd,nativeCaseRefusesToy} from './native-case-host-add.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativePetStatePouncing} from './native-pet-state-pouncing.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeToyUse} from './native-toy-use.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
// Basket type4f9020, peer4f9120, idle4f91f0 and clipping4f93b0.
export function createNativePetBasketHelpers(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native basket helpers require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native basket helpers require synchronous ${n}.`);return r;},links=createNativeReferenceLink(world),fallback=createNativePlanLonely(world);
 function automatic(actor){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetBasketHelpersStackBytes',actor,16);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native basket helper requires shared actor and16 automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function trait(actor){const info=actor.execution.field4b64,heap=nativeRuntimeMemoryFor(info),value=nativePetzInfoTraits(heap.readPointer(info,0x9b0))[8],table=value.field0;return createNativePetBiorhythmUpdate(world).traitVirtual(value,table,0xc);}
 function invoke(a,t,slot,...args){
  if(world.invokeNativeBasketHelperVirtual!==undefined)return call('invokeNativeBasketHelperVirtual',a,t,slot,...args);
  if(known(t)){if(slot===0x4ac)return type(a,args[0]);if(slot===0x4b0)return peer(a,args[0]);if(slot===0x4b8)return idle(a,args[0]);if(slot===0x4bc)return clip(a,args[0]);if(slot===0x424)return createNativeScriptSpriteSelection(world).invoke(a,t,slot,...args);if([0x2b8,0x72c,0x318,0x328,0x8b8].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x8c0)return createNativePetStatePouncing(world).invoke(a,t,slot,...args);if(slot===0x1bc)return createNativeAlpoDropTargets(world).invoke(a,t,slot,...args);return fallback.ownerVirtual(a,t,slot,...args);}
  if(nativeFamilyRoomToyKind(t)==='bask'&&[0x248,0x24c,0x220,0x274].includes(slot))return createNativeToyUpdateVirtuals(world)(a,t,slot,...args); //Sprite_Bask 4932c0/4932f0, Alpo 4a86e0, SetUsed 4a88f0
  if(isNativeLairTable(t)||t===NATIVE_CASE_TABLES.root){if(slot===0x248||slot===0x24c){args[0].field0=0;args[0].field4=0;return args[0];}if(slot===0x220)return setNativeAlpoHolder(a,world,...args);if(slot===0x274)return t===NATIVE_CASE_TABLES.root?createNativeCasePhases(world).root(a,t,slot,...args):createNativeToyUse(world,invoke).use(a,...args);if(slot===0x2a8)return createNativeAlpoEventSound(world,invoke).handle(a,...args);}
  return call('invokeUnknownNativeBasketHelperVirtual',a,t,slot,...args);
 }
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args),m=(a,slot,...args)=>{const object=a.execution.field3d50;if(slot===8&&object.field0?.address===0x5bf1ec&&world.invokeNativeLonelyPlanManagerVirtual===undefined&&world.callNativePetManagerVirtual===undefined)return createNativeGoalManagerQueries(world).invoke(object,object.field0,slot,...args);return fallback.managerVirtual(a,object,object.field0,slot,...args);};
 function type(actor,target){const st=automatic(actor);try{let result;if(nil(call('getShlGlobals').field30))result=1;else{const age=trait(actor),other=v(actor,0x4b0,target);if(!nil(other)){const otherAge=trait(other);result=age>30||otherAge>30?0:2;}else{const first=v(actor,0x318,st.views.record(0,8),target),second=v(actor,0x318,st.views.record(8,8),actor),y=second.field4,otherY=first.field4;result=y>otherY?2:age>30?1:low(v(actor,0x2b8,50))?1:2;}}st.release();return result;}catch(e){if(Number.isInteger(e?.nativeCode))st.release();throw e;}}
 function peer(actor,target){const st=automatic(actor);for(const n of[0,4,8,12])st.views.pointers.add(n);const ref=st.views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
  function unlink(){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}
  try{let result=null;if(low(v(actor,0x424,ref,-1))){const selected=ref.fieldc,accepted=low(invoke(selected,selected.execution.field0,0x1bc,target)),current=ref.fieldc;result=accepted?current:null;}unlink();st.release();return result;}catch(e){if(Number.isInteger(e?.nativeCode)){links.destroy(ref,0);st.release();}throw e;}
 }
 function clip(actor,enabled){const st=automatic(actor),s=actor.execution;try{if(low(enabled)){s.flag32a0=1;s.field32a4=-32000;s.field32b8=0;const target=s.field4b1c,table=s.field0;invoke(actor,table,0x328,st.views.record(0,16),target);const rect=st.views.record(0,16),left=rect.field0,right=rect.field8,top=rect.field4,bottom=rect.fieldc;s.field32b4=(bottom-50)|0;s.field32a8=(left-300)|0;s.field32b0=(right+300)|0;s.field32ac=(top-300)|0;}else s.flag32a0=0;st.release();}catch(e){if(Number.isInteger(e?.nativeCode))st.release();throw e;}}
 function idle(actor,initial){const s=actor.execution,type=s.field3e84;
  if(type===1){const table=s.field0,action=nil(call('getShlGlobals').field30)?607:295;return invoke(actor,table,0x8b8,action);}
  if(type===3){if(low(initial))v(actor,0x8b8,289);return v(actor,0x8b8,296);}
  if(type!==2)return;v(actor,0x3ac);if(low(initial))v(actor,0x8b8,288);
  if(!nil(call('getShlGlobals').field30)&&!nil(m(actor,8,12,0,0,0))){v(actor,0x3ac);return v(actor,0x8c0,1462);}
  if(v(actor,0x72c,actor,0)<50&&low(v(actor,0x2b8,10))){v(actor,0x3ac);return v(actor,0x8b8,299);}
  if(!nil(v(actor,0x4b0,s.field4b1c))&&low(v(actor,0x2b8,25))){v(actor,0x3ac);const mode=s.field3e88,table=s.field0;return invoke(actor,table,0x8b8,mode===2?300:301);}
  if(low(v(actor,0x2b8,20))){const table=s.field0,cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite');invoke(actor,table,0x6c0,cursor);v(actor,0x8b8,297);return v(actor,0x8b8,297);}return v(actor,0x8b8,298);
 }
 function host(receiver,table,slot,...args){if(world.invokeNativeBasketHostVirtual!==undefined)return call('invokeNativeBasketHostVirtual',receiver,table,slot,...args);if(table===NATIVE_CASE_TABLES.host){if(world.invokeNativeBasketCaseHostVirtual!==undefined)return call('invokeNativeBasketCaseHostVirtual',receiver,table,slot,...args);if(slot===0x14){const actor=args[0];if(nativeCaseRefusesToy(actor.execution)||!(actor.execution.field39a8&2)||!low(createNativeGoalTargetTypes(world).invoke(actor,actor.execution.field0,0x20)))return 0;return world.invokeNativeBasketCaseToyAdmission!==undefined?call('invokeNativeBasketCaseToyAdmission',receiver,actor,args[1]):createNativeCaseHostAdd(world).admit(receiver,actor,args[1]);}}const heap=nativeRuntimeMemoryFor(receiver);if(table===NATIVE_LAIR_TABLES.host&&heap){const actor=createNativeActorStorage(heap,heap.owner(receiver));if(isNativeLairTable(actor.execution.field0))return createNativeLairPhases(world).invokeHost(actor,table,slot,...args);}if(nativeFamilyRoomToyHostKind(table)==='chest'&&heap&&slot===0x14)return createNativeTreasureChest(world).moveInside(createNativeActorStorage(heap,heap.owner(receiver)),...args);if(nativeFamilyRoomToyHostKind(table)==='bask'&&heap&&slot===0x14)return createNativeSpriteBask(world).moveInside(createNativeActorStorage(heap,heap.owner(receiver)),...args); /*Sprite_Bask Host +14 493530*/if(nativeFamilyRoomToyHostKind(table)==='hole'&&slot===0x14){createNativeSceneMembership(world).moveToArea(world.global66a810,args[0],receiver,-1);return 1;} /*a dog burying its toy: Sprite_Hole Host +14 49bdd0 centres and clips (the membership add), then Host::MoveAlpoInside 4c1c60*/return call('invokeUnknownNativeBasketHostVirtual',receiver,table,slot,...args);}
 return{invoke,host,type,peer,clip,idle};
}
