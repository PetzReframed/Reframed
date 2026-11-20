import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMiniGameBase,nativeMiniGameView} from './native-mini-game-base.js';
import {createNativeMiniGameInitialization} from './native-mini-game-initialization.js';
import {createNativeMiniGameController} from './native-mini-game-controller.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createNativeMiniGamePrize} from './native-mini-game-prize.js';
import {registerNativeMiniGameTable} from './native-mini-game-tables.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeMrKnightChildren,nativeMrKnightChildKind} from './native-mini-game-mr-knight-children.js';

// MG_MrKnight (type 7, the Fantasy Castle's rock-paper-scissors game) from Petz 5.exe:
// constructor58e940, deleting wrapper58ea70, destructor58eaa0, +30c Init58ec40, +300
// sounds58efd0, +318 start58f160, states +2d8..+2f4 58f1c0/58f1d0/58f230/58f310/58f4a0/
// 58f630/58f680/58f7f0, +2f8 RET4098f0, +2fc 58f960, +324 update58f0d0 (states 0..7 to
// +2d8..+2f4, 9 to +2fc, 8 nothing) and +31c stop5910d0 (shared: shows the Area's +21c, then stops).
const t=address=>Object.freeze({address});
export const NATIVE_MR_KNIGHT_TABLES=Object.freeze({root:t(0x5c7970),host:t(0x5c793c),member:t(0x5c792c),head:t(0x5c791c),vb:Object.freeze({address:0x5c7ca0,field0:-0x130,field4:0x41a8}),hostVb:Object.freeze({address:0x5c7c98,field0:-4,field4:0xea4})});
export const isNativeMrKnightTable=table=>table===NATIVE_MR_KNIGHT_TABLES.root;
registerNativeMiniGameTable(NATIVE_MR_KNIGHT_TABLES.root);
registerNativeScenePropTables('knightgame',NATIVE_MR_KNIGHT_TABLES.root,NATIVE_MR_KNIGHT_TABLES.host);
// State 3 (58f462..58f46a): the knight's choice 1 rock, 2 paper, 3 scissors plays arm group 3, 2 or 5.
export const NATIVE_MR_KNIGHT_REVEAL=Object.freeze({1:3,2:2,3:5});
// Derived tail: +4280 arm, +4284 head, +4288 scoreboard, +428c three Blue (player) and +4298
// three Red (knight) round marks, +42a4 Scissor, +42a8 Rock, +42ac Paper, +42b0 ArmHead, +42b4
// the player has chosen, +42b8 player wins, +42bc knight wins, +42c0 the knight's choice, +42c4
// the player's, +42c8 rounds decided, +42cc three round results (1 player, 2 knight); head +42d8.
const projected=new WeakSet(),key=o=>'field'+o.toString(16);
export function nativeMrKnightView(raw){const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length!==0x42e4)throw Error('Native Mr Knight requires its complete allocation.');const actor=nativeMiniGameView(raw);
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x4280,0x58),s=actor.execution;for(let o=0x4280;o<=0x42b0;o+=4)v.pointers.add(o);for(const o of[0x42d8,0x42dc,0x42e0])v.pointers.add(o);
  for(let o=0x4280;o<0x42d8;o+=4)if(o!==0x42b4)Object.defineProperty(s,key(o),{configurable:true,get:()=>tail[key(o-0x4280)],set:x=>{tail[key(o-0x4280)]=x;}});
  Object.defineProperty(s,'flag42b4',{configurable:true,get:()=>tail.flag34,set:x=>{tail.flag34=x;}});
  v.embed(s,'field42d8',v.record(0x42d8,12));projected.add(actor);}
 return actor;}
export function createNativeMrKnight(world){
 const fail=x=>{throw Error('Native Mr Knight requires '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;};
 const children=createNativeMrKnightChildren(world),T=NATIVE_MR_KNIGHT_TABLES;
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMrKnightStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b),f={h,raw,v:createNativeHeapRecordViews(h,raw)};try{const r=body(f);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function publish(s){const vb=s.field130;s.field0=T.root;s.field3430.field0=T.host;s.field364c.field0=T.member;s[key(vb.field4+0x130)].field0=T.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mr Knight allocation failed.'),{nativeCode:e.code});}
 const blue=(s,i)=>s[key(0x428c+i*4)],red=(s,i)=>s[key(0x4298+i*4)],result=(s,i)=>s[key(0x42cc+i*4)];
 function construct(raw,controller,area,virtualBase=1){const actor=nativeMrKnightView(raw),s=actor.execution;return frame(actor,8,f=>{const local=f.v.record(0,8);f.h.writePointer(f.raw,4,actor);local.field0=0;try{
   if(virtualBase!==0){s.field130=T.vb;s.field3434=T.hostVb;local.field0=1;const head=s.field42d8;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   createNativeMiniGameBase(world).construct(actor,controller,0);
   publish(s);s.field3c64=area;s.field4280=null;s.field4284=null;s.field4288=null;s.field42a8=null;s.field42a4=null;s.field42ac=null;s.field42b0=null;s.field42c8=0;s.flag427c=0;s.flag42b4=0;s.field42b8=0;s.field42bc=0;s.field42c0=0;s.field42c4=0;
   for(let i=0;i<3;i++){s[key(0x428c+i*4)]=null;s[key(0x4298+i*4)]=null;s[key(0x42cc+i*4)]=0;}return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&(local.field0&1))createNativeReferenceHeadDestruction(world).destroy(s.field42d8);throw e;}});}
 const owned=value=>{if(!nil(value))invoke(value,(value.execution??value).field0,0,1);};
 // 58eaa0: arm, head, scoreboard, Rock, Scissor, Paper, ArmHead, then each Red and Blue, then MiniGame593780.
 function destroy(raw){const actor=nativeMrKnightView(raw),s=actor.execution;publish(s);let based=false;try{
   for(const o of[0x4280,0x4284,0x4288,0x42a8,0x42a4,0x42ac,0x42b0]){const k=key(o);if(!nil(s[k])){owned(s[k]);s[k]=null;}s[k]=null;}
   for(let i=0;i<3;i++)for(const o of[0x4298,0x428c]){const k=key(o+i*4);if(!nil(s[k])){owned(s[k]);s[k]=null;}}
   based=true;createNativeMiniGameBase(world).destroy(actor);
  }catch(e){if(Number.isInteger(e?.nativeCode)&&!based)createNativeMiniGameBase(world).destroy(actor);throw e;}}
 function deleteActor(raw,flags=1){const actor=nativeMrKnightView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field42d8);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 const library=s=>createNativeMiniGameInitialization(world).areaLibrary(s.field3c64),session=()=>call('mapNativeLoadInfoId',4000);
 // +30c 58ec40(argument): MiniGame::Init593850, then each child built (game, 1) and initialized
 // with the Area's library and a new session id; the pending allocation reuses the argument slot.
 function initialize(raw,argument=0){const actor=nativeMrKnightView(raw),s=actor.execution;createNativeMiniGameInitialization(world).initialize(actor,argument);
  return frame(actor,4,f=>{let pending=null;const make=(o,kind)=>{pending=allocate(0x3c74);f.h.writePointer(f.raw,0,pending);s[key(o)]=children.construct(kind,pending,actor);pending=null;const lib=library(s);children.initialize(s[key(o)],session(),lib,kind);};try{
   make(0x4280,'arm');make(0x4284,'head');make(0x4288,'scoreboard');make(0x42a8,'rock');make(0x42ac,'paper');make(0x42a4,'scissor');make(0x42b0,'armhead');
   for(let i=0;i<3;i++){make(0x428c+i*4,'blue');make(0x4298+i*4,'red');}return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 const v=(a,slot,...args)=>invoke(a,(a.execution??a).field0,slot,...args);
 const idle=a=>{const q=a.execution.field3c24.field114;return q.field90<=q.field98;};
 // +300 58efd0: 0 0xf, 1 0x16, 2 0xa, 3 0x10 (player wins), 4 0x28 (knight wins), 5 2; volume 100.
 function sound(actor,event){return frame(actor,0x78,f=>{const row=[[0xf,0],[0x16,0x14],[0xa,0x28],[0x10,0x3c],[0x28,0x50],[2,0x64]][event>>>0];if(!row)return;v(actor,0x2a4,f.v.record(row[1],20),row[0],0,100,0,0);});}
 // +318 58f160: everything cleared, state 0, +30c(0), sound 0.
 function start(actor){const s=actor.execution;s.field42c8=0;s.flag42b4=0;s.field42b8=0;s.field42bc=0;s.field42c0=0;s.field42c4=0;for(let i=0;i<3;i++)s[key(0x42cc+i*4)]=0;s.field3c6c=0;v(actor,0x30c,0);v(actor,0x300,0);}
 function pets(actor,body){return frame(actor,0x1c,f=>{for(const o of[0,0xc,0x10,0x14])f.v.pointers.add(o);const list=f.v.record(0,12),predicate=f.v.record(0xc,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let allocated=false,constructed=false;
  const free=()=>{allocated=false;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);};
  try{list.field0=allocate(0);allocated=true;
   output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);for(const o of[0xc,0x10,0x14])f.v.pointers.delete(o);body(list,f);free();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(predicate);if(allocated)free();}throw e;}});}
 // Port addition, not in the original: 58f680 and 58f7f0 count the first listed pet only; every pet
 // in the room is counted (with one pet this is the original's single count).
 function bump(f,list,offset){for(let i=0;i<list.field4;i++){const p=f.h.readPointer(list.field0,i*4),info=p.execution.field4b64,b=nativeRuntimeMemoryFor(info).bytes(info,offset,4),d=new DataView(b.buffer,b.byteOffset,4);d.setInt32(0,(d.getInt32(0,true)+1)|0,true);}}
 // The game's arm and head rectangles dirtied, both hidden, and the whole knight's ending (58f680/58f7f0).
 function finish(s,group){for(const part of[s.field4280,s.field4284])v(part,0x48,v(part,0x28),1);v(s.field4280,0x2d8,0);v(s.field4284,0x2d8,0);children.play(s.field42b0,group);}
 // States (+2d8 + 4*state).
 function step(actor,index){const s=actor.execution;switch(index){
  case 0:s.field3c6c=1;return; //58f1c0
  case 1: //58f1d0: scoreboard, the arm's intro, the head waking, the three buttons
   children.play(s.field4288);children.play(s.field4280,1);children.play(s.field4284,6);children.play(s.field42a8);children.play(s.field42a4);children.play(s.field42ac);s.field3c6c=2;return;
  case 2: //58f230 (it copies the head's group name into an unused local): once the arm is idle, the hand loop and the knight's choice
   if(!idle(s.field4280))return;children.play(s.field4280,0);s.field3c6c=3;{const r=(random()>>2)%300;s.field42c0=r<100?1:r<200?2:3;}s.flag42b4=0;return;
  case 3:return pets(actor,list=>{ //58f310: exactly one pet, else the knight wins; the player's choice reveals the knight's
   // Port addition, not in the original: 58f310 makes the knight win when the room no longer holds
   // exactly one pet; only an empty room does so here, so another pet coming in no longer ends it.
   if(list.field4===0){s.field3c6c=6;return;}
   if(!(s.flag42b4&255)){if(idle(s.field4280))children.play(s.field4280,0);if(!(s.flag42b4&255))return;}
   if(!idle(s.field4280))return;s.field3c6c=4;const group=NATIVE_MR_KNIGHT_REVEAL[s.field42c0];if(group!==undefined)children.play(s.field4280,group);});
  case 4:{ //58f4a0: once the reveal has played, a tie replays; otherwise the round is marked; two wins end the game
   if(!idle(s.field4280))return;const p=s.field42c4,k=s.field42c0;if(p===k){s.field3c6c=5;return;}
   const round=s.field42c8;if((p===1&&k===2)||(p===3&&k===1)||(p===2&&k===3)){s.field42bc=(s.field42bc+1)|0;s[key(0x42cc+round*4)]=2;}else{s.field42b8=(s.field42b8+1)|0;s[key(0x42cc+round*4)]=1;}s.field3c6c=5;
   s.field42c8=(round+1)|0;for(let i=0;i<s.field42c8;i++){const mark=result(s,i)===1?blue(s,i):red(s,i);v(mark,0x2d8,1);children.play(mark,i);}
   if(s.field42b8>=2){s.field3c6c=7;v(actor,0x300,3);}if(s.field42bc>=2){s.field3c6c=6;v(actor,0x300,4);}return;}
  case 5:if(!idle(s.field4280))return;v(actor,0x300,1);children.play(s.field4280,1);s.field3c6c=2;return; //58f630: the next round
  case 6:return pets(actor,(list,f)=>{if(!idle(s.field4280))return; //58f680: the knight wins
   finish(s,1);s.field3c6c=9;s.flag427c=0;if(list.field4>0)bump(f,list,0x5bc58);});
  case 7:return pets(actor,(list,f)=>{if(!idle(s.field4280))return; //58f7f0: the player wins
   finish(s,0);s.field3c6c=9;if(list.field4>0){bump(f,list,0x5bc54);bump(f,list,0x5bc58);}v(actor,0x308);s.flag427c=1;});
  case 8:return; //+2f8 4098f0
  case 9:if(!idle(s.field4284)||!idle(s.field42b0))return;if(idle(s.field4278)||!(s.flag427c&255))v(actor,0x31c);return; //58f960
 }}
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n;};
 // +324 58f0d0.
 function update(actor){const current=actor.execution.field3c6c;if(current===9)return step(actor,9);if((current>>>0)<=7)return step(actor,current);}
 // +31c 5910d0: +3c68 set, the Area's +21c sprite shown (+2d8 1), then MiniGameController::Stop593570.
 function stop(actor){const s=actor.execution,area=s.field3c64;s.flag3c68=1;const sprite=area.field21c;v(sprite,0x2d8,1);createNativeMiniGameController(world).stop(s.field3c60);}
 function invoke(raw,table,slot,...args){if(world.invokeNativeMrKnightVirtual!==undefined)return call('invokeNativeMrKnightVirtual',raw,table,slot,...args);
  if(!isNativeMrKnightTable(table)){if(nativeMrKnightChildKind(table))return children.invoke(raw,table,slot,...args);const kind=nativeKitchenPropKind(table),module=kind?nativeScenePropModule(kind):null;if(module)return module.factory(world).invoke(raw,table,slot,...args);return call('invokeUnknownNativeMrKnightVirtual',raw,table,slot,...args);}
  const actor=nativeMrKnightView(raw),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x318)return start(actor);
  if(slot===0x31c)return stop(actor);
  if(slot===0x320)return; //405ce0 RET
  if(slot===0x324)return update(actor);
  if(slot===0x30c)return initialize(actor,args[0]);
  if(slot>=0x2d8&&slot<=0x2fc&&!((slot-0x2d8)&3))return step(actor,(slot-0x2d8)>>2);
  if(slot===0x300)return sound(actor,args[0]);
  if(slot===0x2a4)return createNativeMiniGameSound(world).play(...args);
  if(slot===0x304)return createNativeMiniGameSound(world).load();
  if(slot===0x308)return world.giveNativeMiniGamePrize===undefined?createNativeMiniGamePrize(world).give(actor):call('giveNativeMiniGamePrize',actor);
  if(slot===0x188)return 0xd1; //584210
  if(slot===0x278||slot===0x1ac)return;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //4207b0
  if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  return call('invokeUnknownNativeMrKnightVirtual',actor,table,slot,...args);}
 return{construct,destroy,deleteActor,initialize,start,update,step,sound,stop,invoke};
}
registerNativeScenePropModule('knightgame',{view:nativeMrKnightView,factory:createNativeMrKnight});
