import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,registerNativeSceneFilmTable,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeFantasyCastleTables} from './native-fantasy-castle-construction.js';
import {NATIVE_SPRITE_AREA_HOST_TABLES} from './native-asian-temple-props.js';
// Fantasy Castle.env's four AlpoSprite classes, in the shared scene prop registry.
//
// 'fcarmor': Sprite_Armor (0x3c7c bytes, head +3c70; constructor 100019f0), a Sprite_AreaHost
// (EXE 4204e0) that RealGoToArea 10002a50 makes into Area +21c: the knight host of the
// mini-game, an invisible container: root 4cc0 (+0 deleting destructor 10001ae0, +74 Draw
// 10001e10 (draws nothing), +188 10001ad0 = 0xd1, +2d8 SetVisible 10001e20 (itself and both
// parts), +2dc Init 10001bd0, +2e0 10001de0 (ret 4)), Host 4c8c (+8 10001df0 = AlpoSprite::RunUpdate).
// Its parts, made by Init: 'fcarm' KnightHostArm (0x3c74, head +3c68) in +3c68: root 4978
// (+0 10001680, +74 Draw 10001990, +188 10001670, +2d8 Init 100016f0, +2dc 10001840 (a second
// Init with a null library that nothing calls)), Host 4944 (+8 100019c0); and 'fcknight'
// KnightHostHead (0x3c74, head +3c68) in +3c6c: root 4600 (+0 10001200, +74 10001530, +188
// 100011f0, +2d8 Init 10001270, +2dc 100013e0 (uncalled)), Host 45cc (+8 10001560).
// 'fcbook': Sprite_SpellBook (0x3c6c, head +3c60; made inline by RealGoToArea; its own
// constructor 10001e50 is uncalled): root 500c (+0 10001f30, +74 AlpoSprite::Draw, +188
// 10001f20, +2d8 Init 10001fd0), Host 4fd8 (+8 10001fa0). 10002130 (play group n of 10007144)
// is referenced by nothing.
// The parts' Draws draw only while the visible byte +3c60 is set; their and the book's Host
// RunUpdates are AlpoSprite::RunUpdate, then +1f8.
const fixed=address=>Object.freeze({address});
const SIZE={fcarmor:0x3c7c,fcarm:0x3c74,fcknight:0x3c74,fcbook:0x3c6c},HEAD={fcarmor:0x3c70,fcarm:0x3c68,fcknight:0x3c68,fcbook:0x3c60};
const ROW={fcarmor:'armor',fcarm:'arm',fcknight:'knight',fcbook:'book'};
// Inits +2d8 (fcarm, fcknight, fcbook): LoadInfo name, strip, layer and first group.
const ART={fcarm:['KnightHostArm','\\Art\\Sprites\\MiniGames\\Knight_Arm.spr',-40000,'reststill'],fcknight:['KnightHostHead','\\Art\\Sprites\\MiniGames\\Knight_Head.spr',-40000,'AsleepHoldstill'],
 fcbook:['SpellBook','\\Art\\Sprites\\Area\\FantasyCastle\\MagicBook.spr',-50000,'magicBookclosestill']};
export const NATIVE_FANTASY_CASTLE_BOOK_GROUPS=Object.freeze({close:'magicBookclose',open:'magicBookopen',closed:'magicBookclosestill'}); //10007144, 1000714c, 10007150
const cache=new WeakMap(),projected=new WeakSet();
function tables(module){if(!cache.has(module)){const t=nativeFantasyCastleTables(module);for(const [kind,name] of Object.entries(ROW))registerNativeScenePropTables(kind,t[name],t[name+'Host']);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
export const nativeFantasyCastlePropTables=tables;
export function nativeFantasyCastlePropView(raw,kind){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE[kind])throw Error('Native Fantasy Castle prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor)||kind==='fcbook')return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw),head=HEAD[kind];for(const o of[head,head+4,head+8])c.pointers.add(o);
 if(kind==='fcarmor')for(const o of[0x3c68,0x3c6c])c.pointers.add(o);
 const tail=c.record(0x3c60,kind==='fcarmor'?16:8),field=(name,rel)=>Object.defineProperty(s,name,{configurable:true,get:()=>tail[rel],set:v=>{tail[rel]=v;}});
 field('flag3c60','flag0');if(kind==='fcarmor'){field('field3c68','field8');field('field3c6c','fieldc');}
 Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:c.record(head,12)});projected.add(actor);return actor;
}
const kindOf=actor=>nativeKitchenPropKind((actor.execution??actor).field0);
export function createNativeFantasyCastleProps(world){
 const fail=n=>{throw Error(`Native Fantasy Castle props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const view=(actor,kind)=>nativeFantasyCastlePropView(actor,kind??kindOf(actor));
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Fantasy Castle props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeFantasyCastlePropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeFantasyCastleProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const clone=library=>nil(library)?null:createNativeResourceLibrary(world).clone(library); //XLibraryList +8
 const id=()=>call('mapNativeLoadInfoId',4000); //GetNewSessionID(4000) 4ac930
 // PetzNew(0x150), Petz5Filmstrip 434980(library), the module's subclass 4918/48f4, LoadFilmstrip 434c40.
 function strip(actor,library,path){const t=tables(actor.execution.field0.module),allocation=allocate(0x150);let film;
  try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,library);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  film.field0=t.film;film.field8=t.filmTexture;actor.execution.field3c24=film;films.load(film,path);}
 // Reset(0), PushGroup(group), Get_ShlGlobals, GetBounds(group), +2c and +1f8: the Inits'
 // tail and the castle's book changes (RunClicks 10002c69, RunUpdate 10002df8/10002e6c).
 function playGroup(actor,group){actor=view(actor);return scratch(actor,0x10,(h,raw,v)=>{const s=actor.execution;playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);call('getShlGlobals');
  invoke(actor,s.field0,0x2c,frames.namedRectangle(s.field3c24,v.record(0,16),group));invoke(actor,s.field0,0x1f8);});}
 const info=(actor,h,raw,id,name)=>invoke(actor,actor.execution.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,name),4); //LoadInfo 4c8f70, InitAlpoSprite
 // The inline constructors: the module's vbtables, the head, AlpoSprite(0) (for the armor
 // through Sprite_AreaHost 4204e0, which writes the EXE tables and clears +3c60), then the module tables.
 function construct(raw,module,kind){
  const t=tables(module),name=ROW[kind],actor=view(raw,kind),s=actor.execution,head=s['field'+HEAD[kind].toString(16)];
  s.field130=t[name+'Vb'];s.field3434=t[name+'HostVb'];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  if(kind==='fcarmor'){const e=NATIVE_SPRITE_AREA_HOST_TABLES;s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.member;head.field0=e.head;s.flag3c60=0;}
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];head.field0=t[name+'Head'];
  for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;
  if(kind==='fcarmor'){s.field3c68=null;s.field3c6c=null;}
  if(kind==='fcarm'||kind==='fcknight')s.flag3c60=1;
  return actor;
 }
 const make=(module,kind)=>{const raw=allocate(SIZE[kind]);try{return construct(raw,module,kind);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}};
 // KnightHostArm 100016f0, KnightHostHead 10001270 and Sprite_SpellBook 10001fd0: +2d8(id, library).
 function initArt(actor,id,library){const kind=kindOf(actor);actor=view(actor,kind);const [name,path,layer,group]=ART[kind];return scratch(actor,0x440,(h,raw)=>{const s=actor.execution;
  s.field4=clone(library);info(actor,h,raw,id,name);strip(actor,s.field4,path);register(actor);here(actor);s.field3b6c=layer;s.flag3b78=1;playGroup(actor,group);});}
 // Sprite_Armor +2dc 10001bd0(id, library): the arm into +3c68, then the head into +3c6c, each
 // +2d8(GetNewSessionID(4000), library). The armor's own id is not used.
 function initArmor(actor,_id,library){actor=view(actor,'fcarmor');const s=actor.execution,module=s.field0.module;
  s.field3c68=make(module,'fcarm');invoke(s.field3c68,s.field3c68.execution.field0,0x2d8,id(),library);
  s.field3c6c=make(module,'fcknight');invoke(s.field3c6c,s.field3c6c.execution.field0,0x2d8,id(),library);}
 // Sprite_Armor +2d8 10001e20(visible): the byte +3c60 of the armor, the arm and the head.
 function setVisible(actor,visible){actor=view(actor,'fcarmor');const s=actor.execution,b=Number(visible)&255;s.flag3c60=b;view(s.field3c68,'fcarm').execution.flag3c60=b;view(s.field3c6c,'fcknight').execution.flag3c60=b;}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeFantasyCastlePropVirtual!==undefined)return call('invokeNativeFantasyCastlePropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);if(!ROW[kind])return call('invokeUnknownNativeFantasyCastlePropVirtual',actor,table,slot,...args);
  actor=view(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1;
  if(kind==='fcarmor'){if(slot===0x2d8)return setVisible(actor,...args);if(slot===0x2dc)return initArmor(actor,...args);if(slot===0x2e0)return;}
  else if(slot===0x2d8)return initArt(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //SetDirty(rect,bool) 4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  return call('invokeUnknownNativeFantasyCastlePropVirtual',actor,table,slot,...args);
 }
 // 10001ae0 (the armor: 10001b10 deletes +3c68 and +3c6c through slot 0 first), 10001680,
 // 10001200 and 10001f30: the class tables again, ~AlpoSprite 4a6bf0, ~XSmartObject on the
 // head, and bit 0 frees.
 function deleteActor(actor,flags=1){const kind=kindOf(actor);if(!ROW[kind])fail('its own destructor table');actor=view(actor,kind);const s=actor.execution,t=tables(s.field0.module),name=ROW[kind],vb=s.field130;
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];s['field'+(vb.field4+0x130).toString(16)].field0=t[name+'Head'];
  if(kind==='fcarmor')for(const key of['field3c68','field3c6c']){const part=s[key];if(!nil(part)){deleteActor(part,1);s[key]=null;}s[key]=null;}
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD[kind].toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{construct,make,initArt,initArmor,setVisible,playGroup,invoke,deleteActor,view,allocate};
}
for(const kind of Object.keys(ROW))registerNativeScenePropModule(kind,{view:raw=>nativeFantasyCastlePropView(raw,kind),factory:createNativeFantasyCastleProps});
