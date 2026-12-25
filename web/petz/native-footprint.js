import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {runNativeAlpoInputPhase} from './native-alpo-update-phases.js';
import {runNativeAlpoHistoryPhase} from './native-pet-update-phases.js';
import {runNativeAlpoUpdate} from './native-pet-update.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {drawNativeAlpoSprite} from './native-toy-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
const table=address=>Object.freeze({address});
export const NATIVE_FOOTPRINT_TABLES=Object.freeze({root:table(0x5bb078),host:table(0x5bb044),member:table(0x5bb034),head:table(0x5bb024),vb:Object.freeze({address:0x5bb358,field0:-0x130,field4:0x3b30}),hostVb:Object.freeze({address:0x5bb350,field0:-4,field4:0x82c})});
// Editor.env's Sprite_Foot subclass (PlayFootstep 1000ee80, tables 2049c/2048c/2047c): every slot
// but the deleting destructors is an import thunk to Sprite_Foot's, and 1000efd0 has 4eadc0's shape.
let editorFootprintRoot=Object.freeze({});
export const registerNativeEditorFootprintRoot=t=>{editorFootprintRoot=t;};
export const isNativeFootprintTable=t=>t===NATIVE_FOOTPRINT_TABLES.root||t===editorFootprintRoot;
// FootSprite4e8140/4e8220/4e8360. Its Filmstrip runs once, then the
// inherited Alpo unavailable flag queues actual world-owned destruction.
const footprintCache=new WeakMap();
export function createNativeFootprint(world,updateScenePhase){
 const cacheable=updateScenePhase===undefined&&world&&(typeof world==='object'||typeof world==='function');
 if(cacheable){const cached=footprintCache.get(world);if(cached!==undefined)return cached;}
 let filmstripLoading,playback,frames,textureBitmap,breedLoadInfo,refHeadDestruction,actorRemoval,toySceneMembership,petDrawing,alpoDestruction;
 const fail=n=>{throw Error(`Native footprint requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function construct(raw,flag){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared actor allocation');
  const actor=raw.execution?raw:createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,t=NATIVE_FOOTPRINT_TABLES;let head;
  if(flag!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s.field3c60;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{use('constructNativeFootprintAlpo',a=>createNativeAlpoConstruction(a,world).construct(0),actor);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head)(refHeadDestruction??=createNativeReferenceHeadDestruction(world)).destroy(head);throw e;}
  s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=t.head;
  s.flag3665=0;s.flag3667=0;s.flag3668=0;s.flag3669=0;s.flag366a=0;
  return actor;
 }
 function invoke(actor,captured,slot,...args){
  if(world.invokeNativeFootprintVirtual!==undefined)return call('invokeNativeFootprintVirtual',actor,captured,slot,...args);
  if(isNativeFootprintTable(captured)){
   const s=actor.execution;
   if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
   if(slot===0x6c)return (actorRemoval??=createNativeActorRemoval(world)).removeAlpo(actor,...args);
   if(slot===0x1f8)return (toySceneMembership??=createNativeToySceneMembership(world)).refresh(actor);
   if(slot===0x1ac)return; //4ad580 RET4
   if(slot===0x70){const bounds=invoke(actor,captured,0x28);return invoke(actor,s.field0,0x74,bounds,bounds,...args);}
   if(slot===0x74)return drawNativeAlpoSprite(world,actor,...args);
   if(slot===0x50){(petDrawing??=createNativePetDrawing(world)).afterDrawRegions(actor);return invoke(actor,s.field0,0x120,1);}
   if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  }
  return call('invokeUnknownNativeFootprintVirtual',actor,captured,slot,...args);
 }
 function initialize(actor,id,point,name){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,bytes=call('getNativeFootprintStackBytes',actor,0x550);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x550)fail('0x550 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);let pending=null;
  try{
   heap.bytes(raw,0x20,256).fill(0);
   const captured=s.field0,info=(breedLoadInfo??=createNativeBreedLoadInfo(world)).construct(heap.bytes(raw,0x120,0x430),id,'Foot');
   invoke(actor,captured,0x1f4,info,4);s.field3b6c=-40000;s.flag3b78=1;
   const input=typeof name==='string'?name.split('\0')[0]:String.fromCharCode(...name.subarray(0,name.indexOf(0)<0?name.length:name.indexOf(0))),path=`\\Art\\Sprites\\Foot\\Foot_${input}.spr`;
   const destination=heap.bytes(raw,0x20);for(let i=0;i<=path.length;i++)destination[i]=i===path.length?0:path.charCodeAt(i);
   pending=call('allocateNativePetConstruction',0x150);
   const film=nil(pending)?null:use('constructNativeFootprintFilmstrip',(r,l)=>(textureBitmap??=createNativeTextureBitmap(world)).construct(r,l),pending,s.field4);pending=null;s.field3c24=film;
   use('loadNativeFootprintFilmstrip',(f,p)=>(filmstripLoading??=createNativeFilmstripLoading(world)).load(f,p),film,path);
   use('selectNativeFootprintFilmstrip',(f,n)=>(playback??=createNativeFilmstripPlayback(world)).selectNamed(f,n),s.field3c24,'FootA');
   const rectTable=s.field0,rect=use('getNativeFootprintRectangle',(f,o,n)=>(frames??=createNativeFilmstripFrames(world)).namedRectangle(f,o,n),s.field3c24,views.record(0x10,16),'FootA');
   invoke(actor,rectTable,0x2c,rect);const pointTable=s.field0,y=point.field4,x=point.field0;invoke(actor,pointTable,0x38,views.record(8,8),x,y);
   use('registerNativeFootprint',a=>createNativePetUtilitySprites(a,world).register(a),actor);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw e;}
  heap.releaseStackStorage(raw);
 }
 function phase(actor,captured,slot){
  if(captured!==NATIVE_FOOTPRINT_TABLES.host)fail('canonical captured Host');
  if(slot===0)return runNativeAlpoInputPhase(actor,world,updateScenePhase,invoke);
  if(slot===4)return runNativeAlpoHistoryPhase(actor,world,updateScenePhase);
  if(slot!==8)fail('Host phase0/4/8');
  use('runNativeFootprintAlpoUpdate',a=>runNativeAlpoUpdate(a,world,updateScenePhase),actor);
  const s=actor.execution,stack=s.field3c24.field114;
  if(stack.field90<=stack.field98)invoke(actor,s.field0,0x6c,1);
  return invoke(actor,s.field0,0x1f8);
 }
 function destroy(actor,flag){(alpoDestruction??=createNativeAlpoDestruction(world)).destroy(actor);(refHeadDestruction??=createNativeReferenceHeadDestruction(world)).destroy(actor.execution.field3c60);if(flag&1)call('freeNativePetConstruction',actor);return actor;}
 const api={construct,initialize,invoke,phase,destroy};
 if(cacheable)footprintCache.set(world,api);
 return api;
}
