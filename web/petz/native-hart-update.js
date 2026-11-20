import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeSceneMembership} from './native-scene-membership.js';

// Sprite_Hart Host 5bb3a4 (Petz 5.exe SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab):
// +0 RunClicks 4e8740..4e8a75 SHA256
// c2b67bdbb236b55c5b2b3ce1f1fd8629c1fffda9a2a91db60f0e7eee6e49c5b1,
// +4 AlpoSprite::RunAlways 4a7500,
// +8 RunUpdate 4e8a80..4e8b14 SHA256
// 0e0f6a625fca486c46cc5d2c15d5befd5f34a4d8abe3ee06a21d1c85586692e0.
// XSystem::NonTestingKeyIsPressed 441800..441839 SHA256
// 75737431d1ebebfb7fd0c92c5a2ecdad509dbef17aed770ce0df846aff5f8e00.
// The announcement's button: rect +3c60, press state +3c70, frame offset
// +3c74, "left while pressed" byte +3c78; the counter +3c7c (raw, past the
// projection) is set to 100 by Start 4e8c00. RunUpdate counts it down (the
// cursor's event sound 17 at 85) and, once clear, dirties the button each
// update; RunClicks handles the button only then. A click released on the
// button, or Enter, moves the Hart to the Crib (Oberon 4ced30, 4cdf00).
// Root slots reached: +28 420c10, +48 4207b0, +1f8 4a7f70; cursor (4ba5a0)
// +2a8 PlayFoleySound 4a8ce0, whose event 17 asks the cursor's +18c 4206c0.
export function createNativeHartUpdate(world,updateScenePhase){
 const fail=name=>{throw Error(`Native Hart update requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,body,...args)=>world[name]===undefined?body(...args):call(name,...args);
 const global=name=>{if(world[name]===undefined)fail(name);return world[name];};
 const nil=value=>value===null||value===0;
 const shell=()=>call('getShlGlobals');
 const rect=(actor,offset)=>{const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(offset,16);};
 function counter(actor,value){const b=nativeRuntimeMemoryFor(actor).bytes(actor,0x3c7c,4),d=new DataView(b.buffer,b.byteOffset,4);if(value===undefined)return d.getInt32(0,true);d.setInt32(0,value,true);}
 function virtual(actor,table,slot,...args){
  if(world.invokeNativeHartUpdateVirtual!==undefined)return call('invokeNativeHartUpdateVirtual',actor,table,slot,...args);
  if(table===NATIVE_HART_TABLES.root){
   if(slot===0x28)return rect(actor,0x140);
   if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
   if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  }
  if(table===NATIVE_CURSOR_TABLES.root){
   if(slot===0x2a8)return createNativeAlpoEventSound(world,virtual).handle(actor,...args);
   if(slot===0x18c)return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
  }
  return call('invokeUnknownNativeHartUpdateVirtual',actor,table,slot,...args);
 }
 const live=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 function nonTestingKeyIsPressed(code){if(!(call('getAsyncKeyState',code)&0x8000))return 0;const foreground=call('getForegroundWindow');if(nil(foreground))return 0;return Number(call('getWindowThreadProcessId',foreground,0)===call('getCurrentThreadId'));}
 function input(actor){
  const s=actor.execution;
  createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
  const dirty=()=>live(actor,0x48,rect(actor,0x3c60),1);
  if(!nil(global('global66a088').fieldc)||(!nil(global('global66a098').fieldc)&&global('global66a098').fieldc!==actor)){
   if(s.field3c70===1){s.field3c70=0;if(s.flag3c78)s.flag3c78=0;else s.field3c74=(s.field3c74-1)|0;dirty();}
   return;
  }
  const mouse=shell(),x=mouse.field2f8,y=mouse.field2fc,bounds=live(actor,0x28);
  if(x>=bounds.field0&&x<bounds.field8&&y>=bounds.field4&&y<bounds.fieldc&&actor!==global('global66a098').fieldc)createNativeReferenceLink(world).assign(global('global66a098'),actor);
  if(counter(actor)!==0)return;
  const onButton=()=>x>=s.field3c60&&x<s.field3c68&&y>=s.field3c64&&y<s.field3c6c;
  if(shell().flag2da&&!shell().flag2db){
   if(onButton()){shell().field514=10;s.field3c70=(s.field3c70+1)|0;s.field3c74=(s.field3c74+1)|0;dirty();}
   else if(s.field3c70===1){s.field3c70=0;if(s.flag3c78)s.flag3c78=0;else{s.field3c74=(s.field3c74-1)|0;dirty();}}
  }
  if(!shell().flag2da&&shell().flag2db){
   if(s.field3c70===1){s.field3c70=onButton()?2:0;if(s.flag3c78)s.flag3c78=0;else{s.field3c74=(s.field3c74-1)|0;dirty();}}
  }
  if(s.field3c70===1){
   if(onButton()){if(s.flag3c78){s.flag3c78=0;s.field3c74=(s.field3c74+1)|0;dirty();}}
   else if(!s.flag3c78){s.flag3c78=1;s.field3c74=(s.field3c74-1)|0;dirty();}
  }
  if(nonTestingKeyIsPressed(13))s.field3c70=2;
  if(s.field3c70===2){
   s.field3c70=0;const manager=global('global66a810'),crib=use('findNativeArea4ced30',(m,name)=>createNativeAreaLookup(world).find(m,name),manager,'Crib');
   use('moveNativeHartToHost4cdf00',(m,a,host,index)=>createNativeSceneMembership(world).moveToArea(m,a,host,index),manager,actor,crib,-1);
  }
 }
 function run(actor){
  createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();
  const n=counter(actor);
  if(n===0)live(actor,0x48,rect(actor,0x3c60),1);
  else{
   const next=((n-1)|0)>0?(n-1)|0:0;counter(actor,next);
   if(next===0x55){const cursor=world.getNativeCursorSprite4ba5a0===undefined?global('global66a338'):call('getNativeCursorSprite4ba5a0');virtual(cursor,cursor.execution.field0,0x2a8,0x11,-1);}
  }
  live(actor,0x1f8);
 }
 function invoke(actor,capturedHost,slot){
  if(capturedHost!==NATIVE_HART_TABLES.host)fail('canonical captured Hart Host');
  if(slot===0)return input(actor);
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8)return run(actor);
  fail('Host phase0/4/8');
 }
 return{invoke,input,run,virtual};
}
