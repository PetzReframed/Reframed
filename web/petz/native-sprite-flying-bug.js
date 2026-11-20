import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
// Sprite_FBug49a240: state3c68, drift period/counter3c6c/70, horizontal speed3c74,
// vertical drift3c78, group length/progress3c7c/80, used byte3c84, was-onscreen3c85.
// All four original modules share this class. Only Mosquito overrides +2ec with sound.
export const NATIVE_FLYING_BUG_SLOTS=Object.freeze([0x274,0x2e0,0x2ec]);
const half=x=>((x-(x>>31))|0)>>1;
export function createNativeSpriteFlyingBug(world,virtual){
 const fail=n=>{throw Error(`Native Sprite_FBug requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const data=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);};
 const sample=fn=>{if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const rand=()=>sample(world.nextRandom);
 const playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);
 const push=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?playback.selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const screen=()=>{const s=call('getShlGlobals'),r=s.field2ac;return[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom];};
 const overlap=(a,b)=>a[0]<b[2]&&a[1]<b[3]&&b[0]<a[2]&&b[1]<a[3];
 const rect=a=>{const r=v(a,0x28);return[r.field0|0,r.field4|0,r.field8|0,r.fieldc|0];};
 function automatic(actor,size,body){const h=nativeRuntimeMemoryFor(actor),raw=h.registerStackStorage(new Uint8Array(size));try{const r=body(createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 // The film is captured for GetCommentIndex/GetCommentCount, reloaded for PushGroup.
 function group(actor,name,state){const s=actor.execution,film=s.field3c24,index=frames.find(film,name);s.field3c7c=frames.count(film,index);s.field3c80=0;push(s.field3c24,name);s.field3c68=state;data(actor).setUint8(0x3c84,0);}
 function drift(actor,random=world.nextRandom){const s=actor.execution,rand=()=>sample(random);s.field3c6c=rand()%30+5;s.field3c74=rand()%8+3;const n=rand();s.field3c70=0;s.field3c78=n%7-3;}
 // 49a5a0: state-dependent motion, then period refresh, then SetDrawRect.
 function move(actor){const random=world.nextRandom,s=actor.execution,rand=()=>sample(random);let dx=0,dy=0,n;
  switch(s.field3c68){
   case 1:dy=(rand()%5-2+s.field3c78)|0;dx=(rand()%3-s.field3c74-1)|0;break;
   case 2:dx=(rand()%3-1+s.field3c74)|0;dy=(rand()%5-2+s.field3c78)|0;break;
   case 3:case 4:case 5:case 6:{
    const state=s.field3c68;n=rand();const numerator=Math.imul(state<5?(s.field3c7c-s.field3c80)|0:s.field3c80,s.field3c74),denominator=s.field3c7c|0;
    if(denominator===0||(numerator===-2147483648&&denominator===-1))fail('defined native signed division');const speed=Math.trunc(numerator/denominator)|0;
    dx=state===3||state===5?(speed-1+n%3)|0:(1-speed-n%3)|0;dy=(rand()%5-2+s.field3c78)|0;break;}
   case 7:dx=rand()%5-2;dy=(rand()%5-2+s.field3c78)|0;break;
   case 8:dy=rand()%3;dx=rand()%5-2;break;
   case 10:dx=rand()%5-2;dy=-(rand()%3);break;
  }
  s.field3c70=(s.field3c70+1)|0;s.field3c80=(s.field3c80+1)|0;
  if(s.field3c70>=s.field3c6c)drift(actor,random);
  return automatic(actor,16,views=>{const r=rect(actor),out=views.record(0,16);out.field0=(r[0]+dx)|0;out.field4=(r[1]+dy)|0;out.field8=(r[2]+dx)|0;out.fieldc=(r[3]+dy)|0;return v(actor,0x2c,out);});
 }
 // 49a820: one roll chooses the next group after the current strip ends.
 function choose(actor){const s=actor.execution,n=rand(),roll=n%100;
  switch(s.field3c68){
   case 1:case 6:return roll<70?group(actor,'FlyLeft',1):group(actor,'LeftToFront',4);
   case 2:case 5:return roll<70?group(actor,'FlyRight',2):group(actor,'RightToFront',3);
   case 3:case 4:case 7:case 10:break;
   case 8:case 9:
    if(data(actor).getUint8(0x3c84)===0&&roll>2){s.field3c68=9;data(actor).setUint8(0x3c84,0);return;}
    v(actor,0x2ec,0);return group(actor,'Takeoff',10);
   default:data(actor).setUint8(0x3c84,0);return;
  }
  if(roll<20){if(roll<10)v(actor,0x2ec,1);return group(actor,'FrontToRight',5);}
  if(roll<40){if(roll<35)v(actor,0x2ec,1);return group(actor,'FrontToLeft',6);}
  return automatic(actor,8,views=>{const r=rect(actor),point=views.record(0,8);point.field0=half((r[0]+r[2])|0);point.field4=half((r[1]+r[3])|0);
   const area=world.global66a820,horizon=world.invokeNativeFlyingBugAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,point):call('invokeNativeFlyingBugAreaVirtual',area,area.field0,0xbc,point);
   return horizon<r[1]&&roll<70?group(actor,'Land',8):group(actor,'FlyFront',7);});
 }
 // 49ac10: only crossing from inside to outside triggers reversal or removal.
 function boundary(actor){const s=actor.execution,bounds=screen(),r=rect(actor),outside=!overlap(bounds,r),left=data(actor).getUint8(0x3c85)!==0&&outside;
  data(actor).setUint8(0x3c85,outside?0:1);if(!left)return choose(actor);
  if(r[3]<bounds[1]||bounds[3]<r[1])return v(actor,0x6c,1);
  if(rand()%100<3)return v(actor,0x6c,1);
  if([1,6,4].includes(s.field3c68)){s.field3c68=2;push(s.field3c24,'FlyRight');}
  else if([2,5,3].includes(s.field3c68)){s.field3c68=1;push(s.field3c24,'FlyLeft');}
  return v(actor,0x2ec,2);
 }
 // Host49ad40: Alpo first, initialization or completed-group branch, motion, refresh.
 function runUpdate(actor,runAlpo){const s=actor.execution;runAlpo(actor);
  if(s.field3c68===0){const bounds=screen(),r=rect(actor);if(r[2]<half((bounds[0]+bounds[2])|0)){s.field3c68=2;push(s.field3c24,'FlyRight');}else{s.field3c68=1;push(s.field3c24,'FlyLeft');}
   data(actor).setUint8(0x3c85,overlap(bounds,r)?1:0);v(actor,0x2ec,0);drift(actor);
  }else{const film=s.field3c24,stack=nativeStackStorage((film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field114);if(stack.field90<=stack.field98)boundary(actor);}
  move(actor);return v(actor,0x1f8);
 }
 function sound(actor,table=actor.execution.field0){if(table.module.container!=='Toyz/Mosquito.toy')return;return automatic(actor,20,views=>{const table=actor.execution.field0,index=rand()%6;return virtual(actor,table,0x2a4,views.record(0,20),index,0,100,0,0);});}
 function invoke(actor,table,slot,...args){if(slot===0x274){data(actor).setUint8(0x3c84,1);return;}if(slot===0x2ec)return sound(actor,table);if(slot===0x2e0)return createNativeToyResourceInitialization(world).withoutAway(actor);fail(`owned slot0x${slot.toString(16)}`);}
 return{move,choose,boundary,runUpdate,sound,invoke};
}
