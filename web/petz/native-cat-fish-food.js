import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';

// Port addition. Keep the fish in its Bowl Host: Goldfish's update, Fish Food
// and the bowl's borrowed child pointer all require that ownership. Eating
// temporarily hides the same actor. This transient timer is not serialized.
export const NATIVE_CAT_FISH_RETURN_TICKS=1200;
const meals=new WeakMap(),nil=x=>x===null||x===0||x===undefined;
const owner=a=>nativeRuntimeMemoryFor(a)?.owner(a);
const meal=a=>{const key=owner(a);return key?meals.get(key):undefined;};
export function nativeCatFishBowl(fish){
 if(nativeFamilyRoomToyKind(fish?.execution?.field0)!=='goldfish')return null;
 const host=fish.execution.field3b64,heap=nativeRuntimeMemoryFor(host),raw=heap?.owner(host);
 if(!raw||heap.bytes(host).byteOffset-heap.bytes(raw).byteOffset!==0x3430)return null;
 const bowl=createNativeActorStorage(heap,raw,'alpo');
 return nativeFamilyRoomToyKind(bowl.execution.field0)==='goldfishbowl'&&owner(bowl.execution.field3c7c)===owner(fish)?bowl:null;
}
export const isNativeCatFishHidden=fish=>(meal(fish)?.returnTicks??0)>0;
export const nativeCatFishAvailable=fish=>nativeCatFishBowl(fish)!==null&&!isNativeCatFishHidden(fish);
export function createNativeCatFishFood(world){
 const low=x=>(Number(x)&255)!==0;
 const state=fish=>{const key=owner(fish);let s=meals.get(key);if(!s){s={returnTicks:0,holdTicks:0};meals.set(key,s);}return s;};
 const dirty=fish=>{const bowl=nativeCatFishBowl(fish);if(bowl)createNativeAlpoDrawPoint(bowl,world).dirty(1);};
 function targetFor(cat,sprite){
  if(world.nativeCatsEatFish!==true)return null;
  const fish=nativeFamilyRoomToyKind(sprite?.execution?.field0)==='goldfishbowl'?sprite.execution.field3c7c:sprite;
  const bowl=nativeCatFishBowl(fish);if(!bowl||isNativeCatFishHidden(fish))return null;
  // The fish's own holder query cannot see someone holding its parent bowl.
  if(!nil(bowl.execution.field3c38))return null;
  const child=createNativeGoalGiftFilter(world).child,v=(slot,...args)=>child(cat,cat.execution.field0,slot,...args);
  if(v(0x18c,1)!==0||!low(v(0x14)))return null;
  if(low(v(0x47c))||low(v(0x480))||(cat.execution.field4900&65535)!==65535)return null;
  if(v(0x414,cat,0)<90||!nil(v(0x33c,bowl)))return null;
  return fish;
 }
 function hold(fish){if(!nativeCatFishAvailable(fish))return false;state(fish).holdTicks=2;return true;}
 function begin(cat,fish){if(targetFor(cat,fish)===null)return false;return hold(fish);}
 function consume(fish){
  if(!nativeCatFishAvailable(fish))return false;
  const s=state(fish);s.returnTicks=NATIVE_CAT_FISH_RETURN_TICKS;s.holdTicks=0;dirty(fish);return true;
 }
 // Called once per native fish update, independently of the option. Holding
 // expires if an approach or meal is interrupted, so swimming cannot get stuck.
 function tick(fish){
  const s=meal(fish);if(!s)return false;
  if(s.returnTicks>0){s.returnTicks--;if(s.returnTicks===0)dirty(fish);return true;}
  if(s.holdTicks>0){s.holdTicks--;return true;}
  return false;
 }
 function eatOffset(fish,out,angle){
  const bowl=nativeCatFishBowl(fish);if(!bowl)throw Error('Native cat fish meal requires its Bowl Host.');
  const b=bowl.execution,f=fish.execution,half=(a,b)=>Math.trunc(((a+b)|0)/2)|0;
  // Dock the mouth at the bowl rim, relative to the actual fish's draw point.
  out.field0=(half(b.field140,b.field148)-half(f.field140,f.field148)-Math.trunc(Math.max(-50,Math.min(50,angle|0))/4))|0;
  out.field4=(b.field144+8-half(f.field144,f.field14c))|0;
  return out;
 }
 return{targetFor,isFishFoodFor:(cat,fish)=>world.nativeCatsEatFish===true&&nativeFamilyRoomToyKind(fish?.execution?.field0)==='goldfish'&&targetFor(cat,fish)!==null,begin,hold,tick,consume,
  amount:fish=>nativeCatFishAvailable(fish)?100:0,eatOffset,bowl:nativeCatFishBowl};
}
