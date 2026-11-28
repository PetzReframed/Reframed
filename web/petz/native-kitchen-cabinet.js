import {drawWideRoomChild} from './native-wide-room-actor-drawing.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoPhysics,spurtNativeAlpoFromShelf} from './native-alpo-physics.js';
import {createNativeAlpoUpdatePhases} from './native-alpo-update-phases.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeHostSavedObjects} from './native-host-saved-objects.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {createNativeToyCasePlacement} from './native-toy-case-placement.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativePetUpdatePhases} from './native-pet-update-phases.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeKitchenTables} from './native-kitchen-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeSurprise,nativeSurpriseKind} from './native-surprise.js';
import {isNativeCatnipPlantTable} from './native-catnip-plant.js';
import {createNativeSpriteFlowers,isNativeFlowersTable} from './native-sprite-flowers.js';
import {createNativeEnchantedBoxDrawing} from './native-enchanted-box-drawing.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativePictureFrameBitmap} from './native-picture-frame-bitmap.js';

// EXE Sprite_Cabn (Petz 5.exe 4df240..4e0811) as Kitchen.env builds it:
// InitTempAlpo 10002dd0 constructs it with virtual base 1 and then stores the
// Kitchen tables root 61c0, member 61b0 and head 61a0. The Host table at
// +3430 stays the EXE 5ba1f0 (RunClicks 4df870, RunUpdate 4dfa60,
// MoveAlpoInside 4dfc00, RealFillOnce 4e0430, +28 4e3f80 shared with the Case).
// Layout: +3c60 OpenA, +3c70 ShutA, +3c80 ToyzA rects; +3c90 columns, +3c94
// rows, +3c98 cells, +3c9c/+3ca0 cell size; +3ca4 drop-sound byte; +3ca8 and
// +3cb4 pfvectors of cell rects (16 bytes) and cell offsets (8 bytes); +3cc0
// cabinet index; +3cc8 virtual-base head. The Host type (+353c) is the door
// state: 2 open, otherwise shut, saved as "<name> <id>'s Openness".
const fixed=address=>Object.freeze({address});
export const NATIVE_KITCHEN_CABINET_TABLES=Object.freeze({root:fixed(0x5ba224),host:fixed(0x5ba1f0),member:fixed(0x5ba1e0),head:fixed(0x5ba1d0),
 vb:Object.freeze({address:0x5ba50c,field0:-0x130,field4:0x3b98}),hostVb:Object.freeze({address:0x5ba504,field0:-4,field4:0x894})});
const LINK_HEAD=fixed(0x5a76d0),TOYZ_MATCH=fixed(0x5b696c);
// Original-game fix (petz/world/bugs/original/cabinet-item-drawn-over-the-open-door.md): Draw 4e05b0 paints the whole open-cabinet
// frame (DoorA: interior and open door in one picture), then each stored toy's
// away frame over it, and the sprite blit 43a970 does not clip. The cells come
// from the rectangular ToyzA, which in cabinets C, D and E reaches under the
// slanted open door, so a toy beside the door was drawn in front of it. Per
// ToyzA row: the door's inner-edge pixel in the DoorA art (the transparent seam
// in D and E, the black outline in B and C; A's door stays outside its ToyzA
// rows), relative to the cabinet's draw rect, as [door on the left, first row,
// then [x, rows] runs], by cabinet index +3cc0. A stored toy's pixels from that
// edge outward are not drawn.
const DOOR_EDGES=[null,[1,7,[36,15],[37,26],[38,26],[39,26],[40,26],[41,5]],[0,10,[138,26],[137,33],[136,33],[135,30]],
 [1,7,[17,1],[18,1],[19,1],[20,2],[21,1],[22,1],[23,1],[24,1],[25,1],[26,1],[27,1],[26,23],[25,22],[24,23],[23,23],[22,22]],
 [0,8,[121,10],[120,10],[119,11],[118,10],[117,10],[116,11],[115,10],[114,10],[113,11],[112,10],[111,10],[110,10]]];
const match=()=>NATIVE_WORLD_OUTPUT_PREDICATE; //Match(0) 5a79b8: ScreenAlpo 4c9350, +14 40d200 accepts; read lazily across the import cycle
const roots=new WeakSet([NATIVE_KITCHEN_CABINET_TABLES.root]),cache=new WeakMap(),projected=new WeakSet();
export const isNativeKitchenCabinetTable=t=>roots.has(t);
export const isNativeKitchenCabinetHostTable=t=>t===NATIVE_KITCHEN_CABINET_TABLES.host;
// A toy's +1a8 GetMoreRoom, +1cc PutStuffInShelf, +2cc MoveAwayFrameTo and +2d4
// DrawAwayFrameTo by class, over every AlpoSprite class of Petz 5.exe and the
// Resource modules (tests/petz/test_native_kitchen_cabinet_children.py): 'own' for the
// classes with their own body, else the inherited body. +1a8: Sprite_Bask, the
// treat and seed boxes 4cfdb0, Sprite_PCan 49e300, Sprite_Pres 4a0bd0, both Xmas
// boxes, the Coal Bag and the Marble Vase (each `mov al,1`), else 4b2670 (false).
// +1cc: Sprite_Bask 493560, Sprite_Pres 4a10e0, the Vase and the Xmas Tree, else
// 4098f0 (RET). +2cc: Sprite_PCan 49eee0, Sprite_Pres 4a1980, Catnip Plant, Flowers,
// Enchanted and Haunted Box, else ToySprite 4ebbe0 (the Bacon Treat Box, Scarecrow
// Ragdoll and Unicorn module copies are 4ebbe0 instruction for instruction).
// +2d4: Sprite_Pict 4a0080, else ToySprite 4ebd50. (Sprite_Hole, the Bird Feeder
// bird and the ghost are no toys and never reach a cabinet.)
export const isNativeKitchenCabinetStackingHost=t=>['paintcan','xmasbox','surprise','tbox','bask','coalbag','vase'].includes(nativeFamilyRoomToyHostKind(t));
export function nativeKitchenCabinetChildBody(t,slot){const k=nativeFamilyRoomToyKind(t),present=nativeSurpriseKind(t)==='surprise';
 if(slot===0x1a8)return present||['bask','tbox','paintcan','xmasbox','coalbag','vase'].includes(k)?'own':0x4b2670;
 if(slot===0x1cc)return present||['bask','vase','xmastree'].includes(k)?'own':0x4098f0;
 if(slot===0x2cc)return present||k==='paintcan'||isNativeCatnipPlantTable(t)||isNativeFlowersTable(t)||isNativeEnchantedBoxTable(t)?'own':0x4ebbe0;
 if(slot===0x2d4)return isNativePictureFrameTable(t)?0x4a0080:0x4ebd50;
}
export function nativeKitchenCabinetTables(module){
 nativeKitchenTables(module);
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x61c0),member:t(0x61b0),head:t(0x61a0)});cache.set(module,row);roots.add(row.root);}
 return cache.get(module);
}
export function nativeKitchenCabinetView(raw){
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==0x3cd4)throw Error('Native Kitchen cabinet requires shared0x3cd4 backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');
 if(raw instanceof Uint8Array)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw);for(const o of[0x3ca8,0x3cb4,0x3cc8,0x3ccc,0x3cd0])c.pointers.add(o);
 const tail=c.record(0x3c60,0x68),head=c.record(0x3cc8,12),hex=n=>n.toString(16);
 for(let o=0;o<0x68;o+=4)Object.defineProperty(s,'field'+hex(0x3c60+o),{configurable:true,get:()=>tail['field'+hex(o)],set:v=>{tail['field'+hex(o)]=v;}});
 Object.defineProperty(s,'flag3ca4',{configurable:true,get:()=>tail.flag44,set:v=>{tail.flag44=v;}});
 Object.defineProperty(s,'field3cc8',{configurable:true,value:head});projected.add(actor);return actor;
}
export function createNativeKitchenCabinet(world){
 const fail=n=>{throw Error(`Native Kitchen cabinet requires ${n}.`);},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,native=e=>Number.isInteger(e?.nativeCode);
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const view=value=>value instanceof Uint8Array?nativeKitchenCabinetView(value):value.execution?value:nativeKitchenCabinetView(nativeRuntimeMemoryFor(value).owner(value));
 const frames=createNativeFilmstripFrames(world),films=createNativeFilmstripLoading(world);
 const random=()=>(call('nextRandom')|0)>>2;
 const div=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))throw Error('Native Kitchen cabinet IDIV fault.');return Math.trunc(a/b)|0;};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Kitchen cabinet allocation failed.'),{nativeCode:e.code,parameter:e.parameter});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 // Signed DWORD views over a native byte range (rect and offset vector rows).
 function ints(p,offset,size){const h=nativeRuntimeMemoryFor(p),b=h.bytes(p),d=new DataView(b.buffer,b.byteOffset+offset,size),r={};for(let i=0;i<size;i+=4)Object.defineProperty(r,'field'+i.toString(16),{enumerable:true,get:()=>d.getInt32(i,true),set:x=>{d.setInt32(i,x|0,true);}});return r;}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor.execution??actor),b=call('getNativeKitchenCabinetStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 const text=v=>{if(typeof v==='string')return v.split('\0')[0];const b=nativeRuntimeMemoryFor(v)?.bytes(v)??v;if(!(b instanceof Uint8Array))fail('ANSI text');const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const ansi=(out,value)=>{const b=Uint8Array.from(value+'\0',c=>c.charCodeAt(0));if(b.length>out.length)fail('native sprintf destination');out.set(b);return out;};
 const openness=s=>`${text(s.field3696)} ${(s.field3694<<16)>>16}'s Openness`;
 const inside=(p,r)=>p.field0>=r.field0&&p.field0<r.field8&&p.field4>=r.field4&&p.field4<r.fieldc;
 const mouse=()=>{const shell=call('getShlGlobals');return{get field0(){return shell.field2f8;},get field4(){return shell.field2fc;}};};
 const drawRect=actor=>{const s=actor.execution,h=nativeRuntimeMemoryFor(s);return ints(h.owner(s),0x140,16);}; //XSprite::GetDrawRect 420c10
 function localWorld(){return new Proxy(world,{get(target,key){const v=Reflect.get(target,key);if(v!==undefined)return typeof v==='function'?v.bind(world):v;if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;return undefined;}});}

 // 4df240 with virtual base 1, then Kitchen 10002e18..10002e28.
 function construct(raw,module,virtualBase=1){
  const t=nativeKitchenCabinetTables(module),E=NATIVE_KITCHEN_CABINET_TABLES,actor=nativeKitchenCabinetView(raw),s=actor.execution,head=s.field3cc8;
  if(virtualBase!==0){s.field130=E.vb;s.field3434=E.hostVb;head.field8=head;head.field4=head;head.field0=LINK_HEAD;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(virtualBase!==0&&native(e))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  let stage=0;
  try{s.field3ca8=null;s.field3cac=0;s.field3cb0=0;s.field3ca8=allocate(0);stage=1;s.field3cb4=null;s.field3cb8=0;s.field3cbc=0;s.field3cb4=allocate(0);stage=2;}
  catch(e){if(native(e)){if(stage>=1){free(s.field3ca8);s.field3ca8=null;}createNativeAlpoDestruction(localWorld()).destroy(actor);if(virtualBase!==0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
  const vb=s.field130;s.field0=E.root;s.field3430.field0=E.host;s.field364c.field0=E.member;s['field'+(vb.field4+0x130).toString(16)].field0=E.head;
  for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;
  for(let o=0x3c80;o<=0x3ca0;o+=4)s['field'+o.toString(16)]=0;
  s.field0=t.root;s.field364c.field0=t.member;head.field0=t.head;
  return actor;
 }
 // Child slots asked of the cabinet's toys and of a toy (or the Case) dropped on
 // it. Every AlpoSprite class shares +68 420c90, +144 4205b0, +18c 4206c0, +28
 // 420c10, +34 48d490 and +210 4a8620; +20 is 4cfdb0 for a toy (else 4b2670). The
 // class slots follow nativeKitchenCabinetChildBody: own bodies through the shared
 // toy route (the Case placement's Flowers and Enchanted/Haunted Box +2cc).
 function toyKind(t){return nativeFamilyRoomToyKind(t)??nativeStarterToyKind(t)??nativeAdoptionBallKind(t)??(isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t)?'other':null);}
 function child(actor,slot,...args){
  const s=actor.execution,t=s.field0;
  if(world.invokeNativeKitchenCabinetChildVirtual!==undefined)return call('invokeNativeKitchenCabinetChildVirtual',actor,t,slot,...args);
  if(slot===0x68)return s.flag1c8;
  if(slot===0x144)return s.flag365d;
  if(slot===0x18c)return s['field'+(0x3ac4+args[0]*4).toString(16)];
  if(slot===0x28)return drawRect(actor);
  if(slot===0x34){const r=drawRect(actor),p=args[0];p.field0=Math.trunc(((r.field8+r.field0)|0)/2)|0;p.field4=Math.trunc(((r.fieldc+r.field4)|0)/2)|0;return p;}
  if(slot===0x210)return createNativeCaseDropTarget(world).children(actor);
  if(slot===0x20)return toyKind(t)?1:createNativeGoalTargetTypes(world).invoke(actor,t,0x20);
  if(toyKind(t)&&(slot===0x1a8||slot===0x1cc||slot===0x2cc||slot===0x2d4))return classSlot(actor,t,slot,...args);
  return call('invokeUnknownNativeKitchenCabinetChildVirtual',actor,t,slot,...args);
 }
 // A toy's class slot by nativeKitchenCabinetChildBody. The Circus Wagon shelves
 // (Circus.env 10001110..2161) and the Case FixRects 4e26c0 ask the same virtual
 // slots of their toys, so they route here too.
 function classSlot(actor,t,slot,...args){const body=nativeKitchenCabinetChildBody(t,slot);
   if(body==='own'){
    if(slot===0x2cc&&isNativeEnchantedBoxTable(t))return createNativeEnchantedBoxDrawing(world).away(actor,...args); //Enchanted Box 10001860, Haunted Box 10001d60
    if(slot===0x2cc&&isNativeFlowersTable(t))return createNativeSpriteFlowers(world).awayFrame(actor,...args); //Flowers 10002cf0
    return createNativeToyUpdateVirtuals(world)(actor,t,slot,...args);
   }
   if(body===0x4b2670)return 0;
   if(body===0x4098f0)return;
   if(body===0x4ebbe0)return createNativeToyCasePlacement(world).away(actor,...args);
   if(body===0x4a0080)return drawPictureAway(actor,...args);
   return drawAway(actor,...args); //4ebd50
 }
 // ToySprite::DrawAwayFrameTo 4ebd50: the toy's own Petz5Filmstrip (+3c60) frame
 // into its draw rect, clipped to the same rect, colour key 253.
 function drawAway(toy,destination){const r=child(toy,0x28),rect={field0:r.field0,field4:r.field4,field8:r.field8,fieldc:r.fieldc};let film=toy.execution.field3c60;if(film instanceof Uint8Array)film=createNativeTextureBitmapStorage(film);return use('drawNativeKitchenCabinetToy435540',(f,i,d,a,b,k)=>createNativeTextureDrawing(world).draw(f,i,d,a,b,k),film,(film.field112<<16)>>16,destination,rect,rect,0xfd);}
 // Sprite_Pict::DrawAwayFrameTo 4a0080: the frame's away frame (4ebd50), then a
 // 33x25 rect centred on its draw rect is filled with index 40 (port +18) and the
 // picture (+3d7c) drawn scaled into it (DrawBitmapScaled 436820, key -1, no flip).
 function drawPictureAway(toy,destination){drawAway(toy,destination);return scratch(toy,16,(h,raw)=>{
  const r=ints(raw,0,16),d=child(toy,0x28),half=v=>Math.trunc(v/2)|0;r.field0=0;r.field4=0;r.field8=0x21;r.fieldc=0x19;
  const cy=half((r.field4+r.fieldc)|0),dx=(half((d.field8+d.field0)|0)-half((r.field8+r.field0)|0))|0,dy=(half((d.fieldc+d.field4)|0)-cy)|0;
  r.field0=(r.field0+dx)|0;r.field8=(r.field8+dx)|0;r.field4=(r.field4+dy)|0;r.fieldc=(r.fieldc+dy)|0;
  let port=destination;if(port.field0===undefined){const v=createNativeHeapRecordViews(nativeRuntimeMemoryFor(destination),destination);v.pointers.add(0);v.pointers.add(0x94);port=v.record(0,0xac);} //the XDrawPort, as the Picture Frame bodies address it
  const bitmaps=createNativePictureFrameBitmap(world);bitmaps.surfaceVirtual(port,port.field0,0x18,r,0x28);
  use('drawNativeKitchenCabinetPicture436820',(...a)=>bitmaps.scaled(...a),bitmaps.bitmap(toy,0x3d7c),port,r,-1,0);
 });}
 // Host::GetHostList 4c0c90 with flags 1 on the fixed-slot cabinet Host: one
 // row per cell, the match result or null. ToyzMatch asks +20; Match(0) accepts.
 function list(actor,matcher,vector,body){const s=actor.execution;return scratch(actor,16,(h,raw)=>{const v=createNativeHeapRecordViews(h,raw);for(const n of[0,4,8])v.pointers.add(n);const p=v.record(0,16),out=createNativeWorldFrameOutput(world);let live=false;
  try{out.constructPredicate(p,0);p.field0=matcher;live=true;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(filter,table,slot,a)=>{const toyz=table===TOYZ_MATCH||table?.address===TOYZ_MATCH.address,any=table===match()||table?.address===match().address;if(!toyz&&!any)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,a);if(nil(a)||low(child(a,0x68)))return null;return any||low(child(a,0x20))?a:null;};const x=Reflect.get(o,k);return typeof x==='function'?x.bind(world):x;}});
   createNativeSceneCandidateQuery(adapter).enumerate(s.field3430,vector,p,1);out.destroyPredicate(p);live=false;
   return body(n=>h.readPointer(vector.field0,n*4));
  }catch(e){if(native(e)&&live)out.destroyPredicate(p);throw e;}});}
 // The automatic pfvector each GetHostList caller owns (463ff0(0) .. PetzDelete).
 function withVector(actor,body){return scratch(actor,12,(h,raw)=>{const v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);const vector=v.record(0,12);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);
  try{const r=body(vector);free(vector.field0);vector.field0=null;return r;}catch(e){if(native(e))free(vector.field0);throw e;}});}
 // InitCabn 4df4f0 (Kitchen +2d8).
 function initialize(actor,id,name,index,library,path,columns,rows,soundPath){actor=view(actor);return scratch(actor,0x55c,(h,raw)=>{
  const s=actor.execution,info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x114,0x430),id,text(name));invoke(actor,s.field0,0x1f4,info,5);
  s.field3b6c=-50000;s.flag3b78=1;if(s.flag136!==1){s.flag137=1;s.flag13c=1;s.flag136=1;}
  s.field3cc0=index;s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  const allocation=allocate(0x150);let strip;try{strip=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,s.field4);}catch(e){if(native(e))free(allocation);throw e;}
  s.field3c24=strip;use('loadNativePetz5Filmstrip',(f,p)=>films.load(f,p),strip,text(path));
  if(((frames.find(s.field3c24,'DoorA')<<16)>>16)>=0)frames.select(s.field3c24,frames.find(s.field3c24,'DoorA')); //JumpCut 434fe0
  const door=frames.namedRectangle(s.field3c24,ints(raw,0x1c-0,16),'DoorA');invoke(actor,s.field0,0x2c,door);
  const toyz=frames.namedRectangle(s.field3c24,ints(raw,0x2c,16),'ToyzA'),left=toyz.field0,right=toyz.field8,top=toyz.field4,bottom=toyz.fieldc;
  const cells=Math.imul(columns,rows);s.field3c90=columns;s.field3c94=rows;s.field3c98=cells;s.field3c9c=div((right-left)|0,columns);s.field3ca0=div((bottom-top)|0,rows);
  // pfvector reserve(cells) then SetSize(cells): 16-byte rects, zeroed.
  let old=s.field3ca8;s.field3cb0=cells;let fresh=allocate(Math.imul(cells,16));s.field3ca8=fresh;copyRows(old,fresh,s.field3cac,16);free(old);sizeRows(actor,0x3ca8,16,cells);
  // 8-byte cell offsets (4e06f0 copy, 4e0720 SetSize).
  old=s.field3cb4;s.field3cbc=s.field3c98;fresh=allocate(Math.imul(s.field3c98,8));s.field3cb4=fresh;copyRows(old,fresh,s.field3cb8,8);free(old);sizeRows(actor,0x3cb4,8,s.field3cbc);
  for(let i=0;i<s.field3c98;i++){const data=s.field3cb4,x=(random()%6-3)|0;ints(data,i*8,4).field0=x;ints(s.field3cb4,i*8+4,4).field0=-5;}
  s.flag3ca4=0;use('loadNativeKitchenCabinetSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,text(soundPath));
  use('addNativeKitchenCabinetAlpo4cdca0',a=>createNativePetUtilitySprites(a,world).register(a),actor);
  invoke(actor,s.field0,0x1ac,1);
  const key=ansi(h.bytes(raw,0x30,272),openness(s)),cell=h.bytes(raw,0x18,4);cell.fill(0);
  use('readNativeShellOption477e40',(...a)=>createNativeOptionStorage(world).read(...a),world.global6658d0,key,cell,4,3,0);
  const saved=new DataView(cell.buffer,cell.byteOffset,4).getInt32(0,true),host=s.field3430;
  use('initNativeKitchenCabinetHost4c0790',(hst,...a)=>createNativeHostInitialization(actor,world).init(hst,...a),host,saved,1,s.field3c98);
  s.flag353a=1;use('loadNativeHostToyz4c15d0',hst=>createNativeHostSavedObjects(world).load(hst),s.field3430);
 });}
 function copyRows(from,to,count,size){if(nil(from))return;const h=nativeRuntimeMemoryFor(to);for(let i=0;i<count*size;i+=4)ints(to,i,4).field0=ints(from,i,4).field0;void h;}
 function sizeRows(actor,offset,size,count){const s=actor.execution,k=n=>'field'+(offset+n).toString(16),current=s[k(4)];if(count>s[k(8)])fail('presized cabinet vector');if(current<count)nativeRuntimeMemoryFor(s[k(0)]).bytes(s[k(0)]).fill(0,current*size,count*size);s[k(4)]=count;}
 // FixRects 4e0140.
 function fixRects(actor,force){actor=view(actor);const s=actor.execution;return withVector(actor,vector=>scratch(actor,0x20,(h,raw)=>{
  if(!(low(invoke(actor,s.field0,0x238))||low(force)))return;
  invoke(actor,s.field0,0x23c,0);const strip=s.field3c24,frame=frames.rectangle(strip,ints(raw,0,16),strip.field112),left=frame.field0,top=frame.field4,bounds=invoke(actor,s.field0,0x28),dx=(bounds.field0-left)|0,dy=(bounds.field4-top)|0;
  for(const[name,offset]of[['OpenA',0x3c60],['ShutA',0x3c70],['ToyzA',0x3c80]]){const r=frames.namedRectangle(s.field3c24,ints(raw,0x10,16),name),k=n=>'field'+(offset+n).toString(16);s[k(0)]=r.field0;s[k(8)]=r.field8;s[k(4)]=r.field4;s[k(0xc)]=r.fieldc;s[k(0)]=(s[k(0)]+dx)|0;s[k(4)]=(s[k(4)]+dy)|0;s[k(8)]=(s[k(8)]+dx)|0;s[k(0xc)]=(s[k(0xc)]+dy)|0;} //42c510
  for(let i=0;i<s.field3cac;i++){const cols=s.field3c90,row=div(i,cols),height=s.field3ca0,bottom=(Math.imul(row+1,height)+s.field3c84)|0,topEdge=Math.imul(height,row),column=(i-Math.imul(div(i,cols),cols))|0,width=s.field3c9c,right=(Math.imul(column+1,width)+s.field3c80)|0,leftEdge=Math.imul(width,column),y=(topEdge+s.field3c84)|0,x=(leftEdge+s.field3c80)|0,cell=ints(s.field3ca8,i*16,16);cell.field0=x;cell.field4=y;cell.field8=right;cell.fieldc=bottom;}
  if(low(s.field3430.flag8))list(actor,TOYZ_MATCH,vector,rows=>{for(let i=0;i<s.field3c98;i++){const toy=rows(i);if(nil(toy))continue;const z=(div(i,s.field3c90)-s.field3c94+5)|0;child(toy,0x2cc,z,ints(s.field3ca8,i*16,16),ints(s.field3cb4,i*8,8));}});
 }));}
 // Draw 4e05b0: an open cabinet draws itself, then each stored toy's away frame.
 function draw(actor,clip,bounds,destination,flags){actor=view(actor);const s=actor.execution;return withVector(actor,vector=>{
  if(s.field353c!==2)return;
  use('drawNativeKitchenCabinetAlpo4ac7e0',(...a)=>createNativeToyDrawing(world).drawAlpo(...a),actor,clip,bounds,destination,flags); //AlpoSprite::Draw 4ac7e0
  list(actor,TOYZ_MATCH,vector,rows=>{for(let i=0;i<s.field3c98;i++){const toy=rows(i);if(nil(toy))continue;const spans=doorSpans(actor,toy);const paint=()=>world.wideRoomForegroundScale?.()<1?drawWideRoomChild(world,toy,destination,drawRect(toy),()=>child(toy,0x2d4,destination)):child(toy,0x2d4,destination);if(spans)drawBehindDoor(spans,destination,paint);else paint();}});
 });}
 // Original-game fix: the y,x0,x1 spans of a stored toy's draw rect on the door side of DOOR_EDGES, or null.
 function doorSpans(actor,toy){const e=DOOR_EDGES[actor.execution.field3cc0];if(!e)return null;const c=drawRect(actor),t=drawRect(toy),out=[];let y=(c.field4+e[1])|0;
  for(let k=2;k<e.length;k++){const edge=(c.field0+e[k][0])|0;for(let n=0;n<e[k][1];n++,y++){if(y<t.field4||y>=t.fieldc)continue;const x0=e[0]?t.field0:Math.max(t.field0,edge),x1=e[0]?Math.min(t.field8,(edge+1)|0):t.field8;if(x0<x1)out.push(y,x0,x1);}}
  return out.length?out:null;}
 // The destination bytes of those spans, addressed as the sprite blit 43a970 addresses them, are kept across the toy's draw.
 function drawBehindDoor(spans,destination,paint){const v=createNativeTextureDrawing(world),o=v.origin(destination,{}),b=v.rectangle(destination,{}),height=(b.fieldc-b.field4)|0,width=(b.field8-b.field0)|0,stride=v.stride(destination),depth=v.bitDepth(destination),kept=[];
  let pixels=v.lock(destination);for(let i=0;i<spans.length;i+=3){const row=(height-o.field4-spans[i]-1)|0,x0=Math.max((o.field0+spans[i+1])|0,0),x1=Math.min((o.field0+spans[i+2])|0,width);if(row<0||row>=height||x0>=x1)continue;const at=row*stride+Math.trunc(depth*x0/8);kept.push(at,pixels.slice(at,row*stride+Math.trunc(depth*x1/8)));}v.unlock(destination);
  paint();pixels=v.lock(destination);for(let i=0;i<kept.length;i+=2)pixels.set(kept[i+1],kept[i]);v.unlock(destination);}
 // GetDropTest 4dfa90: 2 drops into an open cabinet's toy rect, 1 accepts as a
 // scene sprite, 0 rejects.
 function dropTest(actor,toy){actor=view(actor);const s=actor.execution;return scratch(actor,16,(h,raw)=>{
  let hit=inside(child(toy,0x34,ints(raw,0,8)),invoke(actor,s.field0,0x28));if(!hit)hit=inside(mouse(),invoke(actor,s.field0,0x28));if(!hit)return 0;
  if(low(child(toy,0x144))&&!low(child(toy,0x210))&&s.field353c===2){const toyz={get field0(){return s.field3c80;},get field4(){return s.field3c84;},get field8(){return s.field3c88;},get fieldc(){return s.field3c8c;}};if(inside(child(toy,0x34,ints(raw,8,8)),toyz)||inside(mouse(),toyz))return 2;}
  const host=s.field3b64;if(nil(host))return 0;return nil(castNativeStartupArea(host,world))?0:1;
 });}
 // PlayFoleySound 4e0530: 0 opens (cabinet sounds 0..3), 1 shuts (4..6).
 function foley(actor,index){actor=view(actor);if(index!==0&&index!==1)return;return scratch(actor,20,(h,raw)=>{const id=index===0?random()%4:(random()%3+4)|0;invoke(actor,actor.execution.field0,0x2a4,createNativeHeapRecordViews(h,raw).record(0,20),id,0,100,0,0);});}
 function* hostTask(actor,table,slot,updateScenePhase){
  actor=view(actor);
  if(!isNativeKitchenCabinetHostTable(table))return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeKitchenCabinetHostPhase',actor,table,slot));
  if(slot===0)return clicks(actor,updateScenePhase);
  if(slot===4)return createNativePetUpdatePhases(actor,world,updateScenePhase).runHistoryPhase(); //AlpoSprite::RunAlways 4a7500
  if(slot===8){if(world.runNativeKitchenCabinetBaseUpdate!==undefined)yield* resolveNativeTaskResultTask(call('runNativeKitchenCabinetBaseUpdate',actor,updateScenePhase));else yield* createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdateTask();invoke(actor,actor.execution.field0,0x1ac,0);invoke(actor,actor.execution.field0,0x4c,1);return;} //4dfa60
  return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeKitchenCabinetHostPhase',actor,table,slot));
 }
 // RunClicks 4df870: a click on the open door shuts it, on the shut door opens it.
 function clicks(actor,updateScenePhase){const s=actor.execution;
  if(world.runNativeKitchenCabinetBaseInput!==undefined)call('runNativeKitchenCabinetBaseInput',actor,updateScenePhase);else createNativeAlpoUpdatePhases(actor,world,updateScenePhase,(a,t,slot,...args)=>invoke(a,t,slot,...args)).runInputPhase(); //AlpoSprite::RunClicks 4a7070
  if(!nil(invoke(actor,s.field0,0x21c)))return;if(!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc))return;
  const shell=()=>call('getShlGlobals');if(!low(shell().flag2da)||low(shell().flag2db))return;
  const open=s.field353c===2,rect=open?{field0:s.field3c70,field4:s.field3c74,field8:s.field3c78,fieldc:s.field3c7c}:{field0:s.field3c60,field4:s.field3c64,field8:s.field3c68,fieldc:s.field3c6c};
  if(!inside({field0:shell().field2f8,field4:shell().field2fc},rect))return;
  invoke(actor,s.field0,0x4c,1);const app=call('getNativeApplicationGlobals');
  if(!nil(app.field24)&&(open?s.field353c!==0:s.field353c!==2))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);
  s.field353c=open?0:2;invoke(actor,s.field0,0x2a8,open?1:0,-1);shell().field514=10;
  const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(empty===undefined)fail('original EmptySprite singleton');
  use('notifyNativeKitchenCabinetEvent4cefd0',(...a)=>createNativeAlpoDestruction(world).notify(...a),open?0x12:0x11,actor,empty,0); //PushEventToAllPetz
 }
 // MoveAlpoInside 4dfc00 (Host +14): stack on a matching toy, take a toy
 // into the dropped one, or use the nearest empty cell.
 function moveInside(host,alpo,source){const actor=view(host),s=actor.execution;return withVector(actor,vector=>scratch(actor,0x24,(h,raw)=>{
  const p=child(alpo,0x34,ints(raw,0,8)),px=p.field0,py=p.field4;
  return list(actor,match(),vector,rows=>{
  const distance=i=>{const c=ints(s.field3ca8,i*16,16),x=((Math.trunc(((c.field8+c.field0)|0)/2))-px)|0,y=((Math.trunc(((c.fieldc+c.field4)|0)/2))-py)|0;return Math.sqrt(x*x+y*y);};
  const nearest=accept=>{let best=32000,found=-1;for(let i=0;i<s.field3c98;i++){if(!accept(i))continue;const d=distance(i);if(best>d){best=d;found=i;}}return found;};
  const as=alpo.execution;
  if(as.field3670!==-1&&s.field3c98>0){const found=nearest(i=>{const c=rows(i);return!nil(c)&&child(c,0x18c,2)===as.field3670&&low(child(c,0x1a8));});
   if(found!==-1){const target=rows(found);return hostVirtual(target.execution.field3430,0x14,alpo,0);}}
  let slot=-1;
  if(as.field3674!==-1&&low(child(alpo,0x1a8))){slot=nearest(i=>{const c=rows(i);return!nil(c)&&child(c,0x18c,2)===as.field3674;});if(slot!==-1)hostVirtual(as.field3430,0x14,rows(slot),0);}
  if(slot===-1)slot=nearest(i=>nil(rows(i)));
  if(slot===-1){ //"ShelfSprite::MoveAlpoInside() - No available spot" (4098f0 is RET)
   if(!nil(source)&&low(createNativeSceneCandidateQuery(world).invokeActor(source,0x240)))spurt(alpo,as.field0,0x1e,((random()%256)-0x80)|0); //the toy's vtable is read before rand
   return 0;}
  use('moveNativeAlpoToHost4cdf00',(m,a,hst,i)=>createNativeSceneMembership(world).moveToArea(m,a,hst,i),world.global66a810,alpo,s.field3430,slot); //Oberon::MoveAlpoToHost 4cdf00
  if(!nil(source)){use('notifyNativeKitchenCabinetEvent4cefd0',(...a)=>createNativeAlpoDestruction(world).notify(...a),1,alpo,source,0);if(low(s.flag3ca4))invoke(actor,s.field0,0x2a4,createNativeHeapRecordViews(h,raw).record(0x10,20),(random()%2+7)|0,0,100,0,0);} //the 20-byte sound handle in the frame (4dff3f lea [esp+2c])
  ints(s.field3cb4,slot*8,4).field0=(random()%6-3)|0;ints(s.field3cb4,slot*8+4,4).field0=-5;
  const z=(div(slot,s.field3c90)-s.field3c94+5)|0;child(alpo,0x2cc,z,ints(s.field3ca8,slot*16,16),ints(s.field3cb4,slot*8,8));child(alpo,0x1cc);
  return 1;
 });}));}
 // +1f0 of the refused toy: every toy root imports SpurtFromShelf 4a9950 (ordinal 6351).
 function spurt(alpo,table,speed,angle){if(!toyKind(table))return call('invokeUnknownNativeKitchenCabinetChildVirtual',alpo,table,0x1f0,speed,angle);spurtNativeAlpoFromShelf(alpo,speed,angle,(a,t,slot,arg)=>world.invokeNativeKitchenCabinetPhysics===undefined?createNativeAlpoPhysics(world).invoke(a,t,slot,arg):call('invokeNativeKitchenCabinetPhysics',a,t,slot,arg));}
 // Host +14 of a stored toy taking the dropped one, or of the dropped toy taking a
 // stored one: only a class whose +1a8 can answer true gets here (Sprite_PCan
 // 49e950, Sprite_Pres 4a1050, the treat boxes 4a4c90 and seed boxes 4a29b0,
 // Sprite_Bask 493530, the Xmas boxes 10002520/10001ff0, Coal Bag 10001e00,
 // Marble Vase 10001550), each through its own MoveAlpoInside port.
 function hostVirtual(host,slot,...args){const t=host.field0;if(isNativeKitchenCabinetHostTable(t)&&slot===0x14)return moveInside(host,...args);
  if(slot===0x14&&isNativeKitchenCabinetStackingHost(t))return stackInside(host,...args);
  return call('invokeNativeKitchenCabinetHostVirtual',host,t,slot,...args);}
 // The stacking class's own Host +14 (the Circus Wagon shelves ask it too).
 function stackInside(host,...args){const t=host.field0,k=nativeFamilyRoomToyHostKind(t);
  if(k==='paintcan'||k==='xmasbox')return createNativeToyUpdateVirtuals(world)(host,t,0x14,...args);
  const h=nativeRuntimeMemoryFor(host),owner=createNativeActorStorage(h,h.owner(host));
  return(k==='surprise'?createNativeSurprise(world,createNativeToyUpdateVirtuals(world)):k==='tbox'?createNativeSpriteTreatBox(world):k==='bask'?createNativeSpriteBask(world):k==='coalbag'?createNativeCoalBag(world):createNativeMarbleVase(world)).moveInside(owner,...args);}
 // Host::InitFillToyz 4c09c0 (Host +24): a toy by name into one fixed cell.
 function fillToy(host,name,selector,slot){const actor=view(host);if(!nil(nativeRuntimeMemoryFor(host.field110)?.readPointer(host.field110,slot*4)))return null;return scratch(actor,0x104,(h,raw)=>{
  const path=ansi(h.bytes(raw,0,0x104),`\\Resource\\Toyz\\${text(name)}.toy`);
  const loaded=world.loadNativeHostToyDownload===undefined?createNativeDownloadLoading(world,h).load(2,path,selector):call('loadNativeHostToyDownload',2,path,selector);
  const table=loaded?.execution?.field0??loaded?.field0,known=toyKind(table);
  const toy=world.castNativeHostToyDownload===undefined&&(nil(loaded)||known)?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');if(nil(toy))return null;
  createNativeAdoptionStarterToyInitialization(world).invoke(toy,toy.execution?.field0??toy.field0,0x2d8,1,0);
  use('moveNativeAlpoToHost4cdf00',(m,a,hst,i)=>createNativeSceneMembership(world).moveToArea(m,a,hst,i),world.global66a810,toy,host,slot);return toy;});}
 // RealFillOnce 4e0430 (Host +1c), by cabinet index (Host +890).
 function fillOnce(host,mode,explicit){const actor=view(host),s=actor.execution,once=!low(explicit),both=mode===2,fill=(n,c)=>use('fillNativeKitchenCabinetToy4c09c0',(...a)=>fillToy(...a),host,n,0,c);
  switch(s.field3cc0){
   case 0:if(once)fill('Plate of Leftovers',4);if(mode===0||both){fill('Milk Bottle',0);fill('Cheese',2);}break;
   case 1:if(once)fill('Flea Spray Bottle',0);break;
   case 3:if(mode===1||both)fill('Bone',1);break; //jump table 4e0518: index 2 (cabinet C) fills nothing
   case 4:if(mode===0||both)fill('Fish Treat Box',2);if(mode===1||both)fill('Chicken Treat Box',1);break;
  }
  invoke(actor,s.field0,0x1ac,1);
 }
 // ~Sprite_Cabn 4df3d0, Kitchen deleting destructor 10003160.
 function deleteActor(actor,flags=1){actor=view(actor);const s=actor.execution,E=NATIVE_KITCHEN_CABINET_TABLES,owner=nativeRuntimeMemoryFor(s).owner(s);
  scratch(actor,0x10c,(h,raw)=>{const vb=s.field130;s.field0=E.root;s.field3430.field0=E.host;s.field364c.field0=E.member;s['field'+(vb.field4+0x130).toString(16)].field0=E.head;
   const key=ansi(h.bytes(raw,8,0x104),openness(s));use('writeNativeShellOption477ab0',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,key,h.bytes(owner,0x353c,4),4,3);
   if(!nil(s.field3cb4)){free(s.field3cb4);s.field3cb4=null;}if(!nil(s.field3ca8)){free(s.field3ca8);s.field3ca8=null;}
  });
  use('destroyNativeKitchenCabinetAlpo4a6bf0',a=>createNativeAlpoDestruction(localWorld()).destroy(a),actor);createNativeReferenceHeadDestruction(world).destroy(s.field3cc8);if(Number(flags)&1)call('freeNativePetConstruction',owner);return actor;
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeKitchenCabinetVirtual!==undefined)return call('invokeNativeKitchenCabinetVirtual',actor,table,slot,...args);
  if(!isNativeKitchenCabinetTable(table))return call('invokeUnknownNativeKitchenCabinetVirtual',actor,table,slot,...args);
  actor=view(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,s.field0,0x120,1);} //ScriptSprite::SetClean 47e770
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState(low(args[0])); //47e700
  if(slot===0x188)return 0xd1; //584210
  if(slot===0x1a4)return dropTest(actor,...args);
  if(slot===0x1ac)return fixRects(actor,...args);
  if(slot===0x2a8)return foley(actor,...args);
  if(slot===0x2d8)return initialize(actor,...args);
  if(slot===0x2dc){s.flag3ca4=Number(args[0])&255;return;} //4df390
  if(slot===0x1f4)return use('initNativeKitchenCabinetAlpo4a6e00',(a,...x)=>createNativeAlpoInitialization(a,localWorld()).initAlpoSprite(...x),actor,...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return drawRect(actor);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x21c)return s.field3c38; //420960
  if(slot===0x238)return s.flag3bcc; //420aa0
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;} //420ab0
  if(slot===0x2a4)return use('playNativeKitchenCabinetSound4a8c90',(a,...x)=>createNativeFamilyRoomBackgroundPhases(world).sound(a,...x),actor,...args); //4a8c90
  return call('invokeUnknownNativeKitchenCabinetVirtual',actor,table,slot,...args);
 }
 function invokeHost(host,table,slot,...args){
  if(!isNativeKitchenCabinetHostTable(table))return call('invokeUnknownNativeKitchenCabinetHostVirtual',host,table,slot,...args);
  if(slot===0x14)return moveInside(host,...args);
  if(slot===0x1c)return fillOnce(host,...args);
  if(slot===0x24)return fillToy(host,...args);
  return call('invokeUnknownNativeKitchenCabinetHostVirtual',host,table,slot,...args);
 }
 return{construct,invoke,invokeHost,deleteActor,initialize,fixRects,draw,dropTest,foley,moveInside,fillOnce,fillToy,clicks,hostTask,classSlot,stackInside,
  runHost:(actor,table,slot,phase)=>runNativeSynchronousTask(hostTask(actor,table,slot,phase))};
}
