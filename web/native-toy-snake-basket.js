import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
// Snake Basket.toy Sprite_SnkB_X1: a ToySprite (constructor 10001110 over
// ToySprite 4eb7d0) with a module-only CSnakeBasket interface at +3c68 (tables
// 279c, then 245c) and the pop-out countdown at +3c6c (-1). Its own bodies:
// InitToy +2e4 10001300, SetUsed +274 10001490, Host RunUpdate +8 100013e0.
// The CSnakeBasket slots (+4 10001380 arms the countdown) have no caller in the
// executable or the module, so +3c6c stays -1 and the snake stays hidden (+3667).
export function createNativeToySnakeBasket(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Snake Basket requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Snake Basket requires synchronous ${n}.`);return r;};
 const rand=()=>call('nextRandom')>>2,playback=createNativeFilmstripPlayback(world);
 // 10001300(first): adjectives 6..8 fixed, 9 and 10 drawn; nothing when first is false.
 function properties(actor,first,set){if(!(Number(first)&255))return;set(6,9);set(7,12);set(8,100);set(9,50+rand()%11);set(10,50+rand()%5);}
 // 10001490: a rustle group by one CRT draw; AlpoSprite::SetUsed is not called.
 function setUsed(actor){const odd=(rand()%2)!==0;playback.selectNamed(actor.execution.field3c24,odd?'RustleA':'RustleB');}
 // 100013e0 (receiver actor+3430): AlpoSprite::RunUpdate; once the strip has
 // played out, count +3c6c down to the "PopOut" group and PushEventToAllPetz(9).
 function runUpdate(actor,base,child){const s=actor.execution;base(actor);const stack=s.field3c24.field114;
  if((stack.field90|0)<=(stack.field98|0)){
   if((s.field3c6c|0)<0)s.flag3667=1;
   else{s.field3c6c=(s.field3c6c-1)|0;if(s.field3c6c<0){s.flag3667=0;playback.selectNamed(s.field3c24,'PopOut');
    const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite');createNativeAlpoDestruction(world).notify(9,actor,empty,0);s.field3c6c=-1;}}}
  return child(actor,0x1f8);}
 return{properties,setUsed,runUpdate};
}
