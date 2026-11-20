import {isNativeUtilitySpriteSubclass} from '../../web/petz/native-utility-sprite-tables.js';
import {nativeKitchenPropKind,nativeKitchenPropHostTable} from '../../web/petz/native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable,NATIVE_KITCHEN_CABINET_TABLES} from '../../web/petz/native-kitchen-cabinet.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from '../../web/petz/native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from '../../web/petz/native-family-room-background.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {isNativeCaseTable} from '../../web/petz/native-case-construction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeWeatherParticleKind} from '../../web/petz/native-weather-particles.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types-twelfth-reference.js';
import {createNativePetSocialObjects} from './native-pet-social-objects-twelfth-reference.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring-twelfth-reference.js';
import {createNativePersonalityWillingness} from './native-personality-willingness-twelfth-reference.js';
//52fe20..5300c8: remembered WORD identities resolve through the live sprite
//registry. Highest positive raw affinity wins; equal scores retain the first.
//The cast is __RTDynamicCast to AlpoSprite: weather particles (Sprite_SnowFlake
//5bcf94, rain 5bcc40, both Sprite_WeatherParticle : AlpoSprite) qualify too.
export function createNativePersonalityPreferredTarget(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native preferred target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native preferred target requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,ptr=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.readPointer(o,n):o[`field${n.toString(16)}`];};
 const scalar=(o,n,word=false)=>{const h=nativeRuntimeMemoryFor(o);if(!h)return o[`field${n.toString(16)}`];const b=h.bytes(o),d=new DataView(b.buffer,b.byteOffset,b.length);return word?d.getUint16(n,true):d.getInt32(n,true);};
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function v(a,slot,...args){const t=a.execution.field0;if(world.invokeNativePersonalityGoalTargetVirtual!==undefined)return call('invokeNativePersonalityGoalTargetVirtual',a,t,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);}
 function cast(target){if(world.castNativePreferredTargetToAlpo!==undefined)return call('castNativePreferredTargetToAlpo',target,0,0x63bfb0,0x63bfb0,0);if(nil(target))return null;const t=target.execution?.field0;if(nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||nativeFamilyRoomBackgroundKind(t)||isNativeLairTable(t)||isNativeKitchenCabinetTable(t)||nativeKitchenPropKind(t)||isNativeCaseTable(t)||isNativeBreedVtable(t)||nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeWeatherParticleKind(t)||([0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(t?.address)||isNativeUtilitySpriteSubclass(t)))return target;return call('castNativePreferredTargetToAlpo',target,0,0x63bfb0,0x63bfb0,0);}
 let embedded=false;const registryCount=()=>{const count=world.global66a860;embedded=count===undefined;return embedded?world.global66a85c.field4:count;};
 const registryAt=i=>{const stored=world.global66a85c,raw=embedded?stored.field0:stored,h=nativeRuntimeMemoryFor(raw);return h?h.readPointer(raw,Math.imul(i,4)):raw[i];};
 function find(personality,kind){
  const heap=nativeRuntimeMemoryFor(personality),bytes=call('getNativePersonalityPreferredTargetStackBytes',56);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==56)throw Error('Native preferred target requires56-byte shared scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const n of[24,28,32,36,44])views.pointers.add(n);const reference=views.record(24,16),attitudes=views.record(40,16),time=views.record(20,4),links=createNativeReferenceLink(world),scoring=createNativePersonalityGoalScoring(world);let retained=false,owned=false,best=null,bestScore=0;
  const manager=ptr(personality,20).execution.field4b64.field5bb7c;
  try{
   for(let index=0;index<scalar(manager,16);index++){
    const storage=ptr(manager,12),row=nativeRuntimeMemoryFor(storage)?heap.bytes(storage,index*36,36):storage[index],id=scalar(row,32,true);let selected=null;
    for(let i=0;i<registryCount();i++)if((v(registryAt(i),0x188)&65535)===id){selected=registryAt(i);break;}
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
