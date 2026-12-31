import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeCasePetAdmission} from './native-case-pet-admission.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {setNativeAlpoHolder,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoUpdatePhases,nativePointerOverPet} from './native-alpo-update-phases.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCaseSize} from './native-case-size.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeDoorUpdate} from './native-door-update.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeCaseGeometry,NATIVE_CASE_TOY_PREDICATE} from './native-case-geometry.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeWarningMessage} from './native-warning-message.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
// Case Host history4e4e80..4e4fc2 and run4e2020..4e2083.
// Input4e17a0 includes native inventory/button interaction. Reached platform
// dialogs, download casts and manager command consumers remain explicit.
// Inside DoWM_TIMER 401b40 only stores the occupied-slot message and queues shell request 7.
const deferred=task=>{const step=task.next();if(!step.done)throw Error('Native Case phases require the DoWM_TIMER deferral of the occupied-slot message.');return step.value;};
export function createNativeCasePhases(world,updateScenePhase){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Case phases require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Case phases require synchronous ${name}.`);return r;};
 const use=(name,body,...args)=>world[name]===undefined?body(...args):call(name,...args);
 const notify=(...args)=>world.notifyNativeCasePickup4cefd0===undefined?createNativeAlpoDestruction(world).notify(...args):call('notifyNativeCasePickup4cefd0',...args);
 function root(actor,table,slot,...args){
  if(world.invokeNativeCasePhaseVirtual!==undefined)return call('invokeNativeCasePhaseVirtual',actor,table,slot,...args);
  if(slot===0x13c&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return actor.execution.flag3e0c;
  //State13/State26/Case::Used push the toy they hold; every Family Room, starter, ball and Enchanted/Haunted Box root keeps SetVelocity4a89e0.
  if(slot===0x298&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativeEnchantedBoxTable(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(slot===0x1bc||slot===0x1a4)return createNativeAlpoDropTargets(world,inventoryVirtual).invoke(actor,table,slot,...args);
  if(table===NATIVE_CASE_TABLES.root){
   const s=actor.execution;
   if(slot===0x20)return 0; // IsToy4b2670: Case is not a Tree decoration.
   if(slot===0x280||slot===0x288){const b=nativeRuntimeMemoryFor(actor).bytes(actor);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return;} // SetSpeed420b60 / SetDirection420b80.
   if(slot===0x2c0)return createNativeAlpoPhysics(world).run(actor,...args); // DoPhysics4a9ac0, including Tree rejection.
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),nativeRuntimeMemoryFor(actor).owner(actor)).record(0x140,16);
   if(slot===0x34)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x194){if(world.nativeCaseOptions&&!nativePointerOverPet(world))world.nativeCaseOptions.open();return;} // Port addition: the original right press (405ce0) does nothing.
   // Case overrides the Alpo pickup/release bodies: notify pets without playing an event sound.
   // 4e2090 captures the current holder; 4e20b0 uses the previous holder and x87 unordered-or-below 30.
   if(slot===0x198)return notify(2,actor,s.field3c38,0);
   if(slot===0x19c){const bytes=nativeRuntimeMemoryFor(actor).bytes(actor),speed=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getFloat64(0x3bd0,true);return notify(speed<30||Number.isNaN(speed)?3:5,actor,s.field3c48,0);}
   if(slot===0x180)return s.field366c;
   if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0]|0,4)).toString(16)];
   if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
   if(slot===0x298)return velocity(actor,...args);
   if(slot===0x2d8)return createNativeCasePetPopup(world).show(actor,...args);
   if(slot===0x2dc)return createNativeCasePetAdmission(world).admit(actor,...args);
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
   if(slot===0x2a8)return createNativeAlpoEventSound(world,root).handle(actor,...args);
   if(slot===0x274)return used(actor);
   if(slot===0x21c)return s.field3c38;
   if(slot===0x228){const r=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),nativeRuntimeMemoryFor(actor).owner(actor)).record(0x3bb0,16);return r.field0||r.field8||r.field4||r.fieldc?r:root(actor,s.field0,0x28);}
   if(slot===0x1d0)return root(actor,s.field0,0x21c)!==null&&s.field3c48===null?1:0;
   if(slot===0x1d4)return root(actor,s.field0,0x21c)===null&&s.field3c48!==null?1:0;
   if(slot===0x1ac)return createNativeCaseGeometry(world).update(actor,...args);
   if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
   if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  }
  if(world.invokeUnknownNativeCasePhaseVirtual===undefined)throw Error(`Native Case phases require invokeUnknownNativeCasePhaseVirtual for +${(slot>>>0).toString(16)} on table ${table?.module?`${table.module.container} rva ${(table.rva>>>0).toString(16)}`:`EXE ${((table?.address??0)>>>0).toString(16)}`}.`);
  return call('invokeUnknownNativeCasePhaseVirtual',actor,table,slot,...args);
 }

 // Inventory selection4e19ff/4e1a15 __RTDynamicCast: every built toy class
 // (Sprite_Ball/Chew/Toss/Bowl/TBox/Trea/Cloc/Pill/Post/Brus, ToySprite3D
 // Milk/Bone/Stic/Tugs and the module Sprite_Ball_* leaves) derives from
 // ToySprite and XDownload; only the seed boxes' Sprite_Seed (selector 1) is a Sprite_Seed.
 const builtToy=table=>isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||nativeFamilyRoomToyKind(table)||isNativeEnchantedBoxTable(table); //both boxes' XDownload is their ToySprite (native-enchanted-box-factory.js castDownload)
 function castInventory(value,from,to){
  if(world.castNativeCaseInventoryDownload!==undefined)return call('castNativeCaseInventoryDownload',value,from,to);
  if(value===null||value===0)return null;
  if(builtToy(value.execution?.field0)){if(from==='XDownload'&&to==='ToySprite')return value;if(from==='ToySprite'&&to==='Sprite_Seed')return nativeFamilyRoomToyKind(value.execution.field0)==='seed'?value:null;}
  return call('castNativeCaseInventoryDownload',value,from,to);
 }
 // 4e1a5b..4e1a8d reach the selected toy's +2d8 (InitToy4eb890), +220 and
 // module +2a8; the Case's own +4c stays on the Case table.
 function inventoryVirtual(actor,table,slot,...args){
  if(world.invokeNativeCasePhaseVirtual!==undefined)return root(actor,table,slot,...args);
  if(nativeStarterToyKind(table)||nativeAdoptionBallKind(table))return createNativeToySpawn(world,nativeRuntimeMemoryFor(actor)).toyVirtual(actor,table,slot,...args);
  if(isNativePictureFrameTable(table))return slot===0x2d8?createNativeAdoptionStarterToyInitialization(world).initialize(actor,...args):createNativeFamilyRoomToyPhases(world,updateScenePhase).virtual(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table))return slot===0x2d8?createNativeFamilyRoomToyInitialization(world).invoke(actor,table,slot,...args):createNativeFamilyRoomToyPhases(world,updateScenePhase).virtual(actor,table,slot,...args);
  //Enchanted and Haunted Box: InitToy 4eb890 (+2d8), SetHolder 4a86e0 (+220) and PlayFoleySound 4a8ce0 (+2a8).
  if(isNativeEnchantedBoxTable(table))return slot===0x2d8?createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args):createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  return root(actor,table,slot,...args);
 }
 function velocity(actor,out,x,y){return setNativeAlpoVelocity(actor,out,x,y);}
 // Case::Used4e2de0..4e2f6b. The sound, predicate and velocity output reuse
 // the same automatic bytes; selected toy movement precedes both impulses.
 function used(actor){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(32)),v=createNativeHeapRecordViews(heap,raw),pv=createNativeHeapRecordViews(heap,raw),s=actor.execution,heads=createNativeWorldFrameOutput(world);
  v.pointers.add(0);for(const n of[12,16,20])pv.pointers.add(n);
  const vector=v.record(0,12),predicate=pv.record(12,16),out=v.record(12,20),nil=x=>x===null||x===0;let stage=-1;
  const free=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;const allocation=call('allocateNativePetConstruction',1);
   if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case use allocation failed'),{nativeCode:error.code});}
   heap.bytes(allocation).fill(0);vector.field0=allocation;stage=0;
   const rng=world.nextRandom;if(typeof rng!=='function')throw Error('Native Case use requires nextRandom.');
   const random=()=>{const n=rng.call(world);if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Case use requires CRT rand.');return n>>2;};
   const table=s.field0;root(actor,table,0x2a4,out,random()%7+5,0,100,0,0);
   if(s.field3c60===1&&random()%10===0){
    heads.constructPredicate(predicate,0);predicate.field0=NATIVE_CASE_TOY_PREDICATE;predicate.fieldc=0;stage=1;
    const count=createNativeCaseGeometry(world).enumerateToys(s.field3430,vector,predicate,0);stage=0;heads.destroyPredicate(predicate);
    if(count!==0){
     const divisor=vector.field4;if(divisor===0)throw Error('Native Case use IDIV by zero.');const index=random()%divisor,target=heap.readPointer(vector.field0,index*4);
     use('moveNativeCaseUsedToy4cdec0',(manager,toy,index)=>createNativeSceneMembership(world).addToCurrent(manager,toy,index),world.global66a810,target,-1);
     const x=random(),y=random();root(target,target.execution.field0,0x298,v.record(12,16),x%11-5,y%11-5);
    }
   }
   const x=random(),y=random();root(actor,s.field0,0x298,v.record(12,16),x%3-1,y%3-1);
   stage=-1;free();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)heads.destroyPredicate(predicate);if(stage>=0)free();heap.releaseStackStorage(raw);}throw error;}
 }
 function input(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCaseInputStackBytes',208);
  if(!(bytes instanceof Uint8Array)||bytes.length!==208)throw Error('Native Case phases require 208-byte input scratch.');
  const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw),data=new DataView(heap.bytes(heap.owner(actor)).buffer,heap.bytes(heap.owner(actor)).byteOffset),k=o=>'field'+o.toString(16),read=o=>data.getInt32(o,true),write=(o,n)=>data.setInt32(o,n,true),byte=o=>data.getUint8(o),put=(o,n)=>data.setUint8(o,n),rect=o=>createNativeHeapRecordViews(heap,heap.owner(actor)).record(o,16),shell=()=>call('getShlGlobals'),live=(slot,...args)=>root(actor,s.field0,slot,...args);
  const inside=(x,y,r)=>x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;
  const dirty=i=>live(0x48,rect(0x3c74+i*16),1),links=createNativeReferenceLink(world);let retained=null;
  const slots=world.nativeCaseSlots,redraw=()=>live(0x4c,1); //port addition: PETZ_MAX_PETS slot list and arrows (native-case-slots.js)
  const sound=(owner,table,offset,id=0)=>root(owner,table,0x2a4,v.record(offset-16,20),id,0,100,0,0);
  const notice=(offset,code,parameter)=>{const r=v.record(offset-16,20);r.field0=code;if(parameter!==undefined)r.field8=parameter;use('queueNativeCaseNotice406280',(owner,row)=>createNativeApplicationNotice(world).queue(owner,row),world.global6587e0,r);};
  try{
   if(s.field3430.field10c===0){const door=s.field3dc4;if(door!==null&&s.field3c60!==2)use('invokeNativeCaseDoorHostPhase',(a,t,slot)=>createNativeDoorUpdate(world,updateScenePhase).invoke(a,t,slot),door,door.execution.field3430.field0,0);}
   use('runNativeCaseBaseInput',a=>createNativeAlpoUpdatePhases(a,world,updateScenePhase,root).runInputPhase(),actor);
   world.nativeCaseOptions?.input(redraw);
   if(world.nativeCaseSearch)world.nativeCaseSearch.input(actor,live); //port addition: Case name search (browser-case-search.js)
   world.nativeCaseMenuToggle?.input();
   if(world.nativeCameraOptions)world.nativeCameraOptions.input(actor); //port addition: the camera button's zone (browser-camera-options.js)
   if(world.nativeMouseWheelDelta)wheel(actor);
   const capturedBlock=world.global66a094;if(capturedBlock===undefined)throw Error('Native Case phases require global66a094.');const blocked=capturedBlock!==null&&capturedBlock!==0;
   const other=blocked?null:world.global66a0a4;
   if(blocked||(other!==null&&other!==0&&other!==actor)){
    for(let i=0;i<10;i++)if(read(0x3d14+i*4)===1){write(0x3d14+i*4,0);if(byte(0x3d64+i))put(0x3d64+i,0);else write(0x3d3c+i*4,(read(0x3d3c+i*4)-1)|0);dirty(i);}
    if(slots)slots.input(actor,0,0,false,false,true,redraw);
    heap.releaseStackStorage(raw);return;
   }
   const mouse=shell(),x=mouse.field2f8,y=mouse.field2fc,inAdoption=isNativeAdoptionAreaTable(world.global66a820?.field0);
   if(slots){
    if(inAdoption)slots.input(actor,0,0,false,false,true,redraw);
    else if(slots.input(actor,x,y,shell().flag2da&&!shell().flag2db,!shell().flag2da&&shell().flag2db,false,redraw)){s.flag43a8=1;sound(actor,s.field0,0x7c);}
   }
   if(shell().flag2da&&!shell().flag2db){
    for(let i=0;i<10;i++){
     if(inAdoption&&(i===0||i===1))continue;
     if(byte(0x3e30+i)&&inside(x,y,rect(0x3c74+i*16))){shell().field514=10;write(0x3d14+i*4,(read(0x3d14+i*4)+1)|0);write(0x3d3c+i*4,(read(0x3d3c+i*4)+1)|0);dirty(i);}
     else if(read(0x3d14+i*4)===1){write(0x3d14+i*4,0);if(byte(0x3d64+i))put(0x3d64+i,0);else{write(0x3d3c+i*4,(read(0x3d3c+i*4)-1)|0);dirty(i);}}
    }
    if(s.field3c60===1&&inside(x,y,rect(0x3de8)))selectInventory(actor,x,y,inventoryVirtual,raw);
   }
   if(shell().flag2da&&read(0x3d30)!==0){const r=rect(0x3ce4),left=(r.field0-60)|0,top=(r.field4-60)|0,right=(r.field8+60)|0,bottom=(r.fieldc+60)|0;if(x>=left&&x<right&&y>=top&&y<bottom)use('scrollNativeCaseInventory4e4880',scroll,actor);}
   if(!shell().flag2da&&shell().flag2db)for(let i=0;i<10;i++)if(read(0x3d14+i*4)===1){write(0x3d14+i*4,inside(x,y,rect(0x3c74+i*16))?2:0);if(byte(0x3d64+i))put(0x3d64+i,0);else{write(0x3d3c+i*4,(read(0x3d3c+i*4)-1)|0);dirty(i);}}
   for(let i=0;i<10;i++)if(read(0x3d14+i*4)===1){if(inside(x,y,rect(0x3c74+i*16))){if(byte(0x3d64+i)){put(0x3d64+i,0);write(0x3d3c+i*4,(read(0x3d3c+i*4)+1)|0);dirty(i);}}else if(!byte(0x3d64+i)){put(0x3d64+i,1);write(0x3d3c+i*4,(read(0x3d3c+i*4)-1)|0);dirty(i);}}
   for(let i=0;i<10;i++)if(read(0x3d14+i*4)===2){
    write(0x3d14+i*4,0);
    if(i===0||i===1){
     const scene=world.global66a820;
     if(isNativeAdoptionAreaTable(scene?.field0))continue;
     // Port addition: the Nursery's Case buttons open Pick A Pet as in every room, and the list there holds the
     // pets that keep a litter (native-case-pet-popup.js). The original answers with string 0x20b9 instead, "Only one
     // mother and her babies allowed in the Nursery at a time" (4e17a0 cases 0 and 1: _stricmp with "Nursery").
     const restrictions=scene.field9d4;if(restrictions!==null&&restrictions.flag14)continue;
     const slot=slots?slots.visible(s,i):i; //the logical slot this button shows
     if(world.global66aa04!==0){if((slots?slots.ref(s,slot):s[i===0?'field3d98':'field3da8']).fieldc!==null)deferred(createNativeWarningMessage(world).warning(0x13,0x1586,0x1589,heap.bytes(call('getNativeApplicationGlobals'),0x167,1),0,0,0,0));else{live(0x2d8,slot);dirty(i);}}
     else use('setNativeCaseArea4ceb10',(manager,name)=>createNativeOberonInitialization(world).request(manager,name),world.global66a810,Uint8Array.from([...'Adoption Center'].map(c=>c.charCodeAt(0)).concat(0))); //0x63ac10
     sound(actor,s.field0,0x7c);
    }else if(i===2)notice(0x68,5);
    else if(i===3||i===4){const offset=i===3?0x3ca8:0x3cb8,second=read(offset),first=read(offset+4);call('switchNativeCaseScene4cec20',world.global66a810,first,second);sound(actor,s.field0,i===3?0xb8:0xcc);}
    else if(i===5){
     createNativeCaseSize(world).size(actor,s.field3c60===0?1:0);
     const random=call('nextRandom')>>2;
     for(let o=12;o<28;o+=4)v.pointers.add(o);
     retained=createNativePetStartupWorldReferences(world).caseReference(v.record(12,16));
     const size=s.field3c60,owner=retained.fieldc,table=owner.execution.field0;
     sound(owner,table,0x90,((size===1?1:3)+(random%2))|0);
     links.destroy(retained,0);retained=null;
    }else if(i===6){createNativeCaseSize(world).size(actor,s.field3c60===0||s.field3c60===1?2:0);sound(actor,s.field0,0xa4);}
    else if(i===8||i===9){const index=slots?slots.index(s,slots.visible(s,i-8)):s[i===8?'field3db8':'field3dbc'];if(index!==-1)notice(i===8?0x54:0x2c,14,index);}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}
 }
 // Port addition: Petz 5 has no wheel input. Over the open
 // inventory (its cells +3de8, or the knob's row of the slider track), each
 // 120-unit WM_MOUSEWHEEL notch moves the scroll row +3de4 one step within the
 // rows a slider drag reaches: 4e4880 runs at the middle of the track span that
 // drag maps to that row, so the knob, row and redraw are the drag's own.
 // Partial notches carry over while the pointer stays there (+Kept); a delta the
 // Case does not take stays for the Salon's clothes closet (native-clothes-closet.js
 // wheel) and is dropped at the end of the update (native-world-update.js).
 function wheel(actor){
  const s=actor.execution,pending=world.nativeMouseWheelDelta|0,mouse=call('getShlGlobals'),x=mouse.field2f8,y=mouse.field2fc;
  if(s.field3c60!==1)return;
  const frames=createNativeFilmstripFrames(world),named=frames.namedRectangle(s.field3c24,{},'ToyzA'),frameLeft=frames.rectangle(s.field3c24,{},s.field3c24.field112).field0,delta=(root(actor,s.field0,0x28).field0-frameLeft)|0,start=(delta+named.field0+8)|0,end=(delta+named.field8-12)|0;
  const at=o=>createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),nativeRuntimeMemoryFor(actor).owner(actor)).record(o,16),grid=at(0x3de8),knob=at(0x3ce4);
  if(!(x>=grid.field0&&x<grid.field8&&y>=grid.field4&&y<grid.fieldc)&&!(x>start&&x<end&&y>=knob.field4&&y<knob.fieldc))return;
  const notches=Math.trunc(pending/120);world.nativeMouseWheelDelta=pending-notches*120;if(world.nativeMouseWheelDelta)world.nativeMouseWheelKept=true;
  const view=world.nativeCaseSearch?world.nativeCaseSearch.view(actor):null,n=view?view.range:s.field3e40,length=(end-start)|0;if(notches===0||length<2)return;
  const rowAt=px=>Math.trunc(Math.imul((px-start)|0,n)/length)|0,row=view?view.row:s.field3de4,first=rowAt(start+1),last=rowAt(end-1),target=Math.max(first,Math.min(last,(row-notches)|0));
  if(target===row||(target>row)!==(notches<0))return;
  let lo=start+1,hi=end-1;
  if(target>row){while(rowAt(lo)<target)lo++;hi=lo;while(hi+1<end&&rowAt(hi+1)===rowAt(lo))hi++;}
  else{while(rowAt(hi)>target)hi--;lo=hi;while(lo-1>start&&rowAt(lo-1)===rowAt(hi))lo--;}
  scroll(actor,(lo+hi)>>1);
 }
 function scroll(actor,wheelX){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),scratch=call('getNativeCaseScrollStackBytes',56);
  if(!(scratch instanceof Uint8Array)||scratch.length!==56)throw Error('Native Case phases require 56-byte scroll stack.');
  const raw=heap.registerStackStorage(scratch),views=createNativeHeapRecordViews(heap,raw),frames=createNativeFilmstripFrames(world),named=views.record(40,16),frame=views.record(24,16),mouse=call('getShlGlobals'),x=wheelX??mouse.field2f8,y=mouse.field2fc;
  // Port addition: with Case search text the slider sets the filtered row and knob (browser-case-search.js).
  const view=world.nativeCaseSearch?world.nativeCaseSearch.view(actor):null;
  try{
   frames.namedRectangle(s.field3c24,named,'ToyzA');let strip=s.field3c24;let r=frames.rectangle(strip,frame,strip.field112),frameLeft=r.field0;
   r=root(actor,s.field0,0x28);const delta=(r.field0-frameLeft)|0,start=(delta+named.field0+8)|0,end=(delta+named.field8-12)|0;
   if(x>start&&x<end){
    const rect=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3ce4,16),half=value=>Math.trunc(value/2)|0;
    const originalY=half((rect.fieldc+rect.field4)|0),middleX=half((rect.field8+rect.field0)|0),middleY=half((rect.fieldc+rect.field4)|0),dx=(x-middleX)|0,dy=(originalY-middleY)|0;
    rect.field0=(rect.field0+dx)|0;rect.field4=(rect.field4+dy)|0;rect.field8=(rect.field8+dx)|0;rect.fieldc=(rect.fieldc+dy)|0;
    frame.field0=(rect.field0+80)|0;frame.field8=(rect.field8-80)|0;frame.field4=(rect.field4+20)|0;frame.fieldc=(rect.fieldc-20)|0;
    root(actor,s.field0,0x48,frame,1);
    const dividend=Math.imul((x-start)|0,view?view.range:s.field3e40),divisor=(end-start)|0;if(divisor===0||(dividend===-2147483648&&divisor===-1))throw Error('Native Case scroll IDIV fault.');
    // Native captures the Filmstrip before publishing the selected row.
    strip=s.field3c24;if(view)view.row=Math.trunc(dividend/divisor)|0;else s.field3de4=Math.trunc(dividend/divisor)|0;
    r=frames.rectangle(strip,views.record(8,16),strip.field112);frameLeft=r.field0;r=root(actor,s.field0,0x28);
    const left=r.field0,table=s.field0;if(view)view.knob=(x-((left-frameLeft)|0))|0;else s.field3e44=(x-((left-frameLeft)|0))|0;root(actor,table,0x4c,1);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function selectInventory(actor,x,y,dispatch,_raw){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),view=world.nativeCaseSearch?world.nativeCaseSearch.view(actor):null;let selected=null,index=0; //port addition: Case search's filtered rows (browser-case-search.js)
  for(;index<s.field3e10;index++){
   const bounds=heap.bytes(s.field3e0c,index*16,16),d=new DataView(bounds.buffer,bounds.byteOffset,16);
   if(x<d.getInt32(0,true)||x>=d.getInt32(8,true)||y<d.getInt32(4,true)||y>=d.getInt32(12,true))continue;
   const timers=heap.bytes(s.field3e24),td=new DataView(timers.buffer,timers.byteOffset,timers.byteLength);if(td.getInt32(index*4,true)!==0)continue;
   const rowIndex=(Math.imul(s.field3dfc,view?view.row:s.field3de4)+index)|0;if(rowIndex<0||rowIndex>=(view?view.count:s.field3dcc))continue;
   const info=nativeLoadInfoRows(s.field3dc8)[view?view.rows[rowIndex]:rowIndex],selector=info.field308,path=info.field202;
   const download=use('loadNativeCaseInventoryDownload',(type,p,id)=>createNativeDownloadLoading(world,heap).load(type,p,id),2,path,selector);
   selected=castInventory(download,'XDownload','ToySprite');
   const wearable=castInventory(selected,'ToySprite','Sprite_Seed');if(wearable!==null)wearable.execution.flag3c68=0;
   if(selected!==null)break;
  }
  if(selected===null)return;
  let table=selected.execution.field0;dispatch(selected,table,0x2d8,1,0);
  const banner=selected.execution.field3650,destination=world.global647d28;
  if(destination===undefined)throw Error('Native Case phases require global647d28 banner storage.');
  const from=heap.bytes(banner,0,576),to=heap.bytes(destination,0,576);for(let i=0;i<576;i+=4)to.set(from.subarray(i,i+4),i);
  table=selected.execution.field0;const cursor=call('getCursorSprite');dispatch(selected,table,0x220,cursor,0);
  dispatch(selected,selected.execution.field0,0x2a8,0,-1);
  createNativeSceneMembership(world).moveToArea(world.global66a810,selected,s.field3430,index);
  createNativeSceneMembership(world).addToCurrent(world.global66a810,selected,-1);
  call('getShlGlobals').field514=10;
  const bytes=heap.bytes(s.field3e24),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);data.setInt32(index*4,14,true);
  dispatch(actor,s.field0,0x4c,1);
 }
 function run(actor){
  const s=actor.execution;
  use('runNativeCaseBaseUpdate',a=>createNativePetUpdate(a,world,updateScenePhase).runAlpoUpdate(),actor);
  const door=s.field3dc4;
  if(door!==null&&s.field3c60!==2)use('invokeNativeCaseDoorHostPhase',(a,t,slot)=>createNativeDoorUpdate(world,updateScenePhase).invoke(a,t,slot),door,door.execution.field3430.field0,8);
  if(s.field3d98.fieldc===null)s.field3db8=-1;
  if(s.field3da8.fieldc===null)s.field3dbc=-1;
  if(world.nativeCaseSlots&&world.nativeCaseSlots.run(actor)){s.flag43a8=1;root(actor,s.field0,0x4c,1);} //port addition: PETZ_MAX_PETS slot list (native-case-slots.js)
  return root(actor,s.field0,0x1ac,0);
 }
 function history(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),scratch=call('getNativeCaseHistoryStackBytes',28);
  if(!(scratch instanceof Uint8Array)||scratch.length!==28)throw Error('Native Case phases require 28-byte history stack.');
  const raw=heap.registerStackStorage(scratch),out=createNativeHeapRecordViews(heap,raw).record(8,20);
  try{
  use('runNativeCaseBaseHistory',a=>createNativePetUpdatePhases(a,world,updateScenePhase).runHistoryPhase(),actor);
  let pet=s.field3d98.fieldc;
  if(pet!==null)s.flag3d6e=root(pet,pet.execution.field0,0x13c)&255;
  pet=s.field3da8.fieldc;
  if(pet!==null)s.flag3d6f=root(pet,pet.execution.field0,0x13c)&255;
  if(world.nativeCaseSlots)world.nativeCaseSlots.history(actor,p=>root(p,p.execution.field0,0x13c)); //port addition: the extra slot pets (native-case-slots.js)
  if(s.flag3de0!==0){
   s.flag3de0=0;
   const count=s.field3e28,backing=s.field3e24;
   heap.bytes(backing,0,count*4).fill(0);
   const unusedCount=s.field3dcc,unusedBacking=s.field3dc8; //519180 RET8 argument loads
   s.field3dcc=0;
   const stripCount=s.field3dd8,strips=s.field3dd4;
   for(let i=0;i<(stripCount>>>0);i++){
    const strip=heap.readPointer(strips,i*4);
    if(strip!==null){const table=strip.field0;use('destroyNativeCaseHistoryFilmstrip',(r,t)=>createNativeTextureBitmap(world).destroy(r,1),strip,table,1);heap.writePointer(strips,i*4,null);}
   }
   s.field3dd8=0;
   use('reloadNativeCaseHistoryOptions',a=>createNativeCaseOptions(world).load(a),actor);
   // A catalog refresh can replace rows without changing the vector size or address.
   world.nativeCaseSearch?.invalidate?.();
   root(actor,s.field0,0x4c,1);
  }
  for(let i=0;i<s.field3e28;i++){
   let storage=s.field3e24,bytes=heap.bytes(storage),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   if(view.getInt32(i*4,true)===1){root(actor,s.field0,0x2a4,out,0,0,100,0,0);root(actor,s.field0,0x4c,1);}
   storage=s.field3e24;bytes=heap.bytes(storage);view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
   const next=(view.getInt32(i*4,true)-1)|0;view.setInt32(i*4,next<0?0:next,true);
  }
  root(actor,s.field0,0x4c,1);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invokeHost(actor,table,slot,...args){
  if(table===NATIVE_CASE_TABLES.host){if(slot===0)return input(actor);if(slot===4)return history(actor);if(slot===8)return run(actor);}
  return call('invokeUnknownNativeCaseHostPhase',actor,table,slot,...args);
 }
 return{invokeHost,input,history,run,root,scroll,wheel,velocity,used,castInventory,inventoryVirtual};
}
