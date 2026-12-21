import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {NATIVE_MINI_GAME_TABLES} from './native-mini-game-tables.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeGoalTargetClassQueries,supportsNativeGoalTargetClassQuery} from './native-goal-target-class-queries.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeFootprintTable,NATIVE_FOOTPRINT_TABLES} from './native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {nativeFamilyRoomToyKind,isNativeFamilyRoomModuleToyRoot} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {nativeActorCollector,nativeRuntimeMemoryFor,nativeRuntimePointerSlots,nativeByteDataView,tryClearNativePointerTail,tryCopyNativeActorTail} from '../shared/native-runtime-memory.js';
import {nativeHeapRecordHasDirectFields,isNativeBaseActor,isNativeDirectCandidate} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';

//41b6b0..41b817 snapshot query and5a76e0 predicate4c9350/405940.
//4c0c90 traversal retains the original policy priority2,4,8,then1/default.
//Pointer vectors borrow actors: no retained reference or actor destructor runs.
export const NATIVE_PET_SCENE_PREDICATE=Object.freeze({address:0x5a76e0});
export const NATIVE_SCENE_KIND_PREDICATE=Object.freeze({address:0x5a799c});
export const NATIVE_CHARACTER_SCENE_PREDICATE=Object.freeze({address:0x5b1538});
// Cache only positive classifications of canonical immutable table identities.
// Mutable/foreign tables and accessor-backed addresses keep every original
// classification read. Actor table and unavailable-byte loads remain live.
const actorTableClasses=new WeakMap();
const PET_TABLES=new Set([0x5b7e28,0x5b88c0,0x5b92d8]),UTILITY_TABLES=new Set([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8]);
// Filling an empty result needs only the copy. Reserve also clears slots.
const BATCH_SIZE=16,RESULT_BATCH_SIZE=9;
const VECTOR_COUNT_FIELDS=Object.freeze(['field4','field8']),VECTOR_STORAGE=Object.freeze(['field0']);
const SCENE_FIELDS=Object.freeze(['field110','field114']),FILTER_FIELDS=Object.freeze(['field0','fieldc']);
// The four predicate tables 5a76e0 itself answers (pet, kind, character, basket).
const answered=address=>address===0x5a76e0||address===0x5a799c||address===0x5b1538||address===0x5b63e4;
export function createNativeSceneCandidateQuery(world){
 // Port bookkeeping (speed pass): foreign counts the calls this query makes
 // into other code (world services, the basket class query, a skip that is
 // not the parked or collisionless test, a caller getter of a scene that is
 // not a direct heap record) and observable appends. While it is unchanged only heap record, slot,
 // table and dormancy-state reads and private result writes have run. A walk reuses what it last
 // read of the scene's +110/+114 and the filter's +0/+c (and world's
 // dormancy): each original reload would return those same values.
 let foreign=0;
 const call=(name,...args)=>{foreign++;const f=world[name];if(typeof f!=='function')throw new Error(`Native scene candidates requires ${name}.`);const v=f.apply(world,args);if(v?.then)throw new Error(`Native scene candidates requires synchronous ${name}.`);return v;};
 const nil=v=>v===null||v===0;
 const signed=v=>{if(!Number.isInteger(v))throw new Error('Native scene candidates requires signed count/flags.');return v|0;};
 // Single DWORD accesses need no whole-vector accessor array. The heap still
 // validates the live owner, alignment and exact view bounds on every access.
 // An in-range slot of a live base allocation reads through its pointer slots.
 const at=(raw,index)=>{const slots=nativeRuntimePointerSlots(raw);if(slots&&Number.isInteger(index)&&index>=0&&index<slots.count)return slots.read(index*4);const heap=nativeRuntimeMemoryFor(raw);return heap?heap.readPointer(raw,index*4):raw[index];};
 const put=(raw,index,value)=>{const slots=nativeRuntimePointerSlots(raw);if(slots&&Number.isInteger(index)&&index>=0&&index<slots.count){slots.write(index*4,value);return;}const heap=nativeRuntimeMemoryFor(raw);if(heap)heap.writePointer(raw,index*4,value);else raw[index]=value;};
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
  const s=call('getRawMemoryErrorState');s.parameter=String(size|0);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native scene candidate allocation failed.'),{nativeCode:s.code,parameter:s.parameter});}
 function reserve(vector,capacity){
  const old=vector.field0;vector.field8=capacity;const raw=allocate((capacity*4)>>>0),initial=signed(vector.field4);vector.field0=raw;
  let first=0;
  if(initial>=BATCH_SIZE){put(raw,0,null);first=tryClearNativePointerTail(raw,initial)?initial:1;}
  for(let i=first;i<initial;i++)put(raw,i,null);
  const count=signed(vector.field4),destination=vector.field0;
  first=0;
  if(count>=BATCH_SIZE){
   put(destination,0,at(old,0));
   first=tryCopyNativeActorTail(destination,old,count,vector,isNativeBaseActor)?count:1;
  }
  for(let i=first;i<count;i++)put(destination,i,at(old,i));
  if(!nil(old))call('freeNativePetConstruction',old);
 }
 // Compact walks reread the captured source slot after the destination
 // is cleared. Walks retaining gaps and copies from a temporary use the
 // already selected value. Pass both forms without a closure per child.
 function append(vector,value,index){
  foreign++;const needed=(signed(vector.field4)+1)|0;if(needed>signed(vector.field8))reserve(vector,Math.max(1,(vector.field8*2)|0,needed));
  const count=(signed(vector.field4)+1)|0,raw=vector.field0;vector.field4=count;put(raw,count-1,null);put(raw,count-1,index===undefined?value:at(value,index));
 }
 // For event 11, destruction takes separate mouse and pet snapshots.
 // Its private, unlinked predicates always use mode zero. A callback can
 // change the registry between any two reads, including before append.
 function collectRecipients(vector,slot){
  if(world.global66a85c===undefined||!Number.isInteger(world.global66a860))throw new Error('Native Alpo destruction requires registry backing66a85c/count66a860.');
  const count=signed(world.global66a860);
  if(count===0)return;
  if(count>vector.field8)reserve(vector,count);
  for(let i=0;i<signed(world.global66a860);i++){
   const child=at(world.global66a85c,i),dormancy=world.nativeWeatherDormancy;
   if(dormancy!==undefined&&dormancy.particle(child)){dormancy.unavailableByte(child);continue;}
   if(nil(child)||(Number(actorVirtual(child,0x68))&255))continue;
   if(Number(actorVirtual(child,slot))&255)append(vector,world.global66a85c,i);
  }
 }
 function actorVirtual(actor,slot){
  const s=actor.execution,table=s.field0,cached=table&&actorTableClasses.get(table);
  // +240 (basket): Sprite_Bask 4cfdb0 and the class-query tables answer themselves; every other class here inherits Alpo 4b2670 (false).
  if(slot===0x240&&supportsNativeGoalTargetClassQuery(table,0x240)){foreign++;return createNativeGoalTargetClassQueries(world).invoke(actor,table,0x240);}
  if(cached)return slot===0x240?0:slot===0x68?s.flag1c8:slot===0x1c?cached.mouse:slot===0xc?cached.character:cached.pet;
  return classify(actor,slot,s,table);
 }
 // Keep the full class search out of repeated checks of known actors.
 // Use the same execution record and table read for this virtual call.
 function classify(actor,slot,s,table){
  const breed=isNativeBreedVtable(table);
  const pet=breed||PET_TABLES.has(table?.address);
  const mouse=table===NATIVE_MOUSE_SPRITE_TABLES.root;
  const known=nativeEditorOutlineKind(table)||table===NATIVE_MINI_GAME_TABLES.root||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))||isNativeEnchantedBoxTable(table)||isNativeFootprintTable(table)||table===NATIVE_BANNER_SPRITE_TABLES.root||mouse||table===NATIVE_HART_TABLES.root||nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table)||pet||(UTILITY_TABLES.has(table?.address)||isNativeUtilitySpriteSubclass(table))||isNativeAdoptionSpriteTable(table)||table===NATIVE_DOOR_TABLES.root||nativeAdoptionBackgroundKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativeCaseTable(table)||isNativeLairTable(table)||nativeFamilyRoomToyKind(table);
  const roomRoot=!known&&(isNativePictureFrameTable(table)||nativeFamilyRoomBackgroundKind(table));
  if(known||roomRoot){
   // The cursor and lair factories supply fixed tables. Keep caller-owned
   // toy registrations out of the cache even if their addresses match.
   // The editor footprint root can be replaced, so only the EXE FootSprite qualifies.
   const canonical=breed||table===NATIVE_CURSOR_TABLES.root||isNativeLairTable(table)||
    table===NATIVE_FOOTPRINT_TABLES.root||roomRoot||isNativeFamilyRoomModuleToyRoot(table)||
    mouse||table===NATIVE_BANNER_SPRITE_TABLES.root||table===NATIVE_HART_TABLES.root||table===NATIVE_DOOR_TABLES.root||isNativeCaseTable(table)||nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table);
   if(canonical&&Object.isFrozen(table))actorTableClasses.set(table,{pet:Number(pet),mouse:Number(mouse),character:Number(mouse||pet||table.address===0x5b7648)});
   return slot===0x240?0:slot===0x68?s.flag1c8:slot===0x1c?Number(mouse):slot===0xc?Number(mouse||pet||table?.address===0x5b7648):Number(pet);
  }
  return call('invokeNativeSceneCandidateActorVirtual',actor,table,slot);
 }
 // Port addition (Fast weather): a weather particle, parked or falling, answers
 // +68 from its byte +1c8 and 0 to the pet, kind, character and basket tests
 // (its table's class), read without its record (native-weather-dormancy.js).
 //walk: inside a walk the filter's +0 and +c and world's dormancy, as
 //last read, are kept (filterFor/filterMark) while foreign is unchanged.
 //A filter that is not a direct heap record is read live every time.
 const UNREAD={};
 let filterFor=null,filterMark=-1,filterTable=null,filterMode=null,filterDormancy=UNREAD;
 //callback: world's predicate callback, looked up once per enumerate or count
 //call (UNREAD at each entry) instead of once per child; still a foreign call.
 let callback=UNREAD;
 function callbackPredicate(filter,table,actor){
  foreign++;if(callback===UNREAD)callback=world.invokeNativeSceneCandidatePredicate;const f=callback;
  if(typeof f!=='function')throw new Error('Native scene candidates requires invokeNativeSceneCandidatePredicate.');
  const v=f.call(world,filter,table,0xc,actor);if(v?.then)throw new Error('Native scene candidates requires synchronous invokeNativeSceneCandidatePredicate.');return v;
 }
 const filterMode12=filter=>{const heap=nativeRuntimeMemoryFor(filter),raw=heap?.bytes(filter);return raw?nativeByteDataView(raw).getInt32(12,true):signed(filter.fieldc);};
 function predicate(filter,actor,walk=false){
  const hit=walk&&filterFor===filter&&filterMark===foreign,table=hit?filterTable:filter.field0;
  if(!answered(table?.address))return walk?callbackPredicate(filter,table,actor):call('invokeNativeSceneCandidatePredicate',filter,table,0xc,actor);
  const keep=hit||walk&&nativeHeapRecordHasDirectFields(filter,FILTER_FIELDS);
  if(keep&&!hit){filterFor=filter;filterMark=foreign;filterTable=table;filterMode=null;filterDormancy=UNREAD;}
  let dormancy;
  if(!keep)dormancy=world.nativeWeatherDormancy;
  else{if(filterDormancy===UNREAD)filterDormancy=world.nativeWeatherDormancy;dormancy=filterDormancy;}
  const particle=dormancy!==undefined&&dormancy.particle(actor);
  if(particle){if(dormancy.unavailableByte(actor))return null;}
  else if(nil(actor)||(Number(actorVirtual(actor,0x68))&255))return null;
  //predicate table is reloaded AFTER the actor unavailable callback.
  let mode,next;
  if(keep&&filterFor===filter&&filterMark===foreign){if(filterMode===null)filterMode=filterMode12(filter);mode=filterMode;next=filterTable;}
  else{mode=filterMode12(filter);next=filter.field0;if(keep){filterFor=filter;filterMark=foreign;filterTable=next;filterMode=mode;filterDormancy=UNREAD;}}
  const invert=mode===2,address=next?.address;
  const result=particle&&answered(address)?0:address===0x5a76e0?actorVirtual(actor,0x10):address===0x5a799c?actorVirtual(actor,0x1c):address===0x5b1538?actorVirtual(actor,0xc):address===0x5b63e4?actorVirtual(actor,0x240):call('invokeNativeSceneCandidatePredicate',filter,next,0x14,actor,0);
  return ((Number(result)&255)!==0)===!invert?actor:null;
 }
 //skip (port addition, Fast weather): a flat walk leaves out the children it
 //names, for a caller to which they are known to make no difference.
 function enumerate(scene,vector,filter,flags,skip=null){foreign++;callback=UNREAD;return walk(scene,vector,filter,flags,skip);}
 //A walk of a direct heap-record scene reads +114 at each loop test and +110
 //(with its pointer slots) at each child read as the original does, but
 //only the first read after foreign changes goes through the accessors.
 function walk(scene,vector,filter,flags,skip,privateResult=false,firstOnly=false){
  if(flags&16){flags^=16;vector.field4=0;}
  const before=signed(vector.field4),sceneCount=signed(scene.field114);
  if(sceneCount===0)return 0;
  const capacity=Math.max((before*2)|0,(sceneCount+before)|0);if(capacity>signed(vector.field8))reserve(vector,capacity);
  let recursive=Boolean(flags&2),single=-1;
  if(!recursive&&(flags&4)){
   const policy=signed(scene.field10c);
   if(policy===1){single=(signed(scene.field114)-1)|0;if(single<0)return 0;
    //The original unusually INCREMENTS across trailing null slots.
    const source=scene.field110;while(nil(at(source,single))){single=(single+1)|0;if(single<0)return 0;}
   }else if(policy<2)return 0;
   recursive=true;
  }else if(!recursive&&(flags&8)){
   if(signed(scene.field10c)!==3)return 0;recursive=true;
  }
  const retainNull=!recursive&&Boolean(scene.flag109)&&Boolean(flags&1);
  // The parked and collisionless tests (Fast weather) read only dormancy
  // state and the particle's bytes, like predicate's particle test.
  const dormancy=typeof skip==="function"?world.nativeWeatherDormancy:undefined,parkedSkip=dormancy!==undefined&&dormancy!==null&&(skip===dormancy.parked||skip===dormancy.collisionless);
  const direct=nativeHeapRecordHasDirectFields(scene,SCENE_FIELDS);
  let collect,collectMark=-1;
  let count=0,countMark=-1,source=null,slots=null,sourceMark=-1;
  for(let i=single<0?0:single;;i++){
   if(countMark!==foreign){count=signed(scene.field114);if(direct)countMark=foreign;else foreign++;}
   if(!(i<count||single>=0))break;
   if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
   const read=foreign,child=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);if(recursive&&nil(child)){if(single>=0)break;continue;}
   if(typeof skip==="function"&&single<0&&!retainNull){if(!parkedSkip)foreign++;if(skip(child))continue;}
   const found=predicate(filter,child,true);
   if(retainNull)append(vector,found);
   else if(!nil(found)){
    // Only the private compact result has no visible intermediate count or
    // cleared slot. A callback invalidates the vector and scene checks.
    if(privateResult&&direct&&!recursive&&read===foreign&&filterMark===foreign&&filterFor===filter&&
       vector.field4>0&&vector.field4<count&&i<count&&vector.field8>=count){
     if(collectMark!==foreign){
      collect=nativeActorCollector(vector.field0,source,count,scene,filter,isNativeDirectCandidate);
      collectMark=foreign;
     }
     if(collect&&collect(i,vector.field4,child)){
      vector.field4++;filterMode=null;filterDormancy=UNREAD;continue;
     }
    }
    if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
    append(vector,source,i);
    // Only a forced, flat holder check discards the rest of the snapshot.
    if(firstOnly)break;
   }
   if(recursive){let current=child;if(!direct||read!==foreign){if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}current=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);}
    const nested=current.execution.field3430;if(nested.flag8)walk(nested,vector,filter,flags,skip);}
   if(single>=0)break;
  }
  return (signed(vector.field4)-before)|0;
 }
 function query(scene,output,filter,flags=0,skip=null,firstOnly=false){
  const temporary={field0:allocate(0),field4:0,field8:0};flags=signed(flags);
  if(flags&16){flags^=16;output.field4=0;}const before=signed(output.field4);
  let result;
  try{
   foreign++;callback=UNREAD;walk(scene,temporary,filter,flags,skip,true,firstOnly);
   if(temporary.field4!==0){const capacity=Math.max((output.field4*2)|0,(output.field4+temporary.field4)|0);if(capacity>output.field8)reserve(output,capacity);
    let first=0;
    if(temporary.field4>=RESULT_BATCH_SIZE&&before===0){
     append(output,at(temporary.field0,0));first=1;
     // A direct, empty result has no observers between these appends.
     if(nativeHeapRecordHasDirectFields(output,VECTOR_COUNT_FIELDS,true)&&nativeHeapRecordHasDirectFields(output,VECTOR_STORAGE)&&
        output.field4===1&&output.field8>=temporary.field4&&
        tryCopyNativeActorTail(output.field0,temporary.field0,temporary.field4,output,isNativeBaseActor)){
      output.field4=temporary.field4;first=temporary.field4;
     }
    }
    for(let i=first;i<temporary.field4;i++)append(output,at(temporary.field0,i));
   }
   result=(signed(output.field4)-before)|0;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&!nil(temporary.field0))call('freeNativePetConstruction',temporary.field0);throw error;}
  if(!nil(temporary.field0))call('freeNativePetConstruction',temporary.field0);return result;
 }
 //Host::Count4c13d0 and predicate vector count4ca0d0 allocate no output.
 function count(scene,filter,flags=0){foreign++;callback=UNREAD;return countWalk(scene,filter,flags);}
 //Each pass reads +114/+110 as enumerate's walk does.
 function countWalk(scene,filter,flags){
  if(signed(scene.field114)===0)return 0;
  let recursive=Boolean(flags&2),single=-1;
  if(!recursive&&(flags&4)){
   const mode=signed(scene.field10c);
   if(mode===1){single=(signed(scene.field114)-1)|0;if(single<0)return 0;const source=scene.field110;while(nil(at(source,single))){single=(single+1)|0;if(single<0)return 0;}}
   else if(mode<2)return 0;
   recursive=true;
  }else if(!recursive&&(flags&8)){if(signed(scene.field10c)!==3)return 0;recursive=true;}
  let result=0;
  const direct=nativeHeapRecordHasDirectFields(scene,SCENE_FIELDS);
  let total=0,totalMark=-1,source=null,slots=null,sourceMark=-1;
  if(single>=0){if(!nil(predicate(filter,at(scene.field110,single),true)))result=1;}
  else for(let i=0;;i++){
   if(totalMark!==foreign){total=signed(scene.field114);if(direct)totalMark=foreign;else foreign++;}
   if(!(i<total))break;
   if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
   if(!nil(predicate(filter,slots!==null&&i<slots.count?slots.read(i*4):at(source,i),true)))result=(result+1)|0;
  }
  if(recursive)for(let i=single>=0?single:0;;i++){
   if(single<0){if(totalMark!==foreign){total=signed(scene.field114);if(direct)totalMark=foreign;else foreign++;}if(!(i<total))break;}
   if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
   const actor=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);if(!nil(actor)&&actor.execution.field3430.flag8)result=(result+countWalk(actor.execution.field3430,filter,flags))|0;
   if(single>=0)break;
  }
  return result;
 }
 return {query,enumerate,predicate,count,collectRecipients,invokeActor:actorVirtual};
}
