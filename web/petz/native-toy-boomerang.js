import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
// Red Boomerang.toy Sprite_Toss_B1: a ToySprite module (constructor 10001110 over ToySprite
// 4eb7d0, 0x3cd4 bytes, head +3cc8) with its own code; it does not use the EXE Sprite_Toss and its
// root table (34c0) ends at +2e8 (no SetFlyingLoop +2ec). Fields: the crossing count +3c68, the
// crossing angle +3c70 (double), the turn per tick +3c78 (double) and the landed flag byte +3c80.
// Own bodies: RunClicksGrabbed +198 10001760, RunClicksDropped +19c 10001790, SetUsed +274
// 10001960, the Host RunUpdate +8 100013f0; InitToy +2e4 100012e0 is in
// native-adoption-ball-initialization.js and PlayFoleySound +2a8 10001a30 in
// native-toy-module-event-sound.js. Statics 100041e8 = pi and 100041f8 = 2 pi (initializers
// 10001000 and 10001040); the resting speed is 20 + 10 (10003440 + 100037c0).
export const NATIVE_TOY_BOOMERANG_SLOTS=Object.freeze([0x198,0x19c,0x274]);
const REST=20+10;
// _ftol keeps only the low dword; invalid conversions yield 0 (masked x87).
const ftol=x=>!Number.isFinite(x)||x< -(2**63)||x>=2**63?0:Math.trunc(x)|0;
const half=x=>((x-(x>>31))|0)>>1;
export function createNativeToyBoomerang(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Red Boomerang requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Red Boomerang requires synchronous ${n}.`);return r;};
 const v=(actor,slot,...a)=>virtual(actor,actor.execution.field0,slot,...a);
 const data=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Red Boomerang requires MSVCRT rand.');return n>>2;};
 const shell=()=>call('getShlGlobals');
 const screen=()=>{const r=shell().field2ac;return{left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom};};
 const playback=createNativeFilmstripPlayback(world);
 const select=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?playback.selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const reset=film=>world.resetNativeToyFilmstrip435b00===undefined?playback.reset(film,0):call('resetNativeToyFilmstrip435b00',film,0);
 const playedOut=film=>{const q=nativeStackStorage((film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field114);return (q.field90|0)<=(q.field98|0);};
 const notify=(first,second)=>world.notifyNativeToyEvent4cefd0===undefined?createNativeAlpoDestruction(world).notify(5,first,second,0):call('notifyNativeToyEvent4cefd0',5,first,second,0);
 const pickup=(actor,name)=>createNativeToyPickup(world,virtual).pickup(actor,name); //ToySprite::RunClicksGrabbed 4ebad0
 const release=(actor,dropped,resting)=>world.releaseNativeToy4ebb50===undefined?createNativeToyPickup(world,virtual).release(actor,dropped,resting):call('releaseNativeToy4ebb50',actor,dropped,resting); //4ebb50
 const cursor=()=>'global66a338' in world?world.global66a338:call('getNativeCursorSprite4ba5a0',0);
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeToyBoomerangStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Red Boomerang requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const rest=actor=>{v(actor,0x164,1);v(actor,0x174,1);};
 // 10001760(name): ToySprite::RunClicksGrabbed, then +164(1) and +174(1).
 function grabbed(actor,name){pickup(actor,name);rest(actor);}
 // 10001790(dropped, resting): below the resting speed (30 > speed) a plain ToySprite drop;
 // otherwise the throw. Its count of passes comes from the last mouse step (Shell +300 less
 // +2f8): m = min(trunc(ftol(|step| - 30)/25), 7) + 1; the crossing count is min(m, 4), the
 // crossing angle the current angle, the turn (12 - m) * (odd draw ? 1 : -1) * 0.01 a tick and
 // the speed m + 20. Then the strip restarts on UsedB, foley 6, and event 5 to all pets with +3c48.
 function dropped(actor,first,second){const s=actor.execution,d=data(actor);
  if(REST>d.getFloat64(0x3bd0,true)){release(actor,first,second);rest(actor);return;}
  v(actor,0x164,0);v(actor,0x174,0);
  const from=shell(),to=shell(),dx=(to.field300-from.field2f8)|0,dy=(to.field304-from.field2fc)|0;
  const n=Math.trunc(ftol(Math.sqrt(dx*dx+dy*dy)-30)/25),m=((n<7?n:7)+1)|0;
  s.field3c68=m>4?4:m;d.setFloat64(0x3c70,d.getFloat64(0x3bd8,true),true);
  const sign=rand()%2?1:-1;d.setUint8(0x3c80,0);
  d.setFloat64(0x3c78,(12-m)*sign*0.01,true);d.setFloat64(0x3bd0,m+20,true);
  reset(s.field3c24);select(s.field3c24,'UsedB');v(actor,0x2a8,6,-1);notify(actor,s.field3c48);}
 // 10001960(user): at rest (+170, byte +3669, which +174 sets) the strip, once played out, goes to
 // DroppedA and RestingA; in flight it restarts there, +164(1), +174(1) and the resting speed.
 // Foley 1 either way.
 function setUsed(actor){const s=actor.execution,film=s.field3c24;
  if(Number(v(actor,0x170))&255){if(playedOut(film)){select(film,'DroppedA');select(s.field3c24,'RestingA');}return v(actor,0x2a8,1,-1);}
  reset(film);select(s.field3c24,'DroppedA');select(s.field3c24,'RestingA');rest(actor);data(actor).setFloat64(0x3bd0,REST,true);return v(actor,0x2a8,1,-1);}
 // Host RunUpdate 100013f0 (receiver actor+3430) after AlpoSprite::RunUpdate 4a7670, only in flight
 // (+170 false: the throw clears +3669 through +174(0), landing and drops set it): the angle +3bd8 turns by +3c78 and wraps into [-pi, pi], then SmoothPolarOffset +2c8.
 // When the next turn would carry the angle across +3c70, the count +3c68 drops (not below 0):
 // still above 0 it plays foley 5, at 0 it marks the toy landed (+3c80); either way event 5 goes
 // to all pets with the cursor. A played-out strip goes to DroppedA and RestingA (landed: +164(1),
 // +174(1), the resting speed, foley 1) or UsedB (foley 7). Still flying and more than 100 pixels
 // past a screen edge, the draw point comes back just past the opposite edge. Last the Host's +1f8.
 function runUpdate(actor,runAlpo){const s=actor.execution,d=data(actor);runAlpo(actor);
  if(Number(v(actor,0x170))&255)return v(actor,0x1f8);
  frame(actor,0x20,views=>{
   let a=d.getFloat64(0x3bd8,true)+d.getFloat64(0x3c78,true);d.setFloat64(0x3bd8,a,true);
   while(a>Math.PI){a-=2*Math.PI;d.setFloat64(0x3bd8,a,true);}
   if(-Math.PI>a)do{a+=2*Math.PI;d.setFloat64(0x3bd8,a,true);}while(a< -Math.PI);
   v(actor,0x2c8,d.getFloat64(0x3bd0,true),d.getFloat64(0x3bd8,true));
   const t=d.getFloat64(0x3c70,true),angle=()=>d.getFloat64(0x3bd8,true),next=()=>d.getFloat64(0x3c78,true)+angle();
   // x87 C0 is also set for unordered operands; each test is kept as the original branches.
   const cross=(!(angle()>t)&&next()>t)||(!!(angle()>=t)&&!(next()>=t));
   if(cross){const c=(s.field3c68-1)|0;s.field3c68=c<0?0:c;
    if(s.field3c68!==0){d.setUint8(0x3c80,0);v(actor,0x2a8,5,-1);}else d.setUint8(0x3c80,1);
    notify(actor,cursor());}
   if(playedOut(s.field3c24)){
    if(d.getUint8(0x3c80)){select(s.field3c24,'DroppedA');select(s.field3c24,'RestingA');rest(actor);d.setFloat64(0x3bd0,REST,true);v(actor,0x2a8,1,-1);}
    else{select(s.field3c24,'UsedB');v(actor,0x2a8,7,-1);}}
   const r=v(actor,0x28),left=r.field0|0,top=r.field4|0,right=r.field8|0,bottom=r.fieldc|0,p=v(actor,0x34,views.record(0x18,8));let x=p.field0|0,y=p.field4|0;
   if(d.getUint8(0x3c80))return;
   const sc=screen();if(left<sc.right&&top<sc.bottom&&right>sc.left&&bottom>sc.top)return;
   if(left>((sc.right+100)|0))x=(sc.left-half((right-left)|0))|0;
   if(right<((sc.left-100)|0))x=(half((right-left)|0)+sc.right)|0;
   if(top>((sc.bottom+100)|0))y=(sc.top-half((bottom-top)|0))|0;
   if(bottom<((sc.top-100)|0))y=(sc.bottom+half((bottom-top)|0))|0;
   v(actor,0x38,views.record(0x18,8),x,y);});
  return v(actor,0x1f8);}
 function invoke(actor,table,slot,...args){
  if(slot===0x198)return grabbed(actor,...args);
  if(slot===0x19c)return dropped(actor,...args);
  if(slot===0x274)return setUsed(actor,...args);
  throw Error(`Native Red Boomerang has no body for slot 0x${slot.toString(16)}.`);}
 return{invoke,grabbed,dropped,setUsed,runUpdate};
}
