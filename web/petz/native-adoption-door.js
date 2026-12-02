import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';

//Door4e71f0/4e7360. Shared0x3ca4 receiver owns virtual head3c98.
//Automatic0x544 bytes must be supplied by getNativeDoorInitializationScratch;
//unregistered bytes are scoped here; already shared scratch remains caller-owned.
//no zero padding is invented. Init publishes Filmstrip before its actual load.
//Door4e7a10 includes occupied-child movement4e7b4c. Its borrowed snapshot
//uses flags0; point setters and pet-bound stores reload live children.
export const NATIVE_DOOR_TABLES=Object.freeze({root:{address:0x5bad18},update:{address:0x5bace4},secondary:{address:0x5bacd4},head:{address:0x5bacc4},vb:{address:0x5baff8,field0:-0x130,field4:0x3b68},updateVb:{address:0x5baff0,field0:-4,field4:0x864}});
export function createNativeAdoptionDoor(world){
 const fail=n=>{throw new Error(`Native adoption Door requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const nil=x=>x===null||x===0;
 const native=e=>Number.isInteger(e?.nativeCode);
 const frames=createNativeFilmstripFrames(world),film=createNativeFilmstripLoading(world);
 function alloc(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Door allocation failure.'),{nativeCode:e.code,parameter:e.parameter});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function construct(raw,virtualBase=1){
  const actor=raw.execution?raw:createNativeActorStorage(nativeRuntimeMemoryFor(raw),raw,'door'),s=actor.execution;let head;
  if(virtualBase!==0){s.field130=NATIVE_DOOR_TABLES.vb;s.field3434=NATIVE_DOOR_TABLES.updateVb;head=s.field3c98;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{use('constructNativeDoorAlpo',(a,v)=>createNativeAlpoConstruction(a,world).construct(v),actor,0);}
  catch(e){if(native(e)&&head){const links=createNativeReferenceLink(world);head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw e;}
  const base=s.field130;s.field0=NATIVE_DOOR_TABLES.root;s.field3430.field0=NATIVE_DOOR_TABLES.update;s.field364c.field0=NATIVE_DOOR_TABLES.secondary;s[`field${(base.field4+0x130).toString(16)}`].field0=NATIVE_DOOR_TABLES.head;
  for(const offset of [0x3665,0x3667,0x3668,0x3669,0x366a])s[`flag${offset.toString(16)}`]=0;
  s.field3c60=0;s.flag3c65=0;s.flag3c66=0;
  for(let offset=0x3c68;offset<=0x3c90;offset+=4)s[`field${offset.toString(16)}`]=0;
  s.flag3c94=1;return actor;
 }
 function invoke(a,table,slot,...args){
  if(world.invokeNativeDoorVirtual!==undefined)return call('invokeNativeDoorVirtual',a,table,slot,...args);
  if((table?.address??table)!==0x5bad18)fail('unknown captured Door table');
  if(slot===0x1f4)return createNativeAlpoInitialization(a,world).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(a,world).setDrawRect(...args);
  if(slot===0x1ac)return updateGeometry(a,...args);
  if(slot===0x238)return a.execution.flag3bcc;
  if(slot===0x23c){a.execution.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(a),a).record(0x140,16);
  fail(`Door virtual ${slot.toString(16)}`);
 }
 function updateGeometry(actor,force){
  const s=actor.execution,vector={field0:alloc(0),field4:0,field8:0};
  try{
   if((Number(invoke(actor,s.field0,0x238))&255)||(Number(force)&255)){
    invoke(actor,s.field0,0x23c,0);
    const strip=s.field3c24,rect=frames.rectangle(strip,{},strip.field112);
    const top=rect.field4,left=rect.field0,draw=invoke(actor,s.field0,0x28),dy=(draw.field4-top)|0,dx=(draw.field0-left)|0;
    const middle=(x,y)=>Math.trunc(((x+y)|0)/2);
    const previous={field0:middle(s.field3c68,s.field3c70),field4:middle(s.field3c6c,s.field3c74)};
    function store(at,r){for(const offset of [0,8,4,12])s[`field${(at+offset).toString(16)}`]=r[`field${offset.toString(16)}`];}
    function translate(at){for(const offset of [0,8])s[`field${(at+offset).toString(16)}`]=(s[`field${(at+offset).toString(16)}`]+dx)|0;for(const offset of [4,12])s[`field${(at+offset).toString(16)}`]=(s[`field${(at+offset).toString(16)}`]+dy)|0;}
    store(0x3c68,frames.namedRectangle(s.field3c24,{},'DoorA'));translate(0x3c68);
    store(0x3c78,frames.namedRectangle(s.field3c24,{},'LockA'));translate(0x3c78);
    if(s.field3ba4!==0){if(world.moveNativeDoorChildren4e7b4c!==undefined)call('moveNativeDoorChildren4e7b4c',actor,vector,previous);else moveChildren(actor,vector,previous);}
   }
  }catch(e){if(native(e))free(vector.field0);throw e;}
  free(vector.field0);
 }
 function moveChildren(actor,vector,previous){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeDoorChildrenStackBytes',24);
  if(!(bytes instanceof Uint8Array)||bytes.length!==24)fail('24-byte Door children stack');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),query=createNativeWorldFrameOutput(world),point=views.record(0,8),predicate=views.record(8,16),bounds=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c68,16);
  for(const o of[8,12,16])views.pointers.add(o);let live=false;
  const child=(owner,table,slot,...args)=>{
   if(world.invokeNativeDoorChildVirtual!==undefined)return call('invokeNativeDoorChildVirtual',owner,table,slot,...args);
   if(slot===0x34){const r=createNativeFramePointVirtuals(world).invoke(owner,table,slot);args[0].field0=r.x;args[0].field4=r.y;return args[0];}
   if(slot===0x38&&isNativeAlpoDrawPointTable(table))return createNativeAlpoDrawPoint(owner,world).setDrawPoint(...args);
   if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(owner,table,slot);
   return call('invokeNativeDoorChildVirtual',owner,table,slot,...args);
  };
  try{
   query.constructPredicate(predicate,0);live=true;query.enumerate(s.field3430,vector,predicate,0);live=false;query.destroyPredicate(predicate);
   // The +38 return point reuses the first eight bytes of the dead predicate.
   views.pointers.delete(8);views.pointers.delete(12);const result=predicate;
   for(let i=0;i<vector.field4;i++){
    let target=heap.readPointer(vector.field0,i*4),r=child(target,target.execution.field0,0x34,point);
    const x=r.field0,top=bounds.field4,y=r.field4,bottom=bounds.fieldc,sumY=(bottom+top)|0,left=bounds.field0,right=bounds.field8,sumX=(right+left)|0;
    const movedY=(y+((Math.trunc(sumY/2)|0)-previous.field4))|0,movedX=(x+((Math.trunc(sumX/2)|0)-previous.field0))|0;
    point.field0=movedX;point.field4=movedY;
    target=heap.readPointer(vector.field0,i*4);child(target,target.execution.field0,0x38,result,movedX,movedY);
    target=heap.readPointer(vector.field0,i*4);
    if(Number(child(target,target.execution.field0,0x10))&255){
     const backing=vector.field0,left=bounds.field0,liveTarget=heap.readPointer(backing,i*4),t=liveTarget.execution;
     t.field32a8=left;t.field32b0=bounds.field8;t.field32ac=bounds.field4;t.field32b4=bounds.fieldc;
    }
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(native(error)){if(live)query.destroyPredicate(predicate);heap.releaseStackStorage(raw);}throw error;}
 }
 function initialize(actor,id,name,library){
  const s=actor.execution,supplied=call('getNativeDoorInitializationScratch',actor,0x544),heap=nativeRuntimeMemoryFor(actor),owned=!nativeRuntimeMemoryFor(supplied);if(!heap||!(supplied instanceof Uint8Array)||supplied.length<0x544)fail('actual automatic scratch');const raw=owned?heap.registerStackStorage(supplied):supplied;if(nativeRuntimeMemoryFor(raw)!==heap)fail('shared automatic scratch');
  try{
  const b=heap.bytes(raw);if(b.length<0x544)fail('0x544 automatic bytes');
  b.fill(0,0x14,0x114); //global658824 is the original static zero byte.
  const table=s.field0,info=createNativeBreedLoadInfo(world).construct(b.subarray(0x114,0x544),id,'Door');
  invoke(actor,table,0x1f4,info,2);
  const input=typeof name==='string'?Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)):name;
  if(!(input instanceof Uint8Array))fail('ANSI resource name');let cursor=0x14;
  const put=n=>{if(cursor>=b.length)fail('native sprintf destination backing');b[cursor++]=n;};
  const literal=t=>{for(const c of t)put(c.charCodeAt(0));};
  const string=()=>{for(let i=0;;i++){if(i>=input.length)fail('terminated ANSI name');const n=input[i];if(n===0)break;put(n);}};
  literal('\\Art\\Sprites\\');string();literal('\\');string();literal('Door.spr');put(0);
  const allocation=alloc(0x150);let strip;
  try{strip=use('constructNativePetz5Filmstrip',(r,l)=>film.construct(r,l),allocation,library ?? s.field4);}
  catch(e){if(native(e))free(allocation);throw e;}
  s.field3c24=strip;use('loadNativePetz5Filmstrip',(r,p)=>film.load(r,p),strip,b.subarray(0x14));
  let captured=s.field3c24;
  if(frames.find(captured,'DoorA')>=0)frames.select(captured,frames.find(captured,'DoorA'));
  const rectStrip=s.field3c24,drawTable=s.field0;invoke(actor,drawTable,0x2c,frames.namedRectangle(rectStrip,{},'DoorA'));
  const first=frames.find(s.field3c24,'LockA');captured=s.field3c24;s.field3c88=first;s.field3c8c=first;
  const count=frames.count(captured,frames.find(captured,'LockA'));s.field3c90=(s.field3c88+count-1)|0;
  use('loadNativeDoorSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,'\\Art\\Sprites\\Door\\Sounds_Door.txt');
  use('registerNativeDoor',(a)=>createNativePetUtilitySprites(a,world).register(a),actor);
  use('initializeNativeDoorHost',(a)=>createNativeHostInitialization(a,world).init(a.execution.field3430,3,0,0),actor);
  invoke(actor,s.field0,0x1ac,0);
  if(owned)heap.releaseStackStorage(raw);
  }catch(error){if(owned&&native(error))heap.releaseStackStorage(raw);throw error;}
 }
 return {construct,initialize,updateGeometry,moveChildren};
}
