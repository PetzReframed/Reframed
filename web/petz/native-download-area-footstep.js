import {createNativeFootprint} from './native-footprint.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeByteDataView,nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
// DownloadArea::PlayFootstep4b0530..4b06a0, including the five footprint branches.
const FOOTPRINT_NAME_BYTES=Object.freeze({1:Uint8Array.of(68,49,0),2:Uint8Array.of(71,49,0),5:Uint8Array.of(67,49,0),11:Uint8Array.of(83,49,0),12:Uint8Array.of(87,49,0)});
const footstepCache=new WeakMap();
export function createNativeDownloadAreaFootstep(world){
 const cacheable=world&&(typeof world==='object'||typeof world==='function');
 if(cacheable){const cached=footstepCache.get(world);if(cached!==undefined)return cached;}
 let alpoEventSound,petRestoredAdmission,downloadAreaSound,footprintApi,idAllocation,sceneMembership;
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native DownloadArea footstep requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native DownloadArea footstep requires synchronous ${n}.`);return r;};
 function invoke(area,table,slot,...args){
  if(world.invokeNativeDownloadAreaFootstepVirtual!==undefined)return call('invokeNativeDownloadAreaFootstepVirtual',area,table,slot,...args);
  if(slot===0xb4)return (alpoEventSound??=createNativeAlpoEventSound(world)).areaVirtual(area,table,slot,...args);
  if(slot===0xbc)return (petRestoredAdmission??=createNativePetRestoredAdmission(world)).floor(area,table,...args);
  if(slot===0x12c)return (downloadAreaSound??=createNativeDownloadAreaSound(world)).invoke(area,table,slot,...args);
  return call('invokeUnknownNativeDownloadAreaFootstepVirtual',area,table,slot,...args);
 }
 function play(area,point,dog,kind,flag){
  const heap=nativeRuntimeMemoryFor(area);if(!heap)throw Error('Native DownloadArea footstep requires shared area.');
  const raw=heap.registerStackStorage(heap.borrowStackBytes?heap.borrowStackBytes(72):new Uint8Array(72)),views=createNativeHeapRecordViews(heap,raw),out=views.record(0,20);let pending=null;
  try{
   // Only footsteps follow the moving wash. Other uses of the original
   // surface map, such as digging, keep their authored sand and water.
   let surface=invoke(area,area.field0,0xb4,point);
   if(surface===11||surface===12){
    const wet=world.wideSouthSeasWaterAt?.(area,point);
    if(wet!==undefined)surface=wet?12:11;
   }
   const random=call('nextRandom');
   if(!Number.isInteger(random)||random<0||random>32767)throw Error('Native DownloadArea footstep requires CRT random.');
   const bytes=heap.bytes(area,0xc2c+Math.imul(surface,4),4),base=nativeByteDataView(bytes).getInt32(0,true),index=(base+Math.imul((kind+Math.imul(dog&255,3))|0,4))|0,id=(Math.imul(index,10)+((random>>2)%10))|0;
   invoke(area,area.field0,0x12c,out,id,0,100,0,0);
   const nameBytes=FOOTPRINT_NAME_BYTES[surface];
   if(kind!==2&&!(flag&255)&&nameBytes!==undefined){
    heap.bytes(raw,20,nameBytes.length).set(nameBytes);
    pending=call('allocateNativePetConstruction',0x3c6c);
    const footprint=pending===null||pending===0?null:use('constructNativeFootprint4e8140',(r,f)=>(footprintApi??=createNativeFootprint(world)).construct(r,f),pending,1);pending=null;
    if(footprint!==null&&footprint!==0){const id=use('allocateNativeFootprintId4ac930',n=>(idAllocation??=createNativeAlpoIdAllocation(null,world)).getUniqueId(n),4000);use('initializeNativeFootprint4e8220',(...a)=>(footprintApi??=createNativeFootprint(world)).initialize(...a),footprint,id,point,heap.bytes(raw,20,3));use('addNativeFootprint4cdf00',(...a)=>(sceneMembership??=createNativeSceneMembership(world)).moveToArea(...a),world.global66a810,footprint,area,-1);}
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 const api={play,invoke};
 if(cacheable)footstepCache.set(world,api);
 return api;
}
