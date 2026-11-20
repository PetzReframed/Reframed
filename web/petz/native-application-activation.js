import {createNativeDeviceControl} from './native-device-control.js';
import {createNativeSoundPause} from './native-sound-pause.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

//Complete404450..4045b6. Device activation tests exactly1; shell activation
//tests the full DWORD for nonzero. Warning flags are consumed before dialogs.
export function createNativeApplicationActivation(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native application activation requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native application activation requires synchronous ${name}.`);return r;};
 const shell=()=>call('getShlGlobals'),options=()=>call('getNativeApplicationGlobals');
 function activate(_app,value){
  value=value|0;
  if(!nil(shell().field2cc)){
   const device=shell().field2cc,api=createNativeDeviceControl(world);
   if(value===1)api.command6(device);else api.command7(device);
  }
  shell().flag28=value!==0?1:0;
  if(shell().flag3ee){const mute=shell().flag28?0:1;if(world.nativeApplicationMessage48c840===undefined)createNativeSoundPause(world).mute(mute);else call('nativeApplicationMessage48c840',mute);}
  if(shell().flag28){
   if(world.global663238===undefined)throw Error('Native application activation requires global663238.');
   if(!nil(world.global663238)){
    if(world.resetNativeAlpoInputCursor===undefined)createNativeWorldCursor(world).resetInput(world.global663238,0,0);else call('resetNativeAlpoInputCursor',world.global663238,0,0);
   }
  }
  if(value===0)return;
  for(const [flag,offset,id,title,message,reason]of[['flag168',0x16b,0x2f,0x159c,0x159d,1],['flag169',0x174,0x45,0x1588,0x15b2,2],['flag16a',0x173,0x44,0x1588,0x15b2,3]]){
   if(!options()[flag])continue;
   options()[flag]=0;
   // Port: activation is delivered synchronously and cannot run a modal warning, so with no warning service the
   // same warning is shown from the message loop: the notice the Adopted Petz rescan posts when the game is in
   // front (41c510 -> 0x862 with this reason; native-application-messages.js case 2146 shows 401b40 with these arguments).
   if(world.nativeApplicationMessage401b40===undefined&&typeof world.postMessageA==='function'){world.postMessageA(shell().field540,0x862,0x84a50000,reason);continue;}
   const owner=options(),heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native application activation requires live options storage.');
   call('nativeApplicationMessage401b40',id,title,message,heap.bytes(owner,offset),0,0,0,0);
  }
 }
 return{activate,hostServices:{nativeApplicationMessage404450:activate}};
}
