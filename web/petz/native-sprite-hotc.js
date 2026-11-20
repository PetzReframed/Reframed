import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {nativeFamilyRoomToyKind,isNativeFamilyRoomToyDrinkableTable} from './native-family-room-toy-construction.js';

// Sprite_HotC 49c6a0..49ca46 (tables 5b073c/5b0708/5b06f8/5b06dc) as built by
// the Hearts, Stars and Striped Mug modules (Sprite_HotC_H1/S1/S2). The class
// also derives from SpriteDrinkable: that subobject sits at 3c68 (table
// 5b06ec: DoDrink 49c900, IsMoreToDrink 49c930) and its only field, 3c6c, is
// the drunk flag (0 full, 1 empty). Every group pair is A for full, E for empty.
// Each module keeps its own +0 destructor, +2a8 foley and +2e4 adjectives.
const pair=name=>Object.freeze([name+'A',name+'E']);
const GRABBED=pair('Grabbed'),DROPPED=pair('Dropped'),RESTING=pair('Resting'),ANIMATE=pair('Animate'); //646250/646258/646260/646270
const mug=(six,sounds)=>Object.freeze({sounds,fixed:[[2,5],[6,six],[7,4]],draws:[[8,55,11],[9,70,11],[10,26,5],[11,90,11],[12,75,11],[13,5,11],[26,15,11]]});
// Module +2e4 10001110: rows are (adjective, value) then (adjective, base, rand
// modulus). Module +2a8 10001220: Hearts draws one of its two sounds, Stars and
// Striped always play sound 0.
const MODULES=Object.freeze({'Toyz/Hearts Mug.toy':mug(10,2),'Toyz/Stars Mug.toy':mug(5,1),'Toyz/Striped Mug.toy':mug(3,1)});
export const NATIVE_SPRITE_HOTC_MODULES=Object.freeze(Object.keys(MODULES));
export const NATIVE_SPRITE_HOTC_SLOTS=Object.freeze([0x198,0x19c,0x258,0x274,0x2a8,0x2e4]);
export const NATIVE_SPRITE_HOTC_DRINKABLE_TABLE=Object.freeze({address:0x5b06ec});
const drinkables=new WeakMap(),owners=new WeakMap();
// The SpriteDrinkable subobject at 3c68, as the casts at 4fe04c and 4fe2fa return it.
export const nativeSpriteHotCDrinkable=actor=>drinkables.get(actor)??null;
// 49c940 GetEatOffset (+258): like Sprite_Bowl's 4a2630, but the facing is clamped to 20.
export function nativeSpriteHotCEatOffset(out,angle){const v=Math.max(Math.min(angle|0,20),-20);out.field0=-Math.trunc(v/4)|0;out.field4=-5;return out;}
export function createNativeSpriteHotC(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_HotC requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const module=actor=>{const found=MODULES[actor.execution.field0?.module?.container];if(nativeFamilyRoomToyKind(actor.execution.field0)!=='hotc'||!found)fail('canonical mug module table');return found;};
 const ready=film=>{const stack=film.field114;return (stack.field90|0)<=(stack.field98|0);};
 const push=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const drunk=actor=>{const index=drinkables.get(actor)?.field4;if(index!==0&&index!==1)fail('drunk flag 0 or 1');return index;};
 // Constructor tail 49c710..49c77a: SpriteDrinkable's table (5b0a2c) is
 // replaced by Sprite_HotC's before anything reads it.
 function construct(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),views=createNativeHeapRecordViews(heap,heap.owner(actor));
  views.pointers.add(0x3c68);const drink=views.record(0x3c68,8);drinkables.set(actor,drink);owners.set(drink,actor);
  drink.field0=NATIVE_SPRITE_HOTC_DRINKABLE_TABLE;
  s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;s.field366c=5;drink.field4=0;return actor;
 }
 function adjectives(actor,first){
  const data=module(actor),s=actor.execution;if(!(Number(first)&255))return;
  const set=(index,value)=>{s[`field${(0x3ac4+Math.imul(index,4)).toString(16)}`]=value|0;}; //+190 4206d0
  for(const [index,value] of data.fixed)set(index,value);
  for(const [index,base,modulus] of data.draws)set(index,base+(random()%modulus));
 }
 // DoDrink 49c900 (drinkable [0]) ignores the pet: the first sip shows DrinkA
 // and empties the mug. IsMoreToDrink 49c930 (drinkable [4]) is "still full".
 function drink(record){
  const actor=owners.get(record);if(!actor)fail('constructed drinkable subobject');
  if(record.field4===0){push(actor.execution.field3c24,'DrinkA');record.field4=1;}
 }
 const more=record=>{if(!owners.has(record))fail('constructed drinkable subobject');return Number(record.field4===0);};
 // SetUsed 49c8a0: once the sequence has ended, Animate then Resting; foley (1,-1) always.
 function setUsed(actor){
  const s=actor.execution,index=drunk(actor);
  if(ready(s.field3c24)){push(s.field3c24,ANIMATE[index]);push(s.field3c24,RESTING[index]);}
  return virtual(actor,0x2a8,1,-1);
 }
 // Module +2a8: drops (1) and slides (4) play the module's sound on a type3
 // area cell or above speed 10; every other event is Alpo foley (4a8ce0).
 function foley(actor,event,flavor){
  const data=module(actor),sounds=createNativeAlpoEventSound(world,dispatch);
  if(event!==1&&event!==4)return sounds.handle(actor,event,flavor);
  virtual(actor,0x2ac);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x1c)),views=createNativeHeapRecordViews(heap,raw);
  try{
   const area=world.global66a820,table=area.field0,point=virtual(actor,0x34,views.record(0,8));
   if(sounds.areaVirtual(area,table,0xb8,point)===3||speed(actor)>10){
    const id=data.sounds===2?random()%2:0,out=views.record(8,20);createNativeFamilyRoomBackgroundPhases(world).sound(actor,out,id,0,100,0,0); //+2a4
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const speed=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);}; //+27c 420b50
 // AddInHostExtraCode 49c9a0: a type4/5 host refills the mug, then ToySprite 4ebdb0.
 function added(actor,host){
  const bowl=createNativeSpriteBowl(world,dispatch),owner=bowl.castHost(actor,host);
  if(owner!==null&&(bowl.hostAdjective(owner,0)===4||bowl.hostAdjective(owner,0)===5))drinkables.get(actor).field4=0;
  return createNativeToySceneMembership(world).added(actor,host);
 }
 const removed=(actor,scene)=>{const index=drunk(actor);return createNativeToySceneMembership(world).removed(actor,scene,GRABBED[index],RESTING[index]);}; //49ca00
 function invoke(actor,table,slot,...args){
  if(isNativeFamilyRoomToyDrinkableTable(table)){if(slot===0)return drink(actor,...args);if(slot===4)return more(actor);fail(`recovered drinkable slot 0x${slot.toString(16)}`);}
  if(slot===0x198)return createNativeToyPickup(world,dispatch).pickup(actor,GRABBED[drunk(actor)]); //49c860
  if(slot===0x19c){const index=drunk(actor);return createNativeToyPickup(world,dispatch).release(actor,DROPPED[index],RESTING[index]);} //49c880
  if(slot===0x258)return nativeSpriteHotCEatOffset(...args);
  if(slot===0x274)return setUsed(actor);
  if(slot===0x2a8)return foley(actor,...args);
  if(slot===0x2e4)return adjectives(actor,...args);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{construct,adjectives,drink,more,setUsed,foley,added,removed,invoke};
}
