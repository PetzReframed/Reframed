import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
// EXE Sprite_Bttl (constructor 4955c0 over ToySprite 4eb7d0, tables 5acea8/5ace74/5ace64/5ace54,
// 0x3c7c bytes, head +3c70) behind the three message bottles (Green, Clear and Brown Message
// Bottle.toy: Sprite_Bttl_G1, _C1, _B1; GetSprite 100012b0). +3c68 is the chosen banner (-1 until
// InitToyResources draws one). Class bodies: InitToyResources +2e0 495770 (ToySprite 4eb900,
// then, with banners loaded (+3654 > 0), +3c68 = (rand>>2) % count) and RunClicksGrabbed +198
// 4957a0 (AlpoSprite 4a76f0, Reset(1), the named group or "GrabbedA", +1f8, then the chosen
// banner, 0x240 bytes from +3650, copied to s_BEvent 647d28). The Host RunUpdate stays
// ToySprite's 58bd00. Each module adds InitToy +2e4 10001110 (adjectives 2 = 0x42, 6 = 3, 11 or
// 9 for Green, Clear and Brown, 8 and 9 = 30..40, 10 = 70..74, 7 = 24;
// native-adoption-ball-initialization.js), PlayFoleySound +2a8 100011b0 (lifting and dropping,
// events 0 and 1: sound r%2 then sound 2 + r%3; others AlpoSprite::PlayFoleySound 4a8ce0) and
// SetUsed +274 10001240 (sound 2 + r%3 only).
export const NATIVE_SPRITE_BTTL_SLOTS=Object.freeze([0x198,0x274,0x2a8,0x2e0]);
export function createNativeSpriteBttl(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Sprite_Bttl requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Sprite_Bttl requires synchronous ${n}.`);return r;};
 const v=(actor,slot,...a)=>virtual(actor,actor.execution.field0,slot,...a);
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Sprite_Bttl requires MSVCRT rand.');return n>>2;};
 const playback=createNativeFilmstripPlayback(world);
 function sound(actor,index){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(20));
  try{const r=v(actor,0x2a4,createNativeHeapRecordViews(heap,raw).record(0,20),index,0,100,0,0);heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 // 495770: ToySprite::InitToyResources 4eb900, then one banner chosen when any are loaded.
 function resources(actor){createNativeToyResourceInitialization(world).initialize(actor);const s=actor.execution,count=s.field3654|0;if(count>0)s.field3c68=(rand()%count)|0;}
 // 4957a0(name): AlpoSprite::RunClicksGrabbed 4a76f0, the strip reset and the group pushed, +1f8,
 // then the chosen banner record copied into s_BEvent (0x90 dwords).
 function grabbed(actor,name){const s=actor.execution;createNativeToyPickup(world,virtual).basePickup(actor);
  playback.reset(s.field3c24,1);playback.selectNamed(s.field3c24,name===null||name===0||name===undefined?'GrabbedA':name);v(actor,0x1f8);
  const index=s.field3c68|0;if(index<0)return;const heap=nativeRuntimeMemoryFor(actor),from=heap.bytes(s.field3650,Math.imul(index,0x240),0x240),target=world.global647d28,to=target instanceof Uint8Array?target:heap.bytes(target,0,0x240);
  for(let i=0;i<0x240;i+=4)to.set(from.subarray(i,i+4),i);}
 // 100011b0(event, flavor): events 0 and 1 play sound r%2, then sound 2 + r%3; the others go to 4a8ce0.
 function foley(actor,event,flavor){if(event<0||event>1)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);sound(actor,rand()%2);return sound(actor,(rand()%3+2)|0);}
 // 10001240(user): sound 2 + r%3; no AlpoSprite::SetUsed.
 function setUsed(actor){sound(actor,(rand()%3+2)|0);}
 function invoke(actor,table,slot,...args){
  if(slot===0x2e0)return resources(actor);
  if(slot===0x198)return grabbed(actor,args[0]);
  if(slot===0x2a8)return foley(actor,args[0],args[1]);
  if(slot===0x274)return setUsed(actor);
  throw Error(`Native Sprite_Bttl does not own slot 0x${slot.toString(16)}.`);
 }
 return{resources,grabbed,foley,setUsed,invoke};
}
