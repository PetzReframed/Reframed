import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//Case.SetSize4e2b90..4e2ddf and Door enable4e7f80..4e8038.
//The Case geometry4e26c0 reached through generic refresh remains an explicit
//virtual until its complete coordinator is installed; no dirty work is skipped.
export function createNativeCaseSize(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case size requires ${n}.`);return world[n](...a);},nil=x=>x===null||x===0,frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 function invoke(actor,t,slot,...args){if(world.invokeNativeCaseVirtual)return call('invokeNativeCaseVirtual',actor,t,slot,...args);if(t!==NATIVE_CASE_TABLES.root&&t!==NATIVE_DOOR_TABLES.root)return call('invokeUnknownNativeCaseVirtual',actor,t,slot,...args);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);return call('invokeUnknownNativeCaseVirtual',actor,t,slot,...args);}
 function nursery(scene){if(world.compareNativeCaseSceneName)return call('compareNativeCaseSceneName',scene,'Nursery')===0;let value=scene.field32a;if(value===undefined){const h=nativeRuntimeMemoryFor(scene);if(h)value=h.bytes(scene).subarray(0x32a);}if(typeof value==='string')return value.split('\0')[0].toLowerCase()==='nursery';if(value instanceof Uint8Array){const end=value.indexOf(0);if(end<0)throw Error('Native Case size requires terminated Area name.');if(value.subarray(0,end).some(c=>c>127))throw Error('Native Case size requires native non-ASCII stricmp.');return String.fromCharCode(...value.subarray(0,end)).toLowerCase()==='nursery';}throw Error('Native Case size requires live Area name.');}
 function enableDoor(actor,flag){const s=actor.execution,value=Number(flag)&255;if(s.flag3c94!==0){s.flag3c94=value;return;}if(value!==1){s.flag3c94=value;return;}const strip=s.field3c24;s.field3c60=0;s.flag3c65=0;playback.reset(strip,0);const captured=s.field3c24;if(frames.find(captured,'DoorA')>=0)frames.select(captured,frames.find(captured,'DoorA'));const live=s.field3c24,t=s.field0,rect=frames.namedRectangle(live,{},'DoorA');invoke(actor,t,0x2c,rect);invoke(actor,s.field0,0x1f8);s.flag3c94=value;}
 function size(actor,value){const s=actor.execution;value|=0;
  if(value===2){const scene=world.global66a820;if(!nil(scene)&&nursery(scene)&&!call('getShlGlobals').flag500)return s.field3c60;for(const offset of [0x3d98,0x3da8]){const pet=s[`field${offset.toString(16)}`].fieldc;if(!nil(pet)){const state=(pet.execution??pet).field3d04;if(state>=13&&state<=16)return s.field3c60;}}
   const slots=world.nativeCaseSlots;if(slots)for(let k=2;k<slots.max;k++){const pet=slots.target(s,k);if(!nil(pet)){const state=(pet.execution??pet).field3d04;if(state>=13&&state<=16)return s.field3c60;}}} //port addition: the extra slot pets (native-case-slots.js)
  s.field3c60=value;
  if(value===2){for(const o of [0x3e36,0x3e32,0x3e34])s[`flag${o.toString(16)}`]=1;for(const o of [0x3e30,0x3e31,0x3e33,0x3e35,0x3e37,0x3e38,0x3e39])s[`flag${o.toString(16)}`]=0;s.field3d54=0;enableDoor(s.field3dc4,0);}
  else if(value===0||value===1){for(const o of [0x3e30,0x3e31,0x3e32,0x3e33,0x3e35,0x3e36,0x3e38,0x3e39])s[`flag${o.toString(16)}`]=1;s.flag3e34=0;s.field3d54=2;s.flag3e37=value===1?1:0;enableDoor(s.field3dc4,1);}
  const hostValue=s.field3c60===0?0:2,app=call('getNativeApplicationGlobals');if(!nil(app.field24)&&s.field353c!==hostValue){const fresh=call('getNativeApplicationGlobals');call('postMessageA',fresh.field24,0x85d,0x84a50000,0);}s.field353c=hostValue;
  const discardedCast=()=>{const host=s.field3b64;if(!nil(host))castNativeStartupArea(host,world);};
  discardedCast();const before=s.field3c60;s.flag3e3a=0;s.flag3e3b=0;s.flag3e3c=0;const names=['SizeAA','SizeBA','SizeCA'];if(names[before]===undefined)throw Error('Native Case size requires original size-name table index.');playback.selectNamed(s.field3c24,names[before]);
  discardedCast();const live=s.field3c60;s.flag3e3a=0;s.flag3e3b=0;s.flag3e3c=0;if(names[live]===undefined)throw Error('Native Case size requires original size-name table index.');const index=frames.find(s.field3c24,names[live]),rect=frames.rectangle(s.field3c24,{},index);s.field3c64=rect.field0;s.field3c6c=rect.field8;s.field3c68=rect.field4;s.field3c70=rect.fieldc;invoke(actor,s.field0,0x1f8);return s.field3c60;
 }
 return{size,enableDoor};
}
