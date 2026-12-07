import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalTargetReadiness} from './native-pet-goal-target-readiness.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePetFoodSelection} from './native-pet-food-selection.js';
import {createNativePetFoodPreference} from './native-pet-food-preference.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {createNativePetGoalTargetPredicate} from './native-pet-goal-target-predicate.js';
import {createNativeCatMouseFood} from './native-cat-mouse-food.js';
import {createNativeCatFishFood} from './native-cat-fish-food.js';

// Eat descriptor+c53c040..53c5eb, including its priority switch table.
// The supplied-food branch scores affinity; automatic selection leaves that
// score at zero. Urgent/held food multiplies the resulting weight by ten.
export function createNativeGoalEatFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native eat filter requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native eat filter requires synchronous ${name}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 const inherited=createNativeGoalChaseFilter(world).child;
 const mouseFood=(actor,target)=>world.isNativeCatMouseFood===undefined?createNativeCatMouseFood(world).isMouseFoodFor(actor,target):call('isNativeCatMouseFood',actor,target);
 function child(actor,slot,...args){const table=actor.execution.field0;
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x798)return createNativePetGoalTargetPredicate(world).invoke(actor,table,slot,...args);
   if(slot===0x4e0)return createNativePetFoodSelection(world).invoke(actor,table,slot,...args);
   if(slot===0x4dc)return createNativePetFoodPreference(world).invoke(actor,table,slot,...args); //4fea20 MeetFoodFinickinessRequirement (53c529)
   if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x7f0||slot===0x7f4)return createNativePetGoalTargetReadiness(world).invoke(actor,table,slot,...args);
  }
  return inherited(actor,table,slot,...args);
 }
 function current(manager){const table=manager.field0;if(world.invokeNativeGoalEatManagerVirtual!==undefined)return call('invokeNativeGoalEatManagerVirtual',manager,table,0xc);if(table?.address===0x5bf1ec)return nativePetTokenArray(manager.field14,'goal')[0];return call('invokeUnknownNativeGoalEatManagerVirtual',manager,table,0xc);}
 function filter(descriptor,owner,mode,priority,priorityOut,first,second,_value28,_value2c,_value30){
  const heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native eat filter requires shared actor.');
  const bytes=call('getNativeGoalEatFilterStackBytes',96);if(!(bytes instanceof Uint8Array)||bytes.length!==96)throw Error('Native eat filter requires exact96-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let active=[],data=null;
  const finish=value=>{heap.releaseStackStorage(raw);return value;};
  const ref=(offset,target)=>{for(const n of[0,4,8,12])views.pointers.add(offset+n);const r=constructNativeSpriteReference(views.record(offset,16));active.push(r);links.assign(r,target);return r;};
  const retire=r=>{active=active.filter(x=>x!==r);r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);};
  try{
   const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
   if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return finish(0);
   if(low(child(actor,0x47c))&&!low(allowInfant))return finish(0);
   if(low(child(actor,0x480))&&!low(allowChild))return finish(0);
   if(mode!==0&&mode!==1&&mode!==3)return finish(0);
   if(nil(call('getShell').field30))return finish(0);
   if(!nil(first.fieldc)){if(child(first.fieldc,0x18c,0)===4)return finish(0);if(child(first.fieldc,0x18c,0)===5)return finish(0);}
   const hunger=child(actor,0x72c,actor,1),fishFood=createNativeCatFishFood(world);
   // Social awareness supplies the bowl. The food goal must retain its live
   // fish child, while the same bowl remains a water source for other pets.
   if(hunger<20){const fish=fishFood.targetFor(actor,first.fieldc);if(fish)links.assign(first,fish);}
   const supplied=first.fieldc;let relationship=0;
   if(!nil(supplied)&&supplied!==nullSprite()){
    if(low(child(actor,0x35c,supplied))&&!low(child(first.fieldc,0x260)))return finish(0);
    const target=first.fieldc;if(target===cursor())return finish(0);
    if(child(target,0x18c,12)<=50&&!mouseFood(actor,target)&&!fishFood.isFishFoodFor(actor,target))return finish(0); //Port food options leave original adjectives intact.
    if(!low(child(actor,0x7f0,first.fieldc)))return finish(0);
    if(hunger>10){const holder=child(actor,0x33c,first.fieldc);if(holder!==cursor()&&low(child(actor,0x7f4,first.fieldc)))return finish(0);}
    const empty=ref(32,nullSprite()),selected=first.fieldc;
    if(selected!==empty.fieldc){
     const targetRef=ref(16,selected),value=views.record(64,32);data=value;
     value.field4=100;value.field8=100;value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0;
     const personality=child(actor,0x2ec);relationship=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,value,targetRef):call('evaluateNativeSocialGoalRelationship530b00',personality,value,targetRef);
     data=null;value.field0=0x5b6888;retire(targetRef);
    }
    retire(empty);
   }else{const selected=child(actor,0x4e0);links.assign(first,selected);if(nil(first.fieldc))return finish(0);}
   let clearSecond=nil(second.fieldc);if(!clearSecond){const empty=nullSprite();clearSecond=second.fieldc===empty;}
   if(clearSecond){
    const empty=ref(48,nullSprite());links.assign(second,empty.fieldc);retire(empty);
   }else {const empty=nullSprite();if(first.fieldc===empty)return finish(0);}
   const energy=child(actor,0x72c,actor,0),target=first.fieldc,special=!nil(target)&&child(target,0x18c,7)===14;
   let multiplier=1;
   if(hunger<10&&energy>10&&!special){priorityOut.field0=99;multiplier=10;}
   else {
    let held=false;if(hunger<95){const holder=child(actor,0x33c,first.fieldc);held=holder===cursor()&&!special;}
    if(held){priorityOut.field0=98;multiplier=10;}
    else if(low(child(actor,0x798,first.fieldc))){
     if(![3,5,6,19,21].includes(priority))return finish(0);
     let urgent=false;
     if(low(child(actor,0x4dc,first.fieldc))){
      const goal=current(actor.execution.field3d50);
      if(goal.field4!==7)urgent=true;
      else {const manager=actor.execution.field3d50,captured=first.fieldc;urgent=current(manager).field8.fieldc!==captured;}
     }
     if(urgent){priorityOut.field0=99;multiplier=10;}else priorityOut.field0=75;
    }else {if(hunger>=20)return finish(0);priorityOut.field0=75;}
   }
   return finish(Math.trunc(((Math.trunc(relationship/3)+50)|0)*multiplier)|0);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(data)data.field0=0x5b6888;for(const r of active.reverse())links.destroy(r,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter,child};
}
