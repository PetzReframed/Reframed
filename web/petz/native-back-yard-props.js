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
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {appendNativeFilmstripWord,nativeStackStorage} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
import {nativeBackYardTables} from './native-back-yard-construction.js';
// The Back Yard's two prop classes.
//
// 'yardleaf': Back Yard.env Sprite_BackyardProp, an AlpoSprite (0x3c6c bytes,
// head +3c60) made inline by InitTempAlpo 100030f0 with tables 66d8 (+0
// deleting destructor 100016e0, +74 Draw 10001740 = AlpoSprite::Draw 4ac7e0,
// +188 GetClassID 100016d0 = 0xd1), Host 66a4 (+8 10001720: AlpoSprite::RunUpdate
// 4a7670, then +1f8), 6694 and head 6684. InitArt 10001830 and the group player
// 10001760 drive it.
//
// 'yardprop': the EXE Sprite_Prop (constructor 4e97b0, destructor 4e9a20,
// InitProp +2d8 4e9b20, Start +2dc 4e9d90, Reset +2e0 4ea320, Host RunUpdate
// 4e9c50; 0x3cb4 bytes, head +3ca8) with Back Yard.env's subclass 719c/718c/717c
// (only its deleting destructor 10003470 is its own; the Host table stays EXE
// 5bba64). The blinds.
const fixed=address=>Object.freeze({address});
export const NATIVE_SPRITE_PROP_TABLES=Object.freeze({root:fixed(0x5bba98),host:fixed(0x5bba64),member:fixed(0x5bba54),head:fixed(0x5bba44),
 vb:Object.freeze({address:0x5bbd8c,field0:-0x130,field4:0x3b78}),hostVb:Object.freeze({address:0x5bbd84,field0:-4,field4:0x874})});
const cache=new WeakMap(),projected=new WeakSet();
function tables(module){if(!cache.has(module)){const t=nativeBackYardTables(module);registerNativeScenePropTables('yardleaf',t.leaf,t.leafHost);registerNativeScenePropTables('yardprop',t.prop,NATIVE_SPRITE_PROP_TABLES.host);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
// Sprite_Prop tail: +3c60 day/night byte, +3c64 variants, +3c68 hold mode, +3c6c minimum hold,
// +3c70 hold range, +3c74 variant, +3c78 hold countdown, +3c7c finished byte, three
// XTSmartPtr vectors +3c80/+3c8c/+3c98 (Start blocks on, resets and starts their sprites), head +3ca8.
export function nativeSpritePropView(raw){
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==0x3cb4)throw Error('Native Sprite_Prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');if(raw instanceof Uint8Array)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;const s=actor.execution,c=createNativeHeapRecordViews(h,raw);for(const o of[0x3c80,0x3c8c,0x3c98,0x3ca8,0x3cac,0x3cb0])c.pointers.add(o);
 const tail=c.record(0x3c60,0x48),head=c.record(0x3ca8,12);
 for(const [name,rel] of[['flag3c60','flag0'],['field3c64','field4'],['flag3c68','flag8'],['field3c6c','fieldc'],['field3c70','field10'],['field3c74','field14'],['field3c78','field18'],['flag3c7c','flag1c'],
  ['field3c80','field20'],['field3c84','field24'],['field3c88','field28'],['field3c8c','field2c'],['field3c90','field30'],['field3c94','field34'],['field3c98','field38'],['field3c9c','field3c'],['field3ca0','field40']])
  Object.defineProperty(s,name,{configurable:true,get:()=>tail[rel],set:v=>{tail[rel]=v;}});
 Object.defineProperty(s,'field3ca8',{configurable:true,value:head});projected.add(actor);return actor;
}
const view=(value,kind)=>value instanceof Uint8Array?(kind==='yardprop'?nativeSpritePropView(value):createNativeActorStorage(nativeRuntimeMemoryFor(value),value,'alpo')):value;
export function createNativeBackYardProps(world){
 const fail=n=>{throw Error(`Native Back Yard props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),rand=()=>call('nextRandom')>>2;
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Back Yard props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeBackYardPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeBackYardProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const strip=(actor,library)=>{const allocation=allocate(0x150);try{return use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,library);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}};
 // Petz5Filmstrip::PushFrame 435d00 (signed16 index after stack compression).
 function pushFrame(film,index){compressNativeStack(nativeStackStorage(film.field114));const stack=nativeStackStorage(film.field114),count=stack.field90,frame=(index<<16)>>16;if(!appendNativeFilmstripWord(stack,count,frame))stack.words[count]=frame;stack.field90=(stack.field90+1)|0;}
 const jumpTo=(film,name)=>{const index=(frames.find(film,name)<<16)>>16;if(index>=0)frames.select(film,frames.find(film,name));}; //GetCommentIndex 435010, JumpCut 434fe0
 const night=()=>(world.global66a820.flag220&255)!==0; //g_Oberon +10 (the current Area) +220
 // Inline in InitTempAlpo 100031b2..10003257: AlpoSprite::AlpoSprite(0) with the module tables; +366a = 1.
 function constructLeaf(raw,module){
  const t=tables(module),actor=view(raw,'yardleaf'),s=actor.execution,head=s.field3c60;
  s.field130=t.leafVb;s.field3434=t.leafHostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  s.field0=t.leaf;s.field3430.field0=t.leafHost;s.field364c.field0=t.leafMember;head.field0=t.leafHead;
  for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;s.flag366a=1;return actor;
 }
 // InitArt 10001830(library, path, group, layer): clone the library, the module's Petz5Filmstrip
 // (69e8/69c4), load, Reset(0), push the group's first frame, its bounds, AddAlpo, +3b78 = 1,
 // +3b6c = layer, MoveAlpoToHere. (No InitAlpoSprite: the LoadInfo stays the constructor's.)
 function initArt(actor,library,path,group,layer){actor=view(actor,'yardleaf');return scratch(actor,0x18,(h,raw,v)=>{const s=actor.execution,t=tables(s.field0.module);
  s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  const film=strip(actor,s.field4);film.field0=t.film;film.field8=t.filmTexture;s.field3c24=film;films.load(film,path);
  playback.reset(s.field3c24,0);pushFrame(s.field3c24,frames.find(s.field3c24,group));
  invoke(actor,s.field0,0x2c,frames.namedRectangle(s.field3c24,v.record(0,16),group));
  register(actor);s.flag3b78=1;s.field3b6c=layer|0;here(actor);});}
 // 10001760(count) and its inline copies in RunUpdate: 'PropAn' at night, else 'PropAd'; jump to it,
 // push it, take its bounds, then push it count-1 more times.
 function playGroup(actor,count){actor=view(actor,'yardleaf');return scratch(actor,0x18,(h,raw,v)=>{const s=actor.execution,name=night()?'PropAn':'PropAd';
  jumpTo(s.field3c24,name);playback.selectNamed(s.field3c24,name);invoke(actor,s.field0,0x2c,frames.namedRectangle(s.field3c24,v.record(0,16),name));
  for(let i=1;i<count;i++)playback.selectNamed(actor.execution.field3c24,name);});}
 // Sprite_Prop::Sprite_Prop 4e97b0(1), then Back Yard's tables (InitTempAlpo 10003132..10003156).
 function constructProp(raw,module){
  const t=tables(module),e=NATIVE_SPRITE_PROP_TABLES,actor=nativeSpritePropView(raw),s=actor.execution,head=s.field3ca8;
  s.field130=e.vb;s.field3434=e.hostVb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  const h=nativeRuntimeMemoryFor(actor);
  for(const o of[0x3c80,0x3c8c,0x3c98]){s['field'+(o+4).toString(16)]=0;s['field'+(o+8).toString(16)]=0;s['field'+o.toString(16)]=allocate(0);} //PetzNew(0) for each vector
  s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.member;head.field0=e.head;
  for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;
  s.field3c64=1;s.flag3c68=0;s.field3c6c=0;s.field3c70=0;s.field3c74=0;s.field3c78=0;s.flag3c7c=1;s.field3c84=0;s.field3c90=0;s.field3c9c=0;s.flag3c60=0;void h;
  s.field0=t.prop;s.field364c.field0=t.propMember;head.field0=t.propHead;return actor;
 }
 // InitProp 4e9b20(id, library, path, variants, holdMode, minimumHold, holdRange, dayNight).
 function initProp(actor,id,library,path,variants,holdMode,minimumHold,holdRange,dayNight){actor=view(actor,'yardprop');return scratch(actor,0x430,(h,raw)=>{const s=actor.execution;
  s.flag3c60=Number(dayNight)&255;const info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,'Prop');invoke(actor,s.field0,0x1f4,info,4);
  s.flag13d=0;s.field3b6c=-50000;s.flag3b78=1;s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  s.field3c24=strip(actor,s.field4);films.load(s.field3c24,path);
  s.field3c64=variants|0;s.flag3c68=Number(holdMode)&255;s.field3c6c=minimumHold|0;s.field3c70=holdRange|0;register(actor);});}
 // "PropX", or "PropXn"/"PropXd" by the current Area's +220 when the day/night byte is set.
 const propName=s=>(s.flag3c60&255)?(night()?'PropXn':'PropXd'):'PropX';
 const named=(name,letter)=>name.slice(0,4)+String.fromCharCode(letter&255)+name.slice(5);
 const inCurrent=actor=>{const host=actor.execution.field3b64;return !nil(host)&&host===world.global66a820;}; //__RTDynamicCast Host -> Area, compared with the current Area
 // Start 4e9d90(count).
 function start(actor,count){actor=view(actor,'yardprop');const s=actor.execution;const name=propName(s);if(inCurrent(actor))return;
  if(s.field3c84!==0||s.field3c90!==0||s.field3c9c!==0)fail('Sprite_Prop dependencies (AddDependency 4ea350 is not ported)');
  s.flag3b78=1;
  return scratch(actor,0x10,(h,raw,v)=>{const film=()=>actor.execution.field3c24;let letter;
   if(s.flag3c68&255){const half=Math.trunc(s.field3c64/2);if(half===0)fail('Sprite_Prop integer divide by zero');s.field3c74=((rand()%half)<<1)|0;if(s.field3c70===0)fail('Sprite_Prop integer divide by zero');s.field3c78=((rand()%s.field3c70)+s.field3c6c)|0;letter=(s.field3c74+0x41)&255;
    const group=named(name,letter);jumpTo(film(),group);playback.selectNamed(film(),group);invoke(actor,s.field0,0x2c,frames.namedRectangle(film(),v.record(0,16),group));}
   else{if(s.field3c64===0)fail('Sprite_Prop integer divide by zero');const group=named(name,(rand()%s.field3c64+0x41)&255);jumpTo(film(),group);playback.selectNamed(film(),group);invoke(actor,s.field0,0x2c,frames.namedRectangle(film(),v.record(0,16),group));
    for(let i=1;i<count;i++)playback.selectNamed(film(),named(name,(rand()%s.field3c64+0x41)&255));}
   s.flag3c7c=0;here(actor);});}
 // Reset 4ea320: back to the Crib.
 function reset(actor){const crib=world.findNativeArea4ced30===undefined?createNativeAreaLookup(world).find(world.global66a810,'Crib'):call('findNativeArea4ced30',world.global66a810,'Crib',-1);
  return world.moveNativeActorToArea===undefined?createNativeSceneMembership(world).moveToArea(world.global66a810,actor,crib,-1):call('moveNativeActorToArea',world.global66a810,actor,crib);}
 // Sprite_Prop::RunUpdate 4e9c50 after AlpoSprite::RunUpdate: when the strip has played out, a held
 // variant counts down, then plays its closing group ('B' + variant); finished props go back to the Crib.
 function propAfterUpdate(actor){const s=actor.execution,name=propName(s),stack=s.field3c24.field114,done=()=>(stack.field90|0)<=(stack.field98|0);
  if(done()&&!(s.flag3c7c&255)){if(s.flag3c68&255){if(s.field3c78!==0)s.field3c78=Math.max((s.field3c78-1)|0,0);else{s.flag3c7c=1;playback.selectNamed(s.field3c24,named(name,(s.field3c74+0x42)&255));}}else s.flag3c7c=1;}
  if(done()&&(s.flag3c7c&255))invoke(actor,s.field0,0x2e0);
  invoke(actor,s.field0,0x1f8);}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeBackYardPropVirtual!==undefined)return call('invokeNativeBackYardPropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);if(kind!=='yardleaf'&&kind!=='yardprop')return call('invokeUnknownNativeBackYardPropVirtual',actor,table,slot,...args);
  actor=view(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1; //Back Yard 100016d0; Sprite_Prop's import 584210
  if(kind==='yardprop'){if(slot===0x2d8)return initProp(actor,...args);if(slot===0x2dc)return start(actor,...args);if(slot===0x2e0)return reset(actor);}
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //SetDirty(rect,bool) 4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x74)return nil(s.field3c24)?undefined:createNativeToyDrawing(world).drawAlpo(actor,...args); //AlpoSprite::Draw 4ac7e0
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return (rand()%100)<args[0]; //420b90
  return call('invokeUnknownNativeBackYardPropVirtual',actor,table,slot,...args);
 }
 // Back Yard 100016e0 (~AlpoSprite, the head) and 10003470 (~Sprite_Prop 4e9a20: the three
 // vectors' entries released and storage freed, then ~AlpoSprite; the head); bit 0 frees.
 function deleteActor(actor,flags=1){const kind=nativeKitchenPropKind(view(actor,'yardleaf').execution.field0);actor=view(actor,kind);const s=actor.execution;
  if(kind==='yardprop'){for(const o of[0x3c98,0x3c8c,0x3c80]){if(s['field'+(o+4).toString(16)]!==0)fail('Sprite_Prop dependencies (AddDependency 4ea350 is not ported)');const p=s['field'+o.toString(16)];if(!nil(p)){call('freeNativePetConstruction',p);s['field'+o.toString(16)]=null;}}}
  else if(kind!=='yardleaf')fail('its own destructor table');
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(kind==='yardprop'?s.field3ca8:s.field3c60);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{constructLeaf,initArt,playGroup,constructProp,initProp,start,reset,propAfterUpdate,invoke,deleteActor,view};
}
registerNativeScenePropModule('yardleaf',{view:raw=>view(raw,'yardleaf'),factory:createNativeBackYardProps});
registerNativeScenePropModule('yardprop',{view:raw=>view(raw,'yardprop'),factory:createNativeBackYardProps});
