import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {drawNativeAlpoSprite} from './native-toy-drawing.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
// Door Draw4e7e10..4e7f7b and inherited Sprite48d230 wrapper.
export function createNativeAdoptionDoorDrawing(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Door drawing requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Door drawing requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const owner=value=>value.execution?value:createNativeActorStorage(nativeRuntimeMemoryFor(value),nativeRuntimeMemoryFor(value).owner(value),'alpo');
 const pet=address=>address===0x5b7e28||address===0x5b88c0||address===0x5b92d8;
 function invoke(value,table,slot,...args){if(isNativeBreedVtable(table)||pet(table?.address))return createNativePetDrawing(world).invoke(value,table,slot,...args);if(table!==NATIVE_DOOR_TABLES.root)return call('invokeUnknownNativeDoorDrawingVirtual',value,table,slot,...args);const actor=owner(value),s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  if(slot===0x70){const bounds=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);return invoke(actor,s.field0,0x74,bounds,bounds,args[0],args[1]);}
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);if(s.field0!==NATIVE_DOOR_TABLES.root)return call('invokeUnknownNativeDoorDrawingVirtual',actor,s.field0,0x120,1);return createNativeFrameReference(actor,world).advanceToNextBallState(true);}
  return call('invokeUnknownNativeDoorDrawingVirtual',actor,table,slot,...args);
 }
 function draw(actor,clip,bounds,destination,flags){const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(call('getNativeDoorDrawingStackBytes',actor,0x1c)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);for(const off of [12,16,20])views.pointers.add(off);const vector=views.record(0,12),predicate=views.record(12,16);vector.field0=null;vector.field4=0;vector.field8=0;let allocated=false,predicateReady=false,query;
  try{const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Door drawing allocation failure'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;allocated=true;
   if(s.flag3c94){query=createNativeWorldFrameOutput(world);query.constructPredicate(predicate,0);predicateReady=true;query.enumerate(s.field3430,vector,predicate,0);query.destroyPredicate(predicate);predicateReady=false;
    for(let i=0;i<vector.field4;i++){const child=heap.readPointer(vector.field0,i*4),table=child.execution?.field0??heap.readPointer(child,0);invoke(child,table,0x70,destination,0);}
    if(world.drawNativeAlpoSprite4ac7e0===undefined)drawNativeAlpoSprite(world,actor,clip,bounds,destination,flags);else call('drawNativeAlpoSprite4ac7e0',actor,clip,bounds,destination,flags);
    if(s.field3c60===0){const film=s.field3c24,stack=film.field114;if(stack.field90<=stack.field98){const rectangle=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c78,16),frame=nativeByteDataView(heap.bytes(actor)).getInt16(0x3c88,true);const lit=world.shadeWideRoomFixture?.(actor,film,frame)??film;createNativeTextureDrawing(world).draw(lit,frame,destination,rectangle,rectangle,253);}}
   }
   if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);allocated=false;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicateReady)query.destroyPredicate(predicate);if(allocated&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{invoke,draw};
}
