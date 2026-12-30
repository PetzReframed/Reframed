import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {NativeSoundNameError} from './native-sound-names.js';
import {createNativeDoorOpening} from './native-door-opening.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativePettingCursor} from './native-petting-cursor.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';

const nil=value=>value===null||value===0;
// Door Host input4e7510..4e76f1 and update4e7700..4e79d2.
export function createNativeDoorUpdate(world,updateScenePhase){
 const fail=name=>{throw Error(`Native Door update requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const global=name=>{if(world[name]===undefined)fail(name);return world[name];};
 const shell=()=>call('getShlGlobals');
 const rect=(actor,offset)=>createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(offset,16);
 function virtual(actor,table,slot,...args){
  if(table===NATIVE_DOOR_TABLES.root){
   if(slot===0x2a4&&world.invokeNativeDoorUpdateVirtual===undefined)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
   if(slot===0x21c)return actor.execution.field3c38;
   if(slot===0x28)return rect(actor,0x140);
   if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
   if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  }
  return call('invokeNativeDoorUpdateVirtual',actor,table,slot,...args);
 }
 const live=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 const inside=(mouse,r)=>{const x=mouse.field2f8;if(x<r.field0||x>=r.field8)return false;const y=mouse.field2fc;return y>=r.field4&&y<r.fieldc;};
 function idle(actor){let strip=actor.execution.field3c24;if(strip instanceof Uint8Array)strip=createNativeTextureBitmapStorage(strip);const stack=nativeStackStorage(strip.field114);return stack.field90<=stack.field98;}
 const cursor=(actor,state)=>world.setNativeDoorCursor===undefined?createNativePettingCursor(actor,world).setPettingCursorState(global('global663238'),state):call('setNativeDoorCursor',global('global663238'),state);
 function input(actor){
  const s=actor.execution;if(!s.flag3c94)return;
  createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();
  if(!nil(live(actor,0x21c))||!nil(global('global66a088').fieldc)||!nil(global('global66a098').fieldc))return;
  // Port addition: the Toy Case's pet Door is inert in the Adoption Center, leaving door clicks and locking to the shelter's Door.
  if(actor===world.global66ab54?.execution?.field3dc4&&isNativeAdoptionAreaTable(world.global66a820?.field0))return;
  const mouse=shell(),bounds=live(actor,0x28);if(!inside(mouse,bounds))return;
  const attachment=s.field3b64;if(!nil(attachment)&&!nil(castNativeStartupArea(attachment,world)))createNativeReferenceLink(world).assign(global('global66a098'),actor);
  if(!shell().flag2da||shell().flag2db)return;
  shell().field514=10;if(!idle(actor))return;
  if(inside(shell(),rect(actor,0x3c78))){const toggled=s.flag3c66?0:1;shell().flag3f2=toggled;s.flag3c66=s.flag3c66?0:1;return;}
  if(!s.flag3c66){cursor(actor,7);if(world.openNativeDoor4e7ce0===undefined)createNativeDoorOpening(world).open(actor,2,0);else call('openNativeDoor4e7ce0',actor,2,0);}
 }
 function run(actor){
  const s=actor.execution;if(!s.flag3c94)return;
  const heap=nativeRuntimeMemoryFor(actor),scratch=call('getNativeDoorUpdateStackBytes',actor,24);
  if(!(scratch instanceof Uint8Array)||scratch.length!==24)fail('24 automatic bytes');
  const raw=heap.registerStackStorage(scratch),views=createNativeHeapRecordViews(heap,raw),soundResult=views.record(4,20);
  const select=name=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(s.field3c24,name):call('selectNativeToyFilmstrip4351a0',s.field3c24,name);
  function sound(base,count){const table=s.field0,random=call('nextRandom'),id=(((random>>2)%count)+base)|0;virtual(actor,table,0x2a4,soundResult,id,0,100,0,0);}
  try{
   createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();
   const first=shell();if(s.flag3c66!==first.flag3f2)s.flag3c66=shell().flag3f2;
   if(idle(actor)){
    if(s.field3c60!==0){
     if(!s.flag3c65){
      let held=false;if(shell().flag2da){const mouse=shell(),bounds=live(actor,0x28);held=inside(mouse,bounds);}
      if(!held){select(s.field3c60===1?'ShutForwA':'ShutBackA');select('DoorA');sound(8,8);cursor(actor,0);s.field3c60=0;s.field3c88=s.field3c8c;}
     }
    }else{
     const opening=s.flag3c66,old=s.field3c88,next=opening?Math.min((old+1)|0,s.field3c90):Math.max((old-1)|0,s.field3c8c);s.field3c88=next;
     if(old!==next){
      if(s.flag3c66){if(old===((s.field3c8c+1)|0))sound(20,3);}else if(old===((s.field3c90-1)|0))sound(23,3);
      const lock=rect(actor,0x3c78);live(actor,0x48,lock,1);
      const cast=host=>nil(host)?null:call('castNativeHost',actor,host,'AlpoSprite');
      if(!nil(cast(s.field3b64))){
       const currentHost=s.field3b64;
       if(nil(currentHost)||currentHost.field10c!==3){
       const parent=cast(s.field3b64);if(nil(parent))fail('live Alpo parent after native RTTI');
       const table=parent.execution.field0;
       if(world.invokeNativeDoorParentDirty===undefined&&isNativeAlpoDrawPointTable(table))createNativeAlpoDrawPoint(parent,world).forwardDirty(0x48,lock,1);
       else call('invokeNativeDoorParentDirty',parent,table,0x48,lock,1);
       }
      }
     }
    }
   }
   live(actor,0x1f8);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)||error instanceof NativeSoundNameError)heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,capturedHost,slot){
  if(capturedHost!==NATIVE_DOOR_TABLES.update)fail('canonical captured Door Host');
  if(slot===0)return input(actor);
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8)return run(actor);
  fail('Host phase0/4/8');
 }
 return{invoke,input,run,virtual};
}
