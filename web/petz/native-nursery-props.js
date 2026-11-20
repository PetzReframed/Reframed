import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeNurseryPropConstruction,nativeNurseryPropTables,nativeNurseryPropKind,nativeNurseryPropView} from './native-nursery-prop-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
// Complete Nursery.env InitTempAlpo2780/cleanup2930, Window InitWind1310,
// Mobile InitMobile18d0, and deleting destructors1210/1890.
export function createNativeNurseryProps(world){
 const fail=n=>{throw Error(`Native Nursery props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const prop=value=>value instanceof Uint8Array?nativeNurseryPropView(value):value;
 const ctor=createNativeNurseryPropConstruction(world),films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world);
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Nursery allocation failed.'),{nativeCode:e.code});}
 const string=value=>{if(typeof value==='string')return value.split('\0')[0];if(!(value instanceof Uint8Array))fail('ANSI text');const n=value.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...value.subarray(0,n));};
 const writeText=(out,text)=>{const bytes=Uint8Array.from(text+'\0',c=>c.charCodeAt(0));if(bytes.length>out.length)fail('native sprintf destination');out.set(bytes);return out;};
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeNurseryPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw);h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(actor){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>209;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeNurseryPropVirtual!==undefined)return call('invokeNativeNurseryPropVirtual',actor,table,slot,...args);
  if(!nativeNurseryPropKind(table))return call('invokeUnknownNativeNurseryPropVirtual',actor,table,slot,...args);
  actor=prop(actor);const s=actor.execution;
  if(slot===0)return destroyActor(actor,args[0]);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld(actor)).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x1ac)return; // inherited4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld(actor)).refresh(actor);
  if(slot===0x2b8)return ((call('nextRandom')|0)>>2)%100<args[0]; //420b90
  if(slot===0x2d8&&nativeNurseryPropKind(table)==='window')return initializeWindow(actor,...args);
  return call('invokeUnknownNativeNurseryPropVirtual',actor,table,slot,...args);
 }
 //435d00..435d39, source signed16 argument after stack compression.
 function pushFrame(strip,index){compressNativeStack(nativeStackStorage(strip.field114));const stack=nativeStackStorage(strip.field114),value=(index<<16)>>16,count=stack.field90;stack.words[count]=value;stack.field90=(stack.field90+1)|0;}
 function film(actor,pending,h,raw,module){const allocation=allocate(0x150);h.writePointer(raw,pending,allocation);let strip;try{strip=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,actor.execution.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',h.readPointer(raw,pending));throw e;}const tables=nativeNurseryPropTables(module);strip.field0=tables.film;strip.field8=tables.texture;return strip;}
 function filmBounds(strip,output){return scratch(strip,32,(h,raw)=>{const c=createNativeHeapRecordViews(h,raw),rectangle=c.record(0,16);const kind=strip.fieldc;if(kind===1){rectangle.field0=0;rectangle.field4=0;rectangle.field8=0;rectangle.fieldc=0;const returned=frames.rectangle(strip,c.record(16,16),0);rectangle.field0=returned.field0;rectangle.field8=returned.field8;rectangle.field4=returned.field4;rectangle.fieldc=returned.fieldc;}else if(kind===2){const scalarWidth=strip.field120,dib=strip.field11c,width=typeof dib==='object'?dib.field4:scalarWidth,height=typeof dib==='object'?dib.field0:dib;output.field0=0;output.field4=0;output.field8=width;output.fieldc=height;return output;}output.field0=rectangle.field0;output.field4=rectangle.field4;output.field8=rectangle.field8;output.fieldc=rectangle.fieldc;return output;});}
 function invokeBounds(strip,table,output){if(world.invokeNativeNurseryTextureVirtual!==undefined)return call('invokeNativeNurseryTextureVirtual',strip,table,0xc,output);if(table?.module?.container==='Area/Nursery.env'&&table===nativeNurseryPropTables(table.module).texture)return filmBounds(strip,output);return call('invokeUnknownNativeNurseryTextureVirtual',strip,table,0xc,output);}
 function register(actor){return use('registerNativeNurseryProp',a=>createNativePetUtilitySprites(a,world).register(a),actor);}
 function move(actor){actor=prop(actor);return use('moveNativeNurseryProp',(manager,a,index)=>createNativeSceneMembership(world).addToCurrent(manager,a,index),world.global66a810,actor,-1);}
 function initializeWindow(actor,id,library,path){actor=prop(actor);return scratch(actor,0x560,(h,raw)=>{
  const s=actor.execution,module=s.field0.module,c=createNativeHeapRecordViews(h,raw);h.writePointer(raw,0x558,library);h.writePointer(raw,0x55c,typeof path==='string'?Uint8Array.from(path+'\0',c=>c.charCodeAt(0)):path);const table=s.field0,info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x114,0x430),id,'Window');invoke(actor,table,0x1f4,info,5);
  const suffix=h.readPointer(raw,0x55c),text=h.bytes(raw,0x14,260);s.field3b6c=-50000;s.flag3b78=1;writeText(text,'\\Art\\Sprites\\Area\\'+string(suffix));
  const source=h.readPointer(raw,0x558);s.field4=nil(source)?null:createNativeResourceLibrary(world).clone(source);const strip=film(actor,0,h,raw,module);s.field3c24=strip;films.load(strip,text);
  const captured=s.field3c24,find=frames.find;if(((find(captured,'OpenA')<<16)>>16)>=0)frames.select(captured,find(captured,'OpenA'));
  const selected=s.field3c24,root=s.field0,rectangle=frames.namedRectangle(selected,c.record(4,16),'OpenA');invoke(actor,root,0x2c,rectangle);
  use('loadNativeNurseryPropSounds',(a,path)=>createNativeSoundStartup(a,world).load(path),actor,'\\Art\\Sprites\\Area\\Nursery\\Sounds_Area_Nursery_Window.txt');s.flag3c61=Number(invoke(actor,s.field0,0x2b8,25))&255;
  writeText(text,`${string(s.field3696)} ${(s.field3694<<16)>>16}'s Open`);use('readNativeShellOption477e40',(...a)=>createNativeOptionStorage(world).read(...a),world.global6658d0,text,h.bytes(actor,0x3c60,1),1,3,0);register(actor);
 });}
 function initializeMobile(actor,id,library){actor=prop(actor);return scratch(actor,0x45c,(h,raw)=>{
  const s=actor.execution,module=s.field0.module,c=createNativeHeapRecordViews(h,raw);h.writePointer(raw,0x458,library);const table=s.field0,info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x14,0x430),id,'Mobile');invoke(actor,table,0x1f4,info,4);
  const source=h.readPointer(raw,0x458);s.field4=nil(source)?null:createNativeResourceLibrary(world).clone(source);const strip=film(actor,0,h,raw,module);s.field3c24=strip;films.load(strip,'\\Art\\Sprites\\Area\\Nursery\\NurseryMobile.spr');createNativeFilmstripPlayback(world).reset(s.field3c24,0);const index=frames.find(s.field3c24,'StartA');pushFrame(s.field3c24,index);register(actor);
  s.field3b6c=-50000;s.flag3b78=1;move(actor);const selected=s.field3c24,output=c.record(4,16);invokeBounds(selected,selected.field8,output);invoke(actor,s.field0,0x2c,output);use('loadNativeNurseryPropSounds',(a,path)=>createNativeSoundStartup(a,world).load(path),actor,'\\Art\\Sprites\\Area\\Nursery\\Sounds_Area_Nursery_Mobile.txt');invoke(actor,s.field0,0x1f8);
 });}
 function destroyActor(actor,flags=1){actor=prop(actor);const s=actor.execution,kind=nativeNurseryPropKind(s.field0),tables=nativeNurseryPropTables(s.field0.module),t=tables[kind];if(!t)fail('known prop destructor');const local=localWorld(actor);
  if(kind==='window')scratch(actor,264,(h,raw)=>{h.writePointer(raw,0,actor);const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.sound;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;const text=h.bytes(raw,4,260);try{writeText(text,`${string(s.field3696)} ${(s.field3694<<16)>>16}'s Open`);use('writeNativeShellOption477ab0',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,text,h.bytes(actor,0x3c60,1),1,3);}catch(e){if(Number.isInteger(e?.nativeCode))createNativeAlpoDestruction(local).destroy((()=>{const owner=h.readPointer(raw,0);return owner instanceof Uint8Array?nativeNurseryPropView(owner):owner;})());throw e;}createNativeAlpoDestruction(local).destroy(actor);});
  else createNativeAlpoDestruction(local).destroy(actor);
  ctor.retireHead(s.field3c68);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 function initialize(area){return scratch(area,8,(h,raw)=>{const module=area.field0.module;let allocation=allocate(0x3c74);h.writePointer(raw,0,allocation);let actor;try{actor=ctor.construct(allocation,module,'window',1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',h.readPointer(raw,0));throw e;}area.fieldc6c=actor;
  if(!nil(actor)){const library=area.fieldaec,table=actor.execution.field0,id=createNativeAlpoIdAllocation(actor,world).getUniqueId(1000);invoke(area.fieldc6c,table,0x2d8,id,library,'Nursery\\NurseryWindows.spr');move(area.fieldc6c);}
  allocation=allocate(0x3c74);h.writePointer(raw,4,allocation);new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,8).setInt32(0,1,true);try{actor=ctor.construct(allocation,module,'mobile',1,()=>{if(new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,8).getInt32(0,true)&1){const pending=h.readPointer(raw,4),owner=pending instanceof Uint8Array?nativeNurseryPropView(pending):pending;ctor.retireHead(owner.execution.field3c68);}});}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',h.readPointer(raw,4));throw e;}area.fieldc70=actor;if(!nil(actor)){const library=area.fieldaec,id=createNativeAlpoIdAllocation(actor,world).getUniqueId(1000);initializeMobile(area.fieldc70,id,library);move(area.fieldc70);}
 });}
 function destroy(area){let actor=area.fieldc6c;if(!nil(actor)){actor=prop(actor);invoke(actor,actor.execution.field0,0,1);area.fieldc6c=null;}actor=area.fieldc70;if(!nil(actor)){actor=prop(actor);invoke(actor,actor.execution.field0,0,1);area.fieldc70=null;}}
 return{initialize,destroy,initializeWindow,initializeMobile,destroyActor,invoke,pushFrame,filmBounds,invokeBounds};
}
