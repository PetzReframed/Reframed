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
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeMrBonezChildren,nativeMrBonezChildKind} from './native-mini-game-mr-bonez-children.js';

// MG_MrBonez (type 3, the Haunted Mansion's Simon game) from Petz 5.exe:
// constructor58d820, deleting wrapper58d990, destructor58d9c0, +30c Init58dae0,
// +300 sounds58dc40, +318 start58dd00, states +2d8..+2f4 58dd30/58ddc0/58df00/
// 58e000/58e390/58e470/58e4b0/58e600, +2f8 RET4098f0, +2fc 58e750, +324 update
// 58e7b0 (states 0..7 to +2d8..+2f4, 9 to +2fc, 8 nothing) and +31c stop5910d0
// (folded with MG_PrarieDog's: shows the Area's +21c sprite, then stops).
const t=address=>Object.freeze({address});
export const NATIVE_MR_BONEZ_TABLES=Object.freeze({root:t(0x5c75c0),host:t(0x5c758c),member:t(0x5c757c),head:t(0x5c756c),vb:Object.freeze({address:0x5c78f0,field0:-0x130,field4:0x41b0}),hostVb:Object.freeze({address:0x5c78e8,field0:-4,field4:0xeac})});
export const isNativeMrBonezTable=table=>table===NATIVE_MR_BONEZ_TABLES.root;
registerNativeMiniGameTable(NATIVE_MR_BONEZ_TABLES.root);
registerNativeScenePropTables('bonezgame',NATIVE_MR_BONEZ_TABLES.root,NATIVE_MR_BONEZ_TABLES.host);
// State 3 (58e358/58e370) by tile: its note sound (HM_so..HM_do) and its music note.
export const NATIVE_MR_BONEZ_TILE_SOUNDS=Object.freeze([0x19,0x1d,0x1c,0x1e,0x1a,0x1b]);
export const NATIVE_MR_BONEZ_TILE_NOTES=Object.freeze([0,2,4,5,1,3]);
// Derived tail: +4280 awake, +4281 ready, +4282 sequence shown, +4284 seconds a tile
// stays lit (2), +4288 round, +428c/+4290/+4294 the sequence vector, +4298/+429c/+42a0
// the entered vector, +42a4 six Sprite_SimonTiles, +42bc Sprite_MrBonez, +42c0
// Sprite_MusicNote, +42d4 the second the lit tile goes out, +42d8 the shown index; head +42e0.
const projected=new WeakSet(),key=o=>'field'+o.toString(16);
export function nativeMrBonezView(raw){const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length!==0x42ec)throw Error('Native Mr Bonez requires its complete allocation.');const actor=nativeMiniGameView(raw);
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x4280,0x60),s=actor.execution;for(const o of[0x428c,0x4298])v.pointers.add(o);for(let o=0x42a4;o<=0x42c0;o+=4)v.pointers.add(o);for(const o of[0x42e0,0x42e4,0x42e8])v.pointers.add(o);
  for(let o=0x4284;o<0x42e0;o+=4)Object.defineProperty(s,key(o),{configurable:true,get:()=>tail[key(o-0x4280)],set:x=>{tail[key(o-0x4280)]=x;}});
  for(const o of[0x4280,0x4281,0x4282])Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x4280).toString(16)],set:x=>{tail['flag'+(o-0x4280).toString(16)]=x;}});
  v.embed(s,'field42e0',v.record(0x42e0,12));projected.add(actor);}
 return actor;}
export function createNativeMrBonez(world){
 const fail=x=>{throw Error('Native Mr Bonez requires '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;};
 const children=createNativeMrBonezChildren(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),T=NATIVE_MR_BONEZ_TABLES;
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMrBonezStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b),f={h,raw,v:createNativeHeapRecordViews(h,raw)};try{const r=body(f);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function publish(s){const vb=s.field130;s.field0=T.root;s.field3430.field0=T.host;s.field364c.field0=T.member;s[key(vb.field4+0x130)].field0=T.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mr Bonez allocation failed.'),{nativeCode:e.code});}
 // DWORD vectors: data, count, capacity.
 const words=raw=>{const b=nativeRuntimeMemoryFor(raw).bytes(raw);return new DataView(b.buffer,b.byteOffset,b.length);};
 const at=(s,base,i)=>words(s[key(base)]).getInt32(i*4,true),put=(raw,i,x)=>words(raw).setInt32(i*4,x|0,true);
 // 58de2d..58debd inline and 48fae0: grow to max(max(1,2*capacity),count+1), zero, copy, free; then append.
 function push(s,base,value){const d=key(base),n=key(base+4),c=key(base+8),needed=(s[n]+1)|0;
  if(needed>s[c]){const doubled=(s[c]*2)|0,least=doubled>=1?doubled:1,capacity=needed>least?needed:least,old=s[d];s[c]=capacity;const raw=allocate(Math.imul(capacity,4)>>>0);s[d]=raw;for(let i=0;i<s[n];i++)put(raw,i,0);for(let i=0;i<s[n];i++)put(raw,i,words(old).getInt32(i*4,true));if(!nil(old))call('freeNativePetConstruction',old);}
  const count=(s[n]+1)|0;s[n]=count;put(s[d],count-1,0);put(s[d],count-1,value);}
 function construct(raw,controller,area,virtualBase=1){const actor=nativeMrBonezView(raw),s=actor.execution;return frame(actor,8,f=>{const local=f.v.record(0,8);f.h.writePointer(f.raw,4,actor);local.field0=0;let stage=0;try{
   if(virtualBase!==0){s.field130=T.vb;s.field3434=T.hostVb;local.field0=1;const head=s.field42e0;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   createNativeMiniGameBase(world).construct(actor,controller,0);stage=1;
   s.field428c=null;s.field4290=0;s.field4294=0;s.field428c=allocate(0);stage=2;
   s.field4298=null;s.field429c=0;s.field42a0=0;s.field4298=allocate(0);stage=3;
   publish(s);s.field3c64=area;s.field42d8=0;s.flag4281=0;s.flag4282=0;s.field4284=2;s.field4288=0;s.flag4280=0;s.field42bc=null;s.field42c0=null;s.flag427c=0;
   for(let i=0;i<6;i++)s[key(0x42a4+i*4)]=null;return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=3)call('freeNativePetConstruction',s.field4298);if(stage>=2)call('freeNativePetConstruction',s.field428c);if(stage>=1)createNativeMiniGameBase(world).destroy(actor);if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s.field42e0);}throw e;}});}
 const owned=value=>{if(!nil(value))invoke(value,(value.execution??value).field0,0,1);};
 // 58d9c0: the six tiles, the note, Mr Bonez, both vectors, then MiniGame593780.
 function destroy(raw){const actor=nativeMrBonezView(raw),s=actor.execution;publish(s);let based=false;try{
   for(let i=0;i<6;i++){const k=key(0x42a4+i*4);if(!nil(s[k])){owned(s[k]);s[k]=null;}}
   if(!nil(s.field42c0)){owned(s.field42c0);s.field42c0=null;}s.field42c0=null;
   if(!nil(s.field42bc)){owned(s.field42bc);s.field42bc=null;}s.field42bc=null;
   if(!nil(s.field4298)){call('freeNativePetConstruction',s.field4298);s.field4298=null;}
   if(!nil(s.field428c)){call('freeNativePetConstruction',s.field428c);s.field428c=null;}
   based=true;createNativeMiniGameBase(world).destroy(actor);
  }catch(e){if(Number.isInteger(e?.nativeCode)&&!based)createNativeMiniGameBase(world).destroy(actor);throw e;}}
 function deleteActor(raw,flags=1){const actor=nativeMrBonezView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field42e0);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 const library=s=>createNativeMiniGameInitialization(world).areaLibrary(s.field3c64),session=()=>call('mapNativeLoadInfoId',4000);
 // +30c 58dae0(argument): MiniGame::Init593850, six tiles, the note, then Mr Bonez through his +2d8.
 function initialize(raw,argument=0){const actor=nativeMrBonezView(raw),s=actor.execution;createNativeMiniGameInitialization(world).initialize(actor,argument);
  return frame(actor,4,f=>{let pending=null;const own=(n,make)=>{pending=allocate(n);f.h.writePointer(f.raw,0,pending);const value=make(pending);pending=null;return value;};try{
   for(let i=0;i<6;i++){const k=key(0x42a4+i*4);s[k]=own(0x3c84,r=>children.construct('tile',r,i));const lib=library(s);children.initialize(s[k],session(),lib,'tile');}
   s.field42c0=own(0x3c74,r=>children.construct('note',r));let lib=library(s);children.initialize(s.field42c0,session(),lib,'note');
   s.field42bc=own(0x3c6c,r=>children.construct('bonez',r));const table=s.field42bc.execution.field0;lib=library(s);invoke(s.field42bc,table,0x2d8,session(),lib);return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 const v=(a,slot,...args)=>invoke(a,(a.execution??a).field0,slot,...args);
 const idle=a=>{const q=a.execution.field3c24.field114;return q.field90<=q.field98;};
 const tile=(s,i)=>s[key(0x42a4+i*4)];
 // +300 58dc40: 0 HM_jinglestart, 2 popout, 3 HM_jinglewin, 4 GenS_awelose, 5 Buzz1; 1 nothing.
 function sound(actor,event){return frame(actor,0x64,f=>{const row=[[0x17,0],null,[0xa,0x14],[0x18,0x28],[0x28,0x3c],[2,0x50]][event>>>0];if(!row)return;v(actor,0x2a4,f.v.record(row[1],20),row[0],0,100,0,0);});}
 function start(actor){const s=actor.execution;s.field3c6c=0;v(actor,0x30c,0);v(actor,0x300,0);}
 // The frame-zero bounds of a strip's XAbstractDraw (+8 slot +c: Petz5Filmstrip::GetBounds439490).
 function bounds(film,out){if(film.fieldc!==1)fail('a loaded Petz5Filmstrip for its bounds (439490)');return frames.rectangle(film,out,0);}
 // The note's dirty bounds, then the note hidden and the same bounds dirtied through the game.
 function hideNote(actor,f,offset){const s=actor.execution,note=s.field42c0;v(note,0x48,bounds(note.execution.field3c24,f.v.record(offset,16)),1);note.execution.flag3c60=0;v(actor,0x48,bounds(s.field42c0.execution.field3c24,f.v.record(offset,16)),1);}
 function pets(actor,size,at,body){return frame(actor,size,f=>{for(const o of[0,at,at+4,at+8])f.v.pointers.add(o);const list=f.v.record(0,12),predicate=f.v.record(at,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let allocated=false,constructed=false;
  const free=()=>{allocated=false;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);};
  try{list.field0=allocate(0);allocated=true;
   output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);for(const o of[at,at+4,at+8])f.v.pointers.delete(o);body(list,f);free();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(predicate);if(allocated)free();}throw e;}});}
 // Port addition, not in the original: 58e4b0 and 58e600 count the first listed pet only; every pet
 // in the room is counted (with one pet this is the original's single count).
 function bump(f,list,offset){for(let i=0;i<list.field4;i++){const p=f.h.readPointer(list.field0,i*4),info=p.execution.field4b64,b=nativeRuntimeMemoryFor(info).bytes(info,offset,4),d=new DataView(b.buffer,b.byteOffset,4);d.setInt32(0,(d.getInt32(0,true)+1)|0,true);}}
 // Petz5Filmstrip::PushGroup4351a0 without a reset: queued after his current group.
 const asleep=s=>playback.selectNamed(s.field42bc.execution.field3c24,'MrBonesFallAsleepanim');
 // States (+2d8 + 4*state).
 function step(actor,index){const s=actor.execution;switch(index){
  case 0: //58dd30: once Mr Bonez's wake-up has played, awake, then ready, then state 1
   if(!(s.flag4281&255)&&idle(s.field42bc)&&!(s.flag4280&255))s.flag4280=1;
   if(idle(s.field42bc)&&(s.flag4280&255))s.flag4281=1;
   if(s.flag4281&255)s.field3c6c=1;return;
  case 1:{ //58ddc0: a new sequence of round+1 colours, no colour twice in a row
   // Intentional fix of an original bug: 58ddf5 and 58de16 divide by 5, so Yellow (tile 5) is
   // never shown. Both draws here use %6 (the same rand call each), so all six tiles take part.
   const count=(s.field4288+1)|0;s.field4290=0;
   for(let i=0;i<count;i++){let colour=(random()>>2)%6;if(s.field4290>0)while(colour===at(s,0x428c,s.field4290-1))colour=(random()>>2)%6;push(s,0x428c,colour);}
   s.field42d8=0;s.field3c6c=2;s.flag4282=0;return;}
  case 2:return frame(actor,0x10,f=>{ //58df00: each colour lit for +4284 local-clock seconds
   if(s.flag4282&255){s.field3c6c=3;return;}
   const time=f.h.bytes(f.raw,0,16);call('getLocalTime',time);const second=new DataView(time.buffer,time.byteOffset,16).getUint16(12,true),lit=tile(s,at(s,0x428c,s.field42d8));
   if(!(lit.execution.flag3c64&255)){s.field42d4=(s.field4284+second)|0;if(s.field42d4>=60)s.field42d4=(s.field42d4-60)|0;}
   if(second===s.field42d4){lit.execution.flag3c64=0;v(lit,0x48,v(lit,0x28),1);s.field42d8=(s.field42d8+1)|0;if(s.field42d8===((s.field4288+1)|0))s.flag4282=1;}
   else{lit.execution.flag3c64=1;s.flag4282=0;}
   v(lit,0x48,v(lit,0x28),1);});
  case 3:return pets(actor,0x88,0x10,(list,f)=>{ //58e000: the one pet's point on a tile enters its colour
   // Port addition, not in the original: 58e000 needs exactly one pet, and a second one makes Mr Bonez
   // fall asleep with nothing counted. Only an empty room does so here; with several pets each listed
   // pet's centre is tried in turn and the first one on a tile it may enter enters that colour.
   if(list.field4===0){asleep(s);s.field3c6c=9;return;}
   let colour=-1;
   for(let p=0;p<list.field4&&colour<0;p++){
    const pet=f.h.readPointer(list.field0,p*4),point=createNativeFramePointVirtuals(world).invoke(pet,pet.execution.field0,0x34);let found=-1;
    for(let i=0;i<6;i++){const r=tile(s,i).execution;if(point.x>=r.field3c68&&point.x<r.field3c70&&point.y>=r.field3c6c&&point.y<r.field3c74){found=i;break;}}
    if(found<0)continue;const entered=tile(s,found).execution.field3c60;if(entered===6)continue;
    if(s.field429c!==0&&at(s,0x4298,s.field429c-1)===entered)continue;colour=entered;}
   if(colour<0)return;
   // Each colour's 20-byte sound result has its own slot; the first reuses the retired predicate's bytes.
   v(actor,0x2a4,createNativeHeapRecordViews(f.h,f.raw).record([0x10,0x24,0x60,0x38,0x4c,0x74][colour],20),NATIVE_MR_BONEZ_TILE_SOUNDS[colour],0,100,0,0);
   push(s,0x4298,colour);
   if(idle(s.field42c0))hideNote(actor,f,0x10);
   children.notePlay(s.field42c0,NATIVE_MR_BONEZ_TILE_NOTES[colour]);const note=s.field42c0;v(note,0x48,bounds(note.execution.field3c24,f.v.record(0x10,16)),1);note.execution.flag3c60=1;
   if(s.field429c===s.field4290)s.field3c6c=4;});
  case 4:return frame(actor,0x10,f=>{ //58e390: once the note ends, compare the whole entry
   if(!idle(s.field42c0))return;hideNote(actor,f,0);
   let same=s.field4290<=s.field429c;for(let i=0;same&&i<s.field4290;i++)same=at(s,0x428c,i)===at(s,0x4298,i);
   s.field3c6c=same?5:7;s.field429c=0;});
  case 5: //58e470: four rounds (1..4 colours) win
   if(s.field4288>=3){s.field3c6c=6;return;}
   for(let i=0;i<s.field4290;i++)put(s.field428c,i,0);s.field3c6c=1;s.field4288=(s.field4288+1)|0;return;
  case 6:return pets(actor,0x1c,0xc,(list,f)=>{if(!idle(s.field42bc))return; //58e4b0
   v(actor,0x300,3);children.smile(s.field42bc);asleep(s);v(actor,0x308);if(list.field4>0){bump(f,list,0x5bc4c);bump(f,list,0x5bc50);}s.field3c6c=9;s.flag427c=1;});
  case 7:return pets(actor,0x1c,0xc,(list,f)=>{if(!idle(s.field42bc))return; //58e600
   v(actor,0x300,4);children.frown(s.field42bc);asleep(s);if(list.field4>0)bump(f,list,0x5bc50);s.field3c6c=9;s.flag427c=0;});
  case 8:return; //+2f8 4098f0
  case 9:if(!idle(s.field42bc))return;if(idle(s.field4278)||!(s.flag427c&255))v(actor,0x31c);return; //58e750
 }}
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n;};
 // +324 58e7b0.
 function update(actor){const current=actor.execution.field3c6c;if(current===9)return step(actor,9);if((current>>>0)<=7)return step(actor,current);}
 // +31c 5910d0: +3c68 set, the Area's +21c sprite shown (+2d8 1), then MiniGameController::Stop593570.
 function stop(actor){const s=actor.execution,area=s.field3c64;s.flag3c68=1;const sprite=area.field21c;v(sprite,0x2d8,1);createNativeMiniGameController(world).stop(s.field3c60);}
 function invoke(raw,table,slot,...args){if(world.invokeNativeMrBonezVirtual!==undefined)return call('invokeNativeMrBonezVirtual',raw,table,slot,...args);
  if(!isNativeMrBonezTable(table)){if(nativeMrBonezChildKind(table))return children.invoke(raw,table,slot,...args);const kind=nativeKitchenPropKind(table),module=kind?nativeScenePropModule(kind):null;if(module)return module.factory(world).invoke(raw,table,slot,...args);return call('invokeUnknownNativeMrBonezVirtual',raw,table,slot,...args);}
  const actor=nativeMrBonezView(raw),s=actor.execution;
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
  return call('invokeUnknownNativeMrBonezVirtual',actor,table,slot,...args);}
 return{construct,destroy,deleteActor,initialize,start,update,step,sound,stop,invoke};
}
registerNativeScenePropModule('bonezgame',{view:nativeMrBonezView,factory:createNativeMrBonez});
