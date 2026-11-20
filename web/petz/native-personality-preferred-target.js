import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind,nativeKitchenPropHostTable} from './native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable,NATIVE_KITCHEN_CABINET_TABLES} from './native-kitchen-cabinet.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTargetTypes,nativeGoalTargetType188,NATIVE_GOAL_TARGET_TYPE_FIELD} from './native-goal-target-types.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePersonalityWillingness} from './native-personality-willingness.js';
//52fe20..5300c8: remembered WORD identities resolve through the live sprite
//registry. Highest positive raw affinity wins; equal scores retain the first.
//The cast is __RTDynamicCast to AlpoSprite: weather particles (Sprite_SnowFlake
//5bcf94, rain 5bcc40, both Sprite_WeatherParticle : AlpoSprite) qualify too, as do
//the Enchanted and Haunted Box roots (ToySprite : AlpoSprite).
export function createNativePersonalityPreferredTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native preferred target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native preferred target requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,ptr=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.readPointer(o,n):o[`field${n.toString(16)}`];};
 const scalar=(o,n,word=false)=>{const h=nativeRuntimeMemoryFor(o);if(!h)return o[`field${n.toString(16)}`];const b=h.bytes(o),d=new DataView(b.buffer,b.byteOffset,b.length);return word?d.getUint16(n,true):d.getInt32(n,true);};
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 // Neither factory keeps state between these calls, so one of each serves.
 const social=createNativePetSocialObjects(world),types=createNativeGoalTargetTypes(world);
 function v(a,slot,...args){const t=a.execution.field0;if(world.invokeNativePersonalityGoalTargetVirtual!==undefined)return call('invokeNativePersonalityGoalTargetVirtual',a,t,slot,...args);if(slot===0x18c)return social.actorVirtual(a,t,slot,...args);return types.invoke(a,t,slot,...args);}
 function cast(target){if(world.castNativePreferredTargetToAlpo!==undefined)return call('castNativePreferredTargetToAlpo',target,0,0x63bfb0,0x63bfb0,0);if(nil(target))return null;const t=target.execution?.field0;if(nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t)||nativeFamilyRoomBackgroundKind(t)||isNativeLairTable(t)||isNativeKitchenCabinetTable(t)||nativeKitchenPropKind(t)||isNativeCaseTable(t)||isNativeBreedVtable(t)||nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeWeatherParticleKind(t)||([0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5b7648,0x5b7124,0x5bbe20,0x5b64c8].includes(t?.address)||isNativeUtilitySpriteSubclass(t)))return target;return call('castNativePreferredTargetToAlpo',target,0,0x63bfb0,0x63bfb0,0);}
 let embedded=false;const registryCount=()=>{const count=world.global66a860;embedded=count===undefined;return embedded?world.global66a85c.field4:count;};
 const registryRaw=()=>{const stored=world.global66a85c;return embedded?stored.field0:stored;};
 const registryAt=i=>{const raw=registryRaw(),h=nativeRuntimeMemoryFor(raw);return h?h.readPointer(raw,Math.imul(i,4)):raw[i];};
 // v(a,0x188). pure is set when it read only the actor's fields (a verified
 // +188 body); a callback leaves it clear.
 let pure=false;
 // classes: the +188 classification of each table seen since the last
 // callback. The table predicates read only module registries, which only a
 // callback can change.
 const classes=new Map();
 function type188(a){const t=a.execution.field0;pure=false;if(world.invokeNativePersonalityGoalTargetVirtual!==undefined)return call('invokeNativePersonalityGoalTargetVirtual',a,t,0x188);let type=classes.get(t);if(type===undefined){type=nativeGoalTargetType188(t);classes.set(t,type);}if(type===null)return types.invoke(a,t,0x188);pure=true;return type===NATIVE_GOAL_TARGET_TYPE_FIELD?a.execution.field3692&65535:type;}
 // The first registry actor whose type is id. Each step re-reads the live
 // count and storage, as 52fe20 does; while every step only reads fields,
 // those are the values read before it, so they are re-read only after a
 // callback.
 // registryIndex (port bookkeeping, speed pass): the first registry position of
 // each +188 type (low WORD), from a whole walk that found nothing and in
 // which every step only read fields, with the count and storage it read.
 // find keeps it while every step since has only read (no entry was found,
 // and cast(null) answered without a callback). A walk then reads the same
 // entries and types, so it finds id first at index's position, or nowhere.
 let registryIndex=null;
 function registryFind(id){
  // A live base allocation's slots read as readPointer does; other storage,
  // or a slot past its end, takes readPointer and its failure.
  let count,raw,h,slots;
  const load=()=>{classes.clear();count=registryCount();raw=registryRaw();h=nativeRuntimeMemoryFor(raw);slots=h?nativeRuntimePointerSlots(raw):null;if(slots&&slots.memory!==h)slots=null;};
  load();
  if(registryIndex!==null&&registryIndex.count===count&&registryIndex.raw===raw&&registryIndex.slots===slots){classes.clear();const at=registryIndex.first.get(id);return at===undefined?null:registryAt(at);}
  registryIndex=null;
  let whole=true;const first=new Map();
  for(let i=0;i<count;i++){
   const offset=Math.imul(i,4),type=type188(slots&&i<slots.count?slots.read(offset):h?h.readPointer(raw,offset):raw[i])&65535;
   if(type===id){classes.clear();return registryAt(i);}
   if(!pure){load();whole=false;}else if(whole&&!first.has(type))first.set(type,i);
  }
  classes.clear();if(whole)registryIndex={count,raw,slots,first};return null;
 }
 function find(personality,kind){
  const heap=nativeRuntimeMemoryFor(personality),bytes=call('getNativePersonalityPreferredTargetStackBytes',56);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==56)throw Error('Native preferred target requires56-byte shared scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const n of[24,28,32,36,44])views.pointers.add(n);const reference=views.record(24,16),attitudes=views.record(40,16),time=views.record(20,4),links=createNativeReferenceLink(world),scoring=createNativePersonalityGoalScoring(world);let retained=false,owned=false,best=null,bestScore=0;
  const manager=ptr(personality,20).execution.field4b64.field5bb7c;registryIndex=null;
  try{
   for(let index=0;index<scalar(manager,16);index++){
    const storage=ptr(manager,12),row=nativeRuntimeMemoryFor(storage)?heap.bytes(storage,index*36,36):storage[index],id=scalar(row,32,true);const selected=registryFind(id);
    if(!nil(selected)||world.castNativePreferredTargetToAlpo!==undefined)registryIndex=null;
    const target=cast(selected);if(nil(target)||low(v(target,0x26c,target))||v(target,0x18c,0)!==kind||v(target,0x18c,2)===5||v(target,0x18c,2)===3)continue;
    constructNativeSpriteReference(reference);retained=true;links.assign(reference,target);time.field0=call('nextUnixTime',null);
    const nullTarget=empty(),live=reference.fieldc;let score=50;
    if(live!==nullTarget&&!nil(live)){
     if(!low(v(live,0x26c,live))){scoring.spriteAttitudes(attitudes,reference);owned=true;score=createNativePersonalityWillingness(world).compare(ptr(personality,20).execution.field4b64.field5bb80,attitudes);owned=false;scoring.destroyAttitudes(attitudes);}
     score=Math.max(0,Math.min(100,(score+scoring.lookup(ptr(personality,20).execution.field4b64.field5bb7c,reference,time))|0));
    }
    retained=false;links.destroy(reference,0);if(score>bestScore){bestScore=score;best=target;}
   }
   heap.releaseStackStorage(raw);return best;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(owned)scoring.destroyAttitudes(attitudes);if(retained)links.destroy(reference,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{find};
}
