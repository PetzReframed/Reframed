import {createNativeFootprint} from './native-footprint.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
// DownloadArea::PlayFootstep4b0530..4b06a0, including the five footprint branches.
export function createNativeDownloadAreaFootstep(world){
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native DownloadArea footstep requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native DownloadArea footstep requires synchronous ${n}.`);return r;};
 function invoke(area,table,slot,...args){
  if(world.invokeNativeDownloadAreaFootstepVirtual!==undefined)return call('invokeNativeDownloadAreaFootstepVirtual',area,table,slot,...args);
  if(slot===0xb4)return createNativeAlpoEventSound(world).areaVirtual(area,table,slot,...args);
  if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args);
  if(slot===0x12c)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  return call('invokeUnknownNativeDownloadAreaFootstepVirtual',area,table,slot,...args);
 }
 function play(area,point,dog,kind,flag){
  const heap=nativeRuntimeMemoryFor(area);if(!heap)throw Error('Native DownloadArea footstep requires shared area.');
  const raw=heap.registerStackStorage(new Uint8Array(72)),views=createNativeHeapRecordViews(heap,raw),out=views.record(0,20);let pending=null;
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
   const bytes=heap.bytes(area,0xc2c+Math.imul(surface,4),4),base=new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true),index=(base+Math.imul((kind+Math.imul(dog&255,3))|0,4))|0,id=(Math.imul(index,10)+((random>>2)%10))|0;
   invoke(area,area.field0,0x12c,out,id,0,100,0,0);
   const name=({1:'D1',2:'G1',5:'C1',11:'S1',12:'W1'})[surface];
   if(kind!==2&&!(flag&255)&&name!==undefined){
    heap.bytes(raw,20,name.length+1).set([...name].map(c=>c.charCodeAt(0)).concat(0));
    pending=call('allocateNativePetConstruction',0x3c6c);
    const footprint=pending===null||pending===0?null:use('constructNativeFootprint4e8140',(r,f)=>createNativeFootprint(world).construct(r,f),pending,1);pending=null;
    if(footprint!==null&&footprint!==0){const id=use('allocateNativeFootprintId4ac930',n=>createNativeAlpoIdAllocation(null,world).getUniqueId(n),4000);use('initializeNativeFootprint4e8220',(...a)=>createNativeFootprint(world).initialize(...a),footprint,id,point,heap.bytes(raw,20,3));use('addNativeFootprint4cdf00',(...a)=>createNativeSceneMembership(world).moveToArea(...a),world.global66a810,footprint,area,-1);}
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 return{play,invoke};
}
