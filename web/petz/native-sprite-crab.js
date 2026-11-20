import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativeToyUse} from './native-toy-use.js';
// EXE Sprite_Crab (constructor 4974b0 over ToySprite 4eb7d0, tables 5ae078/5ae044/5ae034/5ae024,
// 0x3c8c bytes, head +3c80) behind Hermit Crab.toy (Sprite_Crab_H1, GetSprite 10001230). Fields:
// the countdown +3c68, the walking flag byte +3c6c, the waiting-for-the-strip byte +3c6d, the
// slowing byte +3c6e, the speed +3c70 and the heading +3c78 (doubles). The constructor makes one
// draw: +3c68 = (rand>>2)%2000 + 300. Class bodies: SetUsed +274 4975b0, the resources +2e0 497730
// (ToySprite 4eb900 without the _Away strip), the Host RunUpdate +8 497890. The module adds
// InitToy +2e4 10001110 (native-adoption-ball-initialization.js), +264 10001350 (true) and a
// PlayFoleySound 100011e0 that only forwards to 4a8ce0. Statics 669990 = pi and 6699a0 = 2 pi
// (initializers 4973d0 and 4973f0 copy 5ae008 and 5ae018).
export const NATIVE_SPRITE_CRAB_SLOTS=Object.freeze([0x264,0x274,0x2e0]);
const ANY=Object.freeze({address:0x5a79b8}); //Match vtable; read back from the frame it may be another object of this address, so it is matched by address
const half=x=>((x-(x>>31))|0)>>1;
export function createNativeSpriteCrab(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Sprite_Crab requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Sprite_Crab requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0||x===undefined;
 const v=(actor,slot,...a)=>virtual(actor,actor.execution.field0,slot,...a);
 const data=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Sprite_Crab requires MSVCRT rand.');return n>>2;};
 const shell=()=>call('getShlGlobals');
 const screen=()=>{const r=shell().field2ac;return{left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom};};
 const playback=createNativeFilmstripPlayback(world);
 const select=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?playback.selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const reset=film=>world.resetNativeToyFilmstrip435b00===undefined?playback.reset(film,0):call('resetNativeToyFilmstrip435b00',film,0);
 const playedOut=film=>{const q=nativeStackStorage((film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field114);return (q.field90|0)<=(q.field98|0);};
 const rect=a=>{const s=a.execution;return[s.field140|0,s.field144|0,s.field148|0,s.field14c|0];};
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeSpriteCrabStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Sprite_Crab requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 // The crab goes into its shell (4975c2.., 49799f.., 497a7b.., 497f51..): walking and the speed
 // cleared, +3c6d and +3c6e set, 300..2299 ticks, heading 0 (odd draw) or pi; the strip restarts on HideA.
 function hide(actor){const s=actor.execution,d=data(actor),r=rand();
  s.field3c70=0;d.setUint8(0x3c6c,0);d.setUint8(0x3c6d,1);d.setUint8(0x3c6e,1);s.field3c74=0;s.field3c68=(r%2000+300)|0;
  d.setFloat64(0x3c78,rand()%2?0:Math.PI,true);reset(s.field3c24);select(s.field3c24,'HideA');}
 // SetUsed 4975b0(user): a walking crab hides; otherwise AlpoSprite::SetUsed 4a88f0.
 function setUsed(actor,user){if(data(actor).getUint8(0x3c6c))return hide(actor);return createNativeToyUse(world,virtual).use(actor,user);}
 // Host RunUpdate 497890 (receiver actor+3430). The pointer list for the Area's sprites is made
 // (operator new 0) before AlpoSprite::RunUpdate 4a7670 and freed after the Host's +1f8.
 function runUpdate(actor,runAlpo){const s=actor.execution,d=data(actor);
  return frame(actor,0x50,(h,views)=>{views.pointers.add(0x34);const list=views.record(0x34,12);list.field0=call('allocateNativePetConstruction',0);list.field4=0;list.field8=0;
   try{runAlpo(actor);step(actor,s,d,h,views,list);v(actor,0x1f8);}
   catch(e){if(Number.isInteger(e?.nativeCode)&&!nil(list.field0))call('freeNativePetConstruction',list.field0);throw e;}
   if(!nil(list.field0))call('freeNativePetConstruction',list.field0);});}
 function step(actor,s,d,h,views,list){
  // Resting (+3c6c clear): held, the wait restarts (300..2299); otherwise it counts down, the
  // crab becomes grabbable (+218(1)) once the HideA strip has played out, and at 0 it starts
  // walking: 1000..1199 ticks, heading 0 or pi, CrabA, not grabbable (+218(0)).
  if(!d.getUint8(0x3c6c)){
   if(!nil(v(actor,0x21c))){s.field3c68=(rand()%2000+300)|0;return;}
   if(s.field3c68!==0){const c=(s.field3c68-1)|0;s.field3c68=c>0?c:0;if(d.getUint8(0x3c6d)&&playedOut(s.field3c24)){d.setUint8(0x3c6d,0);v(actor,0x218,1);}return;}
   const r=rand();s.field3c70=0;d.setUint8(0x3c6c,1);d.setUint8(0x3c6d,1);d.setUint8(0x3c6e,1);s.field3c74=0;s.field3c68=(r%200+1000)|0;
   d.setFloat64(0x3c78,rand()%2?0:Math.PI,true);select(s.field3c24,'CrabA');v(actor,0x218,0);return;}
  // Walking: every sprite of the current Area (41b990 with a Match) is listed; a pet (+10) whose
  // rectangle overlaps the crab's sends it into its shell, and it still takes this tick's step.
  // The cursor inside its rectangle does the same and ends the tick.
  const base=createNativeSceneCandidateQuery(world),match=views.record(0x24,16);match.field0=ANY;match.fieldc=0;
  createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(f,t,slot,a)=>{if(t?.address!==ANY.address)return call('invokeNativeSceneCandidatePredicate',f,t,slot,a);if(slot===0x14)return 1;if(nil(a)||(Number(base.invokeActor(a,0x68))&255))return null;return a;};const x=o[k];return typeof x==='function'?x.bind(world):x;}})).query(world.global66a820,list,match,0);
  let touched=false;
  for(let i=0;i<(list.field4|0);i++){const sprite=h.readPointer(list.field0,i*4);
   if(!(Number(createNativeGoalTargetTypes(world).invoke(sprite,sprite.execution.field0,0x10))&255))continue;
   const a=v(actor,0x28),mine=[a.field0|0,a.field4|0,a.field8|0,a.fieldc|0],r=rect(sprite);
   if(r[0]<mine[2]&&r[1]<mine[3]&&r[2]>mine[0]&&r[3]>mine[1]){touched=true;break;}}
  if(touched)hide(actor);
  else{const sh=shell(),x=sh.field2f8|0,y=sh.field2fc|0,r=v(actor,0x28);
   if(x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc){hide(actor);return;}}
  move(actor,s,d,views);}
 // 497b09..497f4c: the countdown (at 0 the crab hides), the wait for a restarted strip, then the
 // gait. Slowing (+3c6e): speed less 0.2 (kept in [0, 4]), heading +-0.1 or 0.2 a tick, WalkA at
 // a 5% draw once the strip has played out, and a 5% draw to stop slowing. Otherwise speed
 // +-0.1 or 0.2 (kept in [0.5, 6]), heading +-0.1, WalkA, WalkB or WalkC by speed (below 1.5,
 // below 3) once the strip has played out, and a 2% draw to start slowing. Off screen it heads
 // for the screen centre. The heading wraps into [-pi, pi], SmoothPolarOffset +2c8 moves it, and
 // a crab whose top lies above the Area's horizon at its centre is moved down onto it (+2c).
 function move(actor,s,d,views){
  views.pointers.delete(0x24); //the listing's Match is done; its stack bytes now hold a point, which may be negative
  if(s.field3c68===0){hide(actor);return;}
  {const c=(s.field3c68-1)|0;s.field3c68=c>0?c:0;}
  if(d.getUint8(0x3c6d)){if(playedOut(s.field3c24))d.setUint8(0x3c6d,0);if(d.getUint8(0x3c6d))return;}
  const speed=()=>d.getFloat64(0x3c70,true),heading=()=>d.getFloat64(0x3c78,true);
  if(d.getUint8(0x3c6e)){
   const t=speed()-0.2;d.setFloat64(0x3c70,!(t>=0)?0:t>4?4:t,true);
   const n=(rand()%5-2)|0;d.setFloat64(0x3c78,n*0.1+heading(),true);
   if(playedOut(s.field3c24)&&(Number(v(actor,0x2b8,5))&255))select(s.field3c24,'WalkA');
   if(Number(v(actor,0x2b8,5))&255)d.setUint8(0x3c6e,0);
  }else{
   const n=(rand()%5-2)|0,t=n*0.1+speed();d.setFloat64(0x3c70,!(t>=0.5)?0.5:t>6?6:t,true);
   const m=(rand()%3-1)|0;d.setFloat64(0x3c78,m*0.1+heading(),true);
   if(playedOut(s.field3c24))select(s.field3c24,!(speed()>=1.5)?'WalkA':!(speed()>=3)?'WalkB':'WalkC');
   if(Number(v(actor,0x2b8,2))&255)d.setUint8(0x3c6e,1);
  }
  const r=v(actor,0x28),sc=screen();
  if(!(r.field0<sc.right&&r.field4<sc.bottom&&r.field8>sc.left&&r.fieldc>sc.top)){
   const cy=half((sc.bottom+sc.top)|0),cx=half((sc.left+sc.right)|0),p=v(actor,0x34,views.record(0x24,8)),dy=(cy-p.field4)|0,dx=(cx-p.field0)|0;
   d.setFloat64(0x3c78,dy===0&&dx===0?0:Math.atan2(dy,dx),true);}
  let a=heading();
  while(a>Math.PI){a-=2*Math.PI;d.setFloat64(0x3c78,a,true);}
  if(-Math.PI>a)do{a+=2*Math.PI;d.setFloat64(0x3c78,a,true);}while(a< -Math.PI);
  v(actor,0x2c8,speed(),heading());
  const b=v(actor,0x28),centre=views.record(0x24,8);centre.field0=half((b.field8+b.field0)|0);centre.field4=half((b.fieldc+b.field4)|0);
  const area=world.global66a820,floor=createNativePetRestoredAdmission(world).floor(area,area.field0,centre),drop=(floor-v(actor,0x28).field4)|0;
  if(drop<=0)return;
  const c=v(actor,0x28),out=views.record(0x40,16);out.field0=c.field0;out.field8=c.field8;out.field4=(c.field4+drop)|0;out.fieldc=(c.fieldc+drop)|0;
  createNativeAlpoDrawPoint(actor,world).setDrawRect(out);} //+2c 4a8040
 function invoke(actor,table,slot,...args){
  if(slot===0x264)return 1; //Hermit Crab 10001350: mov al,1
  if(slot===0x274)return setUsed(actor,...args);
  if(slot===0x2e0)return createNativeToyResourceInitialization(world).withoutAway(actor); //497730
  throw Error(`Native Sprite_Crab has no body for slot 0x${slot.toString(16)}.`);}
 return{invoke,setUsed,hide,runUpdate};
}
