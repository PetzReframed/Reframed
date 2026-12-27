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
import {nativeActorCollector,nativeRuntimeMemoryFor,nativeRuntimePointerSlots,nativeByteDataView,nativeRuntimeByteDataView,tryClearNativePointerTail,tryCopyNativeActorTail} from '../shared/native-runtime-memory.js';
import {nativeHeapRecordHasDirectFields,isNativeBaseActor,isNativeDirectCandidate} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {hasNativeParticleChecks} from './native-weather-dormancy.js';
import {NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';

//41b6b0..41b817 snapshot query and5a76e0 predicate4c9350/405940.
//4c0c90 traversal retains the original policy priority2,4,8,then1/default.
//Pointer vectors borrow actors: no retained reference or actor destructor runs.
export const NATIVE_PET_SCENE_PREDICATE=Object.freeze({address:0x5a76e0});
export const NATIVE_SCENE_KIND_PREDICATE=Object.freeze({address:0x5a799c});
export const NATIVE_CHARACTER_SCENE_PREDICATE=Object.freeze({address:0x5b1538});
export const NATIVE_SCENE_DEFAULT_SKIP=Symbol('native scene default skip');
export const NATIVE_ADJECTIVE_PREDICATE_DIRECT=Symbol('native adjective predicate direct');
// Cache only positive classifications of canonical immutable table identities.
// Mutable/foreign tables and accessor-backed addresses keep every original
// classification read. Actor table and unavailable-byte loads remain live.
const actorTableClasses=new WeakMap(),candidateQueryCache=new WeakMap(),sceneIndexCache=new WeakMap();
const PET_TABLES=new Set([0x5b7e28,0x5b88c0,0x5b92d8]),UTILITY_TABLES=new Set([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8]);
// Filling an empty result needs only the copy. Reserve also clears slots.
const BATCH_SIZE=16,RESULT_BATCH_SIZE=9;
const VECTOR_COUNT_FIELDS=Object.freeze(['field4','field8']),VECTOR_STORAGE=Object.freeze(['field0']);
const SCENE_FIELDS=Object.freeze(['field110','field114']),FILTER_FIELDS=Object.freeze(['field0','fieldc']);
const ADJ_FILTER_FIELDS=Object.freeze(['field0','fieldc','field10','field14','field1c','field28']);
const denseAdjScratch=new Int32Array(16),denseOpScratch=new Int32Array(16),denseThreshScratch=new Int32Array(16);
// The four predicate tables 5a76e0 itself answers (pet, kind, character, basket).
const answered=address=>address===0x5a76e0||address===0x5a799c||address===0x5b1538||address===0x5b63e4;
function hasPropertyOnChain(object,key){
 if(!object||(typeof object!=='object'&&typeof object!=='function'))return false;
 for(let o=object;o!==null;o=Object.getPrototypeOf(o))if(Object.getOwnPropertyDescriptor(o,key)!==undefined)return true;
 return false;
}
function allFallingCollisionless(fallingData,checkHost){
 for(let i=0;i<fallingData.length;i++){
  const d=fallingData[i];
  if(d.byteLength<0x3c84)return false;
  const a=d.getInt32(0x3ac4,true);
  if(a!==4&&a!==5)return false;
  if(checkHost&&d.getUint8(0x3438)!==0)return false;
 }
 return true;
}
function allFallingHostless(fallingData){
 for(let i=0;i<fallingData.length;i++){
  const d=fallingData[i];
  if(d.byteLength<=0x3438||d.getUint8(0x3438)!==0)return false;
 }
 return true;
}
function evalAdjectiveOp(value,op,threshold){
 if((op>>>0)>5)return false;
 switch(op){
  case 0:return value===threshold;
  case 1:return value>=threshold;
  case 2:return value<=threshold;
  case 3:return value!==threshold;
  default:{const difference=(value-threshold)|0,mask=difference>>31,absolute=((difference^mask)-mask)|0;return absolute<(op===4?10:20);}
 }
}
function canSkipParticlesForAdjective(particleData,recursive,mode,termCount,adjArr,opArr,threshArr){
 for(let i=0;i<particleData.length;i++){
  const d=particleData[i];
  if(d.byteLength<0x3c84)return false;
  if(recursive&&d.getUint8(0x3438)!==0)return false;
  if(d.getUint8(0x1c8)!==0)continue;
  let matched=mode!==1;
  for(let t=0;t<termCount;t++){
   const ok=evalAdjectiveOp(d.getInt32(0x3ac4+adjArr[t]*4,true),opArr[t],threshArr[t]);
   if(mode===0&&!ok||mode===2&&ok){matched=false;break;}
   if(mode===1&&ok){matched=true;break;}
  }
  if(matched)return false;
 }
 return true;
}
// Dense non-particle scene indices, invalidated whenever the scene's vector
// storage, length, slot version or weather dormancy changes.
function getSceneIndexEntry(scene,storage,count,slots,dormancy){
 if(typeof slots?.version!=='function'||count>slots.count)return null;
 const slotsVersion=slots.version(),dormancyVersion=dormancy.version;
 if(!Number.isInteger(dormancyVersion))return null;
 let entry=sceneIndexCache.get(scene);
 if(entry&&entry.storage===storage&&entry.count===count&&entry.slotsVersion===slotsVersion&&entry.dormancy===dormancy&&entry.dormancyVersion===dormancyVersion)return entry;
 const nonParticles=[],nonParked=[],fallingData=[],particleData=[];
 let fallingCount=0;
 for(let i=0;i<count;i++){
  const child=slots.read(i*4);
  const pkData=dormancy.parkedData(child);
  if(pkData!==undefined){particleData.push(pkData);continue;}
  nonParked.push(i);
  const pData=dormancy.particleData(child);
  if(pData===undefined)nonParticles.push(i);
  else{fallingCount++;fallingData.push(pData);particleData.push(pData);}
 }
 const np=Int32Array.from(nonParticles);
 entry={storage,count,slotsVersion,dormancy,dormancyVersion,nonParticles:np,nonParked:fallingCount===0?np:Int32Array.from(nonParked),fallingCount,fallingData,particleData};
 sceneIndexCache.set(scene,entry);
 return entry;
}
export function createNativeSceneCandidateQuery(world){
 const cacheable=world&&(typeof world==='object'||typeof world==='function');
 if(cacheable){const cached=candidateQueryCache.get(world);if(cached!==undefined)return cached;}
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
  let backing=null,slots=null,backingMark=-1;
  for(let i=0;i<signed(world.global66a860);i++){
   if(backingMark!==foreign){backing=world.global66a85c;slots=nativeRuntimePointerSlots(backing);backingMark=foreign;}
   const child=slots!==null&&i<slots.count?slots.read(i*4):at(backing,i),dormancy=world.nativeWeatherDormancy;
   if(dormancy!==undefined){
    if(typeof dormancy.particleData==='function'&&hasNativeParticleChecks(world)){
     const pData=dormancy.particleData(child);
     if(pData!==undefined){pData.getUint8(0x1c8);continue;}
    }else if(dormancy.particle(child)){dormancy.unavailableByte(child);continue;}
   }
   if(nil(child))continue;
   backingMark=-1;
   if(Number(actorVirtual(child,0x68))&255)continue;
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
 let filterFor=null,filterMark=-1,filterTable=null,filterMode=null,filterDormancy=UNREAD,filterNativeParticle=false;
 function callbackPredicate(filter,table,slot,actor,cb,withZero){
  foreign++;
  let f;
  if(typeof cb==='function')f=cb;
  else{if(cb.fn===UNREAD)cb.fn=world.invokeNativeSceneCandidatePredicate;f=cb.fn;}
  if(typeof f!=='function')throw new Error('Native scene candidates requires invokeNativeSceneCandidatePredicate.');
  const v=withZero?f.call(world,filter,table,slot,actor,0):f.call(world,filter,table,slot,actor);
  if(v?.then)throw new Error('Native scene candidates requires synchronous invokeNativeSceneCandidatePredicate.');
  return v;
 }
 const filterMode12=filter=>{const heap=nativeRuntimeMemoryFor(filter),raw=heap?.bytes(filter);return raw?nativeByteDataView(raw).getInt32(12,true):signed(filter.fieldc);};
 function predicate(filter,actor,walk=false,cb=undefined){
  const hit=walk&&filterFor===filter&&filterMark===foreign,table=hit?filterTable:filter.field0;
  if(!answered(table?.address))return walk?callbackPredicate(filter,table,0xc,actor,cb,false):call('invokeNativeSceneCandidatePredicate',filter,table,0xc,actor);
  const keep=hit||walk&&nativeHeapRecordHasDirectFields(filter,FILTER_FIELDS);
  if(keep&&!hit){filterFor=filter;filterMark=foreign;filterTable=table;filterMode=null;filterDormancy=UNREAD;filterNativeParticle=false;}
  let dormancy,nativeParticle;
  if(!keep){dormancy=world.nativeWeatherDormancy;nativeParticle=dormancy!==undefined&&typeof dormancy.particleData==='function'&&hasNativeParticleChecks(world);}
  else{if(filterDormancy===UNREAD){filterDormancy=world.nativeWeatherDormancy;filterNativeParticle=filterDormancy!==undefined&&typeof filterDormancy.particleData==='function'&&hasNativeParticleChecks(world);}dormancy=filterDormancy;nativeParticle=filterNativeParticle;}
  let particle=false;
  if(dormancy!==undefined){
   if(nativeParticle){const pData=dormancy.particleData(actor);if(pData!==undefined){particle=true;if(pData.getUint8(0x1c8)!==0)return null;}}
   else if(dormancy.particle(actor)){particle=true;if(dormancy.unavailableByte(actor))return null;}
  }
  if(!particle&&(nil(actor)||(Number(actorVirtual(actor,0x68))&255)))return null;
  //predicate table is reloaded AFTER the actor unavailable callback.
  let mode,next;
  if(keep&&filterFor===filter&&filterMark===foreign){if(filterMode===null)filterMode=filterMode12(filter);mode=filterMode;next=filterTable;}
  else{mode=filterMode12(filter);next=filter.field0;if(keep){filterFor=filter;filterMark=foreign;filterTable=next;filterMode=mode;filterDormancy=UNREAD;filterNativeParticle=false;}}
  const invert=mode===2,address=next?.address;
  const result=particle&&answered(address)?0:address===0x5a76e0?actorVirtual(actor,0x10):address===0x5a799c?actorVirtual(actor,0x1c):address===0x5b1538?actorVirtual(actor,0xc):address===0x5b63e4?actorVirtual(actor,0x240):walk?callbackPredicate(filter,next,0x14,actor,cb,true):call('invokeNativeSceneCandidatePredicate',filter,next,0x14,actor,0);
  return ((Number(result)&255)!==0)===!invert?actor:null;
 }
 //skip (port addition, Fast weather): a flat walk leaves out the children it
 //names, for a caller to which they are known to make no difference.
 function enumerate(scene,vector,filter,flags,skip=null,predicateCallback=undefined){
  foreign++;
  const fromDefault=skip===null&&typeof world?.[NATIVE_SCENE_DEFAULT_SKIP]==='function';
  const effectiveSkip=fromDefault?world[NATIVE_SCENE_DEFAULT_SKIP]:skip;
  const cb=predicateCallback!==undefined?predicateCallback:{fn:UNREAD};
  return walk(scene,vector,filter,flags,effectiveSkip,false,false,cb,fromDefault);
 }
 //A walk of a direct heap-record scene reads +114 at each loop test and +110
 //(with its pointer slots) at each child read as the original does, but
 //only the first read after foreign changes goes through the accessors.
 function walk(scene,vector,filter,flags,skip,privateResult=false,firstOnly=false,cb={fn:UNREAD},fromDefaultSkip=false){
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
  const activeDormancy=world.nativeWeatherDormancy;
  const dormancy=typeof skip==="function"?activeDormancy:undefined,parkedSkip=dormancy!==undefined&&dormancy!==null&&(skip===dormancy.parked||skip===dormancy.collisionless);
  const direct=nativeHeapRecordHasDirectFields(scene,SCENE_FIELDS);
  let collect,collectMark=-1;
  let count=0,countMark=-1,source=null,slots=null,sourceMark=-1,startI=single<0?0:single;
  if(direct&&single<0&&!retainNull&&activeDormancy?.enabled&&activeDormancy.hasParticles&&typeof activeDormancy.particleData==='function'&&typeof activeDormancy.parkedData==='function'&&hasNativeParticleChecks(world)){
   count=signed(scene.field114);countMark=foreign;
   source=scene.field110;slots=nativeRuntimePointerSlots(source);sourceMark=foreign;
   const entry=slots!==null?getSceneIndexEntry(scene,source,count,slots,activeDormancy):null;
   if(entry!==null&&entry.particleData.length>0){
    let denseIndices=null,denseKind=0,denseFilterTable=null,denseFilterMode=0,skipFalling=false;
    let denseTermCount=0,denseAdjPtr=null,denseOpPtr=null,denseThreshPtr=null;
    if(skip===activeDormancy.parked){denseIndices=entry.nonParked;denseKind=1;}
    else if(skip===activeDormancy.collisionless){
     if(entry.fallingCount===0||allFallingCollisionless(entry.fallingData,recursive)){denseIndices=entry.nonParticles;skipFalling=true;}
     else denseIndices=entry.nonParked;
     denseKind=2;
    }else if(nil(skip)){
     if(nativeHeapRecordHasDirectFields(filter,FILTER_FIELDS)){
      const ft=filter.field0;
      if(answered(ft?.address)){
       const fm=filterMode12(filter);
       if(fm!==2){
        denseIndices=!recursive||entry.fallingCount===0||allFallingHostless(entry.fallingData)?entry.nonParticles:entry.nonParked;
        denseKind=3;denseFilterTable=ft;denseFilterMode=fm;
       }
      }else if(ft===NATIVE_ADJECTIVE_PREDICATE_TABLE&&typeof cb!=='function'&&nativeHeapRecordHasDirectFields(filter,ADJ_FILTER_FIELDS)){
       const directAdj=typeof world?.[NATIVE_ADJECTIVE_PREDICATE_DIRECT]==='function'
        ?world[NATIVE_ADJECTIVE_PREDICATE_DIRECT]()
        :(typeof world?.invokeNativeSceneCandidatePredicate==='function'&&
          typeof world?.invokeNativeAdjectivePredicateActorVirtual==='function'&&
          world?.invokeNativePetCandidateActorVirtual===undefined&&world?.invokeNativeGoalCandidateOwnerVirtual===undefined&&
          world?.invokeNativeSceneCandidateActorVirtual===undefined&&
          !hasPropertyOnChain(world,'invokeNativeSceneCandidatePredicate')&&
          !hasPropertyOnChain(world,'invokeNativeAdjectivePredicateActorVirtual'));
       if(directAdj){
        const fm=filterMode12(filter),tc=filter.field14;
        if((fm===0||fm===1||fm===2)&&Number.isInteger(tc)&&tc>=0&&tc<=16){
         const ap=filter.field10,op=filter.field1c,tp=filter.field28;
         const ad=tc===0?null:nativeRuntimeByteDataView(ap),od=tc===0?null:nativeRuntimeByteDataView(op),td=tc===0?null:nativeRuntimeByteDataView(tp);
         let ok=tc===0||(ad!==null&&od!==null&&td!==null&&ad.byteLength>=tc*4&&od.byteLength>=tc*4&&td.byteLength>=tc*4);
         if(ok){
          for(let t=0;t<tc;t++){
           const a=ad.getInt32(t*4,true);
           if(a<0||a>36){ok=false;break;}
           denseAdjScratch[t]=a;denseOpScratch[t]=od.getInt32(t*4,true);denseThreshScratch[t]=td.getInt32(t*4,true);
          }
         }
         if(ok&&canSkipParticlesForAdjective(entry.particleData,recursive,fm,tc,denseAdjScratch,denseOpScratch,denseThreshScratch)){
          denseIndices=entry.nonParticles;denseKind=4;denseFilterTable=ft;denseFilterMode=fm;
          denseTermCount=tc;denseAdjPtr=ap;denseOpPtr=op;denseThreshPtr=tp;
         }
        }
       }
      }
     }
    }
    if(denseIndices!==null&&denseIndices.length<count){
     let fellBack=false;
     for(let k=0;k<denseIndices.length;k++){
      const i=denseIndices[k],read=foreign,child=slots.read(i*4);
      if(recursive&&nil(child))continue;
      if(denseKind===2&&!skipFalling&&skip(child))continue;
      const found=predicate(filter,child,true,cb);
      if(!nil(found)){
       if(privateResult&&!recursive&&read===foreign&&filterMark===foreign&&filterFor===filter&&
          vector.field4>0&&vector.field4<count&&i<count&&vector.field8>=count){
        if(collectMark!==foreign){
         collect=nativeActorCollector(vector.field0,source,count,scene,filter,isNativeDirectCandidate);
         collectMark=foreign;
        }
        if(collect&&collect(i,vector.field4,child)){
         vector.field4++;filterMode=null;filterDormancy=UNREAD;filterNativeParticle=false;
         // Direct copy ran no user code, so the scene and filter remain unchanged.
         continue;
        }
       }
       if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);sourceMark=foreign;}
       append(vector,source,i);
       if(firstOnly)return (signed(vector.field4)-before)|0;
      }
      if(recursive){
       let current=child;
       if(read!==foreign){if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);sourceMark=foreign;}current=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);}
       const nested=current.execution.field3430;if(nested.flag8)walk(nested,vector,filter,flags,skip,false,false,cb,fromDefaultSkip);
      }
      if(read!==foreign){
       let stillValid=scene.field114===entry.count&&scene.field110===entry.storage&&
        nativeRuntimePointerSlots(entry.storage)===slots&&
        slots!==null&&slots.version()===entry.slotsVersion&&activeDormancy.version===entry.dormancyVersion&&
        world.nativeWeatherDormancy===activeDormancy&&activeDormancy.enabled;
       if(stillValid&&denseKind===3)stillValid=filter.field0===denseFilterTable&&filterMode12(filter)===denseFilterMode;
       else if(stillValid&&denseKind===4)stillValid=filter.field0===denseFilterTable&&filterMode12(filter)===denseFilterMode&&filter.field14===denseTermCount&&filter.field10===denseAdjPtr&&filter.field1c===denseOpPtr&&filter.field28===denseThreshPtr;
       if(stillValid&&fromDefaultSkip)stillValid=world[NATIVE_SCENE_DEFAULT_SKIP]===skip;
       if(!stillValid){
        startI=i+1;countMark=-1;sourceMark=-1;
        if(fromDefaultSkip)skip=typeof world?.[NATIVE_SCENE_DEFAULT_SKIP]==='function'?world[NATIVE_SCENE_DEFAULT_SKIP]:null;
        fellBack=true;break;
       }
      }
     }
     if(!fellBack)return (signed(vector.field4)-before)|0;
    }
   }
  }
  for(let i=startI;;i++){
   if(countMark!==foreign){count=signed(scene.field114);if(direct)countMark=foreign;else foreign++;}
   if(!(i<count||single>=0))break;
   if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
   const read=foreign,child=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);if(recursive&&nil(child)){if(single>=0)break;continue;}
   if(typeof skip==="function"&&single<0&&!retainNull){if(!parkedSkip)foreign++;if(skip(child))continue;}
   const found=predicate(filter,child,true,cb);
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
      vector.field4++;filterMode=null;filterDormancy=UNREAD;filterNativeParticle=false;continue;
     }
    }
    if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
    append(vector,source,i);
    // Only a forced, flat holder check discards the rest of the snapshot.
    if(firstOnly)break;
   }
   if(recursive){let current=child;if(!direct||read!==foreign){if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}current=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);}
    const nested=current.execution.field3430;if(nested.flag8)walk(nested,vector,filter,flags,skip,false,false,cb,fromDefaultSkip);}
   if(single>=0)break;
  }
  return (signed(vector.field4)-before)|0;
 }
 function query(scene,output,filter,flags=0,skip=null,firstOnly=false,predicateCallback=undefined){
  const temporary={field0:allocate(0),field4:0,field8:0};flags=signed(flags);
  if(flags&16){flags^=16;output.field4=0;}const before=signed(output.field4);
  let result;
  try{
   foreign++;
   const cb=predicateCallback!==undefined?predicateCallback:{fn:UNREAD};
   walk(scene,temporary,filter,flags,skip,true,firstOnly,cb,false);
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
 function count(scene,filter,flags=0,predicateCallback=undefined){
  foreign++;
  const cb=predicateCallback!==undefined?predicateCallback:{fn:UNREAD};
  return countWalk(scene,filter,flags,cb);
 }
 //Each pass reads +114/+110 as enumerate's walk does.
 function countWalk(scene,filter,flags,cb){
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
  const activeDormancy=world.nativeWeatherDormancy;
  let entry=null,denseFilterTable=null,denseFilterMode=0;
  if(direct&&single<0&&activeDormancy?.enabled&&activeDormancy.hasParticles&&typeof activeDormancy.particleData==='function'&&typeof activeDormancy.parkedData==='function'&&hasNativeParticleChecks(world)){
   total=signed(scene.field114);totalMark=foreign;
   source=scene.field110;slots=nativeRuntimePointerSlots(source);sourceMark=foreign;
   entry=slots!==null?getSceneIndexEntry(scene,source,total,slots,activeDormancy):null;
   if(entry!==null&&entry.particleData.length===0)entry=null;
  }
  if(single>=0){if(!nil(predicate(filter,at(scene.field110,single),true,cb)))result=1;}
  else{
   let startI=0,usedDense=false;
   if(entry!==null&&nativeHeapRecordHasDirectFields(filter,FILTER_FIELDS)){
    const ft=filter.field0;
    if(answered(ft?.address)){
     const fm=filterMode12(filter);
     if(fm!==2){
      denseFilterTable=ft;denseFilterMode=fm;usedDense=true;
      const dense=entry.nonParticles;
      for(let k=0;k<dense.length;k++){
       const i=dense[k],read=foreign;
       if(!nil(predicate(filter,slots.read(i*4),true,cb)))result=(result+1)|0;
       if(read!==foreign&&!(scene.field114===entry.count&&scene.field110===entry.storage&&nativeRuntimePointerSlots(entry.storage)===slots&&slots.version()===entry.slotsVersion&&activeDormancy.version===entry.dormancyVersion&&world.nativeWeatherDormancy===activeDormancy&&activeDormancy.enabled&&filter.field0===denseFilterTable&&filterMode12(filter)===denseFilterMode)){
        startI=i+1;totalMark=-1;sourceMark=-1;entry=null;usedDense=false;break;
       }
      }
     }
    }
   }
   if(!usedDense)for(let i=startI;;i++){
    if(totalMark!==foreign){total=signed(scene.field114);if(direct)totalMark=foreign;else foreign++;}
    if(!(i<total))break;
    if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
    if(!nil(predicate(filter,slots!==null&&i<slots.count?slots.read(i*4):at(source,i),true,cb)))result=(result+1)|0;
   }
  }
  if(recursive){
   let startI=single>=0?single:0,usedDense=false;
   if(single<0&&entry!==null&&slots!==null&&scene.field114===entry.count&&scene.field110===entry.storage&&nativeRuntimePointerSlots(entry.storage)===slots&&slots.version()===entry.slotsVersion&&activeDormancy.version===entry.dormancyVersion&&world.nativeWeatherDormancy===activeDormancy&&activeDormancy.enabled){
    usedDense=true;
    const dense=entry.fallingCount===0||allFallingHostless(entry.fallingData)?entry.nonParticles:entry.nonParked;
    for(let k=0;k<dense.length;k++){
     const i=dense[k],read=foreign,actor=slots.read(i*4);
     if(!nil(actor)&&actor.execution.field3430.flag8)result=(result+countWalk(actor.execution.field3430,filter,flags,cb))|0;
     if(read!==foreign&&!(scene.field114===entry.count&&scene.field110===entry.storage&&nativeRuntimePointerSlots(entry.storage)===slots&&slots.version()===entry.slotsVersion&&activeDormancy.version===entry.dormancyVersion&&world.nativeWeatherDormancy===activeDormancy&&activeDormancy.enabled)){
      startI=i+1;totalMark=-1;sourceMark=-1;usedDense=false;break;
     }
    }
   }
   if(!usedDense)for(let i=startI;;i++){
    if(single<0){if(totalMark!==foreign){total=signed(scene.field114);if(direct)totalMark=foreign;else foreign++;}if(!(i<total))break;}
    if(sourceMark!==foreign){source=scene.field110;slots=nativeRuntimePointerSlots(source);if(direct)sourceMark=foreign;else foreign++;}
    const actor=slots!==null&&i<slots.count?slots.read(i*4):at(source,i);if(!nil(actor)&&actor.execution.field3430.flag8)result=(result+countWalk(actor.execution.field3430,filter,flags,cb))|0;
    if(single>=0)break;
   }
  }
  return result;
 }
 const api={query,enumerate,predicate,count,collectRecipients,invokeActor:actorVirtual};
 if(cacheable)candidateQueryCache.set(world,api);
 return api;
}
