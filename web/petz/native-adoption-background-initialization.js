import {createNativeAdoptionBackgroundConstruction,nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
const filmTables=new WeakMap(),filmRoots=new WeakSet();
export const isNativeAdoptionBackgroundFilmTable=table=>filmRoots.has(table);
export function nativeAdoptionBackgroundFilmTables(module){
 if(module?.container!=='Area/Adoption Center.env'||module.sha256!=='45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')throw Error('Native Adoption film tables require the original module.');
 if(!filmTables.has(module))filmTables.set(module,{root:Object.freeze({module,rva:0x5948}),member:Object.freeze({module,rva:0x5924})});
 filmRoots.add(filmTables.get(module).root);return filmTables.get(module);
}
// ENV10002470 background and10001a70 large-post child. Both keep their
// published library/Filmstrip owners if a later initialization operation fails.
export function createNativeAdoptionBackgroundInitialization(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw new Error(`Native adoption background initialization requires ${n}.`);const result=world[n](...args);if(result?.then)throw new Error(`Native adoption background initialization requires synchronous ${n}.`);return result;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args),nil=x=>x===null||x===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native background allocation failed.'),{nativeCode:e.code,parameter:e.parameter});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeAdoptionBackgroundVirtual!==undefined)return call('invokeNativeAdoptionBackgroundVirtual',actor,table,slot,...args);
  if(nativeAdoptionBackgroundKind(table)){
   if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
   if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
   if(slot===0x1ac)return; //4ad580 RET4
  }
  return call('invokeUnknownNativeAdoptionBackgroundVirtual',actor,table,slot,...args);
 }
 function initialize(actor,library,parent=null){
  const s=actor.execution,kind=nativeAdoptionBackgroundKind(s.field0),heap=nativeRuntimeMemoryFor(actor);if(!kind)throw new Error('Native background initialization requires canonical module actor.');
  if(kind==='post')s.field3c74=parent;
  const clone=nil(library)?null:use('cloneNativeAdoptionBackgroundLibrary',l=>createNativeResourceLibrary(world).clone(l),library),captured=s.field0;
  s.field4=clone;
  const bytes=call('getNativeBackgroundLoadInfoStackBytes',actor,0x430);if(!(bytes instanceof Uint8Array)||bytes.length!==0x430)throw new Error('Native background initialization requires actual LoadInfo automatic bytes.');
  const raw=heap.registerStackStorage(bytes);
  try{const id=call('mapNativeLoadInfoId',1000),info=createNativeBreedLoadInfo(world).construct(raw,id,'LostFoundBoard');invoke(actor,captured,0x1f4,info,4);}finally{heap.releaseStackStorage(raw);}
  const allocated=allocate(0x150);let strip;
  try{strip=use('constructNativeBackgroundFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocated,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocated);throw error;}
  const module=captured.module;
  const tables=nativeAdoptionBackgroundFilmTables(module);
  strip.field0=tables.root;strip.field8=tables.member;
  s.field3c24=strip;
  use('loadNativeBackgroundFilmstrip',(r,p)=>createNativeFilmstripLoading(world).load(r,p),strip,kind==='post'?'\\Art\\Sprites\\Area\\AdoptionCenter\\LargePost.spr':'\\Art\\Sprites\\Area\\AdoptionCenter\\SmallPost.spr');
  use('registerNativeBackground',a=>createNativePetUtilitySprites(a,world).register(a),actor);
  use('moveNativeBackgroundToCurrent',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);
  const resetStrip=s.field3c24;s.field3b6c=kind==='post'?20000:-50000;s.flag3b78=1;
  createNativeFilmstripPlayback(world).reset(resetStrip,0);
  s.field3c24.field112=0;
  const rect=createNativeFilmstripFrames(world).rectangle(s.field3c24,{},0);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);
  if(kind==='post'){s.field3c6c=192;s.field3c70=144;return;}
  const childRaw=allocate(0x3c84);let child;
  try{child=createNativeAdoptionBackgroundConstruction(world).construct(childRaw,module,'post');}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',childRaw);throw error;}
  s.field3c6c=child;initialize(child,library,actor);
 }
 return {initialize,invoke};
}
