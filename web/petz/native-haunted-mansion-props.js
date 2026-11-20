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
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {nativeHauntedMansionTables} from './native-haunted-mansion-construction.js';
import {NATIVE_SPRITE_AREA_HOST_TABLES} from './native-asian-temple-props.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
// Haunted Mansion.env's eight AlpoSprite classes, in the shared scene prop registry. Every class
// has GetClassID +188 = 0xd1 and a deleting destructor +0 that restores its tables, runs
// ~AlpoSprite 4a6bf0 (the clock first deletes its four parts), ~XSmartObject on the head and
// frees with bit 0. Their Host +0 RunClicks are AlpoSprite::RunClicks 4a7070.
//
// 'hmclock' Sprite_HauntedClock (0x3c7c, head +3c70; made inline by RealGoToArea 10003650, its
//   own constructor 10002c20 is uncalled): an invisible container that is never registered or
//   moved into a scene. +2d8 Init 10002e00(id, library) builds the minute hand (+3c60), the hour
//   hand (+3c64), the pendulum (+3c68) and the drawer (+3c6c) inline and gives each
//   +2d8(GetNewSessionID(4000), library); its own id is not used. Destructor 10002d30.
// 'hmminute' Sprite_HC_MinuteHand (0x3c6c): Init 10002970, Draw 10002af0, Host +8 10002b80.
// 'hmhour' Sprite_HC_HourHand (0x3c6c): Init 100025c0, Draw 100024d0, Host +8 10002710.
// 'hmpendulum' Sprite_HC_Pendulum (0x3c6c): Init 10002140, Draw AlpoSprite::Draw, Host +8 100022d0.
// 'hmdrawer' Sprite_HC_Drawer (0x3c74, head +3c68, byte +3c60 cleared): Init 10001e10, Draw
//   10001fc0 (AlpoSprite::Draw while it has a strip), Host +8 10001fa0.
// 'hmeyes' Sprite_Eyes (0x3c6c; made inline, constructor 10001110 uncalled): Init 10001240,
//   Draw AlpoSprite::Draw, Host +8 100013b0.
// 'hmbat' Sprite_Bat (0x3c7c, head +3c70; constructor 10001430): Init 10001570 (registered,
//   not moved into the scene), Start 100017b0 (called by the Area's RunUpdate), Host +8
//   10001650. Its tail: +3c60 x, +3c64 y, +3c68 direction (1 or -1), +3c6c flying.
// 'hmbonez' Sprite_SleepingMrBonez over the EXE Sprite_AreaHost 4204e0 (0x3c7c, head +3c70;
//   made inline, constructor 100018f0 uncalled): the mini-game host in Area +21c. +2d8
//   SetVisible 10001bb0 (+3c68), +2dc Init 10001a60, +2e0 10001bd0 (ret 4), Draw 10001bc0
//   (AlpoSprite::Draw while +3c68), Host +8 10001bf0.
// The module's GetHour (100031a0) and GetMinute (100031d0) helpers are referenced by nothing.
const SIZE={hmclock:0x3c7c,hmminute:0x3c6c,hmhour:0x3c6c,hmpendulum:0x3c6c,hmdrawer:0x3c74,hmeyes:0x3c6c,hmbat:0x3c7c,hmbonez:0x3c7c};
const HEAD={hmclock:0x3c70,hmminute:0x3c60,hmhour:0x3c60,hmpendulum:0x3c60,hmdrawer:0x3c68,hmeyes:0x3c60,hmbat:0x3c70,hmbonez:0x3c70};
const ROW={hmclock:'clock',hmminute:'minute',hmhour:'hour',hmpendulum:'pendulum',hmdrawer:'drawer',hmeyes:'eyes',hmbat:'bat',hmbonez:'bonez'};
// Inits: LoadInfo name, strip, layer, first group, the offset added to that group's bounds,
// whether the library clone is stored before LoadInfo (the eyes and the bat) and whether the
// sprite is moved into the current Area. The bat stops after Oberon::AddAlpo.
const ART={
 hmminute:['HauntedClockMinuteHand','\\Art\\Sprites\\MiniGames\\HauntedClock_MinuteHand.spr',-40000,'minutehandanim',[815,85],false],
 hmhour:['HauntedClockHourHand','\\Art\\Sprites\\MiniGames\\HauntedClock_HourHand.spr',-40000,'1still',[0,0],false],
 hmpendulum:['HauntedClockPendulum','\\Art\\Sprites\\MiniGames\\HauntedClock_Pendulum.spr',-40000,'pendulumstill',[806,195],false],
 hmdrawer:['HauntedClockDrawer','\\Art\\Sprites\\MiniGames\\HauntedClock_Drawer.spr',-30000,'clockdrawerCanim',[512,500],false],
 hmeyes:['PaintingEyes','\\Art\\Sprites\\Area\\HauntedMansion\\eyes.spr',-40000,'eyesanim',[0,0],true],
 hmbonez:['SleepingMrBonez','\\Art\\Sprites\\MiniGames\\MrBonez.spr',-40000,'MrBonesSleepIdleanim',[0,0],false],
 hmbat:['Bat','\\Art\\Sprites\\Area\\HauntedMansion\\Bat.spr',null,null,null,true]};
export const NATIVE_HAUNTED_MANSION_BAT_GROUPS=Object.freeze({right:'BatRightanim',left:'BatLeftanim'}); //10009c78, 10009c6c
const PARTS=[['field3c60','hmminute'],['field3c64','hmhour'],['field3c68','hmpendulum'],['field3c6c','hmdrawer']];
const cache=new WeakMap(),projected=new WeakSet();
function tables(module){if(!cache.has(module)){const t=nativeHauntedMansionTables(module);for(const [kind,name] of Object.entries(ROW))registerNativeScenePropTables(kind,t[name],t[name+'Host']);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
export const nativeHauntedMansionPropTables=tables;
export function nativeHauntedMansionPropView(raw,kind){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE[kind])throw Error('Native Haunted Mansion prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw),head=HEAD[kind];for(const o of[head,head+4,head+8])c.pointers.add(o);
 const tail=(rel,length,names)=>{const r=c.record(0x3c60,length);for(const [name,field] of names)Object.defineProperty(s,name,{configurable:true,get:()=>r[field],set:v=>{r[field]=v;}});};
 if(kind==='hmclock'){for(const o of[0x3c60,0x3c64,0x3c68,0x3c6c])c.pointers.add(o);tail(0,16,[['field3c60','field0'],['field3c64','field4'],['field3c68','field8'],['field3c6c','fieldc']]);}
 if(kind==='hmbat')tail(0,16,[['field3c60','field0'],['field3c64','field4'],['field3c68','field8'],['flag3c6c','flagc']]);
 if(kind==='hmbonez')tail(0,16,[['flag3c60','flag0'],['flag3c68','flag8']]);
 if(kind==='hmdrawer')tail(0,8,[['flag3c60','flag0']]);
 Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:c.record(head,12)});projected.add(actor);return actor;
}
const kindOf=actor=>nativeKitchenPropKind((actor.execution??actor).field0);
export function createNativeHauntedMansionProps(world){
 const fail=n=>{throw Error(`Native Haunted Mansion props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),rand=()=>call('nextRandom')>>2;
 const view=(actor,kind)=>nativeHauntedMansionPropView(actor,kind??kindOf(actor));
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Haunted Mansion props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeHauntedMansionPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeHauntedMansionProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const clone=library=>nil(library)?null:createNativeResourceLibrary(world).clone(library); //XLibraryList +8
 const id=()=>call('mapNativeLoadInfoId',4000); //GetNewSessionID(4000) 4ac930
 const self=(actor,slot,...a)=>invoke(actor,actor.execution.field0,slot,...a);
 const done=actor=>{const stack=actor.execution.field3c24.field114;return (stack.field90|0)<=(stack.field98|0);};
 const offset=(r,[dx,dy])=>({field0:(r.field0+dx)|0,field4:(r.field4+dy)|0,field8:(r.field8+dx)|0,fieldc:(r.fieldc+dy)|0});
 // GetLocalTime: wHour (+8) and wMinute (+a) of the SYSTEMTIME, sampled once per call.
 function localTime(){const b=new Uint8Array(16),r=call('getLocalTime',b);if(r?.then)fail('synchronous getLocalTime');const d=new DataView(b.buffer);return{hour:d.getUint16(8,true),minute:d.getUint16(10,true)};}
 const hourGroup=()=>{const h=localTime().hour;return `${h>12?h-12:h}still`;}; //sprintf("%dstill")
 // The frame-zero bounds of the strip's XAbstractDraw interface (+8 slot +c: Petz5Filmstrip::GetBounds 439490).
 function stripBounds(film,out){if(film.fieldc!==1)fail('a loaded Petz5Filmstrip for its bounds (439490)');return frames.rectangle(film,out,0);}
 // PetzNew(0x150), Petz5Filmstrip 434980(library), the module's subclass 5914/58f0, LoadFilmstrip 434c40.
 function strip(actor,library,path){const t=tables(actor.execution.field0.module),allocation=allocate(0x150);let film;
  try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,library);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  film.field0=t.film;film.field8=t.filmTexture;actor.execution.field3c24=film;films.load(film,Uint8Array.from(path+'\0',c=>c.charCodeAt(0)));}
 // Reset(0), PushGroup(group), GetBounds(group) moved by the class's offset, +2c (and +1f8).
 function playGroup(actor,group,shift,refresh=true){return scratch(actor,0x10,(h,raw,v)=>{const s=actor.execution;playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);
  self(actor,0x2c,offset(frames.namedRectangle(s.field3c24,v.record(0,16),group),shift));if(refresh)self(actor,0x1f8);});}
 const info=(actor,h,raw,id,name)=>self(actor,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,name),4); //LoadInfo 4c8f70, InitAlpoSprite
 // The inline constructors: the module's vbtables, the head, AlpoSprite(0) (MrBonez through
 // Sprite_AreaHost 4204e0, which writes the EXE tables and clears +3c60), the module tables, then
 // each class's own clears (the hands clear nothing).
 function construct(raw,module,kind){
  const t=tables(module),name=ROW[kind],actor=view(raw,kind),s=actor.execution,head=s['field'+HEAD[kind].toString(16)];
  s.field130=t[name+'Vb'];s.field3434=t[name+'HostVb'];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  if(kind==='hmbonez'){const e=NATIVE_SPRITE_AREA_HOST_TABLES;s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.member;head.field0=e.head;s.flag3c60=0;}
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];head.field0=t[name+'Head'];
  if(kind==='hmclock'){s.field3c60=null;s.field3c64=null;s.field3c68=null;s.field3c6c=null;}
  if(kind==='hmdrawer')s.flag3c60=0;
  if(kind!=='hmclock'&&kind!=='hmminute'&&kind!=='hmhour'){s.flag3665=0;s.flag3667=0;s.flag3668=Number(kind==='hmpendulum'||kind==='hmdrawer'||kind==='hmeyes');s.flag3669=0;}
  if(kind==='hmeyes'||kind==='hmbat')s.flag366a=0;
  if(kind==='hmbat'){s.field3c60=0;s.field3c64=0;s.field3c68=0;s.flag3c6c=0;}
  if(kind==='hmbonez')s.flag3c68=1;
  return actor;
 }
 const make=(module,kind)=>{const raw=allocate(SIZE[kind]);try{return construct(raw,module,kind);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}};
 // The parts' Inits +2d8(id, library), MrBonez +2dc, the eyes 10001240 and the bat 10001570.
 function initArt(actor,id,library){const kind=kindOf(actor);actor=view(actor,kind);const [name,path,layer,group,shift,cloneFirst]=ART[kind];
  scratch(actor,0x440,(h,raw)=>{const s=actor.execution;if(cloneFirst)s.field4=clone(library);info(actor,h,raw,id,name);if(!cloneFirst)s.field4=clone(library);strip(actor,s.field4,path);register(actor);});
  if(kind==='hmbat')return;const s=actor.execution;here(actor);s.field3b6c=layer;s.flag3b78=1;return playGroup(actor,group,shift);}
 // Sprite_HauntedClock +2d8 10002e00(id, library): the four parts, then each +2d8(GetNewSessionID(4000), library).
 function initClock(actor,_id,library){actor=view(actor,'hmclock');const s=actor.execution,module=s.field0.module;
  for(const [key,kind] of PARTS)s[key]=make(module,kind);
  for(const [key] of PARTS)self(s[key],0x2d8,id(),library);}
 // Bat Start 100017b0: flying; direction 1 or (odd draw) -1; y = 200 - r%50; Reset; rightward
 // "BatRightanim" from x 0, leftward "BatLeftanim" from x 1024; layer 0; the strip's frame-zero
 // bounds moved to (x, y) through +2c; MoveAlpoToHere; +1f8.
 function startBat(actor){actor=view(actor,'hmbat');const s=actor.execution;s.flag3c6c=1;s.field3c68=rand()%2!==0?-1:1;s.field3c64=(200-rand()%50)|0;
  return scratch(actor,0x10,(h,raw,v)=>{playback.reset(s.field3c24,0);
   if((s.field3c68|0)>0){playback.selectNamed(s.field3c24,NATIVE_HAUNTED_MANSION_BAT_GROUPS.right);s.field3c60=0;}else{playback.selectNamed(s.field3c24,NATIVE_HAUNTED_MANSION_BAT_GROUPS.left);s.field3c60=0x400;}
   s.field3b6c=0;s.flag3b78=1;self(actor,0x2c,offset(stripBounds(s.field3c24,v.record(0,16)),[s.field3c60|0,s.field3c64|0]));here(actor);self(actor,0x1f8);});}
 // The Host +8 bodies after (or around) AlpoSprite::RunUpdate; base runs it.
 function* hostUpdateTask(actor,base){const kind=kindOf(actor);actor=view(actor,kind);const s=actor.execution;
  if(kind==='hmclock'){yield* base(actor);return;} //10003200: AlpoSprite::RunUpdate
  if(kind==='hmdrawer'){yield* base(actor);self(actor,0x1f8);return;} //10001fa0
  if(kind==='hmeyes'){yield* base(actor);if(done(actor))playGroup(actor,'eyesanim',[0,0]);return;} //100013b0: +1f8 only after a replay
  if(kind==='hmbonez'){yield* base(actor);if(done(actor)&&(Number(self(actor,0x2b8,5))&255)&&(s.flag3c68&255))playGroup(actor,'MrBonesSleepIdleanim',[0,0],false);self(actor,0x1f8);return;} //10001bf0
  if(kind==='hmpendulum'){if(done(actor))playGroup(actor,'pendulumstill',[806,195],false);yield* base(actor);self(actor,0x1f8);return;} //100022d0: the replay comes first
  if(kind==='hmminute'){const {minute}=localTime();yield* base(actor);scratch(actor,0x10,(h,raw,v)=>self(actor,0x2c,offset(frames.rectangle(s.field3c24,v.record(0,16),minute),[822,85])));self(actor,0x1f8);return;} //10002b80: 7 pixels right of where it draws
  if(kind==='hmhour'){yield* base(actor);const group=hourGroup();playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group); //10002710
   scratch(actor,0x10,(h,raw,v)=>{const b=stripBounds(s.field3c24,v.record(0,16)),r={field0:(b.field0-50+815)|0,field4:(b.field4-50+85)|0,field8:(b.field8+50+815)|0,fieldc:(b.fieldc+50+85)|0};
    self(actor,0x48,r,1);self(actor,0x2c,r);self(actor,0x1f8);self(actor,0x48,r,1);});return;}
  if(kind==='hmbat'){yield* base(actor);if(!(s.flag3c6c&255))return; //10001650
   if(done(actor)){playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,(s.field3c68|0)>0?NATIVE_HAUNTED_MANSION_BAT_GROUPS.right:NATIVE_HAUNTED_MANSION_BAT_GROUPS.left);}
   const x=s.field3c60|0;if(x>0x41a||x< -25){s.flag3c6c=0;return;}
   s.field3c60=(x+Math.imul(5+rand()%4,s.field3c68|0))|0;
   if(Number(self(actor,0x2b8,5))&255){if(Number(self(actor,0x2b8,50))&255)s.field3c64=(s.field3c64+5+rand()%4)|0;else s.field3c64=(s.field3c64-5-rand()%4)|0;}
   scratch(actor,8,(h,raw,v)=>self(actor,0x38,v.record(0,8),s.field3c60|0,s.field3c64|0));self(actor,0x1f8);return;}
  fail(`a Host RunUpdate for ${kind}`);}
 // Root +74. The hands draw the current time at the clock face (815, 85): the hour hand pushes
 // its "%dstill" group again first, the minute hand draws frame wMinute; both with
 // DrawFilmstripImage 435540(frame, destination, rect, rect, 0xfd). The +28 call between is
 // GetDrawRect, whose result is unused.
 function draw(actor,clip,bounds,destination,flags){const kind=kindOf(actor);actor=view(actor,kind);const s=actor.execution,drawing=createNativeToyDrawing(world);
  if(kind==='hmbonez'){if(!(s.flag3c68&255))return;return drawing.drawAlpo(actor,clip,bounds,destination,flags);} //10001bc0
  if(kind==='hmhour'||kind==='hmminute'){const time=localTime();if(nil(s.field3c24))return;
   return scratch(actor,0x10,(h,raw,v)=>{let film=s.field3c24,rect,frame;
    if(kind==='hmhour'){const group=hourGroup();playback.reset(film,0);playback.selectNamed(film,group);rect=offset(frames.namedRectangle(film,v.record(0,16),group),[815,85]);frame=(film.field112<<16)>>16;}
    else{rect=offset(frames.rectangle(film,v.record(0,16),time.minute),[815,85]);frame=time.minute;}
    if(film instanceof Uint8Array)film=createNativeTextureBitmapStorage(film);
    return createNativeTextureDrawing(world).draw(film,frame,destination,rect,rect,0xfd);});}
  if(nil(s.field3c24))return; //AlpoSprite::Draw 4ac7e0 (the drawer's 10001fc0 tests the strip first)
  return drawing.drawAlpo(actor,clip,bounds,destination,flags);}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeHauntedMansionPropVirtual!==undefined)return call('invokeNativeHauntedMansionPropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);if(!ROW[kind])return call('invokeUnknownNativeHauntedMansionPropVirtual',actor,table,slot,...args);
  actor=view(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1;
  if(kind==='hmbonez'){if(slot===0x2d8){s.flag3c68=Number(args[0])&255;return;}if(slot===0x2dc)return initArt(actor,...args);if(slot===0x2e0)return;}
  else if(kind==='hmclock'){if(slot===0x2d8)return initClock(actor,...args);}
  else if(slot===0x2d8)return initArt(actor,...args);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x34){const out=args[0];out.field0=(((s.field148+s.field140)|0)/2)|0;out.field4=(((s.field14c+s.field144)|0)/2)|0;return out;} //XSprite::GetDrawPoint 48d490 (every class's +34 thunk 10004766): AlpoSprite physics asks it of a prop off the screen
  // The hands and the clock keep AlpoSprite's defaults (+3665..+366a all 1), so the input phase asks these.
  if(slot===0x21c)return s.field3c38;
  if(slot===0x1d0)return !nil(s.field3c38)&&nil(s.field3c48)?1:0;
  if(slot===0x1d4)return nil(s.field3c38)&&!nil(s.field3c48)?1:0;
  if(slot===0x1d8)return s.flag3b9c;
  if(slot===0x228)return s.field3bb0||s.field3bb8||s.field3bb4||s.field3bbc?{field0:s.field3bb0,field4:s.field3bb4,field8:s.field3bb8,fieldc:s.field3bbc}:self(actor,0x28); //420970
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //SetDirty(rect,bool) 4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return (rand()%100)<args[0]?1:0; //420b90
  if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]|0; //AlpoSprite::GetAdjective 4206c0
  if(slot===0x68)return s.flag1c8&255; //XSprite::GetShouldIBeDeleted 420c90
  // A press on the clock grabs a hand (RF-858CDE71): AlpoSprite::RunClicks asks GetGrabCurs 4206a0,
  // RunClicksClicked 405ce0 (ret), SetVelocity 4a89e0 and RunClicksGrabbed/Dropped 4a76f0/4a7720.
  if(slot===0x180)return s.field366c;
  if(slot===0x194)return;
  if(slot===0x298)return setNativeAlpoVelocity(actor,...args);
  if(slot===0x198)return createNativeToyPickup(world,invoke).basePickup(actor);
  if(slot===0x19c)return createNativeToyPickup(world,invoke).baseRelease(actor);
  if(slot===0x2ac)return createNativeAlpoEventSound(world,invoke).surface(actor); //PlaySurfaceContactSound 4a9320 (PlayFoleySound's release sound)
  // PlayFoleySound, SetHolder 4a86e0 and SetUsed as for every scene prop; their own calls come back here.
  if(slot===0x2a8||slot===0x220||slot===0x274)return createNativeToyUpdateVirtuals(Object.assign(Object.create(world),{invokeUnknownNativeToyUpdateVirtual:(a,t,n,...x)=>nativeKitchenPropKind(t)?.startsWith('hm')&&n!==0x2a8&&n!==0x220&&n!==0x274?invoke(a,t,n,...x):call('invokeUnknownNativeToyUpdateVirtual',a,t,n,...x)}))(actor,table,slot,...args);
  if(world.invokeUnknownNativeHauntedMansionPropVirtual===undefined)fail(`${kind} slot 0x${slot.toString(16)}`);
  return call('invokeUnknownNativeHauntedMansionPropVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1){const kind=kindOf(actor);if(!ROW[kind])fail('its own destructor table');actor=view(actor,kind);const s=actor.execution,t=tables(s.field0.module),name=ROW[kind],vb=s.field130;
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];s['field'+(vb.field4+0x130).toString(16)].field0=t[name+'Head'];
  if(kind==='hmclock')for(const [key] of PARTS){const part=s[key];if(!nil(part)){deleteActor(part,1);s[key]=null;}}
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD[kind].toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{construct,make,initArt,initClock,startBat,hostUpdateTask,draw,invoke,deleteActor,view,allocate,localTime};
}
for(const kind of Object.keys(ROW))registerNativeScenePropModule(kind,{view:raw=>nativeHauntedMansionPropView(raw,kind),factory:createNativeHauntedMansionProps});
