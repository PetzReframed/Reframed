import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {randomSample} from './goal-selection.js';
// Pet+3a8 LookRandom4b7330..4b741b,235 bytes:
//4ccc7f94bd9ba0a479a21680b49ad91ba3caf48684550feb84d61c1d0e5750f8.
export function createNativePetLookRandom(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native random gaze requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native random gaze requires synchronous ${name}.`);return r;};
 function child(actor,table,slot,...args){
  if(world.invokeNativeRandomGazeVirtual!==undefined)return call('invokeNativeRandomGazeVirtual',actor,table,slot,...args);
  if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
   if(slot===0xdc)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
   if(slot===0xc4)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeRandomGazeVirtual',actor,table,slot,...args);
 }
 function execute(actor){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native random gaze requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(40)),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),a=views.record(8,16),b=views.record(24,16),v=(slot,...args)=>child(actor,actor.execution.field0,slot,...args);
  for(const [name,key]of[['x','field0'],['y','field4']])Object.defineProperty(point,name,{get:()=>point[key],set:value=>{point[key]=value;}});
  try{
   v(0xdc,0,null,0,2500,0);
   const first=v(0x328,a,actor),second=v(0x328,b,actor);let width=(first.field8-second.field0)|0;if(width===0)width=1;
   const rng=world.nextRandom,sample=()=>randomSample(()=>{if(typeof rng!=='function')throw Error('Native random gaze requires nextRandom.');return rng.call(world);})>>2;
   const x=sample(),origin=v(0x328,b,actor);point.field0=(origin.field0+x%width)|0;
   const bottom=v(0x328,b,actor),top=v(0x328,a,actor);let height=(bottom.fieldc-top.field4)|0;if(height===0)height=1;
   const y=sample(),vertical=v(0x328,b,actor);point.field4=(vertical.field4+y%height)|0;
   v(0xc4,point,0);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{execute,child};
}
