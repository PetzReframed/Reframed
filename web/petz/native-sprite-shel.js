import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// EXE Sprite_Shel (constructor 4a2dc0: ToySprite 4eb7d0, its tables 5b31c8,
// +365c/+365d/+365e/+3660 set, +366c = 5) through the six gem modules Arabia's
// host may carry (MakeHostCharacter 10001cf0). Each module overrides InitToy
// +2e4 (10001110) and PlayFoleySound +2a8 (jewels 10001250, scarabs 100011c0);
// the four jewels also override the Host RunUpdate +8 (100011e0). The Beach's four shells
// override InitToy +2e4 (10001110: adjectives 2 = 0x1a, 6 = 0, 7 = 15, then 8, 9, 10 and 26
// drawn; no adjective 28) and PlayFoleySound +2a8 (100011d0: the Green, Purple and Red Shell
// jump to AlpoSprite::PlayFoleySound; the White Shell, lifted by the cursor, first plays one of
// its three conch sounds behind a 25% draw). South Seas: DoubloonA..C (Sprite_Shel_C1..C3) are
// jewels without the sparkle: InitToy 10001110 (2 = 0x1a, 6 = 0, then the jewel order with 28 =
// 100 and 26), PlayFoleySound 10001240 (always sound 0, as the scarabs) and their own
// RunClicksDropped +19c 100011e0: 10% DroppedA, else 50% DroppedB or DroppedC, passed to
// ToySprite::RunClicksDropped 4ebb50 with the second argument. The Coconut (Sprite_Ball_C3) and
// the Pirate Skull (Sprite_Ball_S3) are shell-like: InitToy 10001110 (2 = 1; 6 = 9 or 0; 7 = 15
// or 23; the skull also sets 11 and 12 to 0 before 10), PlayFoleySound AlpoSprite's.
const JEWEL={adjective26:true,sparkle:true};
const GEMS=Object.freeze({
 'Toyz/Ruby.toy':{...JEWEL,adjective2:0x4a,adjective6:2,foley:1},
 'Toyz/Diamond.toy':{...JEWEL,adjective2:0x1a,adjective6:0,foley:0},
 'Toyz/Emerald.toy':{...JEWEL,adjective2:0x4a,adjective6:3,foley:1},
 'Toyz/Sapphire.toy':{...JEWEL,adjective2:0x4a,adjective6:5,foley:1},
 'Toyz/ScarabA.toy':{adjective26:false,sparkle:false,adjective2:0x4c,adjective6:4,foley:null},
 'Toyz/ScarabB.toy':{adjective26:false,sparkle:false,adjective2:0x4c,adjective6:4,foley:null},
 'Toyz/Green Shell.toy':{shell:true,adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,conch:false},
 'Toyz/Purple Shell.toy':{shell:true,adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,conch:false},
 'Toyz/Red Shell.toy':{shell:true,adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,conch:false},
 'Toyz/White Shell.toy':{shell:true,adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,conch:true},
 'Toyz/DoubloonA.toy':{adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,foley:null,drops:true},
 'Toyz/DoubloonB.toy':{adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,foley:null,drops:true},
 'Toyz/DoubloonC.toy':{adjective26:true,sparkle:false,adjective2:0x1a,adjective6:0,foley:null,drops:true},
 'Toyz/Coconut.toy':{shell:true,adjective26:true,sparkle:false,adjective2:1,adjective6:9,conch:false},
 'Toyz/Pirate Skull.toy':{shell:true,adjective26:true,sparkle:false,adjective2:1,adjective6:0,adjective7:0x17,zeros:[11,12],conch:false}});
export const NATIVE_SPRITE_SHEL_MODULES=Object.freeze(Object.keys(GEMS));
export const nativeSpriteShelSparkles=table=>Boolean(GEMS[table?.module?.container]?.sparkle);
export const nativeSpriteShelRolls=table=>table?.module?.container==='Toyz/Pirate Skull.toy';
export const nativeSpriteShelDrops=table=>Boolean(GEMS[table?.module?.container]?.drops);
export function createNativeSpriteShel(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Sprite_Shel requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Sprite_Shel requires synchronous ${n}.`);return r;};
 const rand=()=>call('nextRandom')>>2,v=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 const gem=actor=>{const g=GEMS[actor.execution.field0?.module?.container];if(!g)throw Error('Native Sprite_Shel requires a verified gem module.');return g;};
 // InitToy 10001110(first): adjectives 2 and 6 per gem, 7 = 13, 8 = 15..25,
 // 28 = 100, 9 = 15..25, 10 = 28..32 and, for the jewels, 26 = 15..25.
 function properties(actor,first,set){if(!(Number(first)&255))return;const g=gem(actor);
  if(g.shell){set(2,g.adjective2);set(6,g.adjective6);set(7,g.adjective7??15);set(8,15+rand()%11);set(9,15+rand()%11);for(const n of g.zeros??[])set(n,0);set(10,28+rand()%5);set(0x1a,15+rand()%11);return;}
  set(2,g.adjective2);set(6,g.adjective6);set(7,13);set(8,15+rand()%11);set(0x1c,100);set(9,15+rand()%11);set(10,28+rand()%5);if(g.adjective26)set(0x1a,15+rand()%11);}
 // PlayFoleySound: lifting (0) plays the gem sound; drops and slides (1, 4) the
 // surface sound (+2ac) first; the rest are AlpoSprite::PlayFoleySound 4a8ce0.
 // Jewels draw (rand>>2)%3 (+1 except the Diamond); the scarabs always play 0.
 function foley(actor,event,flavor){const sh=gem(actor);
  if(sh.shell){if(sh.conch&&event===0&&(Number(v(actor,0x2b8,0x19))&255)&&v(actor,0x21c)===('global66a338'in world?world.global66a338:call('getCursorSprite'))){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(20));
    try{v(actor,0x2a4,createNativeHeapRecordViews(heap,raw).record(0,20),rand()%3,0,100,0,0);heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
   return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);}
  if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);
  if(event!==0)v(actor,0x2ac);const g=gem(actor),heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(20));
  try{const index=g.foley===null?0:((rand()%3)+g.foley)|0;const r=v(actor,0x2a4,createNativeHeapRecordViews(heap,raw).record(0,20),index,0,100,0,0);heap.releaseStackStorage(raw);return r;}
  catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 // Jewel Host RunUpdate 100011e0: AlpoSprite::RunUpdate; once the strip has
 // played out, +2b8(1) and +2b8(10) (two percent draws) push HiLiteA. It does
 // not call the Host's +1f8. Port fix: step it after the sparkle check so the
 // jewel receives a visible rectangle and its queued frames can play.
 function runUpdate(actor,base){const s=actor.execution;base(actor);const stack=s.field3c24.field114;
  if((stack.field90|0)<=(stack.field98|0)&&(Number(v(actor,0x2b8,1))&255)&&(Number(v(actor,0x2b8,10))&255))createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'HiLiteA');
  v(actor,0x1f8);}
 // Port activation of unused BALL_S3 RollA artwork, not a recovered native
 // speed policy; no extra RNG. RollA is one clockwise turn, but an uneven
 // one: frames 0..13 turn 270 degrees and 13..24 only 66, and RollB (the
 // same pictures backwards) starts with those 66. A floor slide lasts about
 // 7 to 11 updates under the Skull's friction, so one authored frame per
 // update showed a leftward throw, or a second rightward one, as a Skull
 // that barely turns. SIDES are the eight RollA pictures nearest each eighth
 // of a turn from RestingA (356, 42, 84, 131, 182, 234, 259 and about 315
 // degrees): one side per native update, forwards when the heading points
 // right (cos >= 0), backwards when it points left, so either direction
 // shows every side in eight updates. Only the side shown is queued: a Skull
 // that stops keeps lying on it and turns on from it in either direction; a
 // standing Skull counts as side 0. The gate is Sprite_Ball::RunUpdate
 // 492e80's: loose (+21c null), in the Area, speed > 0; like the Ball it has
 // no floor test, so the Skull turns in flight and on the pseudo-depth hop
 // of an upward throw too. The Ball's Reset(false) above speed 3 (5abc50) is
 // applied without its GetBounced test: a release queues DroppedA (six frames
 // here, one in a Ball) and RestingA, which would outlast the slide of a
 // throw. The held and scripted paths and a put-down at speed <= 3 remain
 // unchanged, except that a native strip entered from a side (a pickup)
 // keeps the centre instead of the source-canvas displacement.
 const SIDES=[17,23,1,4,6,8,10,12];
 const anchor=(rect,cx,bottom)=>{const dx=cx-Math.trunc(((rect.field0+rect.field8)|0)/2),dy=bottom-rect.fieldc;
  rect.field0=(rect.field0+dx)|0;rect.field8=(rect.field8+dx)|0;rect.field4=(rect.field4+dy)|0;rect.fieldc=bottom;return rect;};
 function runRollingUpdate(actor,base){
  base(actor);const s=actor.execution,film=s.field3c24;
  if(!film)return v(actor,0x1f8);
  const f=film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film,stack=nativeStackStorage(f.field114);
  const first=createNativeFilmstripFrames(world).find(f,'RollA'),side=SIDES.indexOf(f.field112-first),rolling=side>=0;let queued=stack.field98<stack.field90;
  if(s.field3b64!==world.global66a820||s.field3b64===null||s.field3b64===0||
     !([null,0].includes(v(actor,0x21c)))||
     v(actor,0x18c,4)!==-1||v(actor,0x18c,5)!==-1){if(rolling&&queued)f.field118=0;return v(actor,0x1f8);}
  const bytes=nativeRuntimeMemoryFor(actor).bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),speed=data.getFloat64(0x3bd0,true),angle=data.getFloat64(0x3bd8,true);
  const turn=speed>0&&Number.isFinite(speed)&&Number.isFinite(angle)?(Math.cos(angle)>=0?1:7):0;
  const playback=createNativeFilmstripPlayback(world);
  if(queued&&turn&&speed>3){playback.reset(film,0);queued=false;}
  if(!rolling&&queued)return v(actor,0x1f8);
  if(!turn&&!queued)return v(actor,0x1f8);
  if(!s.flag3690)return;s.flag3690=0;
  if(!queued){playback.reset(film,0);stack.words[0]=first+SIDES[((rolling?side:0)+turn)%8];stack.field90=1;}
  // Roll frames use origins about 30px below RestingA. Keep the physical
  // bottom-center, instead of inheriting that source-canvas displacement.
  // This mirrors scene-owned ToySprite refresh, anchoring before SetDrawRect
  // so neither damage publication nor FixRects sees an intermediate jump.
  const r=v(actor,0x28),rect={field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc},cx=Math.trunc(((rect.field0+rect.field8)|0)/2),bottom=rect.fieldc;
  if(playback.step(film,rect))v(actor,0x2c,anchor(rect,cx,bottom));
  return v(actor,0x1ac,0);
 }
 // Saved rows keep bounds but no animation frame. A skull saved lying on a
 // roll frame is restored standing on the same bottom-center.
 function standRestored(actor,setRect){
  const s=actor.execution,r=createNativeFilmstripFrames(world).namedRectangle(s.field3c24,{},'RestingA'),width=(r.field8-r.field0)|0,height=(r.fieldc-r.field4)|0;
  if(s.field148-s.field140===width&&s.field14c-s.field144===height)return;
  setRect(anchor({field0:0,field4:0,field8:width,fieldc:height},Math.trunc(((s.field140+s.field148)|0)/2),s.field14c));
 }
 const chance=n=>(rand()%100)<n?1:0; //420b90
 // Doubloon RunClicksDropped 100011e0(dropped, resting): +2b8(10) DroppedA, else +2b8(50) DroppedB or DroppedC.
 function dropGroup(actor){return(Number(v(actor,0x2b8,10))&255)?'DroppedA':(Number(v(actor,0x2b8,50))&255)?'DroppedB':'DroppedC';}
 // The original three coin strips omit RestingA. Queue only the last frame
 // of DroppedA as their resting image, so entry coins gain visible/clickable
 // bounds on the normal update, without a drop animation or random draw.
 // A replacement strip with its own RestingA keeps that authored sequence.
 function queueDoubloonRest(actor){
  const film=actor.execution.field3c24,frames=createNativeFilmstripFrames(world);
  if(frames.find(film,'RestingA')>=0)return false;
  createNativeFilmstripPlayback(world).selectNamed(film,'DroppedA');
  const stack=nativeStackStorage(film.field114);
  if(stack.field90>stack.field98)stack.field98=stack.field90-1;
  return true;
 }
 return{properties,foley,runUpdate,runRollingUpdate,standRestored,chance,dropGroup,queueDoubloonRest};
}
