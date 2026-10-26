import {NATIVE_BALLZ_VTABLES} from './native-ballz-initialization.js';
import {createNativeReferenceLink,destroyNativeReferenceArray} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeRawFrameHost} from './native-raw-frame-groups.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeTextureOwnership} from './native-texture-ownership.js';
import {createNativeResourceLibrary,NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE} from './native-resource-library.js';
import {createNativeHeapRecordViews,nativeActorRetainedView} from './native-actor-storage.js';
import {nativeBallzFrameStorage} from './native-ballz-storage.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';

// Full XBallz453bd0 and scalar453bb0. Includes XBallzData2/1 base bodies,
// four Cartesian frames, textures, cached BDT groups and reference ownership.
// Native EH map5d9a10 runs only the current completed members; ordinary host
// failures preserve their reached prefix. No sweep of unrelated heap owners.
export function createNativeBallzDestruction(world){
 const nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Ballz destruction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Ballz destruction requires synchronous ${n}.`);return r;};
 const free=p=>call('freeNativePetConstruction',p),links=createNativeReferenceLink(world),heads=createNativeReferenceHeadDestruction(world),raw=createNativeRawFrameHost(world),memory=createNativeRawMemory(world),textures=createNativeTextureOwnership(world),libraries=createNativeResourceLibrary(world);
 const release=(owner,key)=>{const p=owner[key];if(!nil(p)){free(p);owner[key]=null;}};
 function deleteMemory(value){
  if([NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE].includes(value.field0))return libraries.deleteLibrary(value,1);
  return raw.memoryHostServices.destroyRawMemory(value,1);
 }
 function ownedMemory(owner,key){const p=owner[key];if(!nil(p)){deleteMemory(p);owner[key]=null;}}
 function retained(frame){
  const token=frame.fieldf4;if(!token)return;
  const heap=nativeRuntimeMemoryFor(frame),owner=heap.resolvePointer(token),list=nativeActorRetainedView(owner);
  links.destroy(list.fieldc,0);const count=list.field4,p=list.field0;
  if(count){const v=createNativeHeapRecordViews(heap,heap.owner(p)),rows=[];for(let i=0;i<(count>>>0);i++){for(const o of [0,4,8,12])v.pointers.add(i*16+o);rows.push(v.record(i*16,16));}destroyNativeReferenceArray(rows,0,count,world);}
  release(list,'field0');free(owner);frame.fieldf4=0;
 }
 function cachedGroups(node){
  if(nil(node.field164))return;
  const header=raw.hostServices.lockRawFrameMemory(null,node.field164,true,false);
  if(!nil(header)){
   const slots=header.field496;
   for(let i=0;i<node.field15c;i++){const p=slots[i];if(!nil(p)){deleteMemory(p);slots[i]=null;}}
   memory.unlock(node.field164);
  }
  ownedMemory(node,'field164');
 }
 function frameBase(node){
  node.field0=NATIVE_BALLZ_VTABLES.frameData;let state=2;
  try{cachedGroups(node);ownedMemory(node,'field10');state=1;release(node,'field144');state=0;release(node,'field138');state=-1;links.destroy(node,0);}
  catch(error){if(native(error)){if(state>=2)release(node,'field144');if(state>=1)release(node,'field138');if(state>=0)links.destroy(node,0);}throw error;}
 }
 function deleteChild(node,key){const p=node[key];if(nil(p))return;
  if(p.field0===NATIVE_BALLZ_VTABLES.frameData||p.field0===0x5a94d4){frameBase(p);free(p);}
  else if(p.field0===NATIVE_BALLZ_VTABLES.ballz)deleteBallz(p,1);
  else call('invokeNativeBallzDestructionVirtual',p,p.field0,8,1);
  node[key]=null;
 }
 function dataBase(node){
  node.field0=NATIVE_BALLZ_VTABLES.dataBase;node.field168.field0=NATIVE_BALLZ_VTABLES.dataHead;
  try{deleteChild(node,'field178');deleteChild(node,'field17c');}
  catch(error){if(native(error)){heads.destroy(node.field168);frameBase(node);}throw error;}
  try{heads.destroy(node.field168);}catch(error){if(native(error))frameBase(node);throw error;}
  frameBase(node);
 }
 function textureVector(node){
  const count=node.field10e0,p=node.field10dc,heap=nativeRuntimeMemoryFor(node),slots=nil(p)?null:heap.pointerWords(p);
  for(let i=0;i<(count>>>0);i++){const t=slots[i];if(!nil(t)){textures.destroy(t,1);slots[i]=null;}}
  release(node,'field10dc');
 }
 function destroy(node){
  node.field0=NATIVE_BALLZ_VTABLES.ballz;node.field168.field0=NATIVE_BALLZ_VTABLES.head;
  let stage=1,frame;
  try{
   const slots=node.field10cc;
   for(let i=0;i<4;i++){
    const p=slots[i];if(nil(p))continue;frame=nativeBallzFrameStorage(p);
    void frame.field548;void frame.field544;stage=2;release(frame,'field544');stage=1;retained(frame);free(p);slots[i]=null;
   }
   if(!nil(node.field7b30))memory.unlock(node.field7b30);
   ownedMemory(node,'field7b30');node.field7b34=null;
   stage=0;textureVector(node);stage=-1;dataBase(node);
  }catch(error){if(native(error)){if(stage===2)retained(frame);if(stage>=1)textureVector(node);if(stage>=0)dataBase(node);}throw error;}
 }
 function deleteBallz(node,flags=1){destroy(node);if(flags&1)free(node);return node;}
 return{destroy,deleteBallz,dataBase,frameBase};
}
