import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeKitchenTables} from './native-kitchen-construction.js';
import {nativeScenePropModule,registerNativeKitchenPropTables,nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable,isNativeKitchenWindowTable,isNativeKitchenSinkTable} from './native-kitchen-prop-tables.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeArabiaVaseLid,nativeArabiaVaseLidView} from './native-arabia-vase-lid.js';
// Kitchen.env local sprites reached by Area_Kitchen::InitTempAlpo 10002dd0:
// the window/handle class (ctor 10001110, InitWind 10001340, destructor
// 10001270/10001240; the Nursery Window's shape plus SetActive +2dc 10001220
// and the handle flag +2e0 10001230) and the sink (ctor 10001a10, InitSink
// 10001ca0, destructor 10001ba0/10001b70, Draw 100022a0, +1ac 10002270).
// Both use the module filmstrip tables 59cc/59a8 (deleting body 100015e0).
const cache=new WeakMap(),projected=new WeakSet();
const SIZES=Object.freeze({window:0x3c7c,sink:0x3c9c});
export {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable,isNativeKitchenWindowTable,isNativeKitchenSinkTable};
export function nativeKitchenPropTables(module){
 nativeKitchenTables(module);
 if(!cache.has(module)){
  const table=rva=>Object.freeze({module,rva}),make=(root,host,sound,head,vb,hvb,headOffset)=>Object.freeze({root:table(root),host:table(host),sound:table(sound),head:table(head),vb:Object.freeze({module,rva:vb,field0:-0x130,field4:headOffset-0x130}),hostVb:Object.freeze({module,rva:hvb,field0:-4,field4:headOffset-0x3434})});
  cache.set(module,registerNativeKitchenPropTables(Object.freeze({window:make(0x56b0,0x567c,0x566c,0x565c,0x599c,0x5994,0x3c70),sink:make(0x5a2c,0x59f8,0x59e8,0x59d8,0x5d10,0x5d08,0x3c90),film:table(0x59cc),texture:table(0x59a8)})));
 }
 return cache.get(module);
}
// Window tail 3c60..3c6f: open, ambient, ambient-enabled, two handle strips,
// handle flag. Sink tail 3c60..3c8f: warm/cold/pouring/dripping, drip delay,
// both handle sprites, pour-loop time, the 20-byte loop handle and drip time.
export function nativeKitchenPropView(raw,kind){
 if(kind==='vaselid')return nativeArabiaVaseLidView(raw);
 const scene=nativeScenePropModule(kind);if(scene)return scene.view(raw);
 const h=nativeRuntimeMemoryFor(raw),size=SIZES[kind];if(!h||!size||h.bytes(raw).length!==size)throw Error('Native Kitchen prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');
 if(raw instanceof Uint8Array)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;const s=actor.execution,c=createNativeHeapRecordViews(h,raw),headOffset=size-12,length=headOffset-0x3c60,tail=c.record(0x3c60,length),head=c.record(headOffset,12);
 for(const o of[headOffset,headOffset+4,headOffset+8])c.pointers.add(o);
 for(const o of(kind==='window'?[0x3c64,0x3c68]:[0x3c68,0x3c6c]))c.pointers.add(o);
 for(let o=0;o<length;o+=4)Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:v=>{tail['field'+o.toString(16)]=v;}});
 for(let o=0;o<length;o++)Object.defineProperty(s,'flag'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['flag'+o.toString(16)],set:v=>{tail['flag'+o.toString(16)]=v;}});
 Object.defineProperty(s,'field'+headOffset.toString(16),{configurable:true,value:head});projected.add(actor);return actor;
}
function kitchenProps(world,kind){
 const fail=n=>{throw Error(`Native Kitchen ${kind} requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),retireHead=head=>createNativeReferenceHeadDestruction(world).destroy(head);
 const prop=value=>value instanceof Uint8Array?nativeKitchenPropView(value,kind):value;
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Kitchen allocation failed.'),{nativeCode:e.code});}
 const string=value=>{if(typeof value==='string')return value.split('\0')[0];const h=nativeRuntimeMemoryFor(value),b=h?h.bytes(value):value;if(!(b instanceof Uint8Array))fail('ANSI text');const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const writeText=(out,text)=>{const bytes=Uint8Array.from(text+'\0',c=>c.charCodeAt(0));if(bytes.length>out.length)fail('native sprintf destination');out.set(bytes);return out;};
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeKitchenPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw);h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(actor){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>209;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 // Ctors 10001110 (window) and 10001a10 (sink), virtual base 1.
 function construct(raw,module,virtualBase=1){
  const t=nativeKitchenPropTables(module)[kind],actor=nativeKitchenPropView(raw,kind),s=actor.execution,head=s['field'+(SIZES[kind]-12).toString(16)];
  if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(virtualBase!==0&&Number.isInteger(error?.nativeCode))retireHead(head);throw error;}
  if(kind==='sink'){s.field3c74=0;s.field3c78=0;s.flag3c7c=0;s.field3c80=0;s.field3c84=0;}
  const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.sound;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;
  for(const offset of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+offset.toString(16)]=0;
  if(kind==='window'){s.flag3c6c=0;s.flag3c60=0;s.field3c64=null;s.field3c68=null;}
  else{s.flag3c60=0;s.flag3c61=0;s.flag3c62=0;s.flag3c63=1;const roll=call('nextRandom');s.field3c68=null;s.field3c6c=null;s.field3c70=0;s.field3c88=0;s.field3c64=((((roll|0)>>2)%100)+200)|0;}
  return actor;
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeKitchenPropVirtual!==undefined)return call('invokeNativeKitchenPropVirtual',actor,table,slot,...args);
  if(nativeKitchenPropKind(table)!==kind)return call('invokeUnknownNativeKitchenPropVirtual',actor,table,slot,...args);
  actor=prop(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1; //10001200 / 10001b50 mov ax,0xd1
  if(slot===0x1e4)return kind==='window'?s.flag3c60:s.flag3c62; //10001210 / 10001b60
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld(actor)).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x238)return s.flag3bcc; //AlpoSprite::GetMoved 420aa0
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;} //SetMoved 420ab0
  if(slot===0x1ac){if(kind==='window')return; //inherited 4ad580 RET4
   if((Number(invoke(actor,s.field0,0x238))&255)||(Number(args[0])&255))invoke(actor,s.field0,0x23c,0);return;} //10002270
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld(actor)).refresh(actor);
  if(slot===0x2b8)return ((call('nextRandom')|0)>>2)%100<args[0]; //420b90
  if(slot===0x2d8)return kind==='window'?initializeWindow(actor,...args):initializeSink(actor,...args);
  if(kind==='window'&&slot===0x2dc){s.flag3c60=Number(args[0])&255;return;} //10001220
  if(kind==='window'&&slot===0x2e0){s.flag3c6c=Number(args[0])&255;return;} //10001230
  return call('invokeUnknownNativeKitchenPropVirtual',actor,table,slot,...args);
 }
 function film(actor,pending,h,raw,module){const allocation=allocate(0x150);h.writePointer(raw,pending,allocation);let strip;try{strip=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,actor.execution.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',h.readPointer(raw,pending));throw e;}const tables=nativeKitchenPropTables(module);strip.field0=tables.film;strip.field8=tables.texture;return strip;}
 const register=actor=>use('registerNativeKitchenProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const sounds=(actor,path)=>use('loadNativeKitchenPropSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,path); //XSound::XSoundInit 48ba90
 const readOption=(key,destination)=>use('readNativeShellOption477e40',(...a)=>createNativeOptionStorage(world).read(...a),world.global6658d0,key,destination,1,3,0);
 const writeOption=(key,source)=>use('writeNativeShellOption477ab0',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,key,source,1,3);
 const name=(s,suffix)=>`${string(s.field3696)} ${(s.field3694<<16)>>16}'s ${suffix}`;
 // InitWind 10001340(id, library, path, ambient): every instance loads both handle strips.
 function initializeWindow(actor,id,library,path,ambient){actor=prop(actor);return scratch(actor,0x560,(h,raw)=>{
  const s=actor.execution,module=s.field0.module,c=createNativeHeapRecordViews(h,raw);s.flag3c62=Number(ambient)&255;
  const table=s.field0,info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x114,0x430),id,'Window');invoke(actor,table,0x1f4,info,5);
  const text=h.bytes(raw,0x14,260);s.field3b6c=-50000;s.flag3b78=1;writeText(text,'\\Art\\Sprites\\Area\\'+string(path));
  s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  let strip=film(actor,0,h,raw,module);s.field3c24=strip;films.load(strip,text);
  const captured=s.field3c24;if(((frames.find(captured,'OpenA')<<16)>>16)>=0)frames.select(captured,frames.find(captured,'OpenA'));
  if(!world.restoredRoomSet?.Kitchen){strip=film(actor,4,h,raw,module);s.field3c64=strip;films.load(strip,'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_HandleA.spr');
  strip=film(actor,8,h,raw,module);s.field3c68=strip;films.load(strip,'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_HandleB.spr');}
  const root=s.field0,rectangle=frames.namedRectangle(s.field3c24,c.record(4,16),'OpenA');invoke(actor,root,0x2c,rectangle);
  sounds(actor,'\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Window.txt');
  s.flag3c61=s.flag3c62?Number(invoke(actor,s.field0,0x2b8,25))&255:0;
  writeText(text,name(s,'Open'));readOption(text,h.bytes(actor,0x3c60,1));register(actor);
 });}
 // InitSink 10001ca0(id, library, handleA, handleB).
 function initializeSink(actor,id,library,handleA,handleB){actor=prop(actor);return scratch(actor,0x560,(h,raw)=>{
  const s=actor.execution,module=s.field0.module,c=createNativeHeapRecordViews(h,raw);
  const table=s.field0,info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x114,0x430),id,'Sink');invoke(actor,table,0x1f4,info,5);
  s.field3b6c=-50000;s.flag3b78=1;s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  const strip=film(actor,0,h,raw,module);s.field3c24=strip;films.load(strip,'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Sink.spr');
  const captured=s.field3c24;if(((frames.find(captured,'SinkA')<<16)>>16)>=0)frames.select(captured,frames.find(captured,'SinkA'));
  createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'SinkA');
  const root=s.field0,rectangle=frames.namedRectangle(s.field3c24,c.record(4,16),'SinkA');invoke(actor,root,0x2c,rectangle);
  s.field3c68=handleA;s.field3c6c=handleB;sounds(actor,'\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Sink.txt');register(actor);
  const text=h.bytes(raw,0x14,260);writeText(text,name(s,'WarmPour'));readOption(text,h.bytes(actor,0x3c60,1));writeText(text,name(s,'ColdPour'));readOption(text,h.bytes(actor,0x3c61,1));
  if(!world.restoredRoomSet?.Kitchen){handleVirtual(s.field3c68,0x2dc,s.flag3c60);handleVirtual(s.field3c6c,0x2dc,s.flag3c61);}
 });}
 function handleVirtual(handle,slot,...args){const owner=handle instanceof Uint8Array?nativeKitchenPropView(handle,'window'):handle,table=owner.execution.field0;if(nativeKitchenPropKind(table)==='window')return createNativeKitchenWindow(world).invoke(owner,table,slot,...args);return call('invokeUnknownNativeKitchenPropVirtual',owner,table,slot,...args);}
 // Deleting bodies 10001240/10001b70: destructor, then the fixed head; bit 0 frees.
 function deleteActor(actor,flags=1){actor=prop(actor);const s=actor.execution,t=nativeKitchenPropTables(s.field0.module)[kind],local=localWorld(actor);if(nativeKitchenPropKind(s.field0)!==kind)fail('its own destructor table');
  // Original Window1270 omits its two auxiliary handle films; Alpo4a6bf0 owns only3c24.
  const destroyOwned=()=>{if(kind==='window')for(const key of['field3c64','field3c68']){const strip=s[key];if(!nil(strip)){createNativeTextureBitmap(world).destroy(strip,1);s[key]=null;}}createNativeAlpoDestruction(local).destroy(actor);};
  scratch(actor,264,(h,raw)=>{h.writePointer(raw,0,actor);const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.sound;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;const text=h.bytes(raw,4,260);
   try{if(kind==='window'){writeText(text,name(s,'Open'));writeOption(text,h.bytes(actor,0x3c60,1));}else{writeText(text,name(s,'WarmPour'));writeOption(text,h.bytes(actor,0x3c60,1));writeText(text,name(s,'ColdPour'));writeOption(text,h.bytes(actor,0x3c61,1));}}
   catch(e){if(Number.isInteger(e?.nativeCode))destroyOwned();throw e;}
   destroyOwned();});
  retireHead(s['field'+(SIZES[kind]-12).toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{construct,invoke,deleteActor,initializeWindow,initializeSink};
}
export const createNativeKitchenWindow=world=>kitchenProps(world,'window');
export const createNativeKitchenSink=world=>kitchenProps(world,'sink');
export const createNativeKitchenProp=(world,table)=>{const kind=nativeKitchenPropKind(table);if(!kind)throw Error('Native Kitchen prop requires a Kitchen prop table.');return kind==='vaselid'?createNativeArabiaVaseLid(world):nativeScenePropModule(kind)?nativeScenePropModule(kind).factory(world):kitchenProps(world,kind);};
