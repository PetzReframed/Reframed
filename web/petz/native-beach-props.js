import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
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
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {NATIVE_SPRITE_PROP_TABLES} from './native-back-yard-props.js';
import {nativeBeachTables} from './native-beach-construction.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeToyClassOverrides,isNativeToyClassKind} from './native-toy-class-overrides.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {wideBeachWaveBounds} from './native-wide-beach-wave.js';
// Beach.env's three AlpoSprite classes, in the shared scene prop registry.
//
// 'bhcloud': the drifting clouds (the module's RTTI calls the class Sprite_Clds; 0x3c74 bytes,
// head +3c68, constructor 10001b50): root 668c (+0 deleting destructor 10001c50, +188
// 10001c30 = 0xd1, +2d8 Init 10001c90 (LoadInfo "Clouds", BeachClouds.spr, AddAlpo), +2dc
// Start 10001e80(rightward), +2e0 10001c40 (true)), Host 6658 (+8 10001d90). +3c60 is the
// cloud type (Cloud1A or Cloud2A).
// 'bhplane': the plane (RTTI Sprite_Plns; 0x3c6c bytes, head +3c60, built inline by
// InitTempAlpo): root 6a18 (+0 10002220, +188 10002200, +2d8 Init 10002260 (LoadInfo
// "Planes", BeachPlanes.spr, AddAlpo), +2dc Start 100023e0(fast, rightward), +2e0 10002210),
// Host 69e4 (+8 10002340).
// 'bhwave': the Ocean Wave, Sprite_Wave over the EXE Sprite_Prop (0x3cdc bytes, head +3cd0):
// root 6ee8 (+0 10003410, +2dc Start 10001ab0; +2d8 InitProp and +2e0 Reset stay Sprite_Prop's),
// Host 6eb4 (+8 RunUpdate 10001110). Its own tail: +3ca8 the crest frame, +3cac the
// XTSmartPtr<AlpoSprite> of the toy it carries off (table 6624, pointer +3cb8), +3cbc/+3cc0
// that toy's point, +3cc4 its sinking speed and +3cc8 the point's offset from its top.
const SIZE={bhcloud:0x3c74,bhplane:0x3c6c,bhwave:0x3cdc},HEAD={bhcloud:0x3c68,bhplane:0x3c60,bhwave:0x3cd0},ROW={bhcloud:'cloud',bhplane:'plane',bhwave:'wave'};
const CLOUDS=['Cloud1A','Cloud2A'],CLOUD_LAYER=[1000,2000,3000],CLOUD_SPEED=[1.2,0.8,0.4]; //10009144, 100065d8, 100065e0
// 1000914c: "planeright", "planeleft", then (the next table, 10009154) "Green Shell", "Purple Shell".
const PLANE_BOUNDS=['planeright','planeleft','Green Shell','Purple Shell'],PLANE_SPEED=[2.0,1.6]; //100065f0
const PI=Math.PI; //10009938, copied from 100065c0 by the module's static initializer 10001000
const cache=new WeakMap(),projected=new WeakSet();
function tables(module){if(!cache.has(module)){const t=nativeBeachTables(module);for(const [kind,name] of Object.entries(ROW))registerNativeScenePropTables(kind,t[name],t[name+'Host']);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
export const nativeBeachPropTables=tables;
// The wave keeps the Sprite_Prop tail (+3c60..+3ca7, as the Back Yard's blinds) and adds its own.
export function nativeBeachPropView(raw,kind){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE[kind])throw Error('Native Beach prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw),head=HEAD[kind];for(const o of[head,head+4,head+8])c.pointers.add(o);
 if(kind==='bhcloud'){const tail=c.record(0x3c60,8);Object.defineProperty(s,'field3c60',{configurable:true,get:()=>tail.field0,set:v=>{tail.field0=v;}});}
 if(kind==='bhwave'){for(const o of[0x3c80,0x3c8c,0x3c98,0x3cac,0x3cb0,0x3cb4,0x3cb8])c.pointers.add(o);const tail=c.record(0x3c60,0x70);
  for(const [name,rel] of[['flag3c60','flag0'],['field3c64','field4'],['flag3c68','flag8'],['field3c6c','fieldc'],['field3c70','field10'],['field3c74','field14'],['field3c78','field18'],['flag3c7c','flag1c'],
   ['field3c80','field20'],['field3c84','field24'],['field3c88','field28'],['field3c8c','field2c'],['field3c90','field30'],['field3c94','field34'],['field3c98','field38'],['field3c9c','field3c'],['field3ca0','field40'],
   ['field3ca8','field48'],['field3cbc','field5c'],['field3cc0','field60'],['field3cc4','field64'],['field3cc8','field68']])
   Object.defineProperty(s,name,{configurable:true,get:()=>tail[rel],set:v=>{tail[rel]=v;}});
  Object.defineProperty(s,'field3cac',{configurable:true,value:c.record(0x3cac,16)});}
 Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:c.record(head,12)});projected.add(actor);return actor;
}
const kindOf=actor=>nativeKitchenPropKind((actor.execution??actor).field0);
export function createNativeBeachProps(world){
 const fail=n=>{throw Error(`Native Beach props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),rand=()=>call('nextRandom')>>2;
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 const view=(actor,kind)=>nativeBeachPropView(actor,kind??kindOf(actor));
 const links=createNativeReferenceLink(world);
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Beach props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeBeachPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 // The EXE Sprite_Prop bodies the wave keeps, as ported for the Back Yard's blinds
 // (native-back-yard-props.js), with the wave's own virtuals: InitProp 4e9b20, Start 4e9d90
 // (no dependencies), Reset 4ea320 and the tail of RunUpdate 4e9c50.
 const propName=s=>(s.flag3c60&255)?((world.global66a820.flag220&255)?'PropXn':'PropXd'):'PropX';
 const named=(name,letter)=>name.slice(0,4)+String.fromCharCode(letter&255)+name.slice(5);
 const prop=()=>({
  initProp(actor,id,library,path,variants,holdMode,minimumHold,holdRange,dayNight){return scratch(actor,0x430,(h,raw)=>{const s=actor.execution;
   s.flag3c60=Number(dayNight)&255;invoke(actor,s.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,'Prop'),4);
   s.flag13d=0;s.field3b6c=-50000;s.flag3b78=1;s.field4=clone(library);
   const allocation=allocate(0x150);let film;try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
   s.field3c24=film;films.load(film,path);s.field3c64=variants|0;s.flag3c68=Number(holdMode)&255;s.field3c6c=minimumHold|0;s.field3c70=holdRange|0;register(actor);});},
  start(actor,count){const s=actor.execution,name=propName(s);if(inCurrent(actor))return;
   if(s.field3c84!==0||s.field3c90!==0||s.field3c9c!==0)fail('Sprite_Prop dependencies (AddDependency 4ea350 is not ported)');s.flag3b78=1;
   return scratch(actor,0x10,(h,raw,v)=>{const film=()=>actor.execution.field3c24;
    if(s.flag3c68&255){const half=Math.trunc(s.field3c64/2);if(half===0||s.field3c70===0)fail('Sprite_Prop integer divide by zero');s.field3c74=((rand()%half)<<1)|0;s.field3c78=((rand()%s.field3c70)+s.field3c6c)|0;
     const group=named(name,(s.field3c74+0x41)&255);jumpPush(film(),group);invoke(actor,s.field0,0x2c,frames.namedRectangle(film(),v.record(0,16),group));}
    else{if(s.field3c64===0)fail('Sprite_Prop integer divide by zero');const group=named(name,(rand()%s.field3c64+0x41)&255);jumpPush(film(),group);invoke(actor,s.field0,0x2c,frames.namedRectangle(film(),v.record(0,16),group));
     for(let i=1;i<count;i++)playback.selectNamed(film(),named(name,(rand()%s.field3c64+0x41)&255));}
    s.flag3c7c=0;here(actor);});},
  reset:actor=>toCrib(actor),
  propAfterUpdate(actor){const s=actor.execution,name=propName(s),stack=s.field3c24.field114,done=()=>(stack.field90|0)<=(stack.field98|0);
   if(done()&&!(s.flag3c7c&255)){if(s.flag3c68&255){if(s.field3c78!==0)s.field3c78=Math.max((s.field3c78-1)|0,0);else{s.flag3c7c=1;playback.selectNamed(s.field3c24,named(name,(s.field3c74+0x42)&255));}}else s.flag3c7c=1;}
   if(done()&&(s.flag3c7c&255))invoke(actor,s.field0,0x2e0);
   invoke(actor,s.field0,0x1f8);}});
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeBeachProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const clone=library=>nil(library)?null:createNativeResourceLibrary(world).clone(library);
 const shellRect=()=>{const r=call('getShlGlobals').field2ac;return[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom].map(x=>x|0);};
 const rect=actor=>{const s=actor.execution;return[s.field140|0,s.field144|0,s.field148|0,s.field14c|0];};
 const waterRect=(actor,r=rect(actor))=>{const b=wideBeachWaveBounds(world,actor,{field0:r[0],field4:r[1],field8:r[2],fieldc:r[3]});return[b.field0,b.field4,b.field8,b.fieldc];};
 const data=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 const inCurrent=actor=>{const host=actor.execution.field3b64;return !nil(host)&&castNativeStartupArea(host,world)===world.global66a820;}; //__RTDynamicCast(Host -> Area) == g_Oberon+10
 const toCrib=actor=>{const crib=createNativeAreaLookup(world).find(world.global66a810,'Crib');return createNativeSceneMembership(world).moveToArea(world.global66a810,actor,crib,-1);}; //GetArea("Crib") 4ced30, MoveAlpoToHost 4cdf00
 const outside=actor=>{const [l,t,r,b]=rect(actor),[sl,st,sr,sb]=shellRect();return !(l<sr&&t<sb&&r>sl&&b>st);};
 const ftol=x=>!Number.isFinite(x)||x< -(2**63)||x>=2**63?0:Math.trunc(x)|0;
 // +2c8 AlpoSprite::SmoothPolarOffset 4ac660 (as ported for the flying disks): move the draw point
 // by (r cos a, r sin a), carrying the fractions in +3be0/+3be8; a nonempty +3bb0 follows.
 function polar(actor,radius,angle){const d=data(actor),s=actor.execution;return scratch(actor,0x20,(h,raw,views)=>{
  const first=invoke(actor,s.field0,0x34,views.record(8,8)),fx=first.field0,fy=first.field4,second=invoke(actor,s.field0,0x34,views.record(0,8));
  const x=second.field0+Math.cos(angle)*radius,y=Math.sin(angle)*radius+second.field4;let ix=ftol(x),iy=ftol(y);
  d.setFloat64(0x3be0,(x-ix)+d.getFloat64(0x3be0,true),true);d.setFloat64(0x3be8,(y-iy)+d.getFloat64(0x3be8,true),true);
  ix=(ix+ftol(d.getFloat64(0x3be0,true)))|0;iy=(iy+ftol(d.getFloat64(0x3be8,true)))|0;
  d.setFloat64(0x3be0,d.getFloat64(0x3be0,true)-ftol(d.getFloat64(0x3be0,true)),true);d.setFloat64(0x3be8,d.getFloat64(0x3be8,true)-ftol(d.getFloat64(0x3be8,true)),true);
  invoke(actor,s.field0,0x38,views.record(0x10,8),ix,iy);
  if(s.field3bb0||s.field3bb8||s.field3bb4||s.field3bbc){const p=invoke(actor,s.field0,0x34,views.record(0x18,8)),dx=(p.field0-fx)|0,dy=(p.field4-fy)|0;s.field3bb0=(s.field3bb0+dx)|0;s.field3bb4=(s.field3bb4+dy)|0;s.field3bb8=(s.field3bb8+dx)|0;s.field3bbc=(s.field3bbc+dy)|0;}});}
 function construct(raw,module,kind){
  const t=tables(module),name=ROW[kind],actor=view(raw,kind),s=actor.execution,head=s['field'+HEAD[kind].toString(16)];
  s.field130=t[name+'Vb'];s.field3434=t[name+'HostVb'];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  if(kind==='bhwave'){ // Sprite_Prop::Sprite_Prop 4e97b0(0): three PetzNew(0) vectors, its tables and tail; then the wave's XTSmartPtr 10003c20.
   const e=NATIVE_SPRITE_PROP_TABLES;for(const o of[0x3c80,0x3c8c,0x3c98]){s['field'+(o+4).toString(16)]=0;s['field'+(o+8).toString(16)]=0;s['field'+o.toString(16)]=allocate(0);}
   s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.member;head.field0=e.head;
   for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;
   s.field3c64=1;s.flag3c68=0;s.field3c6c=0;s.field3c70=0;s.field3c74=0;s.field3c78=0;s.flag3c7c=1;s.flag3c60=0;
   const link=s.field3cac;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.waveLink;}
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];head.field0=t[name+'Head'];
  if(kind!=='bhwave')for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;
  if(kind==='bhcloud')s.field3c60=0;
  return actor;
 }
 const make=(module,kind)=>{const raw=allocate(SIZE[kind]);try{return construct(raw,module,kind);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}};
 // Cloud 10001c90 / plane 10002260 +2d8(id, library): LoadInfo(id, name, 4) through +1f4, the
 // library's clone in +4, the module's Petz5Filmstrip (69a8/6984) loaded into +3c24, AddAlpo.
 const ART={bhcloud:['Clouds','\\Art\\Sprites\\Area\\Beach\\'+(world.restoredRoomSet?.Beach?'Beach_Clouds.spr':'BeachClouds.spr')],bhplane:['Planes','\\Art\\Sprites\\Area\\Beach\\'+(world.restoredRoomSet?.Beach?'Beach_Planes.spr':'BeachPlanes.spr')]};
 function initArt(actor,id,library){const kind=kindOf(actor);actor=view(actor,kind);const [name,path]=ART[kind];return scratch(actor,0x434,(h,raw)=>{const s=actor.execution,t=tables(s.field0.module);
  invoke(actor,s.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,name),4);s.field4=clone(library);
  const allocation=allocate(0x150);let film;try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  film.field0=t.film;film.field8=t.filmTexture;s.field3c24=film;films.load(film,Uint8Array.from(path+'\0',c=>c.charCodeAt(0)));register(actor);});}
 // A random rectangle of the current Area's region 6 (its predicate +2c: +8 count, +10 rectangle).
 function regionRect(){const region=createNativeAreaPermissions(world).invoke(world.global66a820,world.global66a820.field0,0xb0,6);
  const count=nil(region.field2c)?region.field4|0:call('invokeNativeBeachRegionPredicate',region.field2c,8,region.field30)|0;if(count===0)fail('integer divide by zero (an empty region 6)');const i=rand()%count;
  let bounds;
  if(!nil(region.field2c))bounds=call('invokeNativeBeachRegionPredicate',region.field2c,0x10,region.field30,i);
  else{const h=nativeRuntimeMemoryFor(region.field0),b=h.bytes(region.field0,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);bounds=[0,4,8,12].map(o=>d.getInt32(o,true));}
  // Ambient sprites enter at the expanded edges without changing the sky region pets read.
  if(world.wideRoomActive?.()){const[left,,right]=shellRect();return[left,bounds[1],right,bounds[3]];}
  return bounds;}
 const jumpPush=(film,name)=>{const index=(frames.find(film,name)<<16)>>16;if(index>=0)frames.select(film,frames.find(film,name));playback.selectNamed(film,name);}; //GetCommentIndex, JumpCut 434fe0, PushGroup
 // Cloud Start 10001e80(rightward): unless already in the current Area, a random type (odd draw),
 // layer -50000 less 1000/2000, its group, placed just off region 6's left (rightward) or right
 // edge at a random height, speed (rand%40)*0.01 + 1.2/0.8, angle 0 or pi, MoveAlpoToHere.
 const cloudGroup=type=>world.restoredRoomSet?.Beach?['PropA','PropB','PropC'][type]:CLOUDS[type];
 function startCloud(actor,rightward){actor=view(actor,'bhcloud');const s=actor.execution,[left,top,right,bottom]=regionRect();if(inCurrent(actor))return;
  return scratch(actor,0x10,(h,raw,v)=>{const type=world.restoredRoomSet?.Beach?(rand()%100<50?rand()%2:rand()%3):rand()%2;s.field3c60=type;s.field3b6c=(-50000-CLOUD_LAYER[type])|0;s.flag3b78=1;playback.reset(s.field3c24,0);jumpPush(s.field3c24,cloudGroup(type));
   const b=frames.namedRectangle(s.field3c24,v.record(0,16),cloudGroup(type)),bl=b.field0,bt=b.field4,br=b.field8,bb=b.fieldc,half=x=>((x-(x>>31))|0)>>1;
   const y=world.restoredRoomSet?.Beach?top+rand()%(bottom-half(bb)):rand2(top,bottom),dx=Number(rightward)&255?(left-br)|0:(right-bl)|0,dy=(y-half(bb))|0;
   invoke(actor,s.field0,0x2c,{field0:(bl+dx)|0,field4:(bt+dy)|0,field8:(br+dx)|0,fieldc:(bb+dy)|0});
   const d=data(actor);d.setFloat64(0x3bd0,(rand()%40)*0.01+CLOUD_SPEED[type],true);d.setFloat64(0x3bd8,Number(rightward)&255?0:PI,true);here(actor);});}
 // Plane Start 100023e0(fast, rightward): unless already shown, layer -50000, the bounds of
 // 1000914c[(rightward ? 0 : 2) + !fast] (so a leftward plane asks for "Green Shell" or "Purple
 // Shell", which the strip lacks), placed off region 6's left or right edge, lowered by
 // rand % (region bottom - bounds bottom), "planeright" or "planeleft", speed
 // (rand%40)*0.01 + 2.0 (fast) or 1.6, angle 0 or pi, MoveAlpoToHere.
 function startPlane(actor,fast,rightward){actor=view(actor,'bhplane');const s=actor.execution,[left,,right,bottom]=regionRect(),slow=Number(!(Number(fast)&255)),right2=Number(rightward)&255;if(inCurrent(actor))return;
  return scratch(actor,0x10,(h,raw,v)=>{s.field3b6c=-50000;s.flag3b78=1;playback.reset(s.field3c24,0);
   const index=(right2?0:2)+slow,group=world.restoredRoomSet?.Beach?['PropA','PropB','PropC','PropD'][index]:PLANE_BOUNDS[index];
   const b=frames.namedRectangle(s.field3c24,v.record(0,16),group),bl=b.field0,bt=b.field4,br=b.field8,bb=b.fieldc,span=(bottom-bb)|0;if(span===0)fail('integer divide by zero');
   const dy=rand()%span,dx=right2?(left-br)|0:(right-bl)|0;jumpPush(s.field3c24,world.restoredRoomSet?.Beach?group:(right2?'planeright':'planeleft'));
   invoke(actor,s.field0,0x2c,{field0:(bl+dx)|0,field4:(bt+dy)|0,field8:(br+dx)|0,fieldc:(bb+dy)|0});
   const d=data(actor);d.setFloat64(0x3bd0,(rand()%40)*0.01+PLANE_SPEED[slow],true);d.setFloat64(0x3bd8,right2?0:PI,true);here(actor);});}
 // Cloud Host +8 10001d90 (after AlpoSprite::RunUpdate): its group again once played out, the
 // polar move, the Crib once off screen, +1f8 on every fifth tick. Plane 10002340: the move and
 // the Crib only (it never calls +1f8).
 function cloudAfterUpdate(actor){const s=actor.execution,stack=s.field3c24.field114,d=data(actor);if((stack.field90|0)<=(stack.field98|0))playback.selectNamed(s.field3c24,cloudGroup(s.field3c60));
  polar(actor,d.getFloat64(0x3bd0,true),d.getFloat64(0x3bd8,true));if(outside(actor))toCrib(actor);if(call('getShlGlobals').field368%5===0)invoke(actor,s.field0,0x1f8);}
 function planeAfterUpdate(actor){const d=data(actor);polar(actor,d.getFloat64(0x3bd0,true),d.getFloat64(0x3bd8,true));if(outside(actor))toCrib(actor);}
 // Wave Start 10001ab0(count): Sprite_Prop::Start, the crest frame (+3ca8 = frame + count/2 of
 // its sequence, GetCommentCount 4354d0), the carried toy released, SetDrawPoint(0, 0), +13d set, +1f8.
 function startWave(actor,count){if(world.nativeSceneOptions?.wavesDisabled(world.global66a820))return;actor=view(actor,'bhwave');const s=actor.execution;prop().start(actor,count);
  const frame=(s.field3c24.field112<<16)>>16,n=frames.count(s.field3c24,frame);s.field3ca8=(frame+(((n-(n>>31))|0)>>1))|0;
  const link=s.field3cac;if(!nil(link.fieldc)){if(link.field4!==link)links.detach(link);link.fieldc=null;}
  scratch(actor,8,(h,raw,v)=>{let x=0,y=0;if(world.restoredRoomSet?.Beach){const [left,,right,bottom]=shellRect();x=left+rand()%(right-left);const span=rand()%100<25?50:25;y=Math.max(bottom,500)+rand()%span;}return createNativeAlpoDrawPoint(actor,world).setDrawPoint(v.record(0,8),x,y);});s.flag13d=1;invoke(actor,s.field0,0x1f8);}
 // The toys the wave touches: InitToy +2d8, SetDrawPoint +38, delete +6c, and the toy classes' virtuals.
 function toyVirtual(toy,slot,...args){const t=toy.execution.field0;if(world.invokeNativeBeachToyVirtual!==undefined)return call('invokeNativeBeachToyVirtual',toy,t,slot,...args);
  if(slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).invoke(toy,t,slot,...args);if(slot===0x6c)return createNativeActorRemoval(world).invoke(toy,t,slot,...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(toy,world).setDrawPoint(...args);if(slot===0x18c)return createNativeGoalGiftFilter(world).child(toy,t,slot,...args);
  return isNativeToyClassKind(t)?createNativeToyClassOverrides(world).virtual(toy,t,slot,...args):createNativeToyUpdateVirtuals(world)(toy,t,slot,...args);}
 const ANY=Object.freeze({address:0x5a79b8}); //Match vtable
 // Every class an Area holds keeps AlpoSprite::GetAdjective 4206c0 (+18c, +3ac4) and
 // XSprite::GetShouldIBeDeleted 420c90 (+68, +1c8).
 const adjective=(sprite,n)=>sprite.execution['field'+(0x3ac4+Math.imul(n,4)).toString(16)]|0;
 const sightVirtual=(a,t,slot,...x)=>{if(slot===0x18c)return adjective(a,x[0]);if(slot===0x68)return a.execution.flag1c8&255;throw Error(`Native Beach AdjMatch requires slot 0x${slot.toString(16)}.`);};
 // A module copy of 41b990 / Host::GetHostList 4c0c90 over the current Area (flags 0) into a pointer list.
 function areaList(h,views,offset,predicate,test){views.pointers.add(offset);const vector=views.record(offset,12);vector.field0=allocate(0);vector.field4=0;vector.field8=0;
  const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return test;const x=o[k];return typeof x==='function'?x.bind(world):x;}}));
  try{query.query(world.global66a820,vector,predicate,0);const list=[];for(let i=0;i<(vector.field4|0);i++)list.push(h.readPointer(vector.field0,i*4));return list;}
  finally{call('freeNativePetConstruction',vector.field0);vector.field0=null;}}
 const overlap=(a,b)=>a[0]<b[2]&&a[1]<b[3]&&a[2]>b[0]&&a[3]>b[1];
 const within=(z,r)=>r[0]>=z[0]&&r[0]<=z[2]&&r[1]>=z[1]&&r[1]<=z[3]&&r[2]>=z[0]&&r[2]<=z[2]&&r[3]>=z[1]&&r[3]<=z[3];
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // 10001495..10001538: what the wave washes up (each step a +2b8 percent draw).
 function washedUp(wave){const c=n=>Number(invoke(wave,wave.execution.field0,0x2b8,n))&255;
  if(c(50)){if(c(95))return c(50)?'Driftwood':'Fish Bone';return c(50)?(c(50)?'Red Boomerang':'Plate of Leftovers'):(c(50)?'Catz Plush':'Dogz Plush');}
  return c(50)?(c(50)?'Red Shell':'White Shell'):(c(50)?'Hermit Crab':'Purple Shell');}
 function loadToy(h,name){const path=Uint8Array.from('\\Resource\\Toyz\\'+name+'.toy\0',ch=>ch.charCodeAt(0));
  const loaded=world.loadNativeBeachToy===undefined?createNativeDownloadLoading(world,h).load(2,path,0):call('loadNativeBeachToy',2,path,0);if(nil(loaded))return null;
  const captured=loaded?.execution?.field0??loaded?.field0;if(world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(captured)||nativeAdoptionBallKind(captured)||nativeStarterToyKind(captured)))return loaded; //a known toy class casts to itself, as in Host::InitFillToyz 4c0a80
  return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');} //DLLNew 463600, __RTDynamicCast XDownload -> ToySprite
 // Wave Host +8 10001110 after Sprite_Prop::RunUpdate 4e9c50.
 // - Every twentieth tick, each pet (+10) whose rectangle overlaps the wave's gets event 14 from
 //   the wave (+790(14, wave, EmptySprite)).
 // - On the crest frame (+3ca8) it counts the Area's toys of adjective 0 == 6 that are not
 //   adjective 2 == 16 or 28 (AdjMatch). With at most five and a 4% draw, or at most ten and a
 //   2% draw, it washes a toy up at its draw point (InitToy, MoveAlpoToHere, velocity
 //   (rand2(-5,5), -30), SetUsed(wave)). Otherwise, with no toy carried yet, the first toy lying
 //   inside [x-60, top, x+60, min(top+30, bottom-1)] with adjective 8 <= 50 and adjective 4 != 100
 //   is caught; every other toy inside the wave gets a velocity drifting by rand2(-2,2) per toy
 //   (from rand2(-5,5)) and, with a 20% draw, SetUsed(wave).
 // - A carried toy sinks (speed up to 4, x by rand2(-1,1)) until its top passes the bottom of
 //   the screen, and is then deleted.
 function waveAfterUpdate(actor){actor=view(actor,'bhwave');const s=actor.execution,shell=call('getShlGlobals');
  if(world.nativeSceneOptions?.wavesDisabled(world.global66a820)){const link=s.field3cac;if(!nil(link.fieldc)){if(link.field4!==link)links.detach(link);link.fieldc=null;}if(inCurrent(actor))toCrib(actor);return;}
  return scratch(actor,0x80,(h,raw,views)=>{
   if(shell.field368%20===0){const base=createNativeSceneCandidateQuery(world);const pets=areaList(h,views,0x20,{field0:ANY,fieldc:0},(f,t,slot,a)=>{if(t!==ANY)return call('invokeNativeSceneCandidatePredicate',f,t,slot,a);if(slot===0x14)return 1;if(nil(a)||(Number(base.invokeActor(a,0x68))&255))return null;return a;});
    for(const p of pets){if(!(Number(createNativeGoalTargetTypes(world).invoke(p,p.execution.field0,0x10))&255))continue;if(!overlap(waterRect(actor),rect(p)))continue;
     createNativePetEventInsertion(world).invoke(p,p.execution.field0,0x790,14,actor,empty());}}
   const point=invoke(actor,s.field0,0x34,views.record(0,8)),px=point.field0,py=point.field4;
   if(((s.field3c24.field112<<16)>>16)===(s.field3ca8|0)){
    const predicates=createNativeAdjectivePredicate(world),match=predicates.construct(h.bytes(raw,0x2c,0x34),0);let list;
    try{predicates.append(match,0,0,6);predicates.append(match,2,3,16);predicates.append(match,2,3,28);
     const proxy=Object.create(world);proxy.invokeNativeAdjectivePredicateActorVirtual=sightVirtual;
     list=areaList(h,views,0x20,match,(p,t,slot,...a)=>createNativeAdjectivePredicate(proxy).invoke(p,t,slot,...a));}
    finally{predicates.destroy(match);}
    const count=list.length,c=n=>Number(invoke(actor,s.field0,0x2b8,n))&255;
    if((count<=5&&c(4))||(count<=10&&c(2))){const toy=loadToy(h,washedUp(actor));
     if(!nil(toy)){toyVirtual(toy,0x2d8,1,0);toyVirtual(toy,0x38,views.record(8,8),px,py);here(toy);toyVirtual(toy,0x298,views.record(0x60,16),rand2(-5,5),-30);toyVirtual(toy,0x274,actor);}}
    else{const r=waterRect(actor),zone=waterRect(actor,[(px-60)|0,r[1],(px+60)|0,Math.min((r[1]+30)|0,(r[3]-1)|0)]);let dx=rand2(-5,5),dy=rand2(-5,5);const link=s.field3cac;
     for(const p of list){if(nil(p))continue;
      if(nil(link.fieldc)&&within(zone,rect(p))&&adjective(p,8)<=50&&adjective(p,4)!==100){
       if(link.field4!==link)links.detach(link);link.fieldc=p;const ps=p.execution;links.link(link,ps['field'+((ps.field130.field4+0x130)|0).toString(16)]); //XTSmartPtr::operator= 10003bd0
       const q=toyVirtual(p,0x34,views.record(8,8));s.field3cbc=q.field0;s.field3cc0=q.field4;s.field3cc4=0;s.field3cc8=(s.field3cc0-rect(p)[1])|0;continue;}
      if(within(r,rect(p))){dx=(dx+rand2(-2,2))|0;dy=(dy+rand2(-2,2))|0;toyVirtual(p,0x298,views.record(0x60,16),dx,dy);if(c(20))toyVirtual(p,0x274,actor);}}}}
   const link=s.field3cac,toy=link.fieldc;if(nil(toy))return;
   if(((s.field3cc0-s.field3cc8)|0)>=(shell.field2b8|0)){toyVirtual(toy,0x6c,1);if(!nil(link.fieldc)){if(link.field4!==link)links.detach(link);link.fieldc=null;}return;}
   if((s.field3cc4|0)<4)s.field3cc4=(s.field3cc4+1)|0;s.field3cbc=(s.field3cbc+rand2(-1,1))|0;s.field3cc0=(s.field3cc0+s.field3cc4)|0;toyVirtual(toy,0x38,views.record(8,8),s.field3cbc,s.field3cc0);});}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeBeachPropVirtual!==undefined)return call('invokeNativeBeachPropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);if(!ROW[kind])return call('invokeUnknownNativeBeachPropVirtual',actor,table,slot,...args);
  actor=view(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1; //10001c30, 10002200; the wave keeps Sprite_Prop's 584210
  if(kind==='bhwave'){if(slot===0x2d8)return prop().initProp(actor,...args);if(slot===0x2dc)return startWave(actor,...args);if(slot===0x2e0)return prop().reset(actor);if(slot===0x190){s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]=args[1]|0;return;}}
  else{if(slot===0x2d8)return initArt(actor,...args);if(slot===0x2dc)return kind==='bhcloud'?startCloud(actor,...args):startPlane(actor,...args);if(slot===0x2e0)return 1;}
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x34){const out=args[0],r=rect(actor),half=x=>((x-(x>>31))|0)>>1;out.field0=half(r[0]+r[2]);out.field4=half(r[1]+r[3]);return out;} //XSprite::GetDrawPoint 48d490
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x74)return nil(s.field3c24)?undefined:createNativeToyDrawing(world).drawAlpo(actor,...args); //AlpoSprite::Draw 4ac7e0
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return (rand()%100)<args[0]?1:0; //420b90
  return call('invokeUnknownNativeBeachPropVirtual',actor,table,slot,...args);
 }
 // 10001c50, 10002220 and 10003410: the class tables, ~AlpoSprite (the wave: ~Sprite_Prop 4e9a20
 // after unlinking its XTSmartPtr), ~XSmartObject on the head, bit 0 frees.
 function deleteActor(actor,flags=1){const kind=kindOf(actor);if(!ROW[kind])fail('its own destructor table');actor=view(actor,kind);const s=actor.execution;
  if(kind==='bhwave'){const link=s.field3cac;link.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(link.field4!==link)links.detach(link);
   for(const o of[0x3c98,0x3c8c,0x3c80]){if(s['field'+(o+4).toString(16)]!==0)fail('Sprite_Prop dependencies (AddDependency 4ea350 is not ported)');const p=s['field'+o.toString(16)];if(!nil(p)){call('freeNativePetConstruction',p);s['field'+o.toString(16)]=null;}}}
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD[kind].toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{adjective,construct,make,initArt,startCloud,startPlane,startWave,cloudAfterUpdate,planeAfterUpdate,propAfterUpdate:a=>prop().propAfterUpdate(a),waveAfterUpdate,toyVirtual,invoke,deleteActor,view,allocate,scratch};
}
for(const kind of Object.keys(ROW))registerNativeScenePropModule(kind,{view:raw=>nativeBeachPropView(raw,kind),factory:createNativeBeachProps});
