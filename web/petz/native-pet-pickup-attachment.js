import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSceneCandidateQuery,NATIVE_CHARACTER_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetCasePosition} from './native-pet-case-position.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeScriptAttachmentCore} from './native-script-attachment-core.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAutoRollingBall,isNativeAutoRollingBallTable} from './native-auto-rolling-ball.js';

// GetFreeBallToAttachTo of the four ToySprite3D classes: [ball compared when the attach kind is 1,
// outputs on that ball, outputs otherwise, outputs for other attach kinds]. Sprite_Bone 4946b0,
// Sprite_Milk 49d270, Sprite_Stic 4a3e60, Sprite_Tugs 4a5bd0 (each RET16).
const FREE_BALLS={bone:[4,[2,64],[4,-64],[3,0]],milk:[2,[1,64],[2,-64],[0,0]],stick:[6,[0,64],[6,-64],[3,0]],tug:[0,[4,128],[0,0],[3,64]]};

// CharacterSprite+38c4b6b10..4b6bc1 and+3904b6bd0..4b6c8f.
// +32c4b55e0..4b5702 snapshots CharacterSprite candidates before asking
// their live held-target getter, excluding the receiver itself.
export function createNativePetPickupAttachment(world){
 const fail=name=>{throw Error(`Native pickup attachment requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const nil=value=>value===null||value===0,low=value=>(Number(value)&255)!==0;
 const pet=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePickupAttachmentVirtual!==undefined)return call('invokeNativePickupAttachmentVirtual',actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){
   if(slot===0x394)return attach(actor,...args);
   if(slot===0x358)return createNativePetAreaExit(world).restricted(actor,...args);
   if(slot===0x350)return createNativePetStartupWorldReferences(world).shelfHere();
   if(slot===0x354)return createNativePetCasePosition(world).test(actor,...args);
   if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).drop(actor,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).relativeRectangle(actor,...args);
   if(slot===0x18c)return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
   if(slot===0x100)return actor.execution.field32fc;
  }
  if(pet(table)){
   if(slot===0x32c)return heldByOther(actor,...args);
   if(slot===0x38c)return safe(actor,...args);
   if(slot===0x390)return positionSafe(actor,...args);
   if(slot===0x394)return attach(actor,...args);
   if(slot===0x738)return carrying(actor,...args);
   if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).drop(actor,...args);
   if(slot===0x350)return createNativePetStartupWorldReferences(world).shelfHere();
   if(slot===0x354)return createNativePetCasePosition(world).test(actor,...args);
   if(slot===0x358)return createNativePetAreaExit(world).restricted(actor,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).relativeRectangle(actor,...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0xe8)return createNativeFrameConstraints(world).invoke(actor,table,slot,...args);
   if(slot===0x18c)return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
   if(slot===0x100)return actor.execution.field32fc;
  }
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root||pet(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||isNativeEnchantedBoxTable(table)||table?.address===0x5b64c8||nativeAdoptionBallKind(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table))){ //every ball, chew, disc, doll, plush, EdibleSprite, Auto-Rolling Ball, Enchanted Box and Haunted Box module imports these same bodies, and CursorSprite 5b64c8 keeps them
   if([0x10,0x1c,0x26c,0x270,0x214].includes(slot))return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if([0xfc,0x104].includes(slot))return createNativeScriptAttachmentCore(world).invoke(actor,table,slot,...args);
   if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
   if(slot===0x280||slot===0x288){const bytes=nativeRuntimeMemoryFor(actor).bytes(actor);new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return args[0];}
   if(slot===0x2b0&&FREE_BALLS[nativeStarterToyKind(table)]){const [match,on,off,other]=FREE_BALLS[nativeStarterToyKind(table)],[a,b]=args[0]!==1?other:args[1]===match?on:off;args[2].field0=a;args[3].field0=b;return;}
   if(slot===0x2b0&&isNativeAutoRollingBallTable(table))return createNativeAutoRollingBall(world).invoke(actor,table,slot,...args); //module 10001ac0
   if(slot===0x2b0)return; //4cfdc0 RET16; output references remain unchanged.
  }
  if(slot===0x100&&table?.address===0x5b7648)return actor.execution.field32fc;
  if(slot===0x21c)return createNativeSpriteHolderQuery(world).child(actor,table,slot,...args);
  if(slot===0x18c&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //4206c0, imported by the starter and ball modules too
  if(slot===0x18c&&(isNativeEnchantedBoxTable(table)||table?.address===0x5b64c8))return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]; //GetAdjValue 4206c0: CursorSprite 5b64c8 (a pounce at the cursor) and the Enchanted and Haunted Box roots (ordinal 4111)
  if(typeof world.invokeUnknownNativePickupAttachmentVirtual!=='function')fail(`invokeUnknownNativePickupAttachmentVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return call('invokeUnknownNativePickupAttachmentVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function stack(actor,size){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePickupAttachmentStackBytes',actor,size);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`shared actor and${size} automatic bytes`);
  const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw)};
 }
 function heldByOther(actor,target){
  const {heap,raw,views}=stack(actor,28);for(const off of[0,12,16,20])views.pointers.add(off);
  const vector=views.record(0,12),frames=createNativeWorldFrameOutput(world);let filter=null,allocated=false;
  const free=()=>{allocated=false;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;const storage=call('allocateNativePetConstruction',1);
   if(nil(storage)){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native pickup candidate allocation failed.'),{nativeCode:state.code});}
   vector.field0=storage;heap.bytes(storage).fill(0);allocated=true;
   filter=frames.constructPredicate(views.record(12,16),0);filter.field0=NATIVE_CHARACTER_SCENE_PREDICATE;
   createNativeSceneCandidateQuery(world).query(world.global66a820,vector,filter,0);
   const retired=filter;filter=null;frames.destroyPredicate(retired);
   let found=false;
   for(let index=0;index<vector.field4;index++){const candidate=heap.readPointer(vector.field0,Math.imul(index,4));if(candidate!==actor&&child(candidate,0x100)===target){found=true;break;}}
   free();heap.releaseStackStorage(raw);return Number(found);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(filter)frames.destroyPredicate(filter);if(allocated)free();heap.releaseStackStorage(raw);}throw error;}
 }
 // State machine +8 at +3d00: 45b580 (mov eax,[ecx+4]) in the Pet, breed and Mouse state tables. A pet built in the
 // runtime's memory owns that embedded machine as stateMachine; its execution record's +3d00 is the table's pointer slot.
 function currentState(target){const state=target.stateMachine??target.execution.field3d00,table=state.field0;if(world.invokeNativePickupAttachmentStateVirtual===undefined&&(table===NATIVE_MOUSE_SPRITE_TABLES.state||isNativeBreedStateVtable(table)||[0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address)))return state.field4;return call('invokeNativePickupAttachmentStateVirtual',state,table,8);}
 function safe(actor,target,ball,radius){
  if(low(child(actor,0x32c,target))||child(target,0x18c,8)===100)return 0;
  if(low(child(actor,0x270,target))){
   const result=currentState(target);
   if(result===1||result===2)return 0;
  }else{
   let heldByCursor=false;
   if(low(child(actor,0x10))&&actor.execution.field3d04!==33){const holder=child(target,0x21c);heldByCursor=holder===cursor();}
   if(low(child(actor,0x358,target))||heldByCursor)return 0;
  }
  return child(actor,0x390,target,ball,radius);
 }
 function positionSafe(actor,target,ball,radius){
  const {heap,raw,views}=stack(actor,32);
  try{
   let x=0,y=0;if(low(child(actor,0x10))){const point=child(actor,0xf8,views.record(0,8),ball);x=point.field0;y=point.field4;}
   const left=(x-radius)|0,right=(x+radius)|0,top=(y-radius)|0,bottom=views.record(12,4);bottom.field0=(y+radius)|0;
   const rect=views.record(16,16);child(actor,0x328,rect,target);
   let l=rect.field0,r=rect.field8,t=rect.field4,b=rect.fieldc;
   if(l===r&&t===b){l=(l-1)|0;r=(r+1)|0;t=(t-1)|0;b=(b+1)|0;}
   const result=Number(left<r&&top<b&&right>l&&bottom.field0>t);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // Complete4b6c90..4b6ed2. The third argument is retained but unread;
 // the low byte of the sixth selects direction0 or-1 in ScriptSprite.
 function attach(actor,target,ball,unused,action,secondary,enabled,mode){
  if(nil(target)||low(child(actor,0x358,target))||target===cursor())return;
  if(child(target,0x18c,8)===100||child(target,0x18c,2)===16||!low(child(target,0x214)))return;
  if(low(child(actor,0x350))){const onShelf=Number(child(actor,0x354,target,1))&255;if((Number(child(actor,0x354,actor,1))&255)!==onShelf)return;}
  if(low(child(actor,0x270,target))){const value=currentState(target);if(value===1||value===2)return;}
  child(actor,0x3a0,-1,666);
  const adaptable=child(target,0x18c,5),s=actor.execution;
  if(adaptable===100&&action===-1){
   const fallback=low(child(actor,0x26c,secondary))?secondary.execution.field3cb4:-1;
   const heap=nativeRuntimeMemoryFor(actor),views=createNativeHeapRecordViews(heap,heap.owner(actor));
   child(target,0x2b0,ball,fallback,views.record(0x3cb4,4),views.record(0x3cb8,4));action=s.field3cb4;
   if(child(target,0x18c,0)===6){let mouth=false;if(low(child(actor,0x10)))mouth=ball===child(actor,0xe8,20);target.execution.field3ca4=Number(mouth);}
  }
  if(low(child(target,0x10)))child(target,0x3a0,-1,666);
  else if(low(child(target,0x1c))){
   const heap=nativeRuntimeMemoryFor(target);let view;if(heap){const views=createNativeHeapRecordViews(heap,heap.readPointer(target,0x3d4c));views.pointers.add(44);view=views.record(44,44);}else view=target.execution.field3d4c.field2c;
   if(world.invokeNativePickupAttachmentManagerVirtual===undefined&&heap)createNativePetBiorhythmUpdate(world).traitVirtual(view,view.field0,0x10,100);else call('invokeNativePickupAttachmentManagerVirtual',view,view.field0,0x10,100);
   child(target,0x3a0,-1,666);
  }
  else{child(target,0x104);child(target,0x220,actor,0);child(target,0x280,0);}
  child(actor,0xfc,target,low(enabled)?0:-1,mode,ball,action);
  if(world.moveNativePickupAttachmentToArea!==undefined)call('moveNativePickupAttachmentToArea',world.global66a810,target,s.field3430,0);
  else createNativeSceneMembership(world).moveToArea(world.global66a810,target,s.field3430,0);
 }
 // Pet+7384f5d20..4f5e7e maintains both directions of the carried-Pet
 // relationship before adjusting the head rotation's lower limit.
 function carrying(actor,target){
  const s=actor.execution,services=new Proxy(world,{get(object,key){const value=Reflect.get(object,key,object);if(value!==undefined)return typeof value==='function'?value.bind(world):value;if(key==='resolveReferenceLinkHead')return(resource,offset)=>(resource.execution??resource)[`field${offset.toString(16)}`];}}),links=createNativeReferenceLink(services);
  if(!nil(s.field3ef4)){
   const ref=s.field3ef4.execution.field3ed8;if(!nil(ref.fieldc)){links.detach(ref);ref.fieldc=null;}
   s.field3ef4.execution.flag490c=1;child(s.field3ef4,0x220,0,0);
  }
  if(!nil(target)){
   links.assign(s.field3ee8,target);links.assign(s.field3ef4.execution.field3ed8,actor);child(s.field3ef4,0x220,actor,0);
   createNativeFudgerControls(actor,world).setLowerLim(0x4c0,30);
  }else{
   const ref=s.field3ee8;if(!nil(ref.fieldc)){links.detach(ref);ref.fieldc=null;}
   createNativeFudgerControls(actor,world).setLowerLim(0x4c0,s.field4b64.field49cc);
  }
 }
 return{invoke,heldByOther,safe,positionSafe,attach,carrying};
}
