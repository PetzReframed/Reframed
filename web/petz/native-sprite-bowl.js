import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {NATIVE_UPDATE_INTERFACE_VTABLE} from './native-update-interface-construction.js';
import {isNativeBreedHostVtable} from './native-breed-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';

// Sprite_Bowl, EXE 4947f0..49505f (tables 5ac7a8/5ac774/5ac764/5ac754), as
// reused by the seven bowl modules (Sprite_Bowl_D1/D2/C1/C2/T1/W1/W2). Each
// module keeps its own +0 destructor, +2a8 foley and +2e4 adjectives; every
// other slot that differs from ToySprite is listed in NATIVE_SPRITE_BOWL_SLOTS.
// Fields: 3c68 portions, 3c6c amount left (0..100), 3c70 frame (UsedA..UsedF),
// byte3c74 self-refill, 3c78 rush, 3c7c refill timer, 3c80 bite size,
// byte3c84 medicated.
const names=prefix=>Object.freeze('ABCDEF'.split('').map(x=>prefix+x)); //645588/6455a0/6455b8/6455d0
const GRABBED=names('Grabbed'),DROPPED=names('Dropped'),RESTING=names('Resting'),USED=names('Used');
const food=(six,seven,ten)=>Object.freeze({water:false,fixed:[[2,5],[6,six],[7,seven]],draws:[[8,75,11],[9,90,11],[10,ten,5],[11,90,11],[12,75,11],[13,5,11],[26,15,11],[32,15,11]]});
const water=(six,ten)=>Object.freeze({water:true,fixed:[[2,5],[6,six],[7,14]],draws:[[8,75,11],[9,90,11],[10,ten,5],[11,45,11],[12,75,11],[14,90,11],[26,15,11],[32,15,11]]});
// Module +2e4 10001110: rows are (adjective, value) then (adjective, base, rand modulus).
const MODULES=Object.freeze({
 'Toyz/Blue Dog Food Bowl.toy':food(5,1,30),'Toyz/Gray Dog Food Bowl.toy':food(10,1,28),
 'Toyz/Green Cat Food Bowl.toy':food(3,2,28),'Toyz/Red Cat Food Bowl.toy':food(2,3,26),'Toyz/Plate of Leftovers.toy':food(2,3,26),
 'Toyz/Brown Water Bowl.toy':water(9,30),'Toyz/White Water Bowl.toy':water(0,28),
 // Flowers.toy's Sprite_Bowl_F1 reuses these EXE bodies; its own +2a8, +2e4, +258,
 // +2cc and Host +4/+8 are in native-sprite-flowers.js.
 'Toyz/Flowers.toy':Object.freeze({flower:true,water:false,fixed:[],draws:[]}),
});
export const NATIVE_SPRITE_BOWL_MODULES=Object.freeze(Object.keys(MODULES).filter(k=>!MODULES[k].flower));
export const NATIVE_SPRITE_BOWL_SLOTS=Object.freeze([0x198,0x19c,0x250,0x254,0x258,0x25c,0x274,0x2a8,0x2e4,0x2ec,0x2f0,0x2f4,0x2f8]);
const nil=value=>value===null||value===0||value===undefined;
// 4a2630 Sprite::GetEatOffset, shared with every Sprite_Bowl table at +258.
export function nativeSpriteBowlEatOffset(out,angle){const v=Math.max(Math.min(angle|0,50),-50);out.field0=-Math.trunc(v/4)|0;out.field4=-5;return out;}
export function createNativeSpriteBowl(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_Bowl requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const delay=rush=>rush!==0?(random()%80)+320:(random()%160)+1280;
 const key=index=>`field${(0x3ac4+Math.imul(index,4)).toString(16)}`,adjective=(s,index)=>s[key(index)],setAdjective=(s,index,value)=>{s[key(index)]=value|0;}; //4206c0/4206d0
 const ready=film=>{const stack=film.field114;return (stack.field90|0)<=(stack.field98|0);};
 const group=(list,index)=>{const name=list[index];if(name===undefined)fail(`reached group index ${index}`);return name;};
 const push=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const kind=actor=>{const module=MODULES[actor.execution.field0?.module?.container];if(nativeFamilyRoomToyKind(actor.execution.field0)!=='bowl'||!module)fail('canonical bowl module table');return module;};
 // Constructor tail 494886..4948fb, after the EXE tables and before the module tables.
 function construct(actor){
  const s=actor.execution;s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;s.field366c=5;
  s.field3c68=0;s.field3c6c=100;s.field3c70=0;s.flag3c74=0;s.field3c78=0;
  const value=random();s.field3c80=3;s.flag3c84=0;s.field3c7c=(value%160)+1280;return actor;
 }
 // Module +2e4: food bowls also store five portions on both branches.
 function adjectives(actor,table,first){
  const module=kind(actor),s=actor.execution;
  if((Number(first)&255)!==0){
   for(const [index,value] of module.fixed)setAdjective(s,index,value);
   for(const [index,base,modulus] of module.draws)setAdjective(s,index,base+(random()%modulus));
  }
  if(!module.water)s.field3c68=5;
 }
 function eat(actor){ //494db0
  const s=actor.execution,portions=s.field3c68;let done=0;
  if(portions!==0){
   const left=Math.max((s.field3c6c-s.field3c80)|0,0);s.field3c6c=left;let frame=portions;
   if(left!==0){const step=Math.trunc(100/portions);if(step===0)fail('nonfaulting IDIV at 494e01');frame=(portions-Math.trunc(left/step)-1)|0;}
   s.field3c70=frame;done=Number(left===0);
  }
  s.field3c7c=delay(s.field3c78);
  if(ready(s.field3c24))push(s.field3c24,group(USED,s.field3c70));
  return done;
 }
 function setUsed(actor){ //494c80
  const s=actor.execution;
  if(ready(s.field3c24)){push(s.field3c24,group(USED,s.field3c70));push(s.field3c24,group(RESTING,s.field3c70));}
  return virtual(actor,0x2a8,1,-1); //494cd4 dispatches the live module Foley override.
 }
 function setRush(actor,count){ //494ce0
  const s=actor.execution;if(!(s.flag3c74&255))return 0;
  if(ready(s.field3c24))push(s.field3c24,group(USED,s.field3c70));
  s.field3c78=s.field3c70<count?s.field3c70:count;
  const next=delay(s.field3c78);if(!(s.field3c7c<next))s.field3c7c=next;return s.field3c78;
 }
 // Module +2a8: drops (1) and slides (4) play BOWLDROP/PLATEDROP or a water slosh
 // on a type3 area cell or above speed 10; every other event is Alpo foley.
 function foley(actor,event,flavor){
  const module=kind(actor),s=actor.execution,sounds=createNativeAlpoEventSound(world,dispatch);
  if(event!==1&&event!==4||module.flower)return sounds.handle(actor,event,flavor); //Flowers' +2a8 is AlpoSprite::PlayFoleySound 4a8ce0
  virtual(actor,0x2ac);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x1c)),views=createNativeHeapRecordViews(heap,raw);
  try{
   const area=world.global66a820,table=area.field0,point=virtual(actor,0x34,views.record(0,8));
   if(sounds.areaVirtual(area,table,0xb8,point)===3||speed(actor)>10){
    const id=module.water?random()%2:0,out=views.record(8,20);if(world.playNativeSpriteBowlSound===undefined)createNativeFamilyRoomBackgroundPhases(world).sound(actor,out,id,0,100,0,0);else call('playNativeSpriteBowlSound',actor,out,id,0,100,0,0); //+2a4
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const speed=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);}; //420b50
 function invoke(actor,table,slot,...args){
  const s=actor.execution;
  if(slot===0x198)return createNativeToyPickup(world,dispatch).pickup(actor,group(GRABBED,s.field3c70));
  if(slot===0x19c)return createNativeToyPickup(world,dispatch).release(actor,group(DROPPED,s.field3c70),group(RESTING,s.field3c70));
  if(slot===0x250)return s.field3c6c;
  if(slot===0x254)return eat(actor);
  if(slot===0x258)return nativeSpriteBowlEatOffset(...args);
  if(slot===0x25c)return s.field3c80;
  if(slot===0x274)return setUsed(actor);
  if(slot===0x2a8)return foley(actor,...args);
  if(slot===0x2e4)return adjectives(actor,table,...args);
  if(slot===0x2ec){const sum=(s.field3c6c+args[0])|0;s.field3c6c=sum>100?100:sum;return;}
  if(slot===0x2f0)return setRush(actor,args[0]|0);
  if(slot===0x2f4)return s.flag3c84;
  if(slot===0x2f8){s.flag3c84=Number(args[0])&255;return;}
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 // RunAlways 494a50 after AlpoSprite::RunAlways: a self-refilling bowl regains
 // one frame whenever its timer runs out while nobody holds it.
 function afterHistory(actor){
  const s=actor.execution;if(!nil(virtual(actor,0x21c)))return;
  const timer=(s.field3c7c-1)|0;s.field3c7c=timer<0?0:timer;
  if(s.field3c68===0||s.field3c70===0||!(s.flag3c74&255)||s.field3c7c!==0)return;
  const frame=(s.field3c70-1)|0;s.field3c70=frame<0?0:frame;
  s.field3c6c=Math.trunc(Math.imul((s.field3c68-s.field3c70)|0,100)/s.field3c68)|0;
  s.field3c7c=delay(s.field3c78);const rush=(s.field3c78-1)|0;s.field3c78=rush<0?0:rush;
  const host=s.field3b64;if(!nil(host)&&host.field10c===3)push(s.field3c24,group(USED,s.field3c70));
  virtual(actor,0x4c,1);
 }
 // RunUpdate 494bb0 between AlpoSprite::RunUpdate and +1f8.
 function afterUpdate(actor){
  const s=actor.execution;if(!ready(s.field3c24)||nil(virtual(actor,0x21c)))return;
  const holder=virtual(actor,0x21c);if(world.global66a338===undefined)fail('global66a338');
  if(holder===world.global66a338||!nil(s.field3320))push(s.field3c24,group(GRABBED,s.field3c70));
 }
 function castHost(actor,host){ //59430c(host,0,Host,AlpoSprite,0)
  if(nil(host))return null;const table=host.field0;
  if([NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib,NATIVE_DOWNLOAD_AREA_TABLES.root,NATIVE_UPDATE_INTERFACE_VTABLE].includes(table)||isNativePlaypenAreaTable(table)||isNativeAdoptionAreaTable(table)||isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||isNativeEditorAreaTable(table))return null;
  if(isNativeBreedHostVtable(table)||table===NATIVE_CASE_TABLES.host||table===NATIVE_DOOR_TABLES.update){const heap=nativeRuntimeMemoryFor(host);return createNativeActorStorage(heap,heap.owner(host));}
  return call('castNativeHost',actor,host,'AlpoSprite');
 }
 const hostAdjective=(owner,index)=>{const table=owner.execution.field0;return isNativeBreedVtable(table)?createNativePetSocialObjects(world).actorVirtual(owner,table,0x18c,index):adjective(owner.execution,index);};
 // AddInHostExtraCode 494e90: entering a type4/5 host refills a bowl that does
 // not refill itself; a type6 bowl also clears adjective 17.
 function added(actor,host){
  const s=actor.execution,owner=castHost(actor,host);
  if(owner!==null&&(hostAdjective(owner,0)===4||hostAdjective(owner,0)===5)){
   if(!(s.flag3c74&255)){s.field3c6c=100;s.field3c70=0;}
   if(adjective(s,7)===6)setAdjective(s,17,0);
  }
  return createNativeToySceneMembership(world).added(actor,host);
 }
 const removed=(actor,scene)=>createNativeToySceneMembership(world).removed(actor,scene,group(GRABBED,actor.execution.field3c70),group(RESTING,actor.execution.field3c70)); //494f30
 // Draw 494f60: modes0/1 are Alpo drawing; mode2 overlays FrontA once the
 // current frame has reached RestingA.
 function draw(actor,clip,bounds,destination,mode){
  if(mode<0)return;if(mode<=1)return createNativeToyDrawing(world).drawAlpo(actor,clip,bounds,destination,mode);if(mode!==2)return;
  const s=actor.execution,frames=createNativeFilmstripFrames(world),current=(s.field3c24.field112<<16)>>16,front=frames.find(s.field3c24,'FrontA'),resting=frames.find(s.field3c24,'RestingA');
  if(current<resting||front===-1)return;
  const source=virtual(actor,0x28),heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),rect=createNativeHeapRecordViews(heap,raw).record(0,16);
  try{
   rect.field0=source.field0;rect.field4=source.field4;rect.field8=source.field8;rect.fieldc=source.fieldc;
   const film=s.field3c24,from=frames.rectangle(film,{},current),to=frames.rectangle(film,{},front); //435b30 MoveFrameRect
   rect.field0=(rect.field0+to.field0-from.field0)|0;rect.field4=(rect.field4+to.field4-from.field4)|0;
   rect.field8=(rect.field0-to.field0+to.field8)|0;rect.fieldc=(rect.field4-to.field4+to.fieldc)|0;
   createNativeTextureDrawing(world).draw(film,front,destination,rect,rect,0xfd);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{construct,adjectives,eat,setUsed,setRush,foley,invoke,afterHistory,afterUpdate,added,removed,draw,castHost,hostAdjective};
}
