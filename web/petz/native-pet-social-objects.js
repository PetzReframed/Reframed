import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {nativeRuntimeMemoryFor,nativeRuntimeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeHostChildrenQuery} from './native-host-children-query.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {NATIVE_PET_SCENE_PREDICATE,NATIVE_SCENE_DEFAULT_SKIP} from './native-scene-candidate-query.js';
import {hasNativeParticleChecks} from './native-weather-dormancy.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
// Complete Pet3844b6530..4b693a. Compound scene query plus pet Host children.
// Native exception cleanup owns temporary rows, never the caller output.
// Adjective i is the DWORD at +3ac4+i*4; small indexes reuse their name.
const adjectiveFields=[];
const adjectiveField=index=>{const name=()=>`field${(0x3ac4+Math.imul(index,4)).toString(16)}`;return Number.isInteger(index)&&index>=0&&index<64?adjectiveFields[index]??=name():name();};
const socialObjectsCache=new WeakMap();
export function createNativePetSocialObjects(world){
 const cacheable=world&&(typeof world==='object'||typeof world==='function');
 if(cacheable){const cached=socialObjectsCache.get(world);if(cached!==undefined)return cached;}
 const fail=n=>{throw new Error(`Native pet social objects requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n](...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 // Building these touches nothing on world, so it waits for the first query;
 // actorVirtual-only callers allocate none of it.
 const nil=v=>v===null||v===0;let links,predicates,vectors,hosts,frames,defaultSkipDepth=0;
 function actorVirtual(actor,table,slot,...args){
  if(world.invokeNativePetCandidateActorVirtual!==undefined)return call('invokeNativePetCandidateActorVirtual',actor,table,slot,...args);
  // Nursery props and the Enchanted Box import the same +68/+18c bodies (exe exports 4883 XSprite::GetShouldIBeDeleted, 4111 AlpoSprite::GetAdjValue).
  // Each term is total and reads only registries; toys and pets, the usual
  // tables, are tested first without changing the disjunction; weather
  // particles (hundreds outdoors) third, as scene membership's test does.
  const known=nativeFamilyRoomToyKind(table)||isNativeBreedVtable(table)||nativeWeatherParticleKind(table)||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))||isNativeEnchantedBoxTable(table)||isNativeFootprintTable(table)||table===NATIVE_HART_TABLES.root||table===NATIVE_MOUSE_SPRITE_TABLES.root||table===NATIVE_BANNER_SPRITE_TABLES.root||isNativePictureFrameTable(table)||nativeFamilyRoomBackgroundKind(table)||isNativeLairTable(table)||isNativeCaseTable(table)||([0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5b7648,0x5bbe20,0x5b64c8,0x5b9e98].includes(table?.address)||isNativeUtilitySpriteSubclass(table))||table===NATIVE_DOOR_TABLES.root||isNativeAdoptionSpriteTable(table)||nativeAdoptionBackgroundKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||nativeWeatherSpriteKind(table)||nativeEditorOutlineKind(table); //Editor.env outlines import 4883/4111 too
  if(known){
   const s=actor.execution??actor;
   if(slot===0x68)return s.flag1c8;
   // The compound toy filter uses these three adjectives on every scene walk.
   if(slot===0x18c)switch(args[0]){
    case 0:return s.field3ac4;
    case 2:return s.field3acc;
    case 8:return s.field3ae4;
    default:return s[adjectiveField(args[0])];
   }
  }
  return call('invokeUnknownNativePetCandidateActorVirtual',actor,table,slot,...args);
 }
 // 4ca170 as predicates.invoke(r,table,0xc,actor) runs it through local
 // (native-adjective-predicate.js test/compare): the same reads of r in the
 // same order, the same calls and results, with the +68/+18c actor virtuals
 // calling actorVirtual directly (local answers invokeNativeAdjectivePredicate-
 // ActorVirtual with it) instead of through world and the proxy per term.
 const ADJECTIVE=NATIVE_ADJECTIVE_PREDICATE_TABLE,adjectiveFail=n=>{throw new Error(`Native adjective predicate requires ${n}.`);};
 const vectorData=p=>nativeRuntimeByteDataView(p)??adjectiveFail('actual shared vector bytes');
 const settled=v=>{if(v?.then)adjectiveFail('synchronous invokeNativeAdjectivePredicateActorVirtual');return v;};
 function adjectiveCompare(r,actor,index){const offset=Math.imul(index,4),op=vectorData(r.field1c).getInt32(offset,true);if((op>>>0)>5)return false;const thresholds=r.field28,adjective=vectorData(r.field10).getInt32(offset,true),value=settled(actorVirtual(actor,(actor.execution??actor).field0,0x18c,adjective)),threshold=vectorData(thresholds).getInt32(offset,true);switch(op){case 0:return value===threshold;case 1:return value>=threshold;case 2:return value<=threshold;case 3:return value!==threshold;default:{const difference=(value-threshold)|0,mask=difference>>31,absolute=((difference^mask)-mask)|0;return absolute<(op===4?10:20);}}}
 function adjectiveTest(r,actor){const t=r.field0,count=t===ADJECTIVE?r.field14:predicates.invoke(r,t,0x18);if(nil(actor)||(Number(settled(actorVirtual(actor,(actor.execution??actor).field0,0x68)))&255))return null;const mode=r.fieldc;if(mode!==0&&mode!==1&&mode!==2)return null;for(let i=0;i<count;i++){const u=r.field0,value=(Number(u===ADJECTIVE?adjectiveCompare(r,actor,i):predicates.invoke(r,u,0x14,actor,i))&255)!==0;if(mode===0&&!value||mode===2&&value)return null;if(mode===1&&value)return actor;}return mode===1?null:actor;}
 function parts(){
  if(vectors)return;links=createNativeReferenceLink(world);
  const local=new Proxy(world,{get(target,key){
   if(key===NATIVE_SCENE_DEFAULT_SKIP){const dormancy=target.nativeWeatherDormancy;return defaultSkipDepth>0&&target.invokeNativePetCandidateActorVirtual===undefined&&dormancy?.enabled&&hasNativeParticleChecks(target)?dormancy.collisionless:null;}
   if(key==='invokeNativeSceneCandidatePredicate')return (filter,table,slot,...args)=>table===NATIVE_ADJECTIVE_PREDICATE_TABLE?(slot===0xc?adjectiveTest(filter,args[0]):predicates.invoke(filter,table,slot,...args)):call(key,filter,table,slot,...args);
   if(key==='invokeNativeAdjectivePredicateActorVirtual')return actorVirtual;
   return Reflect.get(target,key);
  }});
  predicates=createNativeAdjectivePredicate(local);vectors=createNativeSocialCandidateQuery(local);hosts=createNativeHostChildrenQuery(local);frames=createNativeWorldFrameOutput(local);
 }
 function allocate(){const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native candidate allocation failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function query(actor,recursive,parent,output,extra,append){
  parts();
  const heap=nativeRuntimeMemoryFor(actor)??nativeRuntimeMemoryFor(output.field0);if(!heap)fail('shared actor/output');const stack=heap.registerStackStorage(new Uint8Array(0x78)),views=createNativeHeapRecordViews(heap,stack);
  for(const offset of [12,24,36,40,44,48,52,56,60,64])views.pointers.add(offset);
  const temporary=views.record(12,12),pets=views.record(24,12);let tempReady=false,filter=null,petReady=false,petFilter=null,reference=null;
  const retireReference=()=>{const value=reference;reference=null;links.destroy(value,0);};
  const retirePets=()=>{petReady=false;vectors.destroyRows(pets.field0,pets.field4);free(pets.field0);};
  try{
   temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate();tempReady=true;
   filter=predicates.construct(heap.bytes(stack,0x44,0x34),0);
   for(const [adjective,op,value]of[[0,0,6],[2,3,16],[2,3,28],...((Number(extra)&255)?[[2,3,33],[8,2,99]]:[])])predicates.append(filter,adjective,op,value);
   reference=constructNativeSpriteReference(views.record(nil(parent)?36:52,16));
   defaultSkipDepth++;
   try{vectors.query(nil(parent)?world.global66a820:(parent.execution??parent).field3430,temporary,filter,(Number(recursive)&255)?2:0,reference);}finally{defaultSkipDepth--;}
   retireReference();
   if(nil(parent)){
    pets.field0=null;pets.field4=0;pets.field8=0;pets.field0=allocate();petReady=true;
    petFilter=frames.constructPredicate(views.record(36,16),0);petFilter.field0=NATIVE_PET_SCENE_PREDICATE;reference=constructNativeSpriteReference(views.record(52,16));
    vectors.petCandidates(world.global66a820,pets,petFilter,0,reference);retireReference();const retiring=petFilter;petFilter=null;frames.destroyPredicate(retiring);
    for(let i=0;i<pets.field4;i++){const target=vectors.refAt(pets.field0,i).fieldc;hosts.query((target.execution??target).field3430,temporary,filter,0);}
    retirePets();
   }
   if(!(Number(append)&255)){vectors.destroyRows(output.field0,output.field4);output.field4=0;}
   for(let i=0;i<temporary.field4;i++){const captured=vectors.refAt(temporary.field0,i);if(!nil(captured.fieldc)){const row=vectors.appendNull(output);links.assign(row,captured.fieldc);}}
   const count=output.field4,retiring=filter;filter=null;predicates.destroy(retiring);tempReady=false;vectors.destroyRows(temporary.field0,temporary.field4);free(temporary.field0);heap.releaseStackStorage(stack);return count;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(reference)retireReference();if(petFilter){const retiring=petFilter;petFilter=null;frames.destroyPredicate(retiring);}if(petReady)retirePets();if(filter){const retiring=filter;filter=null;predicates.destroy(retiring);}if(tempReady){vectors.destroyRows(temporary.field0,temporary.field4);free(temporary.field0);}heap.releaseStackStorage(stack);}throw e;}
 }
 const api={query,actorVirtual};
 if(cacheable)socialObjectsCache.set(world,api);
 return api;
}
