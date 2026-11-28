import {wideRoomActorProjection,wideRoomProjectPoint} from './wide-room-actor-projection.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_ADOPTION_SPRITE_TABLES,isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAdoptionGeometry} from './native-adoption-geometry.js';
import {createNativeAdoptionPetMenu} from './native-adoption-pet-menu.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeWarningMessage} from './native-warning-message.js';
import {createNativeAdoptionDialogs} from './native-adoption-dialogs.js';
const nil=v=>v===null||v===0;
// 401b40 and 401220 run inside DoWM_TIMER (6587d0), where both queue a shell
// request (7 or 6) instead of opening a modal; a yielded modal here fails.
const deferred=task=>{const step=task.next();if(!step.done)throw Error('Native Adoption sprite update requires the DoWM_TIMER deferral of its slot message.');return step.value;};
// Sprite_Adpt Host input4dd770..4ddb5b and RunUpdate4ddb70..4ddba3.
export function createNativeAdoptionSpriteUpdate(world,updateScenePhase){
 const byte=(owner,offset)=>{const heap=nativeRuntimeMemoryFor(owner);if(heap)return heap.bytes(owner,offset,1)[0];const value=owner[`flag${offset.toString(16)}`];if(value===undefined)throw Error('Native adoption sprite update requires byte field');return Number(value)&255;};
 const setByte=(owner,offset,value)=>{const heap=nativeRuntimeMemoryFor(owner);if(heap)heap.bytes(owner,offset,1)[0]=value;else owner[`flag${offset.toString(16)}`]=value;};
 const fail=name=>{throw Error(`Native adoption sprite update requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 function virtual(actor,table,slot,...args){
  if(isNativeAdoptionSpriteTable(table)){
   const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
   if(slot===0x28)return createNativeHeapRecordViews(heap,actor).record(0x140,16);
   if(slot===0x21c)return s.field3c38;
   if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
   if(slot===0x1ac)return createNativeAdoptionGeometry(world).update(actor,...args);
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //4a8c90
  }
  return call('invokeNativeAdoptionSpriteUpdateVirtual',actor,table,slot,...args);
 }
 function runInput(actor){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
  const scratch=call('getNativeAdoptionSpriteInputStackBytes',actor,0x58);
  if(!(scratch instanceof Uint8Array)||scratch.length!==0x58)fail('88 automatic bytes');
  const raw=heap.registerStackStorage(scratch),stack=createNativeHeapRecordViews(heap,raw),views=createNativeHeapRecordViews(heap,actor),bytes=heap.bytes(actor),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const state=i=>`field${(0x3ca0+4*i).toString(16)}`,frame=i=>`field${(0x3cb0+4*i).toString(16)}`,rect=i=>views.record(0x3c60+i*16,16);
  const flag=i=>d.getUint8(0x3cc0+i),setFlag=(i,v)=>d.setUint8(0x3cc0+i,v);
  const dirty=i=>virtual(actor,s.field0,0x48,rect(i),1),shell=()=>call('getShlGlobals'),app=()=>call('getNativeApplicationGlobals');
  const ref=name=>{if(world[name]===undefined)fail(name);return world[name].fieldc;};
  try{
   if(world.runNativeAdoptionBaseInput===undefined)createNativeAlpoUpdatePhases(actor,world,updateScenePhase,virtual).runInputPhase();else call('runNativeAdoptionBaseInput',actor,updateScenePhase);
   const blocked=!nil(ref('global66a088'));const selected=blocked?null:ref('global66a098');
   if(blocked||(!nil(selected)&&selected!==actor)){
    for(let i=0;i<4;i++)if(s[state(i)]===1){s[state(i)]=0;if(flag(i))setFlag(i,0);else s[frame(i)]=(s[frame(i)]-1)|0;dirty(i);}
    world.nativeAdoptionRehome?.input(actor,0,0,false,false,true,r=>virtual(actor,s.field0,0x48,r,1));
   }else{
    const mouse=shell(),x=mouse.field2f8,y=mouse.field2fc;
    const inside=i=>{const r=rect(i);return x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;};
    // Port addition: the Rehome a Pet button beside Go To (native-adoption-rehome.js), with Go To's sound.
    const rehome=world.nativeAdoptionRehome;if(rehome&&rehome.input(actor,x,y,byte(shell(),0x2da)&&!byte(shell(),0x2db),!byte(shell(),0x2da)&&byte(shell(),0x2db),false,r=>virtual(actor,s.field0,0x48,r,1)))virtual(actor,s.field0,0x2a4,stack.record(0x44,20),0,0,100,0,0);
    if(byte(shell(),0x2da)&&!byte(shell(),0x2db)){
     for(let i=0;i<4;i++){
      if(inside(i)){shell().field514=10;s[state(i)]=(s[state(i)]+1)|0;s[frame(i)]=(s[frame(i)]+1)|0;dirty(i);}
      else if(s[state(i)]===1){s[state(i)]=(s[state(i)]-1)|0;if(flag(i))setFlag(i,0);else{s[frame(i)]=(s[frame(i)]-1)|0;dirty(i);}}
     }
    }
    if(!byte(shell(),0x2da)&&byte(shell(),0x2db)){
     for(let i=0;i<4;i++)if(s[state(i)]===1){s[state(i)]=(s[state(i)]+(inside(i)?1:-1))|0;if(flag(i))setFlag(i,0);else{s[frame(i)]=(s[frame(i)]-1)|0;dirty(i);}}
    }
    for(let i=0;i<4;i++)if(s[state(i)]===1){if(inside(i)){if(flag(i)){setFlag(i,0);s[frame(i)]=(s[frame(i)]+1)|0;dirty(i);}}else if(!flag(i)){setFlag(i,1);s[frame(i)]=(s[frame(i)]-1)|0;dirty(i);}}
    if(byte(app(),0x60)){setByte(app(),0x60,0);s.field3ca8=2;}
    // Native EDI is both button index and the case2 two-reference scan index.
    for(let i=0;i<4;i++)if(s[state(i)]===2){
     s[state(i)]=0;
     if(i<2){
      const target=(i?s.field3cf4:s.field3ce4).fieldc;
      if(!nil(target)){if(world.showNativeAdoptionOccupiedDialog401b40!==undefined)call('showNativeAdoptionOccupiedDialog401b40',0x13,0x1586,0x1589,app(),0x167,0,0,0,0);else deferred(createNativeWarningMessage(world).warning(0x13,0x1586,0x1589,heap.bytes(app(),0x167,1),0,0,0,0));}
      else if(world.requestNativeAdoptionPet4dddc0===undefined)createNativeAdoptionPetMenu(world).request(actor,i);else call('requestNativeAdoptionPet4dddc0',actor,i);
      virtual(actor,s.field0,0x2a4,stack.record(0x1c,20),0,0,100,0,0);
     }else if(i===2){
      for(i=0;i<2;i++){const target=(i?s.field3cf4:s.field3ce4).fieldc;if(!nil(target)&&!target.execution.flag3e0c)break;}
      if(i===2){virtual(actor,s.field0,0x2a4,stack.record(0x30,20),0,0,100,0,0);if(world.showNativeAdoptionEmptyDialog401220!==undefined)call('showNativeAdoptionEmptyDialog401220',0x14,0x1587,0x1589,0x84a50000,1);else deferred(createNativeAdoptionDialogs(world).message(0x14,0x1587,0x1589,0x84a50000,1));}
      else{const notice=stack.record(8,20);notice.field0=4;if(world.queueNativeAreaNotice===undefined)createNativeApplicationNotice(world).queue(world.global6587e0,heap.bytes(raw,8,20));else call('queueNativeAreaNotice',world.global6587e0,notice);}
     }else{
      const second=s.field3c94,first=s.field3c98;const anchor=wideRoomProjectPoint(wideRoomActorProjection(world,actor),first,second);call('switchNativeAdoptionScene4cec20',world.global66a810,Math.round(anchor.x),Math.round(anchor.y));
      virtual(actor,s.field0,0x2a4,stack.record(0x44,20),0,0,100,0,0);
     }
    }
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function runUpdate(actor){
  const s=actor.execution;
  if(world.runNativeAdoptionBaseUpdate===undefined)createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();else call('runNativeAdoptionBaseUpdate',actor,updateScenePhase);
  const door=s.field3d1c,host=door.execution.field3430,table=host.field0;
  call('dispatchWorldSpriteUpdate',door,host,8,table);
  virtual(actor,s.field0,0x1ac,0);
 }
 function invoke(actor,table,slot){
  if(table!==NATIVE_ADOPTION_SPRITE_TABLES.update)fail('canonical Sprite_Adpt captured Host');
  if(slot===0)return runInput(actor);
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase();
  if(slot===8)return runUpdate(actor);
  fail('Host phase0/4/8');
 }
 return{invoke,runInput,runUpdate,virtual};
}
