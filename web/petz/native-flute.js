import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToySnakeBasket} from './native-toy-snake-basket.js';
// Flute.toy Sprite_Flte_X1: a ToySprite (constructor 10001110 over ToySprite
// 4eb7d0, 0x3c74 bytes, XSmartObject head at 3c68) whose tables differ from
// ToySprite only in the root's deleting destructor, +198 RunClicksGrabbed
// 10001370 and +2e4 InitToyExtraCode 100012d0, and the Host's +8 RunUpdate
// 10001890. LookForNearbySnakeBasket 10001570 is a direct call. Its
// RealGetAlpoList 10001a80 is the EXE 41b6b0 instance. The destructors are the
// Wild West finds' inline ToySprite bodies.
export const NATIVE_FLUTE_SHA256='68d8f28419f12009a7b9651e50021fa179a8cc510e66a27e4ceb1d38acb5c2ea';
const RADIUS=200; //float 100037bc
export function createNativeFlute(world,virtual){
 const fail=n=>{throw Error(`Native Flute requires ${n}.`);},nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const dispatch=(a,t,slot,...args)=>{if(typeof virtual!=='function')fail('native virtual dispatch');return virtual(a,t,slot,...args);},v=(a,slot,...args)=>dispatch(a,a.execution.field0,slot,...args);
 const random=fn=>{if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeFluteStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function allocate(){const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Flute PetzNew failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;} //PetzNew(0) 463f60
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 // Another sprite's own class bodies: IsPet +10 and IsToy +20 (4cfdb0/4b2670 per
 // class), a pet's GetDrawPoint +34 48d490 and EyesClosed +3bc 4b7510 (every
 // breed root keeps them), the Snake Basket's GetDrawRect +28 420c10.
 function other(target,slot,...args){const table=target.execution.field0;
  if(world.invokeNativeFluteSpriteVirtual!==undefined)return call('invokeNativeFluteSpriteVirtual',target,table,slot,...args);
  if(slot===0x10||slot===0x20)return createNativeGoalTargetTypes(world).invoke(target,table,slot);
  if(slot===0x28)return createNativeToyUpdateVirtuals(world)(target,table,slot);
  return createNativePetActionViewport(world).invoke(target,table,slot,...args);}
 // Host::GetHostList on the current Area (g_Oberon+10) through RealGetAlpoList.
 function query(vector,predicate){const output=createNativeWorldFrameOutput(world),adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(o):x;}});
  if(world.enumerateNativeFluteHostList!==undefined)return call('enumerateNativeFluteHostList',world.global66a820,vector,predicate,0);
  return createNativeSceneCandidateQuery(adapter).query(world.global66a820,vector,predicate,0);}
 // __RTDynamicCast(AlpoSprite -> CSnakeBasket): only Snake Basket.toy has that base.
 const snakeBasket=target=>nativeFamilyRoomToyKind(target.execution.field0)==='snkb'?target:null;
 // InitToyExtraCode 100012d0(first): adjectives 2, 6, 7, 8 and 33 fixed, then 9
 // and 10 drawn with the root captured before each draw; nothing when first is false.
 function properties(actor,first){if(!low(first))return;for(const[i,n]of[[2,67],[6,4],[7,13],[8,100],[33,50]])v(actor,0x190,i,n);
  const fn=world.nextRandom;for(const[i,base,mod]of[[9,50,11],[10,50,5]]){const table=actor.execution.field0;dispatch(actor,table,0x190,i,base+random(fn)%mod);}}
 // Constructor stores after the tables: only +365d differs from the Alpo defaults.
 function tail(actor){const s=actor.execution;s.flag3669=1;s.flag365d=1;s.flag365c=0;s.flag365e=0;s.flag3660=0;s.flag366a=1;s.flag3667=1;s.field366c=4;return actor;}
 // A tune: PlaySoundIndex(rand%4, 0, 100, 0, 0) with the root captured before
 // the draw, the "Playing" group, then PushEventToAllPetz(8, flute, Empty, 0).
 function play(actor,out){const s=actor.execution,table=s.field0;dispatch(actor,table,0x2a4,out,random(world.nextRandom)%4,0,100,0,0);
  use('selectNativeFluteGroup',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),s.field3c24,'Playing');
  const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite');use('notifyNativeFluteEvent',(...a)=>createNativeAlpoDestruction(world).notify(...a),8,actor,empty,0);}
 // Every pet (PetzMatch 0) whose draw point is closer than 200 to the flute's
 // gets its catnip byte +3ed4 (PetSprite::RunUpdate then calls +510
 // HandleCatnipped(false)) and closes its eyes. Inlined twice; o gives the frame.
 function charm(actor,h,raw,views,o){for(const n of[o.vector,o.predicate,o.predicate+4,o.predicate+8])views.pointers.add(n);
  const vector=views.record(o.vector,12),predicate=views.record(o.predicate,16),output=createNativeWorldFrameOutput(world);vector.field4=0;vector.field8=0;vector.field0=allocate();
  let count;try{output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;predicate.fieldc=0;try{count=query(vector,predicate);}finally{output.destroyPredicate(predicate);}
   views.record(o.count,4).field0=count;const points=createNativeHeapRecordViews(h,raw); //1370 reuses the destroyed PetzMatch for the flute's point
   for(let i=0;i<count;i++){const pet=h.readPointer(vector.field0,i*4);if(nil(pet)||!low(other(pet,0x10)))continue;
    const p=points.record(o.pet,8),q=points.record(o.flute,8);other(pet,0x34,p);v(actor,0x34,q);
    const dx=(p.field0-q.field0)|0,dy=(p.field4-q.field4)|0;if(!(Math.sqrt(dx*dx+dy*dy)<RADIUS))continue;
    pet.execution.flag3ed4=1;other(pet,0x3bc);}
  }catch(e){if(Number.isInteger(e?.nativeCode))free(vector.field0);throw e;}
  free(vector.field0);vector.field0=null;}
 // RunClicksGrabbed 10001370 (+198): ToySprite::RunClicksGrabbed 4ebad0, a
 // tune, then a 15% roll (+2b8) for the pets. Frame 3c: count 0, pet point 4,
 // PetzMatch c (then the flute's point), vector 1c, DxSHandle 28.
 function grabbed(actor,name){return frame(actor,0x3c,(h,raw,views)=>{createNativeToyPickup(world,virtual).pickup(actor,name);play(actor,views.record(0x28,20));if(!low(v(actor,0x2b8,15)))return;charm(actor,h,raw,views,{count:0,pet:4,predicate:0xc,flute:0xc,vector:0x1c});});}
 // LookForNearbySnakeBasket 10001570: every other toy (+20) of the Area (Match
 // 0) that casts to CSnakeBasket and whose draw rectangle overlaps the flute's
 // copied one is asked CSnakeBasket +0 (always true), then +4 (arm the pop-out;
 // result ignored); each then gets a tune and a 30% roll for the pets. Frame 68:
 // index 0, inner count 8, pet point c, flute point 14, pet vector 1c, vector
 // 28, rectangle 34, Match/PetzMatch 44, DxSHandle 54.
 function lookForNearbySnakeBasket(actor){return frame(actor,0x68,(h,raw,views)=>{for(const n of[0x28,0x44,0x48,0x4c])views.pointers.add(n);
  const r=v(actor,0x28),rect=views.record(0x34,16);rect.field0=r.field0;rect.field4=r.field4;rect.field8=r.field8;rect.fieldc=r.fieldc;
  const vector=views.record(0x28,12),predicate=views.record(0x44,16),output=createNativeWorldFrameOutput(world),snake=createNativeToySnakeBasket(world);vector.field4=0;vector.field8=0;vector.field0=allocate();
  try{output.constructPredicate(predicate,0);try{query(vector,predicate);}finally{output.destroyPredicate(predicate);}
   for(let i=0;i<(vector.field4|0);i++){views.record(0,4).field0=i;const toy=h.readPointer(vector.field0,i*4);if(toy===actor||!low(other(toy,0x20)))continue;
    const basket=snakeBasket(toy);if(nil(basket))continue;
    const b=other(toy,0x28);if(!(b.field0<rect.field8&&b.field4<rect.fieldc&&b.field8>rect.field0&&b.fieldc>rect.field4))continue;
    const iface=basket.execution.field3c68;if(iface?.module!==basket.execution.field0.module||iface.rva!==0x245c)fail('canonical CSnakeBasket interface'); //the constructor's final table
    if(!low(snake.canCharm(basket)))continue;snake.charm(basket);
    play(actor,views.record(0x54,20));if(!low(v(actor,0x2b8,30)))continue;
    charm(actor,h,raw,views,{count:8,pet:0xc,predicate:0x44,flute:0x14,vector:0x1c});}
  }catch(e){if(Number.isInteger(e?.nativeCode))free(vector.field0);throw e;}
  free(vector.field0);});}
 // Host RunUpdate 10001890 (receiver actor+3430): AlpoSprite::RunUpdate; while
 // the strip has played out and something holds the flute (+21c), look for a
 // Snake Basket; then +1f8.
 function runUpdate(actor,base,child){base(actor);const stack=actor.execution.field3c24.field114;
  if((stack.field90|0)<=(stack.field98|0)&&!nil(child(actor,0x21c)))lookForNearbySnakeBasket(actor);
  return child(actor,0x1f8);}
 // The deleting destructor's automatic actor slot around the inline ToySprite body.
 function destroy(actor,destroyToy){return frame(actor,4,(h,raw)=>{h.writePointer(raw,0,actor);return destroyToy(actor,true);});}
 return{tail,properties,grabbed,lookForNearbySnakeBasket,runUpdate,destroy};
}
