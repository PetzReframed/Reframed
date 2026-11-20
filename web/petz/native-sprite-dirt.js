import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAdoptionStarterToyConstruction,nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {countNativeScriptFrames} from './native-script-frame-count.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFrameUpdate} from './native-frame-update.js';

// Sprite_Dirt: constructor499ef0 (EdibleSprite plus the dirt tables), Init +334
// 499fc0, type +188 499fb0 (0xcb) and DownloadArea::GetDirtHere4b0810 (+104).
// Host +8 is RunUpdate49a0a0; other slots are the EdibleSprite bodies shared with the starter toys.
export const isNativeDirtTable=table=>nativeStarterToyKind(table)==='dirt';
const SURFACE_NAMES=Object.freeze({2:'Grass',11:'Sand'}); //4b083b: other surfaces use Dirt

export function createNativeSpriteDirt(world){
 const fail=n=>{throw Error(`Native Sprite_Dirt requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function virtual(actor,slot,...args){
  const table=actor.execution.field0;
  if(world.invokeNativeDirtSpriteVirtual!==undefined)return call('invokeNativeDirtSpriteVirtual',actor,table,slot,...args);
  if(!isNativeDirtTable(table))return call('invokeUnknownNativeDirtSpriteVirtual',actor,table,slot,...args);
  if(slot===0x188)return 0xcb;
  if(slot===0x334)return initialize(actor,...args);
  if(slot===0x2b0)return; //4cfdc0 RET16
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x84)return createNativeStackReset(actor,world).invokeResetStack(table,...args);
  if(slot===0x98)return countNativeScriptFrames(actor,world);
  if(slot===0xac)return createNativeStoredActions(actor,world).pushStoredAction(...args);
  if([0x18c,0x190,0x1f4,0x318,0x324,0x328,0x32c,0x330,0x110,0x1ac].includes(slot))return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
  return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
 }
 const construct=(raw,flag=1)=>{void flag;return createNativeAdoptionStarterToyConstruction(world).construct(raw,'dirt');};
 //499fc0: the passed id is unused; LoadInfo4c8f70 allocates its own id in the2000 range.
 function initialize(actor,id,point,name){
  void id;
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,raw=heap.registerStackStorage(new Uint8Array(0x440)),views=createNativeHeapRecordViews(heap,raw);
  try{
   const info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x10,0x430),2000,'Dirt');
   virtual(actor,0x1f4,info,6); //the pushed6 survives LoadInfo's RET8 as Init's second argument
   s.field3b6c=-40000;s.flag3b78=1;
   virtual(actor,0x38,views.record(0,8),point.field0,point.field4);
   virtual(actor,0x318,name,0x3cb4,'Dirt');
   for(const [index,value] of [[2,13],[6,9],[7,15],[8,60],[9,60],[10,100]])virtual(actor,0x190,index,value);
   use('registerNativeDirt4cdca0',a=>createNativePetUtilitySprites(a,world).register(a),actor);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);return actor;
 }
 //Host +8 49a0a0: clear the roll/yaw/pitch aim-bypass bytes, then tail-jump to PopScript4826c0.
 function runUpdate(actor){const s=actor.execution;s.flag384=0;s.flag214=0;s.flag2cc=0;return use('popNativeDirtScript',a=>createNativeFrameUpdate(a,world).popScript(),actor);}
 //4b0810: name the surface, construct, take a2000-range id, Init and move into the area.
 function getDirtHere(area,point){
  const heap=nativeRuntimeMemoryFor(area)??nativeRuntimeMemoryFor(world.global66a810);if(!heap)fail('shared area');
  const surface=world.invokeNativeDirtAreaVirtual!==undefined?call('invokeNativeDirtAreaVirtual',area,area.field0,0xb4,point):createNativeAlpoEventSound(world).areaVirtual(area,area.field0,0xb4,point);
  const text=SURFACE_NAMES[surface]??'Dirt',scratch=heap.registerStackStorage(new Uint8Array(0x34)),name=heap.bytes(scratch,0,0x34);let pending=null;
  name.set([...text].map(c=>c.charCodeAt(0)).concat(0));
  try{
   pending=call('allocateNativePetConstruction',0x3cb4);
   const dirt=nil(pending)?null:use('constructNativeDirt499ef0',(r,f)=>construct(r,f),pending,1);pending=null;
   if(nil(dirt)){heap.releaseStackStorage(scratch);return null;}
   const id=use('allocateNativeDirtId4ac930',n=>createNativeAlpoIdAllocation(null,world).getUniqueId(n),2000);
   virtual(dirt,0x334,id,point,name);
   use('addNativeDirt4cdf00',(...a)=>createNativeSceneMembership(world).moveToArea(...a),world.global66a810,dirt,area,-1);
   heap.releaseStackStorage(scratch);return dirt;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(scratch);}throw error;}
 }
 return{construct,initialize,virtual,runUpdate,getDirtHere};
}
