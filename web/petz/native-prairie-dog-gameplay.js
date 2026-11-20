import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePrairieDogView,isNativePrairieDogTable} from './native-mini-game-prairie-dog-storage.js';
import {createNativePrairieDogRules} from './native-prairie-dog-rules.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeMiniGameController} from './native-mini-game-controller.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createNativeMiniGamePrize} from './native-mini-game-prize.js';
import {createNativePrairieDogChildBehavior} from './native-mini-game-prairie-dog-child-behavior.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';

// Original MG_PrarieDog590fb0/5910d0/5911a0..59236c. The only player
// placement is a completed cursor pickup/release of the one queried live pet.
const playerPets=new WeakMap(); //port addition: the game's picked-up pet (see playerPet)
export function createNativePrairieDogGameplay(world){
 const nil=x=>x===null||x===0,fail=x=>{throw Error('Native Prairie Dog gameplay requires '+x+'.');};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const value=world[n].call(world,...a);if(value?.then)fail('synchronous '+n);return value;};
 const rules=createNativePrairieDogRules(world),key=o=>'field'+o.toString(16),state=a=>nativePrairieDogView(a).execution;
 const actorState=a=>a.execution,child=(a,address,...args)=>world.invokeNativePrairieDogChildMethod===undefined?createNativePrairieDogChildBehavior(world).call(a,address,...args):call('invokeNativePrairieDogChildMethod',a,address,...args);
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePrairieDogGameplayStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail(n+' automatic bytes');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw),f={heap,raw,v,bytes};try{const result=body(f);heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 const film=a=>actorState(a).field3c24,idleFilm=f=>{const q=f.field114;return q.field90<=q.field98;},idle=a=>idleFilm(film(a));
 const pointer=(a,offset)=>nativeRuntimeMemoryFor(a).readPointer(a,offset),board=(s,i)=>s[key(0x431c+i*4)],put=(s,i,n)=>{s[key(0x431c+i*4)]=n;};
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n;};
 function virtual(a,t,slot,...args){if(world.invokeNativePrairieDogGameplayVirtual!==undefined)return call('invokeNativePrairieDogGameplayVirtual',a,t,slot,...args);if(isNativePrairieDogTable(t)){if(slot===0x2a4)return createNativeMiniGameSound(world).play(...args);if([0x300,0x31c,0x324,0x2d8].includes(slot))return invoke(a,t,slot,...args);if(slot===0x308)return world.giveNativeMiniGamePrize===undefined?createNativeMiniGamePrize(world).give(a):call('giveNativeMiniGamePrize',a);}if(slot===0x21c)return createNativeSpriteHolderQuery(world).child(a,t,slot,...args);if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(a,t,slot,...args),out=args[0];out.field0=p.x;out.field4=p.y;return out;}const module=nativeScenePropModule(nativeKitchenPropKind(t));if(module)return module.factory(world).invoke(a,t,slot,...args);return call('invokeUnknownNativePrairieDogGameplayVirtual',a,t,slot,...args);}
 const v=(a,slot,...args)=>virtual(a,actorState(a).field0,slot,...args);
 function sound(actor,event){return frame(actor,120,f=>{if((event>>>0)>5)return;const ids=[12,14,10,1,13,2];v(actor,0x2a4,f.v.record(event*20,20),ids[event],0,100,0,0);});}
 function stop(actor){const s=state(actor),area=s.field3c64;s.flag3c68=1;const gopher=area.field21c;virtual(gopher,actorState(gopher).field0,0x2d8,1);createNativeMiniGameController(world).stop(s.field3c60);}
 function opening(actor){const s=state(actor);if(idle(s.field4280)&&!s.flag4482){const grid=s.field4314;s.flag4482=1;child(grid,0x58a850,0);v(actor,0x300,0);}if(idle(s.field4314)&&s.flag4482){const gopher=s.field4280;s.field3c6c=1;s.flag4482=0;child(gopher,0x58a070);}}
 function evaluate(actor){const s=state(actor);if(!idle(s.field4280))return;s.field4318=2;if(!rules.winner(actor)){let empty=false;for(let i=0;i<9;i++)if(board(s,i)===2){empty=true;break;}if(empty){s.field3c6c=s.field4464===0?11:3;return;}s.field3c6c=8;}else if(s.field4318===0){v(actor,0x300,3);s.field3c6c=6;}else{v(actor,0x300,4);s.field3c6c=7;}s.flag4482=0;call('getLocalTime',nativeRuntimeMemoryFor(actor).bytes(actor,0x4484,16));}
 function allocateZero(){const p=call('allocateNativePetConstruction',1);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Prairie Dog vector allocation failed.'),{nativeCode:e.code});}
 function pets(actor,input,body){return frame(actor,28,f=>{const vo=input?16:0,po=input?0:12;for(const o of[vo,po,po+4,po+8])f.v.pointers.add(o);const list=f.v.record(vo,12),predicate=f.v.record(po,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let allocated=false,constructed=false;
  const free=clear=>{allocated=false;if(!nil(list.field0)){call('freeNativePetConstruction',list.field0);if(clear)list.field0=null;}};
  try{list.field0=allocateZero();allocated=true;output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);const clear=body(list,f);free(clear!==false);}catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(predicate);if(allocated)free(true);}throw e;}
 });}
 // Port addition, not in the original: 591610 ends the game (state 8) unless exactly one pet is in the
 // Area and places its one pet. Only an empty Area ends it here; with several pets the player's pet is
 // the one the cursor picked up, kept from the pickup until it is placed (else the first listed pet).
 function playerPet(s,list,f){const cursor=world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0'),listed=[];for(let i=0;i<list.field4;i++)listed.push(f.heap.readPointer(list.field0,i*4));let pet=playerPets.get(s);
  if(!((s.flag4480||s.flag4481)&&listed.includes(pet)))pet=listed.find(p=>virtual(p,actorState(p).field0,0x21c)===cursor)??listed[0];playerPets.set(s,pet);return pet;}
 function input(actor){const s=state(actor);return pets(actor,true,(list,f)=>{if(list.field4===0){s.field3c6c=8;return;}
   let pet=list.field4>1?playerPet(s,list,f):f.heap.readPointer(list.field0,0),holder=virtual(pet,actorState(pet).field0,0x21c),cursor=world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0'),held=holder===cursor;
   if(s.flag4481){pet=list.field4>1?pet:f.heap.readPointer(list.field0,0);f.v.pointers.delete(0);f.v.pointers.delete(4);const point=virtual(pet,actorState(pet).field0,0x34,f.v.record(0,8)),x=point.field0,y=point.field4;let index=-1;for(let i=0;i<9;i++){const r=f.heap.bytes(actor,0x4494+i*16,16),d=new DataView(r.buffer,r.byteOffset,16);if(x>=d.getInt32(0,true)&&x<d.getInt32(8,true)&&y>=d.getInt32(4,true)&&y<d.getInt32(12,true)){index=i;break;}}s.field4474=index;if(index<0){const table=s.field0;s.flag4481=0;s.flag4480=0;virtual(actor,table,0x300,5);return;}if(board(s,index)!==2){s.flag4481=0;s.flag4480=0;return;}put(s,index,1);s.field3c6c=14;s.field4464=0;return;
   }if(s.flag4480){if(!held)s.flag4481=1;return;}if(held)s.flag4480=1;
 });}
 function computerAnimation(actor){const s=state(actor),gopher=s.field4280;if(!idle(gopher))return;if(!s.flag447e){s.flag447e=1;child(gopher,0x58a010);return;}if(!s.flag447c){const index=s.field4478;s.flag447c=1;actorState(pointer(actor,0x42a8+index*4)).flag3c64=1;v(actor,0x300,1);return;}const tile=pointer(actor,0x42a8+s.field4478*4);if(idle(tile)){s.flag447d=1;child(gopher,0x58a070);s.flag4481=0;s.flag4480=0;s.field4464=1;s.field3c6c=4;}}
 // Port addition, not in the original: the finishes (591920, 591b70, 591dc0) count the first listed pet only; every pet
 // in the room is counted (with one pet this is the original's single count).
 function bumpPet(f,list,offset){for(let i=0;i<list.field4;i++){const p=f.heap.readPointer(list.field0,i*4),info=actorState(p).field4b64,b=nativeRuntimeMemoryFor(info).bytes(info,offset,4),d=new DataView(b.buffer,b.byteOffset,4);d.setInt32(0,(d.getInt32(0,true)+1)|0,true);}}
 function finish(actor,won){const s=state(actor);return pets(actor,false,(list,f)=>{const gopher=s.field4280,gopherFilm=film(gopher);if(!idleFilm(gopherFilm))return;const grid=s.field4314,gridFilm=film(grid);if(!idleFilm(gridFilm))return;
   if(!s.flag4482){if(won){s.flag4482=1;child(gopher,0x589f50);}else{child(gopher,0x589fb0);s.flag4482=1;}for(const offset of[0x42a8,0x4284])for(let i=0;i<9;i++)actorState(pointer(actor,offset+i*4)).flag3c64=0;for(let i=0;i<9;i++){const value=board(s,i);if(value!==2)actorState(pointer(actor,0x42cc+i*4+(value===1?36:0))).flag3c64=1;}child(s.field4314,0x58a850,1);
    if(won){v(actor,0x308);if(list.field4>0){bumpPet(f,list,0x5bc5c);bumpPet(f,list,0x5bc60);}s.flag427c=1;return false;}s.flag427c=0;if(list.field4>0)bumpPet(f,list,0x5bc60);return;
   }
   if(idleFilm(gopherFilm)&&idleFilm(gridFilm)){if(won||idle(s.field4278)||!s.flag427c)v(actor,0x31c);}return false;
 });}
 function update(actor){return frame(actor,4,f=>{f.heap.writePointer(f.raw,0,actor);const s=state(actor);switch(s.field3c6c){case 0:v(actor,0x2d8);break;case 1:if(idle(s.field4280)){s.field4474=-1;s.field4468=0;s.field446c=0;for(let i=0;i<9;i++)put(s,i,2);s.field3c6c=13;}break;case 3:{const count=s.field4468,turns=s.field446c;s.field4468=(count+1)|0;s.field446c=(turns+1)|0;input(actor);break;}case 4:evaluate(actor);break;case 6:finish(actor,false);break;case 7:finish(actor,true);break;case 8:finish(actor,false);break;case 11:s.field4468=(s.field4468+1)|0;if(((random()>>2)+100)%100<=5){for(let i=0;i<9;i++)if(board(s,i)===2){put(s,i,0);s.field4478=i;s.field3c6c=12;break;}}else if(!rules.winningMove(actor)&&!rules.blockingMove(actor)){rules.initializeWeights(actor);rules.excludeOccupied(actor);rules.chooseWeighted(actor);}s.flag447e=0;s.flag447f=0;s.flag447c=0;s.flag447d=0;break;case 12:computerAnimation(actor);break;case 13:if(idle(s.field4280)){const result=random()%2;f.v.record(0,4).field0=result;s.field3c6c=result?3:11;s.field4464=result?1:0;}break;case 14:actorState(pointer(actor,0x4284+s.field4474*4)).flag3c64=1;v(actor,0x300,2);s.field3c6c=4;break;}});}
 function invoke(raw,table,slot,...args){if(!isNativePrairieDogTable(table))fail('canonical captured game root');const actor=nativePrairieDogView(raw);if(slot===0x300)return sound(actor,...args);if(slot===0x31c)return stop(actor);if(slot===0x324)return update(actor);if(slot===0x2d8)return opening(actor);fail('recovered gameplay virtual0x'+slot.toString(16));}
 return{invoke,sound,stop,opening,evaluate,input,computerAnimation,finish,update};
}
