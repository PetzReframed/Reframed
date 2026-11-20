import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {isNativeEditorDrawPortTable} from './native-editor-area-construction.js';

// Surface464250/464290 and GDI owner43d890. Both normal and native-exception
// cleanup destroy the eight vectors in reverse construction order. Deleting
// the outer allocation happens only after the complete destructor returns.
export function createNativeSurfaceDestruction(world){
 const fail=n=>{throw new Error(`Native surface destruction requires ${n}.`);};
 const nil=v=>v===null||v===0;
 const invoke=(fn,name,...args)=>{if(typeof fn!=='function')fail(name);const v=fn.call(world,...args);if(v?.then)fail(`synchronous ${name}`);return v;};
 const call=(name,...args)=>invoke(world[name],name,...args);
 const global=name=>world[name]===undefined?fail(name):world[name];
 function state(value){const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('shared surface');const owner=heap.owner(value),offset=heap.bytes(value).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const at of [0,0x9c,0xa0])views.pointers.add(offset+at);return{views,offset,s:views.record(offset,0xac)};}
 function releasePlatform(s){
  if(s.flag4){
   if(!nil(global('global662260'))){const handle=world.globalHandle;call('globalUnlock',invoke(handle,'globalHandle',global('global662260')));call('globalFree',invoke(handle,'globalHandle',global('global662260')));world.global662260=null;}
   if(!nil(global('global6626a8'))){call('deleteObject',global('global6626a8'));world.global6626a8=null;}
   const dc=global('global6626b4'),remove=world.deleteDC;
   if(!nil(dc)){invoke(remove,'deleteDC',dc);world.global6626b4=null;}
   if(!nil(global('global6626b8'))){invoke(remove,'deleteDC',global('global6626b8'));world.global6626b8=null;}
   if(!nil(global('global662698'))){call('freeNativePetConstruction',global('global662698'));world.global662698=null;}
  }else{
   const secondary=s.fielda0,remove=world.deleteObject;
   if(!nil(secondary)&&secondary!==s.field9c)invoke(remove,'deleteObject',secondary);
   if(!nil(s.field9c))invoke(remove,'deleteObject',s.field9c);
   s.field9c=null;s.fielda0=null;
  }
 }
 function destroy(value){
  const {s,views,offset}=state(value);s.field0={address:0x5aa34c};let vectorsPending=true;
  function vectors(){
   vectorsPending=false;let index=7;
   const release=i=>{const at=offset+0x2c+i*12;views.pointers.add(at);const row=views.record(at,12),old=row.field0;if(!nil(old)){call('freeNativePetConstruction',old);row.field0=null;}};
   try{for(;index>=0;index--)release(index);}catch(error){if(Number.isInteger(error?.nativeCode))for(index--;index>=0;index--)release(index);throw error;}
  }
  try{
   if(s.flag4&&!nil(global('global665618'))){
    createNativeRawMemory(world).unlock(global('global665618'));
    const memory=global('global665618');
    if(!nil(memory)){createNativeMemoryDestruction(world).deleteMemory(memory,1);world.global665618=null;}
    world.global66560c=null;
   }
   releasePlatform(s);vectors();s.field0={address:0x5a8a84};
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(vectorsPending)vectors();s.field0={address:0x5a8a84};}throw error;}
 }
 // The Editor.env XDrawPort subclass +0 is1000c710: ~XDrawPort464290, then PetzDelete.
 function invokeVirtual(value,table,slot,flags){
  if((table?.address!==0x5aa34c&&!isNativeEditorDrawPortTable(table))||slot!==0)return call('invokeUnknownNativeRendererSurfaceVirtual',value,table,slot,flags);
  destroy(value);if(flags&1)call('freeNativePetConstruction',value);return value;
 }
 return{destroy,invoke:invokeVirtual,hostServices:{invokeNativeRendererSurfaceVirtual:invokeVirtual}};
}
