import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeSignedRound} from './color-state.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {nativePetSocialDispatchFor} from './native-pet-social-awareness.js';
// Complete528c30..528f5b. Owns two separate case-reference lifetimes and an
// owning16-byte reference vector; only native exceptions enter C++ cleanup.
// Unknown child virtuals remain explicit.490880 uses the490590 fixed-point tables.
 //490590 initializes257 entries at integer angles-128..128 using pi/128.
 const sine=Int32Array.from({length:257},(_,i)=>nativeSignedRound(Math.sin((i-128)*Math.PI/128)*256));
 const cosine=Int32Array.from({length:257},(_,i)=>nativeSignedRound(Math.cos((i-128)*Math.PI/128)*256));
//490880: move a point by distance along a Petz angle through the490590 tables;
//readOutside(address,index) resolves indices beyond -128..128 (native table overrun).
export function translateNativePoint490880(point,angle,distance,readOutside){
 const index=angle>128?(angle-256)|0:angle< -128?(-256-angle)|0:angle;
 const read=(values,address)=>index>=-128&&index<=128?values[index+128]:readOutside(address,index);
 const x=Math.trunc(Math.imul(read(sine,0x669070),distance)/256);point.field0=(point.field0-x)|0;
 const y=Math.trunc(Math.imul(read(cosine,0x669474),distance)/256);point.field4=(point.field4+y)|0;
}
const orderServicesByWorld=new WeakMap();
function orderServicesFor(world){
 if(!world||(typeof world!=='object'&&typeof world!=='function'))return{output:createNativeWorldFrameOutput(world),query:createNativeSceneCandidateQuery(world)};
 let services=orderServicesByWorld.get(world);
 if(services===undefined){services={output:createNativeWorldFrameOutput(world),query:createNativeSceneCandidateQuery(world)};orderServicesByWorld.set(world,services);}
 return services;
}
export function createNativePetLocomotionCase(world){
 const fail=n=>{throw new Error(`Native pet locomotion case requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=v=>v===null||v===0,low=v=>(Number(v)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),state=a=>a.execution??a;
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
 function invoke(actor,table,slot,...args){
  if(slot===0x54c&&known(table))return run(actor);
  if(world.invokeNativePetLocomotionCaseVirtual!==undefined)return call('invokeNativePetLocomotionCaseVirtual',actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(slot===0x260)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if(known(table)&&[0x374,0x2b8].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
  if([0x298,0x274].includes(slot)&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(slot===0x298&&isNativeEnchantedBoxTable(table))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if([0x298,0x274].includes(slot)&&(nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return createNativeToySpawn(world).toyVirtual(actor,table,slot,...args); //starter and ball modules: Alpo velocity 4a89e0, SetUsed 4a88f0 or the class body
  if(slot===0x298&&(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)))return setNativeAlpoVelocity(actor,...args); //shared Alpo +298 import, as the brush
  if(slot===0x274&&(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(slot===0x274&&isNativeEnchantedBoxTable(table))return; //Enchanted Box +274 10002300 is RET 4
  if(known(table)&&slot===0x33c)return createNativeSpriteHolderQuery(world).invoke(actor,table,slot,...args);
  if(known(table)&&slot===0x1b8)return isBefore(actor,...args);
  if(known(table)&&slot===0x384)return createNativePetSocialObjects(world).query(actor,...args);
  if(known(table)&&slot===0x350)return refs.shelfHere();
  if(slot===0x28||known(table)&&slot===0x328)return nativePetSocialDispatchFor(world)(actor,table,slot,...args);
  if(world.invokeNativePetLocomotionVirtual!==undefined)return call('invokeNativePetLocomotionVirtual',actor,table,slot,...args);
  return call('invokeUnknownNativePetLocomotionVirtual',actor,table,slot,...args);
 }
 const child=(a,slot,...args)=>invoke(a,state(a).field0,slot,...args);
 const overlap=(a,b)=>b.field0<a.field8&&b.field4<a.fieldc&&b.field8>a.field0&&b.fieldc>a.field4;
 // Alpo::IsBefore4a7a70..4a7bb0, including both order modes and native cleanup.
 function isBefore(actor,target,mode){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor for order query');
  const raw=heap.registerStackStorage(new Uint8Array(28)),views=createNativeHeapRecordViews(heap,raw);
  for(const o of[0,12,16,20])views.pointers.add(o);
  const vector=views.record(0,12),predicate=views.record(12,16),services=orderServicesFor(world),output=services.output;
  vector.field0=null;vector.field4=0;vector.field8=0;
  let stage=-1;
  const retire=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{
   const allocation=call('allocateNativePetConstruction',1);
   if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native order allocation failure.'),{nativeCode:e.code});}
   heap.bytes(allocation).fill(0);vector.field0=allocation;stage=0;
   let accepted=false;
   if(!low(mode)){const first=state(actor).field3b94,table=state(target).field0,other=known(table)||isNativeCaseTable(table)?target:call('castNativeLocomotionOrderTarget',target,0,0x63bf78,0x63bfb0,1);accepted=first<state(other).field3b94;}
   else{
    output.constructPredicate(predicate);stage=1;
    services.query.query(world.global66a820,vector,predicate,2,null,false,output.invokePredicate);
    stage=0;output.destroyPredicate(predicate);
    const count=vector.field4,storage=vector.field0,slots=nativeRuntimePointerSlots(storage);
    if(slots!==null&&count<=slots.count){
     for(let i=0;i<count;i++)if(slots.read(i*4)===actor){for(++i;i<count;i++)if(slots.read(i*4)===target){accepted=true;break;}if(accepted)break;}
    }else{
     const pointers=heap.pointerWords(storage);
     for(let i=0;i<count;i++)if(pointers[i]===actor){for(++i;i<count;i++)if(pointers[i]===target){accepted=true;break;}if(accepted)break;}
    }
   }
   stage=-1;retire();heap.releaseStackStorage(raw);return Number(accepted);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0)retire();heap.releaseStackStorage(raw);}throw error;}
 }
 function translate(point,angle,distance){return translateNativePoint490880(point,angle,distance,(address,index)=>call('readNativeLocomotionTrigOutsideTable',address,index));}
 function run(actor){
  const s=state(actor);let reference=null,vector=null,stage=-1;
  function retireCase(){const r=reference;reference=null;stage=-1;r.field0={address:0x5b1524};links.destroy(r,0);}
  function atPointer(pointer,i){const heap=nativeRuntimeMemoryFor(pointer);if(!heap)fail('shared reference-vector backing');const owner=heap.owner(pointer),base=heap.bytes(pointer).byteOffset-heap.bytes(owner).byteOffset+i*16,v=createNativeHeapRecordViews(heap,owner);for(const n of [0,4,8,12])v.pointers.add(base+n);const projected=v.record(base,16),reference=heap.resolvePointer(heap.token(projected));if(reference!==projected)for(const n of [0,4,8,12])Object.defineProperty(reference,`field${n.toString(16)}`,{configurable:true,get:()=>heap.readPointer(owner,base+n),set:value=>heap.writePointer(owner,base+n,value)});return reference;}
  function retireVector(){const pointer=vector.field0,count=vector.field4;stage=-1;for(let i=0;i<(count>>>0);i++){const ref=atPointer(pointer,i),table=ref.field0;if(table===NATIVE_SPRITE_REFERENCE_LINK_VTABLE||table?.address===0x5b1524)links.destroy(ref,0);else call('invokeNativeLocomotionReferenceVirtual',ref,table,8,0);}if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}
  const at=i=>atPointer(vector.field0,i);
  const random=(lo,hi)=>(((call('nextRandom')>>2)%((hi-lo+1)|0))+lo)|0;
  try{
   if(low(child(actor,0x350))){reference=refs.caseReference();stage=0;const accepted=low(child(actor,0x1b8,reference.fieldc,1));retireCase();
    if(accepted){reference=refs.caseReference();stage=1;const target=reference.fieldc,own=child(actor,0x28),other=child(target,0x28),intersects=overlap(own,other);retireCase();if(intersects)return;}
   }
   const raw=call('allocateNativePetConstruction',1);if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native locomotion temporary allocation failure.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);vector={field0:raw,field4:0,field8:0};stage=2;
   const count=child(actor,0x384,0,0,vector,0,0),rect=child(actor,0x28),left=(rect.field0+10)|0,top=(rect.field4+10)|0,right=(rect.field8-10)|0,bottom=(rect.fieldc-10)|0;
   for(let i=0;i<count;i++){
    let target=at(i).fieldc;if(nil(target)||target===s.field3dd4||!nil(child(actor,0x33c,target)))continue;
    if(child(at(i).fieldc,0x18c,8)>=100)continue;
    const attachment=state(at(i).fieldc).field3b64;if(nil(attachment)||nil(castNativeStartupArea(attachment,world)))continue;
    const out={};child(actor,0x328,out,at(i).fieldc);
    if(!(left<out.field8&&top<out.fieldc&&right>out.field0&&bottom>out.field4))continue;
    const delta={field0:0,field4:0};
    if(!low(child(at(i).fieldc,0x260))){const distance=random(5,15),angle=child(actor,0x374,actor),next=(angle+random(-40,40))|0;world.translateNativeLocomotionPoint490880===undefined?translate(delta,next,distance):call('translateNativeLocomotionPoint490880',delta,next,distance);const selected=at(i).fieldc,y=delta.field4,x=delta.field0;child(selected,0x298,{},x,y);}
    if(low(child(actor,0x2b8,80)))child(at(i).fieldc,0x274,actor);
   }
   retireVector();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===0||stage===1)retireCase();else if(stage===2)retireVector();}throw error;}
 }
 return {run,invoke,isBefore,translate};
}
