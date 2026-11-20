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
import {nativeAsianTempleTables} from './native-asian-temple-construction.js';
// AsianTemple.env's three AlpoSprite classes, in the shared scene prop registry.
//
// 'atmonkey': Sprite_SleepingMonkey (0x3c74 bytes, head +3c68), a Sprite_AreaHost
// (EXE 4204e0) made by RealGoToArea 10002560 into Area +21c: root 45f0 (+0 deleting
// destructor 10001200, +74 Draw 10001530, +188 GetClassID 100011f0 = 0xd1, +2d8
// SetVisible 10001520, +2dc Init 10001270, +2e0 a second Init 100013e0 with a null
// library that nothing in the module calls), Host 45bc (+8 RunUpdate 10001560), 45ac, head 459c.
// 'atweather': Sprite_AT_Weather (0x3c94 bytes, head +3c88; constructor 10001620):
// root 496c (+0 10001710, +74 Draw 10001780, +188 10001700, +2d8 Init 100017b0),
// Host 4938 (+8 RunUpdate 10001990), 4928, head 4918.
// 'atcloudy': Sprite_DayToCloudy_AT (0x3c6c bytes, head +3c60; made inline by
// InitTempAlpo 10002700): root 4cb0 (+0 10001bb0, +74 Draw 10001da0 = AlpoSprite::Draw,
// +188 10001ba0, +2d8 Init 10001c20), Host 4c7c (+8 10001d80: only +1f8), 4c6c, head 4c5c.
// Each Draw other than the cloud's draws only while the visible byte +3c60 is set.
const fixed=address=>Object.freeze({address});
// EXE Sprite_AreaHost tables (4204e0): root 5a7e10, Host 5a7ddc, 5a7dcc, head 5a7dbc.
export const NATIVE_SPRITE_AREA_HOST_TABLES=Object.freeze({root:fixed(0x5a7e10),host:fixed(0x5a7ddc),member:fixed(0x5a7dcc),head:fixed(0x5a7dbc)});
const SIZE={atmonkey:0x3c74,atweather:0x3c94,atcloudy:0x3c6c},HEAD={atmonkey:0x3c68,atweather:0x3c88,atcloudy:0x3c60};
const TAIL={atmonkey:8,atweather:0x28,atcloudy:0};
const ROW={atmonkey:'monkey',atweather:'weather',atcloudy:'cloudy'};
const cache=new WeakMap(),projected=new WeakSet();
function tables(module){if(!cache.has(module)){const t=nativeAsianTempleTables(module);for(const [kind,name] of Object.entries(ROW))registerNativeScenePropTables(kind,t[name],t[name+'Host']);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
export const nativeAsianTemplePropTables=tables;
export function nativeAsianTemplePropView(raw,kind){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE[kind])throw Error('Native AsianTemple prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor)||kind==='atcloudy')return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw),head=HEAD[kind];for(const o of[head,head+4,head+8])c.pointers.add(o);
 const tail=c.record(0x3c60,TAIL[kind]),flag=(name,rel)=>Object.defineProperty(s,name,{configurable:true,get:()=>tail[rel],set:v=>{tail[rel]=v;}});
 flag('flag3c60','flag0');if(kind==='atweather')flag('flag3c81','flag21');
 Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:c.record(head,12)});projected.add(actor);return actor;
}
const kindOf=actor=>nativeKitchenPropKind((actor.execution??actor).field0);
export function createNativeAsianTempleProps(world){
 const fail=n=>{throw Error(`Native AsianTemple props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),rand=()=>call('nextRandom')>>2;
 const view=(actor,kind)=>nativeAsianTemplePropView(actor,kind??kindOf(actor));
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native AsianTemple props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeAsianTemplePropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeAsianTempleProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const clone=library=>nil(library)?null:createNativeResourceLibrary(world).clone(library); //XLibraryList +8
 // PetzNew(0x150), Petz5Filmstrip 434980(library), the module's subclass 490c/48e8, LoadFilmstrip 434c40.
 function strip(actor,library,path){const t=tables(actor.execution.field0.module),allocation=allocate(0x150);let film;
  try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,library);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  film.field0=t.film;film.field8=t.filmTexture;actor.execution.field3c24=film;films.load(film,path);}
 // Reset(0), PushGroup(group), Get_ShlGlobals, GetBounds(group) and +2c.
 const showGroup=(actor,v,group)=>{const s=actor.execution;playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);call('getShlGlobals');invoke(actor,s.field0,0x2c,frames.namedRectangle(s.field3c24,v.record(0,16),group));};
 const info=(actor,h,raw,id,name)=>invoke(actor,actor.execution.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,name),4); //LoadInfo 4c8f70, InitAlpoSprite
 // The inline constructors: the module's vbtables, the head, AlpoSprite(0) (for the monkey
 // through Sprite_AreaHost 4204e0, which writes the EXE tables and clears +3c60), then the module tables.
 function construct(raw,module,kind){
  const t=tables(module),name=ROW[kind],actor=view(raw,kind),s=actor.execution,head=s['field'+HEAD[kind].toString(16)];
  s.field130=t[name+'Vb'];s.field3434=t[name+'HostVb'];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  if(kind==='atmonkey'){const e=NATIVE_SPRITE_AREA_HOST_TABLES;s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.member;head.field0=e.head;s.flag3c60=0;}
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];head.field0=t[name+'Head'];
  for(const o of kind==='atcloudy'?[0x3665,0x3667,0x3668,0x3669,0x366a]:[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;
  if(kind==='atmonkey')s.flag3c60=1;
  if(kind==='atweather'){s.flag3c60=0;nativeRuntimeMemoryFor(raw).bytes(raw,0x3c61,1)[0]=0;s.flag3c81=0;}
  return actor;
 }
 // Sprite_SleepingMonkey +2dc 10001270(id, library).
 function initMonkey(actor,id,library){actor=view(actor,'atmonkey');return scratch(actor,0x440,(h,raw,v)=>{const s=actor.execution;
  s.field4=clone(library);info(actor,h,raw,id,'SleepingMonkey');strip(actor,s.field4,'\\Art\\Sprites\\MiniGames\\SleepinMonkey.spr');
  register(actor);here(actor);s.field3b6c=-40000;s.flag3b78=1;showGroup(actor,createNativeHeapRecordViews(h,raw),'SleepIdleAnim');invoke(actor,s.field0,0x1f8);});}
 // Sprite_AT_Weather +2d8 100017b0(id, name, cloudy, library): "Temple<name><cloudy|night>" in
 // \Art\Sprites\Area\AsianTemple\Temple<name>.spr.
 const weatherGroup=(h,actor)=>{const b=h.bytes(actor,0x3c61,0x20),end=b.indexOf(0);if(end<0)fail('a terminated weather name');return 'Temple'+String.fromCharCode(...b.subarray(0,end))+((actor.execution.flag3c81&255)?'cloudy':'night');};
 function initWeather(actor,id,name,cloudy,library){actor=view(actor,'atweather');return scratch(actor,0x430,(h,raw,v)=>{const s=actor.execution,text=typeof name==='string'?name:String.fromCharCode(...name.subarray(0,name.indexOf(0)));
  const into=h.bytes(actor,0x3c61,0x20);if(text.length>=into.length)fail('a bounded weather name');into.set(Uint8Array.from(text+'\0',c=>c.charCodeAt(0)));s.flag3c81=Number(cloudy)&255;
  s.field4=clone(library);const path='\\Art\\Sprites\\Area\\AsianTemple\\Temple'+text+'.spr',group=weatherGroup(h,actor);
  info(actor,h,raw,id,'ATWeather');strip(actor,library,path);register(actor);here(actor);s.field3b6c=-40000;s.flag3b78=1;
  scratch(actor,0x10,(h2,raw2,v2)=>showGroup(actor,v2,group));invoke(actor,s.field0,0x1f8);});}
 // Sprite_DayToCloudy_AT +2d8 10001c20(id, library).
 function initCloudy(actor,id,library){actor=view(actor,'atcloudy');return scratch(actor,0x430,(h,raw)=>{const s=actor.execution;
  info(actor,h,raw,id,'DayToCloudy');s.field3b6c=-40000;s.flag3b78=1;s.field4=clone(library);strip(actor,s.field4,'\\Art\\Sprites\\Area\\AsianTemple\\DayToCloudy.spr');
  playback.reset(s.field3c24,0);register(actor);here(actor);});}
 const done=actor=>{const stack=actor.execution.field3c24.field114;return (stack.field90|0)<=(stack.field98|0);};
 // Weather Host RunUpdate 10001990 before AlpoSprite::RunUpdate: when the strip has played out,
 // the group again. (Nothing at all runs while the sprite is hidden.)
 function weatherBeforeUpdate(actor){actor=view(actor,'atweather');const h=nativeRuntimeMemoryFor(actor),group=weatherGroup(h,actor);if(!done(actor))return;scratch(actor,0x10,(h2,raw,v)=>showGroup(actor,v,group));}
 // Monkey Host RunUpdate 10001560 after AlpoSprite::RunUpdate: when the strip has played out, a
 // 5% draw (+2b8(5)) and, while visible, "SleepIdleAnim" again.
 function monkeyAfterUpdate(actor){actor=view(actor,'atmonkey');const s=actor.execution;if(!done(actor))return;if(!(Number(invoke(actor,s.field0,0x2b8,5))&255))return;if(!(s.flag3c60&255))return;
  scratch(actor,0x10,(h,raw,v)=>{playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,'SleepIdleAnim');invoke(actor,s.field0,0x2c,frames.namedRectangle(s.field3c24,v.record(0,16),'SleepIdleAnim'));});}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeAsianTemplePropVirtual!==undefined)return call('invokeNativeAsianTemplePropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);if(!ROW[kind])return call('invokeUnknownNativeAsianTemplePropVirtual',actor,table,slot,...args);
  actor=view(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1;
  if(kind==='atmonkey'){if(slot===0x2d8){s.flag3c60=Number(args[0])&255;return;}if(slot===0x2dc)return initMonkey(actor,...args);}
  if(kind==='atweather'&&slot===0x2d8)return initWeather(actor,...args);
  if(kind==='atcloudy'&&slot===0x2d8)return initCloudy(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //SetDirty(rect,bool) 4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return rand()%100<args[0]; //420b90
  return call('invokeUnknownNativeAsianTemplePropVirtual',actor,table,slot,...args);
 }
 // 10001200/10001710/10001bb0: the class tables again (10001230/10001740/10001be0), ~AlpoSprite
 // 4a6bf0, ~XSmartObject on the head, and bit 0 frees.
 function deleteActor(actor,flags=1){const kind=kindOf(actor);if(!ROW[kind])fail('its own destructor table');actor=view(actor,kind);const s=actor.execution,t=tables(s.field0.module),name=ROW[kind],vb=s.field130;
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];s['field'+(vb.field4+0x130).toString(16)].field0=t[name+'Head'];
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD[kind].toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{construct,initMonkey,initWeather,initCloudy,weatherBeforeUpdate,monkeyAfterUpdate,invoke,deleteActor,view,allocate};
}
for(const kind of Object.keys(ROW))registerNativeScenePropModule(kind,{view:raw=>nativeAsianTemplePropView(raw,kind),factory:createNativeAsianTempleProps});
