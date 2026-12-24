import {refreshWallDecorations} from './native-wall-decorations.js';
import {createNativeMiniGameController} from './native-mini-game-controller.js';
import {invokeNativeDesktopArea} from './native-desktop-area.js';
import {invokeNativeScreenSaverArea} from './native-screen-saver-area.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {createNativeEditorBackdrop} from './native-editor-backdrop.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeLegacySnowGlobe,nativeLegacySnowGlobeView} from './native-legacy-snow-globe.js';
import {createNativeKitchenProp} from './native-kitchen-props.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {retireNativeAreaBackdrops} from './native-area-backdrop-ownership.js';
import {createNativeAdoptionAreaLifecycle} from './native-adoption-area-lifecycle.js';
import {createNativeMouseAreaExit} from './native-mouse-area-exit.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeAreaCaseMovement} from './native-area-case-movement.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeEditorAreaLifecycle} from './native-editor-area-lifecycle.js';
import {createNativeAreaSavedPets} from './native-area-saved-pets.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeAreaWeather} from './native-area-weather.js';
import {createNativeWorldBackdrop} from './native-world-backdrop.js';
import {createNativeAreaAnimation} from './native-area-animation.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeAreaInitialization} from './native-area-initialization.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeWorldSceneOrder} from './native-world-scene-order.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {invokeNativePlaypenArea} from './native-playpen-area.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';

// Area RealGoTo4aefd0..4af3aa and RealExit4af3c0..4af5ec.
// External window operations and unrecovered derived virtuals are explicit.
// Allocation constructors own cleanup only while constructing; later failures
// retain published owners. Exit owns its temporary vector across native EH.
export function createNativeAreaActivation(world){
 const fail=n=>{throw new Error(`Native Area activation requires ${n}.`);};
 const defaults={...createNativeAreaCaseMovement(world).hostServices,...createNativeWorldBackdrop(world).hostServices,...createNativeAreaAnimation(world).hostServices,...createNativeAreaWeather(world).hostServices};
 const call=(n,...args)=>{if(world[n]===undefined&&defaults[n])return defaults[n](...args);if(typeof world[n]!=='function')fail(n);const value=world[n].call(world,...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode);
 //66a0c8 is also exposed as the shared20-byte RECT/options view by
 //DownloadArea initialization. Read its scalar aliases from the same bytes.
 function windowGlobal(address,width=4){const base=world.global66a0c8,h=nativeRuntimeMemoryFor(base);if(h){const b=h.bytes(base,address-0x66a0c8,width),d=new DataView(b.buffer,b.byteOffset,width);return width===2?d.getUint16(0,true):d.getInt32(0,true);}const name=`global${address.toString(16)}`,value=world[name];if(!Number.isInteger(value))fail(name);return value;}
 const shell=()=>call('getShlGlobals'),application=()=>call('getNativeApplicationGlobals');
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Area storage');
 const byte=(p,o,value)=>{const h=heap(p),b=h.bytes(p,o,1);if(value===undefined)return b[0];b[0]=value;};
 const record=(p,n,pointers=[])=>{const h=heap(p),owner=h.owner(p),offset=h.bytes(p).byteOffset-owner.byteOffset,v=createNativeHeapRecordViews(h,owner);for(const o of pointers)v.pointers.add(offset+o);return v.record(offset,n);};
 const release=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function allocate(size){const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(nil(p)){const error=call('getRawMemoryErrorState');error.parameter=String(size|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('PetzAlloc failed.'),{nativeCode:error.code,parameter:error.parameter});}heap(p).bytes(p).fill(0);return p;}
 function construct(size,body){const p=allocate(size);try{return body(p);}catch(e){if(native(e))release(p);throw e;}}
 function invoke(receiver,slot,...args){const table=receiver.field0;
  if(table===NATIVE_SPECIAL_AREA_TABLES.screenSaver)return invokeNativeScreenSaverArea(world,receiver,slot,...args);
  if(table===NATIVE_SPECIAL_AREA_TABLES.transitory&&world.desktopSceneAvailable)return invokeNativeDesktopArea(world,receiver,slot,...args);
  if(isNativePlaypenAreaTable(table))return invokeNativePlaypenArea(world,receiver,slot,...args);
  const pet=isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),toy=isNativeEnchantedBoxTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table);
  const mouse=table===NATIVE_MOUSE_SPRITE_TABLES.root;
  if(mouse&&slot===0x468&&world.invokeNativeAreaActivationVirtual===undefined){const h=heap(receiver);return createNativeMouseAreaExit(world).exit(createNativeActorStorage(h,h.owner(receiver),'alpo'));}
  const actor=table===NATIVE_CURSOR_TABLES.root||mouse||table===NATIVE_CASE_TABLES.root||table===NATIVE_BANNER_SPRITE_TABLES.root||pet||toy||isNativeLairTable(table)||nativeFamilyRoomBackgroundKind(table)||isNativeAdoptionSpriteTable(table)||table===NATIVE_DOOR_TABLES.root||nativeAdoptionBackgroundKind(table)||table?.address===0x5bbe20||isNativeUtilitySpriteSubclass(table)||isNativeFootprintTable(table)||['circusprop','circusart','circuspump','circuswagon','snowground','snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew','salonclosetcase','hmghost','legacysnowflake','scarabsmoke','feederbird'].includes(nativeKitchenPropKind(table))||table===NATIVE_HART_TABLES.root; //the Bird Feeder's birds (Bird Feeder.toy 3520) stay in the room while it hangs (+1b0 4098f0, +10/+1c/+20 4b2670); a natural mating's Hart (5bb3d8) is still in the room when a due litter takes its mother to the Nursery (+1b0 4098f0, +10/+1c/+20 4b2670, +18c 4206c0); //Scarab Crunch catch smokes outlive their Scarab (587600) and stay in Arabia (+1b0 4098f0, +10/+1c/+20 4b2670); //the Haunted Box's Sprite_Ghost stays in its scene (+1b0 4098f0); footprints; the Salon's closet (AlpoSprite bodies) share 4098f0/4b2670/4206c0
  if(actor){
   if(slot===0x1b0&&nativeFamilyRoomToyKind(table)==='musicbox'){const h=heap(receiver),actor=createNativeActorStorage(h,h.owner(receiver),'alpo');return createNativeMusicBox(world,createNativeToyUpdateVirtuals(world)).invoke(actor,table,slot);} //Music Box 1290 stops its song
   if(slot===0x1b0&&nativeFamilyRoomToyKind(table)==='legacyglobe'){const h=heap(receiver);return createNativeLegacySnowGlobe(world).invoke(nativeLegacySnowGlobeView(h.owner(receiver)),table,slot);} //Snow Globe P4+1b4 1f60 ends weather
   if(slot===0x1b0&&nativeKitchenPropKind(table)==='legacysnowflake'){const h=heap(receiver);return nativeScenePropModule('legacysnowflake').factory(world).invoke(createNativeActorStorage(h,h.owner(receiver),'alpo'),table,slot);} //snowflake P4+1b4 14c0 removes itself via +6c(1)
   if(slot===0x1b0)return; //4098f0 or Enchanted Box1340 bare RET.
   if(slot===0x10)return Number(pet);
   if(slot===0x1c)return Number(mouse);
   if(slot===0x20)return Number(Boolean(toy));
   if(slot===0x18c)return receiver[`field${(0x3ac4+(args[0]|0)*4).toString(16)}`];
  }
  const family=isNativeFamilyRoomAreaTable(table),nursery=isNativeNurseryAreaTable(table);
  const editor=isNativeEditorAreaTable(table);
  if(editor&&slot===0x9c)return world.updateNativeEditorBackdrop1000f300===undefined?createNativeEditorBackdrop(world).update(receiver,0):call('updateNativeEditorBackdrop1000f300',receiver,0); //Editor1000f2f0, not DownloadArea4ada30.
  if(editor&&[0x3c,0x40,0x54,0x5c,0x70,0x74,0x78,0x7c,0x84,0x8c,0x90].includes(slot))return createNativeEditorAreaLifecycle(world).invoke(receiver,table,slot,...args);
  if(isNativeSceneAreaTable(table)&&[0x3c,0x40,0x54,0x70,0x74,0x78,0x7c,0x84,0x8c,0x90].includes(slot))return createNativeSceneAreaVirtuals(world).invoke(receiver,table,slot,...args);
  if(nursery&&[0x3c,0x40,0x54,0x70,0x74,0x78,0x7c,0x80,0x84,0x8c,0x90].includes(slot))return createNativeNurseryLifecycle(world).invoke(receiver,table,slot,...args);
  if(family&&[0x3c,0x40,0x54,0x70,0x74,0x78,0x7c,0x84,0x8c,0x90].includes(slot))return createNativeFamilyRoomLifecycle(world).invoke(receiver,table,slot,...args);
  if(isNativeAdoptionAreaTable(table)&&[0x3c,0x40,0x54,0x70,0x74,0x78,0x7c,0x8c,0x90].includes(slot))return createNativeAdoptionAreaLifecycle(world).invoke(receiver,table,slot,...args);
  const download=editor||family||nursery||isNativeSceneAreaTable(table)||table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table);
  if(download&&slot===0x9c)return loadBitmaps(receiver);
  if(download&&slot===0x58)return placeWindow(receiver,args[0]);
  if(download&&slot===0x108)return showWindow();
  if(download&&slot===0x44)return shell()!==null&&Boolean(shell().flag2c); //4ad470, inherited ENV GetShowWind.
  if((download||table===NATIVE_AREA_TABLES.root)&&slot===0x80)return createNativeAreaSavedPets(world).save(receiver);
  if((download||table===NATIVE_AREA_TABLES.root)&&slot===0x5c)return distribute(receiver);
  if((download||table===NATIVE_AREA_TABLES.root)&&(slot===0x48||slot===0x50))return createNativeAreaInitialization(world).invoke(receiver,table,slot,...args);
  if(table===NATIVE_AREA_TABLES.root){
   if(slot===0x54)return 2;
   if(slot===0x58||slot===0x8c||slot===0x90)return;
   if(slot===0x3c||slot===0x40)return true;
   if(slot===0x44)return shell()!==null&&Boolean(shell().flag2c);
   if(slot===0x50){args[0].field0=560;args[1].field0=440;return;}
  }
  // A scene prop in Area +21c (AsianTemple's Sleeping Monkey) is deleted through slot 0 with 1.
  if(slot===0&&world.invokeNativeAreaActivationVirtual===undefined){const prop=receiver instanceof Uint8Array?heap(receiver).readPointer(receiver,0):receiver.execution?.field0??table;if(nativeKitchenPropKind(prop))return createNativeKitchenProp(world,prop).deleteActor(receiver,...args);}
  if(table===NATIVE_LAIR_TABLES.host&&slot===0x14&&world.invokeNativeAreaActivationVirtual===undefined){const h=heap(receiver),owner=createNativeActorStorage(h,h.owner(receiver),'alpo');if(owner.execution.field3430!==receiver||!isNativeLairTable(owner.execution.field0))fail('owned Lair Host receiver');return createNativeLairPhases(world).invokeHost(owner,table,slot,...args);} //49cdd0 ->4c1c60 ->4cdf00 removes the previous parent.
  if(world.invokeNativeAreaActivationVirtual===undefined)fail(`virtual +${slot.toString(16)} for ${table?.module?.container??'EXE'}:${Number(table?.rva??table?.address).toString(16)}`);
  return call('invokeNativeAreaActivationVirtual',receiver,table,slot,...args);
 }
 function move(actor,area,index){if(world.moveNativeActorToArea!==undefined)return call('moveNativeActorToArea',world.global66a810,actor,area,index);return createNativeSceneMembership(world).moveToArea(world.global66a810,actor,area,index);}
 function backdrop(area){const state=area.field6a4,offset=[0x698,0x69c,0x6a0,0x69c][state];if(offset!==undefined){const h=heap(area),raw=h.bytes(area,offset,4),bits=new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true);if(bits!==0)call('setNativeAreaMediaBackdrop48df40',world.global668e30,h.readPointer(area,offset));}const next=area.field6a4;byte(area,0x220,Number(next===1||next===3));}
 // DownloadArea4b0390 loads night/dusk conditionally and day unconditionally.
 // Publish each owner before its load; only a failing constructor frees it.
 function loadBitmaps(area){
  retireNativeAreaBackdrops(world,area);
  const bitmap=createNativeTextureBitmap(world),h=heap(area);
  function load(offset,path){
   const owner=construct(0x150,p=>world.constructNativeAreaBitmap434980===undefined?bitmap.construct(p,area.fieldaec):call('constructNativeAreaBitmap434980',p,area.fieldaec));
   record(area,h.bytes(area).length,[offset])[`field${offset.toString(16)}`]=owner;
   if(world.loadNativeAreaBitmap4361b0===undefined)bitmap.load(owner,h.bytes(area,path),0,1,1);else call('loadNativeAreaBitmap4361b0',owner,h.bytes(area,path),0,1,1);
   world.rememberRoomBitmap?.(owner,h.bytes(area,path,260),area.field0?.module?.container);
  }
  if(byte(area,0x694))load(0x69c,0x7ae);
  if(byte(area,0x6a9))load(0x6a0,0x8b2);
  load(0x698,0x6aa);call('setNativeAreaMediaBackdrop48df40',world.global668e30,h.readPointer(area,0x698));
 }
 //4b0bb0 deliberately does not check either Win32 getter's return code.
 //Failed calls therefore consume their real unchanged automatic storage.
 function placeWindow(area,visible){
  const h=heap(area),bytes=call('getNativeAreaWindowStackBytes',0x3c);if(!(bytes instanceof Uint8Array)||bytes.length!==0x3c)fail('actual60-byte window-placement automatic storage');
  const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw),rect=v.record(0,16),placement=v.record(16,44);
  try{
   placement.field0=44;call('nativeAreaGetWindowPlacement',shell().field540,placement);
   if(placement.field8!==2){
    call('nativeAreaGetWindowRect',shell().field540,rect);
    const dx=((placement.field8===3?placement.field14:placement.field1c)-rect.field0)|0;
    const dy=((placement.field8===3?placement.field18:placement.field20)-rect.field4)|0;
    const scalar=name=>windowGlobal(Number.parseInt(name.slice(6),16));
    placement.field1c=(scalar('global66a0c8')+dx)|0;const right=(scalar('global66a0d0')+dx)|0,top=(scalar('global66a0cc')+dy)|0;placement.field24=right;const bottom=scalar('global66a0d4');placement.field20=top;placement.field28=(bottom+dy)|0;
    if((Number(visible)&255)===0)placement.field8=0;
    call('nativeAreaSetWindowPlacement',shell().field540,placement);
   }
   h.releaseStackStorage(raw);
  }catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}
 }
 //Area::RealCheckForWindowChanges 4aee50..4aefc1 (372 bytes, SHA256 f2980751...1e20;
 //+6c, from DownloadArea
 //4b0b60 on WM_WINDOWPOSCHANGED for s_AreaLoc 66a0c8). While 66a138 is set it
 //only answers true. Otherwise +10/+11 take showCmd 2/3, and a restored window
 //that was neither before records WINDOWPOS x,y and its +4c-limited cx,cy.
 //The 4098f0 diagnostic it passes these values to is a release no-op.
 function checkWindowChanges(area,location,hwnd,message,_wParam,position){
  if(area!==world.global66a820||hwnd!==shell().field540||message!==0x47)return false;
  if(!Number.isInteger(world.global66a138))fail('global66a138');if(world.global66a138&255||world.sizingWideRoom?.())return true;
  const h=heap(location),raw=h.registerStackStorage(new Uint8Array(0x34)),v=createNativeHeapRecordViews(h,raw),placement=v.record(8,44),loc=h.bytes(location,0,20),l=new DataView(loc.buffer,loc.byteOffset,20);
  try{
   placement.field0=44;call('nativeAreaGetWindowPlacement',hwnd,placement);
   const show=placement.field8,restored=show===1&&loc[0x10]===0&&loc[0x11]===0;
   loc[0x10]=Number(show===2);loc[0x11]=Number(show===3);
   const p=heap(position).bytes(position,0,0x1c),pos=new DataView(p.buffer,p.byteOffset,0x1c),cx=pos.getInt32(0x10,true),cy=pos.getInt32(0x14,true);
   if(restored&&cx>0&&cy>0){
    const width=v.record(0,4),height=v.record(4,4);width.field0=cx;height.field0=cy;createNativeAreaInitialization(world).invoke(area,area.field0,0x4c,width,height);
    const x=pos.getInt32(8,true),y=pos.getInt32(12,true);l.setInt32(0,x,true);l.setInt32(4,y,true);l.setInt32(8,(width.field0+x)|0,true);l.setInt32(12,(height.field0+y)|0,true);
   }
   h.releaseStackStorage(raw);return true;
  }catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}
 }
 function showWindow(){
  const flags=windowGlobal(0x66a0d8,2);
  const mode=(flags&0xff00)!==0?3:(flags&255)!==0?2:1;
  const handle=shell().field540,show=world.nativeAreaShowWindow;if(typeof show!=='function')fail('nativeAreaShowWindow');
  const first=show.call(world,handle,mode);if(first?.then)fail('synchronous nativeAreaShowWindow');call('nativeAreaUpdateWindow',shell().field540);
  if(world.global6587fc===undefined)fail('global6587fc');const last=show.call(world,world.global6587fc,0);if(last?.then)fail('synchronous nativeAreaShowWindow');
 }
 function enter(area){
  const mode=invoke(area,0x54);shell().field274=mode;world.global66a138=1;invoke(area,0x9c);
  // Entry starts a fresh fade-in. A previous fade-out would cancel each
  // step, and any cloud transition belonged to the old room sprites.
  area.field9c0=0;byte(area,0x9c8,0);
  if(byte(area,0x694)!==0&&nil(area.field690)){
   const owner=construct(0x24,p=>call('constructNativeAreaAnimation4ace60',p,area));area.field690=owner;call('updateNativeAreaAnimation',owner,area);
   if(byte(area.field690,0x14)){area.field6a4=1;byte(area,0x220,1);area.field9c4=2;}else{byte(area,0x220,0);area.field6a4=0;area.field9c4=1;}
   const request=area.field9c4;if(request>=1&&request<=4){area.field9cc=0;area.field6a4=request-1;}byte(area,0x9c9,1);backdrop(area);
  }else{byte(area,0x220,0);area.field6a4=0;area.field9c4=1;byte(area,0x9c9,1);area.field9cc=0;}
  if(byte(area,0x9bd)||byte(area,0x9bc)){
   const owner=construct(0x44,p=>call('constructNativeAreaSound4f18d0',p));
   const c=byte(area,0x9be),b=byte(area,0x9bc),a=byte(area,0x9bd);area.field9b8=owner;call('initializeNativeAreaSound4f1980',owner,a,b,c);
  }
  if(byte(area,0x9d8)){
   const owner=createNativeMiniGameController(world).construct(allocate(0x18),area);area.field9d4=owner;
   //405ce0 is the original bare RET after this constructor.
  }
  if(world.global66a338===undefined)fail('constructed cursor global66a338');move(world.global66a338,area,-1);
  const active=shell()!==null&&Boolean(shell().flag2c);invoke(area,0x58,Number(active));
  if(Number(invoke(area,0x44))&255)invoke(area,0x108);invoke(area,0x8c);
  if(Number(invoke(area,0x3c))&255)call('moveNativeAreaCase4cdf40',world.global66a810);
  if(Number(invoke(area,0x40))&255)invoke(area,0x84);invoke(area,0x5c);
  if(world.finalizeNativeAreaScene4ce3a0!==undefined)call('finalizeNativeAreaScene4ce3a0',world.global66a810);else finalize(world.global66a810);
  if(world.updateWorldSceneCollisions!==undefined)call('updateWorldSceneCollisions',area,1);else createNativeWorldSceneOrder(world).sort(area,1);
  //4af283..4af2e3: the open photo dialog (DlgGlobals +24/+28, a dialog and not this Area's window, so the application's
  //own IsWindow/ShowWindow/SetForegroundWindow/PostMessageA). Only TransitionArea::RealGoToArea 4b1660 sets +30, when it
  //hides the dialog; no installed scene has one and the port has none, so an open dialog stays as it is.
  if(!nil(application().field24)&&call('isWindow',application().field24)&&application().flag28&&application().flag30){call('showWindow',application().field24,5);call('setForegroundWindow',application().field24);call('postMessageA',application().field24,0x85d,0x84a50000,0);}
  application().flag30=0;world.global66a138=0;
  const h=heap(area),raw=h.registerStackStorage(new Uint8Array(32)),v=createNativeHeapRecordViews(h,raw),out=o=>v.record(o,4);
  try{
   out(0).field0=0x7fffffff;out(16).field0=0x7fffffff;invoke(area,0x48,out(0),out(16));const width=out(0).field0;
   out(4).field0=0x7fffffff;out(20).field0=0x7fffffff;invoke(area,0x50,out(4),out(20));let warn=width<out(4).field0;
   if(!warn){out(24).field0=0x7fffffff;out(8).field0=0x7fffffff;invoke(area,0x48,out(24),out(8));const height=out(8).field0;out(28).field0=0x7fffffff;out(12).field0=0x7fffffff;invoke(area,0x50,out(28),out(12));warn=height<out(12).field0;}
   if(warn)call('reportNativeAreaSizeWarning401b40',0x43,0x15a3,0x15b1,heap(application()).bytes(application(),0x172),0,0,0,0);
   h.releaseStackStorage(raw);
  }catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}
 }
 const frames=createNativeWorldFrameOutput(world),queryWorld=new Proxy(world,{get(target,key){if(key==='invokeNativeSceneCandidatePredicate')return (p,t,slot,...args)=>frames.invokePredicate(p,t,slot,...args);const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;}});
 //4ce3a0 captures manager output count only for capacity, then snapshots
 //the live current scene and invokes208 on every borrowed actor in order.
 function finalizeActor(actor){
  const table=actor.execution.field0;
  if(isNativeAlpoDrawPointTable(table)||table===NATIVE_BANNER_SPRITE_TABLES.root)return createNativeAlpoDrawPoint(actor,world).clip(); //the on-screen tips Banner (Area::RunUpdate moves it into the current scene) keeps Alpo Clip 4a83a0
  return call('invokeNativeAreaActivationVirtual',actor.execution,table,0x208);
 }
 function finalize(manager){
  refreshWallDecorations(world,world.global66a820);
  const capacity=manager.field5c,vector={field0:allocate(Math.imul(capacity,4)),field4:0,field8:capacity};let predicate=null;
  try{
   predicate=frames.constructPredicate({},0);frames.enumerate(world.global66a820,vector,predicate,16);
   const retired=predicate;predicate=null;frames.destroyPredicate(retired);
   for(let i=0;i<vector.field4;i++){const actor=(nativeRuntimeMemoryFor(vector.field0)?.pointerWords(vector.field0)??vector.field0)[i];finalizeActor(actor);}
   release(vector.field0);
  }catch(e){if(native(e)){if(predicate!==null)frames.destroyPredicate(predicate);release(vector.field0);}throw e;}
 }
 //4af9b0 sends screened registry actors to randomly selected area hosts.
 //4c9720 flag0 has the same reserve/predicate/append order as the flags0
 //scene enumerator; this projection aliases the real registry DWORD cells.
 function distribute(area){
  if(area.field684===0)return;
  const vector={field0:allocate(0),field4:0,field8:0};let predicate=null;
  try{
   predicate=frames.constructPredicate({},0);predicate.field0=Object.freeze({address:0x5a799c});
   if(world.global66a85c===undefined||!Number.isInteger(world.global66a860))fail('constructed global66a85c registry');
   const projected={get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0};
   const scenes=createNativeSceneMembership(world),adapter=new Proxy(world,{get(target,key){
    if(key==='invokeNativeSceneCandidateActorVirtual')return (actor,table,slot)=>slot===0x68?scenes.isActorUnavailable(actor):call('invokeNativeAreaActivationVirtual',actor.execution,table,slot);
    if(key==='invokeNativeSceneCandidatePredicate')return (filter,table,slot,actor)=>{if(table?.address!==0x5a799c||slot!==0xc)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,actor);if(nil(actor)||scenes.isActorUnavailable(actor))return null;return (Number(invoke(actor.execution,0x1c))&255)?actor:null;};
    const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;
   }});
   createNativeSceneCandidateQuery(adapter).enumerate(projected,vector,predicate,0);
   const retired=predicate;predicate=null;frames.destroyPredicate(retired);
   if(vector.field4>0){
    const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');
    for(let i=0;i<vector.field4;i++){
     const count=area.field684,sample=random.call(world);if(sample?.then)fail('synchronous nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)fail('MSVCRT rand result');if(count===0)fail('nonzero native random host divisor');
     const hosts=nativeRuntimeMemoryFor(area.field680)?.pointerWords(area.field680)??area.field680,chosen=hosts[(sample>>2)%count];
     if(!nil(chosen)){const host=chosen.execution.field3430,actors=nativeRuntimeMemoryFor(vector.field0)?.pointerWords(vector.field0)??vector.field0;invoke(host,0x14,actors[i],0);}
    }
   }
   release(vector.field0);
  }catch(e){if(native(e)){if(predicate!==null)frames.destroyPredicate(predicate);release(vector.field0);}throw e;}
 }
 function exit(area){
  const vector={field0:allocate(0),field4:0,field8:0};let predicate=null;
  try{
   if(byte(area,0x694)&&!nil(area.field690)){release(area.field690);area.field690=null;if(shell().field4fc===3)area.field6a4=1;else{shell().field4fc;area.field6a4=0;}}
   if(byte(area,0x9bc)||byte(area,0x9bd)){const sound=area.field9b8;if(!nil(sound)){call('destroyNativeAreaSound4f1950',sound);release(sound);}area.field9b8=null;}
   if(byte(area,0x9d8)&&!nil(area.field9d4)){const owner=area.field9d4;createNativeMiniGameController(world).destroy(owner);release(owner);area.field9d4=null;}
   const surface=record(area,0xaf4,[0x21c]);if(!nil(surface.field21c)){invoke(surface.field21c,0,1);surface.field21c=null;}
   invoke(area,0x90);predicate=frames.constructPredicate({},0);
   createNativeSceneCandidateQuery(queryWorld).enumerate(area,vector,predicate,2);const retired=predicate;predicate=null;frames.destroyPredicate(retired);
   const at=i=>(nativeRuntimeMemoryFor(vector.field0)?.pointerWords(vector.field0)??vector.field0)[i];
   for(let i=0;i<vector.field4;i++){
    invoke(at(i).execution,0x1b0);if(Number(invoke(at(i).execution,0x10))&255){const actor=at(i),table=actor.execution.field0;if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))createNativePetAreaExit(world).exit(actor);else invoke(actor.execution,0x918);}
    if(Number(invoke(at(i).execution,0x1c))&255)invoke(at(i).execution,0x468);
    if((Number(invoke(at(i).execution,0x20))&255)&&invoke(at(i).execution,0x18c,5)===100)at(i).execution.field3ca0=0;
   }
   if(world.global66ac48===undefined)fail('initialized global66ac48');if(!nil(world.global66ac48)){const actor=world.global66ac48,target=world.findNativeArea4ced30===undefined?createNativeAreaLookup(world).find(world.global66a810,'Crib'):call('findNativeArea4ced30',world.global66a810,0x646f44);move(actor,target,-1);}
   invoke(area,0x80);world.leaveWideRoom?.(area);release(vector.field0);
  }catch(e){if(native(e)){if(predicate!==null)frames.destroyPredicate(predicate);release(vector.field0);}throw e;}
 }
 return {enter,exit,loadBitmaps,finalize,finalizeActor,placeWindow,showWindow,checkWindowChanges,distribute,hostServices:{finalizeNativeAreaScene4ce3a0:finalize,enterNativeArea4aefd0:enter,exitNativeArea4af3c0:exit}};
}
