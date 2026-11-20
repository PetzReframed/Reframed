import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeAdoptionThumbnailBitmap} from './native-adoption-thumbnail-bitmap.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
//Sprite_Adpt::LoadPetzBMPs4de4b0. Old bitmap count is live; new count captured.
//Module/library and XMemory owners are released only at original successful
//tail points. A failure leaves the published vector and completed bitmap rows.
export function createNativeAdoptionThumbnails(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw new Error(`Native adoption thumbnails requires ${n}.`);const r=world[n](...a);if(r?.then)throw new Error(`Native adoption thumbnails requires synchronous ${n}.`);return r;};
 const nil=p=>p===null||p===0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native thumbnail vector allocation failed.'),{nativeCode:e.code,parameter:e.parameter});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 function load(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),pointerRows=p=>heap.pointerWords(p,0,Math.floor(heap.bytes(p).length/4));
  if(!nil(s.field3d18)){for(let i=0;i<world.global66a59c;i++){const item=pointerRows(s.field3d18)[i];if(!nil(item))call('deleteObject',item);}if(!nil(s.field3d18)){call('freeNativePetConstruction',s.field3d18);s.field3d18=null;}}
  const count=world.global66a59c;if(!Number.isInteger(count))throw new Error('Native adoption thumbnails requires live breed descriptor count.');s.field3d18=allocate(Math.imul(count,4));
  const scratchBytes=call('getNativeAdoptionThumbnailStackBytes',actor,0x310);if(!(scratchBytes instanceof Uint8Array)||scratchBytes.length!==0x310)throw new Error('Native adoption thumbnails requires original automatic bytes.');const scratch=heap.registerStackStorage(scratchBytes),b=heap.bytes(scratch);b.fill(0,16,272);b.fill(0,272,528);
  const stem=b.subarray(16,272),path=b.subarray(272),name=b.subarray(528),libraries=createNativeResourceLibrary(world),bitmaps=createNativeAdoptionThumbnailBitmap(world);
  const string=bytes=>{const end=bytes.indexOf(0);if(end<0)throw new Error('Native thumbnail requires terminated ANSI bytes.');return String.fromCharCode(...bytes.subarray(0,end));};
  const write=(destination,text)=>{if(text.length>=destination.length)throw new Error('Native thumbnail sprintf exceeds actual automatic backing.');for(let i=0;i<text.length;i++)destination[i]=text.charCodeAt(i)&255;destination[text.length]=0;};
  try{for(let i=0;i<count;i++){
   let row=nativeLoadInfoRows(world.global66a598)[i];const module=createNativeModuleLoading(world).load(call('getShlGlobals'),row.field202,1,-1,-1);if(nil(module))continue;
   const library=libraries.constructSmall(allocate(28),module,null);
   row=nativeLoadInfoRows(world.global66a598)[i];const prefix=row.field310===1?'\\PtzFiles\\Dog\\':'\\PtzFiles\\Cat\\';
   const loaded=world.loadStringA===undefined?createNativeLoadStringA(world).loadStringA(module,1002,stem,255):call('loadStringA',module,1002,stem,255);
   if(loaded>0)write(stem,string(stem)+'\\');else stem[0]=0;
   row=nativeLoadInfoRows(world.global66a598)[i];write(name,string(row.field2));write(path,prefix+string(stem)+string(name)+'.bmp');
   const memory=bitmaps.load(path,library,1);bitmaps.replace(memory,253,243);const handle=bitmaps.bitmap(memory,world.global6626a8);pointerRows(s.field3d18)[i]=handle;
   if(!nil(memory))createNativeMemoryDestruction(world).deleteMemory(memory,1);libraries.deleteLibrary(library,1);
  }}finally{heap.releaseStackStorage(scratch);}
 }
 return {load,hostServices:{loadNativeAdoptionPetBitmaps4de4b0:load}};
}
