import {caseBadgeFrames,caseCameraFrames,caseToolbarOpenings} from './native-case-control-colors.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeTextureDib} from './native-texture-dib.js';
import {createNativeSpriteLoading} from './native-sprite-loading.js';
import {createNativeStackDestruction} from './native-stack-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeCaseSkinFrames} from './native-case-skin-frames.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//438790..4391d2: Case skin loader. Every crop below is an original438540 call.
export const NATIVE_CASE_SKIN_CROPS=Object.freeze([
 Object.freeze(["SizeAA", 26, 324, 156, 554, 26, 324, 1]),
 Object.freeze(["SizeBA", 275, 64, 582, 296, 275, 64, 1]),
 Object.freeze(["SizeCA", 603, 325, 748, 378, 645, 297, 1]),
 Object.freeze(["SizeAB", 26, 324, 156, 554, 26, 324, 1]),
 Object.freeze(["SizeBB", 275, 64, 582, 296, 275, 64, 1]),
 Object.freeze(["SizeCB", 603, 325, 748, 378, 645, 297, 1]),
 Object.freeze(["ButtA", 296, 133, 381, 155, 276, 64, 0]),
 Object.freeze(["ButtA", 47, 393, 132, 415, 27, 324, 2]),
 Object.freeze(["ButtA", 318, 156, 381, 178, 276, 87, 2]),
 Object.freeze(["ButtA", 69, 416, 132, 438, 27, 347, 3]),
 Object.freeze(["ButtB", 296, 133, 381, 155, 276, 42, 0]),
 Object.freeze(["ButtB", 47, 393, 132, 415, 27, 302, 2]),
 Object.freeze(["ButtB", 318, 156, 381, 178, 276, 64, 2]),
 Object.freeze(["ButtB", 69, 416, 132, 438, 27, 324, 3]),
 Object.freeze(["ButtC", 686, 340, 711, 363, 646, 297, 0]),
 Object.freeze(["ButtC", 511, 512, 535, 535, 471, 470, 3]),
 Object.freeze(["ButtD", 296, 109, 341, 132, 276, 64, 0]),
 Object.freeze(["ButtD", 47, 369, 92, 392, 27, 323, 3]),
 Object.freeze(["ButtD2", 296, 109, 341, 131, 303, 66, 0]),
 Object.freeze(["ButtD2", 47, 369, 92, 392, 55, 325, 3]),
 Object.freeze(["ButtE", 344, 389, 363, 412, 257, 344, 0]),
 Object.freeze(["ButtE", 113, 369, 132, 392, 27, 325, 2]),
 Object.freeze(["ButtE", 362, 109, 381, 132, 276, 64, 2]),
 Object.freeze(["ButtE", 511, 480, 530, 503, 425, 435, 3]),
 Object.freeze(["ButtF", 712, 339, 731, 362, 646, 297, 0]),
 Object.freeze(["ButtF", 511, 542, 530, 565, 445, 497, 2]),
 Object.freeze(["ButtF", 342, 109, 361, 132, 276, 64, 2]),
 Object.freeze(["ButtF", 93, 368, 112, 392, 27, 323, 3]),
 Object.freeze(["ToyzA", 397, 107, 549, 271, 272, 57, 1]),
 Object.freeze(["Scroll_Cursor", 344, 424, 363, 435, 144, 211, 0]),
 Object.freeze(["Scroll_Cursor", 511, 424, 530, 436, 311, 211, 3]),
 Object.freeze(["ButtIconA", 296, 156, 318, 178, 276, 87, 0]),
 Object.freeze(["ButtIconA", 47, 416, 68, 438, 27, 347, 2]),
 Object.freeze(["ButtIconA", 344, 448, 364, 470, 324, 379, 2]),
 Object.freeze(["ButtIconA", 511, 448, 532, 470, 491, 379, 2]),
 Object.freeze(["ButtIconA", 212, 438, 232, 460, 192, 369, 2]),
 Object.freeze(["ButtIconA", 240, 438, 261, 460, 220, 369, 2]),
 Object.freeze(["ButtIconA", 212, 466, 232, 488, 192, 397, 2]),
 Object.freeze(["ButtIconA", 240, 466, 261, 488, 220, 397, 3]),
 Object.freeze(["ButtIconB", 296, 156, 318, 178, 276, 64, 0]),
 Object.freeze(["ButtIconB", 47, 416, 68, 438, 27, 324, 2]),
 Object.freeze(["ButtIconB", 344, 448, 364, 470, 324, 356, 2]),
 Object.freeze(["ButtIconB", 511, 448, 532, 470, 491, 356, 2]),
 Object.freeze(["ButtIconB", 212, 438, 232, 460, 192, 346, 2]),
 Object.freeze(["ButtIconB", 240, 438, 261, 460, 220, 346, 2]),
 Object.freeze(["ButtIconB", 212, 466, 232, 488, 192, 374, 2]),
 Object.freeze(["ButtIconB", 240, 466, 261, 488, 220, 374, 3]),
]);
// The template reserves 85 pixels for the expanded toolbar. Trim the side
// padding of its four cells once, retaining the untrimmed tiny-case frames.
const toolbarWidths={ButtD:39,ButtC:23,ButtF:12,ButtE:11};
function appendFittedToolbar(frames,strip){
 for(const [name,left,top,right,bottom,anchorX,anchorY,mode] of NATIVE_CASE_SKIN_CROPS){
  const width=toolbarWidths[name];if(!width)continue;
  const inset=Math.max(0,Math.floor((right-left-width)/2));
  frames.append(strip,'Fit'+name,left+inset,top,Math.min(right,left+inset+width),bottom,anchorX+inset,anchorY,mode);
 }
}
export function createNativeCaseSkinLoading(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case skin loading requires ${n}.`);return world[n](...a);},nil=x=>x===null||x===0;
 const memory=createNativeRawMemory(world),loading=createNativeMemoryLoading(world),destruction=createNativeMemoryDestruction(world),dibs=createNativeTextureDib(world),sprites=createNativeSpriteLoading(world),stacks=createNativeStackDestruction(world),frames=createNativeCaseSkinFrames(world);
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function clearDib(dib){const old=dib.fieldc;for(const k of [0x24,0x14,0x10,0x1c,0x18,0x20,0x21])dib[`field${k.toString(16)}`]=0;free(old);dib.fieldc=null;}
 function clear(strip,second=false){const shared=strip.field148;if(!nil(shared)){shared.field0=(shared.field0-1)|0;if(shared.field0===0){for(let i=0;i<(shared.field88>>>0);i++){const array=shared.field84,p=Array.isArray(array)?array[i]:nativeRuntimeMemoryFor(array).readPointer(array,i*4);if(!nil(p)){sprites.destroy(p);free(p);}}shared.field88=0;}strip.field148=null;}clearDib(strip.field11c);const auxiliary=strip.field114;if(!nil(auxiliary)){stacks.deleteStack(auxiliary,1);strip.field114=null;}strip.field114=null;strip.fieldc=0;strip.field10[0]=0;strip.field110=0;strip.field112=0;strip.field118=0;}
 function load(strip,path){
  clear(strip);const heap=nativeRuntimeMemoryFor(strip),raw=heap.registerStackStorage(call('getNativeCaseSkinLoadingStackBytes',0x24));let temporary=null,live=false,stackActive=true;const releaseStack=()=>{heap.releaseStackStorage(raw);stackActive=false;};
  try{temporary=memory.construct(raw,strip.field4);live=true;const finish=value=>{live=false;destruction.destroy(temporary);releaseStack();return value;};
   if(nil(path))return finish(false);if(loading.load(temporary,path,'rb',0,1)!==0)return finish(false);
   if(strip.field110)clear(strip,true);
   const locked=memory.lock(temporary,0,0);let ok=false,bottomUp=false;
   if(!nil(locked)){
    // Imported files are untrusted. The original DIB reader assumes a complete
    // BITMAPINFOHEADER raster at byte54 and can dereference outside malformed
    // files. Reject unsupported skins through the existing false/error-dialog
    // path before that reader allocates or touches pixels.
    const b=nativeRuntimeMemoryFor(locked)?.bytes(locked)??locked;
    if(b.length>=54+800*600*3){const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
     const height=d.getInt32(22,true);
     bottomUp=height>0;
     if(d.getUint16(0,true)===0x4d42&&d.getUint32(10,true)===54&&d.getUint32(14,true)===40&&d.getInt32(18,true)===800&&Math.abs(height)===600&&d.getUint16(26,true)===1&&d.getUint16(28,true)===24&&d.getUint32(30,true)===0){
      ok=dibs.load(strip.field11c,locked,1,0);
      if(ok){strip.badgeFrames=caseBadgeFrames(b,bottomUp,NATIVE_CASE_SKIN_CROPS);strip.cameraFrames=caseCameraFrames(b,bottomUp);strip.toolbarOpenings=caseToolbarOpenings(b,bottomUp);}
     }
    }
    memory.unlock(temporary);if(ok){strip.fieldc=2;strip.field110=1;}
   }
   live=false;destruction.destroy(temporary);releaseStack();
   const dib=strip.field11c;if(!ok||dib.field0!==600||dib.field4!==800||dib.field24!==24)return false;
   if(bottomUp)dibs.flip(dib);
   // Fields144/14c are shared Filmstrip subclass storage, outside DIB11c.
   if(!Object.hasOwn(strip,'field144')){Object.defineProperty(strip,'field144',{get:()=>heap.readPointer(strip,0x144),set:x=>heap.writePointer(strip,0x144,x)});Object.defineProperty(strip,'field14c',{get:()=>new DataView(heap.bytes(strip).buffer,heap.bytes(strip).byteOffset).getInt32(0x14c,true),set:x=>new DataView(heap.bytes(strip).buffer,heap.bytes(strip).byteOffset).setInt32(0x14c,x,true)});}
   strip.field14c=0;for(const crop of NATIVE_CASE_SKIN_CROPS)frames.append(strip,...crop);
   const pathBytes=typeof path==='string'?null:(nativeRuntimeMemoryFor(path)?.bytes(path)??path);
   const skinPath=pathBytes?new TextDecoder('windows-1252').decode(pathBytes.subarray(0,pathBytes.includes(0)?pathBytes.indexOf(0):pathBytes.length)):path.split('\0')[0];
   strip.fittedToolbar=!/^(?:(?:c:[\\/]petz)?[\\/]?skinz[\\/])?default\.bmp$/i.test(skinPath);
   if(strip.fittedToolbar)appendFittedToolbar(frames,strip);
   if(!nil(strip.field114)){stacks.deleteStack(strip.field114,1);strip.field114=null;}
   const allocated=call('allocateNativePetConstruction',0xa4);if(nil(allocated)){const state=call('getRawMemoryErrorState');state.parameter='164';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case skin allocation failed'),{nativeCode:state.code});}heap.bytes(allocated).fill(0);
   const construction=createNativeAlpoInitialization(null,world);let auxiliary;
   try{auxiliary=construction.constructStack(allocated);}catch(e){if(Number.isInteger(e?.nativeCode))free(allocated);throw e;}
   strip.field114=auxiliary;construction.initStack(auxiliary,0x100);clearDib(dib);strip.field110=1;strip.fieldc=1;strip.field112=0;return true;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live){live=false;destruction.destroy(temporary);}if(stackActive)releaseStack();}throw error;}
 }
 return{load};
}
