import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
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
// EXE Sprite_StaticVaseLid (ctor 58b2b0, Init 58b410, PlayAnim 58b500,
// SetVisible +2d8 594150, GetVisible +2dc 58b390, Draw +74 58b570, GetClassID
// +188 584210 = 0xd1, destructor 58b3d0) and Arabia.env's subclass made by
// RealGoToArea 100012e0: root 474c, sound member 473c and head 472c, whose only
// own body is the deleting slot 100013c0. The Host table stays EXE 5c53bc
// (AlpoSprite RunClicks 4a7070, RunAlways 4a7500, ToySprite RunUpdate 58bd00).
const fixed=address=>Object.freeze({address});
export const NATIVE_STATIC_VASE_LID_TABLES=Object.freeze({root:fixed(0x5c53f0),host:fixed(0x5c53bc),sound:fixed(0x5c53ac),head:fixed(0x5c539c),
 vb:Object.freeze({address:0x5c56d8,field0:-0x130,field4:0x3b38}),hostVb:Object.freeze({address:0x5c56d0,field0:-4,field4:0x834})});
registerNativeScenePropTables('vaselid',NATIVE_STATIC_VASE_LID_TABLES.root,NATIVE_STATIC_VASE_LID_TABLES.host);
const cache=new WeakMap(),projected=new WeakSet();
// Arabia.env 6569d4 (EXE): the four lids' pop groups.
export const NATIVE_VASE_LID_GROUPS=Object.freeze(['vase01lidpopanim','vase02lidpopanim','vase03lidpopanim','vase04lidpopanim']);
export function nativeArabiaVaseLidTables(module){
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x474c),sound:t(0x473c),head:t(0x472c),host:NATIVE_STATIC_VASE_LID_TABLES.host});
  registerNativeScenePropTables('vaselid',row.root,row.host);cache.set(module,row);}
 return cache.get(module);
}
// Tail 3c60 visible byte, 3c64 the constructor's argument; head 3c68.
export function nativeArabiaVaseLidView(raw){
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==0x3c74)throw Error('Native vase lid requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');
 if(raw instanceof Uint8Array)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;const s=actor.execution,c=createNativeHeapRecordViews(h,raw),tail=c.record(0x3c60,8),head=c.record(0x3c68,12);
 for(const o of[0x3c68,0x3c6c,0x3c70])c.pointers.add(o);
 Object.defineProperty(s,'flag3c60',{configurable:true,get:()=>tail.flag0,set:v=>{tail.flag0=v;}});
 Object.defineProperty(s,'field3c64',{configurable:true,get:()=>tail.field4,set:v=>{tail.field4=v;}});
 Object.defineProperty(s,'field3c68',{configurable:true,value:head});projected.add(actor);return actor;
}
export function createNativeArabiaVaseLid(world){
 const fail=n=>{throw Error(`Native vase lid requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const lid=value=>value instanceof Uint8Array?nativeArabiaVaseLidView(value):value;
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native vase lid allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeArabiaVaseLidStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw);h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 // Arabia 100012e0 inline: EXE ctor 58b2b0(argument, virtualBase 1), then the module tables.
 // MG_ScarabCrunchy 5926a0 constructs plain EXE lids (module null: no module tables).
 function construct(raw,module,argument){
  const t=module===null?null:nativeArabiaVaseLidTables(module),e=NATIVE_STATIC_VASE_LID_TABLES,actor=nativeArabiaVaseLidView(raw),s=actor.execution,head=s.field3c68;
  s.field130=e.vb;s.field3434=e.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.sound;head.field0=e.head;
  s.field3c64=argument|0;s.flag3c60=1;for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;
  if(t){s.field0=t.root;s.field364c.field0=t.sound;head.field0=t.head;}return actor;
 }
 // Init 58b410(id, library): clone the library, InitAlpoSprite(LoadInfo(id,"Static VaseLids"),4),
 // load VaseLids.spr, Oberon::AddAlpo, Oberon::MoveAlpoToHere, +3b6c=-50000, +3b78=1.
 function initialize(actor,id,library){actor=lid(actor);return scratch(actor,0x440,(h,raw)=>{const s=actor.execution;
  s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  const info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x10,0x430),id,'Static VaseLids');invoke(actor,s.field0,0x1f4,info,4);
  const allocation=allocate(0x150);let strip;try{strip=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  s.field3c24=strip;films.load(strip,'\\Art\\Sprites\\Area\\Arabia\\VaseLids.spr');
  use('registerNativeArabiaVaseLid',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
  use('moveNativeArabiaVaseLidHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor); //Oberon::MoveAlpoToHere 4cdec0
  s.field3b6c=-50000;s.flag3b78=1;});}
 // PlayAnim 58b500(i): dirty the old rect, reset the strip, push the lid's pop group, take its bounds.
 function playAnim(actor,index){actor=lid(actor);return scratch(actor,0x10,(h,raw)=>{const s=actor.execution,table=s.field0;
  invoke(actor,table,0x48,invoke(actor,table,0x28),1); //GetDrawRect, then SetDirty(rect,1)
  playback.reset(s.field3c24,0);const name=NATIVE_VASE_LID_GROUPS[index];
  playback.selectNamed(s.field3c24,name);const rect=frames.namedRectangle(s.field3c24,createNativeHeapRecordViews(h,raw).record(0,16),name);invoke(actor,table,0x2c,rect);invoke(actor,table,0x1f8);});}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeArabiaVaseLidVirtual!==undefined)return call('invokeNativeArabiaVaseLidVirtual',actor,table,slot,...args);
  if(nativeKitchenPropKind(table)!=='vaselid')return call('invokeUnknownNativeArabiaVaseLidVirtual',actor,table,slot,...args);
  actor=lid(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1;
  if(slot===0x2d8){s.flag3c60=Number(args[0])&255;return;}
  if(slot===0x2dc)return s.flag3c60;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //SetDirty(rect,bool) 4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return ((call('nextRandom')|0)>>2)%100<args[0]; //420b90
  return call('invokeUnknownNativeArabiaVaseLidVirtual',actor,table,slot,...args);
 }
 // Arabia 100013c0: EXE destructor 58b3d0 (EXE tables, then ~AlpoSprite), the head, and bit 0 frees.
 function deleteActor(actor,flags=1){actor=lid(actor);const s=actor.execution,e=NATIVE_STATIC_VASE_LID_TABLES;if(nativeKitchenPropKind(s.field0)!=='vaselid')fail('its own destructor table');
  const vb=s.field130;s.field0=e.root;s.field3430.field0=e.host;s.field364c.field0=e.sound;s['field'+(vb.field4+0x130).toString(16)].field0=e.head;
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s.field3c68);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{construct,initialize,playAnim,invoke,deleteActor};
}
