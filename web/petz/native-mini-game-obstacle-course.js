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
import {createNativeObstacleCourseChildren,nativeObstacleCourseChildKind} from './native-mini-game-obstacle-course-children.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';

// MG_ObstacleCourse (type 1, the AsianTemple monkey's obstacle course) from Petz 5.exe:
// constructor58fae0, deleting wrapper58fbe0, destructor58fc10, +30c Init58fd10, +300 sounds58fe10,
// +318 start590290, states +2d8..+2f4 590390/590430/405ce0 (RET)/590570/590590/590600/590650/
// 590790, +2f8 405ce0 (RET), +2fc 4098f0, +31c stop590260 (the Area's +21c shown, then the
// controller stopped; unlike 5910d0 it leaves +3c68), +324 MiniGame::Update593c30 (states 0..7,
// 10 to +2f8; 8 and 9 nothing). Direct calls from the children: choose58fef0, passed590170,
// failed590200 and idle590240.
const t=address=>Object.freeze({address});
export const NATIVE_OBSTACLE_COURSE_TABLES=Object.freeze({root:t(0x5c7d20),host:t(0x5c7cec),member:t(0x5c7cdc),head:t(0x5c7ccc),vb:Object.freeze({address:0x5c8050,field0:-0x130,field4:0x4170}),hostVb:Object.freeze({address:0x5c8048,field0:-4,field4:0xe6c})});
export const isNativeObstacleCourseTable=table=>table===NATIVE_OBSTACLE_COURSE_TABLES.root;
registerNativeMiniGameTable(NATIVE_OBSTACLE_COURSE_TABLES.root);
registerNativeScenePropTables('ocgame',NATIVE_OBSTACLE_COURSE_TABLES.root,NATIVE_OBSTACLE_COURSE_TABLES.host);
// 58fef0 by button index: 0 Bridge, 1 Slalom, 2 Pause Table, 3 Hoop (allocation sizes 3cc4, 3ccc,
// 3ca4, 3c7c). Choices 4 (Sprite_Jump, 583980) and 5 (Sprite_LongJump, 584470) are reachable only
// from a fifth or sixth button, which the selector never makes.
export const NATIVE_OBSTACLE_COURSE_CHOICES=Object.freeze([['bridge',0x3cc4],['slalom',0x3ccc],['table',0x3ca4],['hoop',0x3c7c]]);
// Derived tail: +4280 the selector, +4284 the monkey, +4288 the current obstacle, +428c a second
// obstacle slot (deleted, never filled), +4290 cleared and unread, +4294 the wake sound played,
// +4295 awake, +4296 the monkey's grin shown, +4298 obstacles passed; head +42a0.
const projected=new WeakSet(),key=o=>'field'+o.toString(16);
export function nativeObstacleCourseView(raw){const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length!==0x42ac)throw Error('Native obstacle course requires its complete allocation.');const actor=nativeMiniGameView(raw);
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x4280,0x20),s=actor.execution;for(const o of[0x4280,0x4284,0x4288,0x428c])v.pointers.add(o);for(const o of[0x42a0,0x42a4,0x42a8])v.pointers.add(o);
  for(const o of[0x4280,0x4284,0x4288,0x428c,0x4290,0x4298])Object.defineProperty(s,key(o),{configurable:true,get:()=>tail[key(o-0x4280)],set:x=>{tail[key(o-0x4280)]=x;}});
  for(const o of[0x4294,0x4295,0x4296])Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x4280).toString(16)],set:x=>{tail['flag'+(o-0x4280).toString(16)]=x;}});
  v.embed(s,'field42a0',v.record(0x42a0,12));projected.add(actor);}
 return actor;}
export function createNativeObstacleCourse(world){
 const fail=x=>{throw Error('Native obstacle course requires '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;};
 const children=createNativeObstacleCourseChildren(world),T=NATIVE_OBSTACLE_COURSE_TABLES;
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeObstacleCourseStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b),f={h,raw,v:createNativeHeapRecordViews(h,raw)};try{const r=body(f);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function publish(s){const vb=s.field130;s.field0=T.root;s.field3430.field0=T.host;s.field364c.field0=T.member;s[key(vb.field4+0x130)].field0=T.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native obstacle course allocation failed.'),{nativeCode:e.code});}
 // 58fae0(controller, area, vb).
 function construct(raw,controller,area,virtualBase=1){const actor=nativeObstacleCourseView(raw),s=actor.execution;return frame(actor,8,f=>{const local=f.v.record(0,8);f.h.writePointer(f.raw,4,actor);local.field0=0;try{
   if(virtualBase!==0){s.field130=T.vb;s.field3434=T.hostVb;local.field0=1;const head=s.field42a0;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   createNativeMiniGameBase(world).construct(actor,controller,0);
   publish(s);s.field3c64=area;s.field4280=null;s.field4288=null;s.field4284=null;s.field4290=0;s.flag4295=0;s.flag4294=0;s.flag4296=0;s.field4298=0;s.flag427c=0;s.field428c=null;return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&(local.field0&1))createNativeReferenceHeadDestruction(world).destroy(s.field42a0);throw e;}});}
 const owned=value=>{if(!nil(value))invoke(value,(value.execution??value).field0,0,1);};
 // 58fc10: the obstacle (+4288), selector, monkey, the second obstacle slot, then MiniGame593780.
 function destroy(raw){const actor=nativeObstacleCourseView(raw),s=actor.execution;publish(s);let based=false;try{
   for(const o of[0x4288,0x4280,0x4284,0x428c]){const k=key(o);if(!nil(s[k])){owned(s[k]);s[k]=null;}s[k]=null;}
   based=true;createNativeMiniGameBase(world).destroy(actor);
  }catch(e){if(Number.isInteger(e?.nativeCode)&&!based)createNativeMiniGameBase(world).destroy(actor);throw e;}}
 function deleteActor(raw,flags=1){const actor=nativeObstacleCourseView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field42a0);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 const library=s=>createNativeMiniGameInitialization(world).areaLibrary(s.field3c64);
 const v=(a,slot,...args)=>invoke(a,(a.execution??a).field0,slot,...args);
 // +30c 58fd10(argument): MiniGame::Init593850, the selector (game, 1) and the monkey (1), each
 // initialized with a new session id and the Area's library.
 function initialize(raw,argument=0){const actor=nativeObstacleCourseView(raw),s=actor.execution;createNativeMiniGameInitialization(world).initialize(actor,argument);
  return frame(actor,4,f=>{let pending=null;const make=(o,size,build)=>{pending=allocate(size);f.h.writePointer(f.raw,0,pending);s[key(o)]=build(pending);pending=null;const lib=library(s);v(s[key(o)],0x2d8,call('mapNativeLoadInfoId',4000),lib);};try{
   make(0x4280,0x3ca4,p=>children.construct('selector',p,actor));make(0x4284,0x3c6c,p=>children.construct('monkey',p));return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 const idle=a=>{const q=a.execution.field3c24.field114;return q.field90<=q.field98;};
 // +300 58fe10: 0 0x1f (the monkey wakes), 1 0x21 (an obstacle passed), 2 0xa, 3 0x28 (lost), 4 0x20 (won), 5 2; volume 100.
 function sound(actor,event){return frame(actor,0x78,f=>{const row=[[0x1f,0],[0x21,0x14],[0xa,0x28],[0x28,0x3c],[0x20,0x50],[2,0x64]][event>>>0];if(!row)return;v(actor,0x2a4,f.v.record(row[1],20),row[0],0,100,0,0);});}
 function pets(actor,body){return frame(actor,0x1c,f=>{for(const o of[0,0xc,0x10,0x14])f.v.pointers.add(o);const list=f.v.record(0,12),predicate=f.v.record(0xc,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let allocated=false,constructed=false;
  const free=()=>{allocated=false;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);};
  try{list.field0=allocate(0);allocated=true;
   output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);for(const o of[0xc,0x10,0x14])f.v.pointers.delete(o);body(list,f);free();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(predicate);if(allocated)free();}throw e;}});}
 // Port addition, not in the original: 590290 and 590650 count the first listed pet only; every pet
 // in the room is counted (with one pet this is the original's single count).
 function bump(f,list,offset){for(let i=0;i<list.field4;i++){const p=f.h.readPointer(list.field0,i*4),info=p.execution.field4b64,b=nativeRuntimeMemoryFor(info).bytes(info,offset,4),d=new DataView(b.buffer,b.byteOffset,4);d.setInt32(0,(d.getInt32(0,true)+1)|0,true);}}
 // +318 590290: the first pet's games played (PetzInfo +5bc48) counted at the start, state 0, +30c(Area).
 function start(actor){const s=actor.execution;pets(actor,(list,f)=>{if(list.field4>0)bump(f,list,0x5bc48);});s.field3c6c=0;v(actor,0x30c,s.field3c64);}
 // States (+2d8 + 4*state).
 function step(actor,index){const s=actor.execution;switch(index){
  case 0: //590390: once the monkey's wake-up has played, sound 0, then awake and state 1
   if(!(s.flag4295&255)&&idle(s.field4284)&&!(s.flag4294&255)){v(actor,0x300,0);s.flag4294=1;}
   if(idle(s.field4284)&&(s.flag4294&255))s.flag4295=1;
   if(s.flag4295&255)s.field3c6c=1;return;
  case 1: //590430: the selector shown; anything but exactly one pet loses
   // Port addition, not in the original: 590430 loses unless exactly one pet is in the Area; only an
   // empty Area loses here.
   v(s.field4280,0x2dc,1);return pets(actor,list=>{if(list.field4===0&&s.field3c6c!==7){v(actor,0x300,3);children.frown(s.field4284);s.field3c6c=7;}});
  case 2:return; //405ce0 RET
  case 3:s.flag4296=0;s.field3c6c=4;return; //590570
  case 4: //590590: after four obstacles the monkey grins, then state 6
   if(s.field4298>3){if(!(s.flag4296&255)){children.grin(s.field4284);s.flag4296=1;return;}if(s.field4298>3&&(s.flag4296&255)&&idle(s.field4284))s.field3c6c=6;}return;
  case 5: //590600: a grin for each obstacle passed, then state 3
   if(!(s.flag4296&255)){children.grin(s.field4284);s.flag4296=1;return;}if(idle(s.field4284))s.field3c6c=3;return;
  case 6:return pets(actor,(list,f)=>{if(!idle(s.field4284))return; //590650: the win
   s.flag427c=1;if(!(s.field4278.execution.flag3c60&255)){v(actor,0x300,4);v(actor,0x308);if(list.field4>0)bump(f,list,0x5bc44);}
   if(idle(s.field4278))v(actor,0x31c);});
  case 7:return pets(actor,()=>{if(idle(s.field4284))v(actor,0x31c);}); //590790: the loss
  case 8:return; //+2f8 405ce0
  case 9:return; //+2fc 4098f0
  case 10:return; //+2f8 405ce0
 }}
 // +324 MiniGame::Update593c30.
 function update(actor){const current=actor.execution.field3c6c;if(current===10)return step(actor,10);if((current>>>0)<=7)return step(actor,current);}
 // +31c 590260.
 function stop(actor){const s=actor.execution,area=s.field3c64,sprite=area.field21c;v(sprite,0x2d8,1);createNativeMiniGameController(world).stop(s.field3c60);}
 // 58fef0(choice): the running obstacle deleted; in states 1, 3 and 4 the chosen one is made with
 // the Area, the game and its index, initialized (the hoop through +2e0) with GetNewSessionID(1000)
 // and the Area's library, and the game goes to state 3.
 function choose(actor,choice){const s=actor.execution;
  if(!nil(s.field4288)){owned(s.field4288);s.field4288=null;s.field4288=null;}else if(!nil(s.field428c)){owned(s.field428c);s.field428c=null;s.field428c=null;}
  const state=s.field3c6c;if(state!==3&&state!==4&&state!==1)return;
  if((choice>>>0)<=5){const row=NATIVE_OBSTACLE_COURSE_CHOICES[choice];if(!row)fail('the jump obstacle '+choice+' (583980/584470), which no button chooses');
   const p=allocate(row[1]);let made;try{made=children.construct(row[0],p,s.field3c64,actor,choice);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}
   s.field4288=made;const lib=library(s),id=call('mapNativeLoadInfoId',1000);v(s.field4288,choice===3?0x2e0:0x2d8,id,lib);}
  s.field3c6c=3;}
 // 590170(index): the obstacle deleted, its button marked, one more passed, sound 1, state 5.
 function passed(actor,index){const s=actor.execution;
  if(!nil(s.field4288)){owned(s.field4288);s.field4288=null;s.field4288=null;}else if(!nil(s.field428c)){owned(s.field428c);s.field428c=null;s.field428c=null;}
  v(s.field4280,0x2e0,index);s.field4298=(s.field4298+1)|0;v(actor,0x300,1);s.field3c6c=5;}
 // 590200(unused): unless already lost, the monkey frowns, sound 3, state 7.
 function failed(actor){const s=actor.execution;if(s.field3c6c===7)return;children.frown(s.field4284);v(actor,0x300,3);s.field3c6c=7;}
 // 590240: no obstacle running.
 const ready=actor=>{const s=actor.execution;return nil(s.field4288)&&nil(s.field428c)?1:0;};
 function direct(raw,address,...args){const actor=nativeObstacleCourseView(raw);
  if(address===0x58fef0)return choose(actor,args[0]);if(address===0x590170)return passed(actor,args[0]);if(address===0x590200)return failed(actor);if(address===0x590240)return ready(actor);
  fail('a direct call the children make');}
 function invoke(raw,table,slot,...args){if(world.invokeNativeObstacleCourseVirtual!==undefined)return call('invokeNativeObstacleCourseVirtual',raw,table,slot,...args);
  if(!isNativeObstacleCourseTable(table)){if(nativeObstacleCourseChildKind(table))return children.invoke(raw,table,slot,...args);const kind=nativeKitchenPropKind(table),module=kind?nativeScenePropModule(kind):null;if(module)return module.factory(world).invoke(raw,table,slot,...args);return call('invokeUnknownNativeObstacleCourseVirtual',raw,table,slot,...args);}
  const actor=nativeObstacleCourseView(raw),s=actor.execution;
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
  if(slot===0x1a4||slot===0x1bc)return createNativeAlpoDropTargets(world,createNativeToyUpdateVirtuals(world)).invoke(actor,table,slot,...args); //GetDropTest 4a7890 and GetIsInside 4a7bb0 (table 5c7d20), asked by a toy dropped in the scene
  return call('invokeUnknownNativeObstacleCourseVirtual',actor,table,slot,...args);}
 return{construct,destroy,deleteActor,initialize,start,update,step,sound,stop,invoke,call:direct};
}
registerNativeScenePropModule('ocgame',{view:nativeObstacleCourseView,factory:createNativeObstacleCourse});
