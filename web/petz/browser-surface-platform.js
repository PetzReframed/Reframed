import {clearDesktopPixels} from './browser-desktop-pixels.js';
import {createBrowserBitmapDescription} from './browser-bitmap-description.js';
import {nativeByteDataView,nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetPortraitCoverage} from './native-pet-portrait-coverage.js';
import {applyPetPortraitCoverage,clearPetPortraitBackdrop} from './browser-pet-portrait.js';
import {tryCopyPackedNativeTextureSpan} from './native-palette-spans.js';
import {nativeWasmKernels,nativeDisplayRows,nativeDisplayOutput} from './native-wasm-kernels.js';

//Narrow browser storage/publication adapter, not a GDI emulator.
//Supported: BITMAPINFOHEADER40, BI_RGB8/24, DIB_RGB_COLORS, owned sections.
//Compatible bitmaps require this adapter's explicit24-bit display context.
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/nf-wingdi-createdibsection
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/nf-wingdi-createcompatiblebitmap
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-bitmapinfoheader
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-rgbquad
//Storage preserves allocator contents; construction does not fabricate a frame.
//No implicit canvas resize, blending, scaling or palette realization.
//The drawing subset below supports owned memory DCs, solid exact-color brushes
//and NULL_PEN rectangles. GDI Rectangle shrinks by one pixel with NULL_PEN;
//native43f230 supplies +1 to compensate. No approximate palette matching.
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/nf-wingdi-rectangle
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/nf-wingdi-selectobject
//https://learn.microsoft.com/en-us/windows/win32/api/wingdi/nf-wingdi-stretchblt
const littleEndian=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const workerDisplayContexts=new WeakSet();
const workerReadbacks=new WeakMap();
const canvas2DPrototype=globalThis.CanvasRenderingContext2D?.prototype;
const canvasCreateImageData=canvas2DPrototype?.createImageData,canvasPutImageData=canvas2DPrototype?.putImageData;
const canvasGetImageData=canvas2DPrototype?.getImageData;
const workerNativeUploads=new WeakMap();
const offscreen2DPrototype=globalThis.OffscreenCanvasRenderingContext2D?.prototype;
const browserImage=globalThis.ImageData;
const nativeFunction=fn=>typeof fn==='function'&&Function.prototype.toString.call(fn).endsWith('{ [native code] }');
function canvasWriter(prototype){
 const create=prototype?.createImageData,put=prototype?.putImageData;
 return nativeFunction(create)&&nativeFunction(put)?{prototype,create,put}:null;
}
const mainWriter=canvasWriter(canvas2DPrototype),workerWriter=canvasWriter(offscreen2DPrototype);
const imageSpace=Object.getOwnPropertyDescriptor(browserImage?.prototype??{},'colorSpace')?.get;
const canWrapOutput=nativeFunction(browserImage)&&nativeFunction(imageSpace);
const directUploadPixels=320*180; // First measured win for Chromium's native Canvas2D upload.
const clampedSet=Uint8ClampedArray.prototype.set,typedArrayPrototype=Object.getPrototypeOf(Uint8ClampedArray.prototype);
const mainDisplayUploadPixels=1024*1024; // Retain at most 4 MiB per bound display.
// Worker context wrappers forward these operations to the OffscreenCanvas.
// putImageData copies the supplied bytes before returning.
// dirty(image, x, y) reports a write made past the wrapper. Returns true when the context's writes are the
// browser's own putImageData, which the worker's frame transport requires (browser-frame-writes.js).
export function registerBrowserWorkerDisplayContext(wrapper,native,dirty,deferShadow=null,blitBgrShadow=null){
 const prototype=globalThis.OffscreenCanvasRenderingContext2D?.prototype;
 if(!prototype||Object.getPrototypeOf(native)!==prototype||
    native.createImageData!==prototype.createImageData||native.putImageData!==prototype.putImageData)return;
 // Resolve the wrapper's cached forwarding methods while the native methods match.
 if(typeof wrapper.createImageData!=='function'||typeof wrapper.putImageData!=='function')return;
 workerDisplayContexts.add(wrapper);
 if(dirty&&workerWriter&&native.createImageData===workerWriter.create&&native.putImageData===workerWriter.put)
  workerNativeUploads.set(wrapper,{native,dirty,deferShadow,blitBgrShadow,forward:wrapper.putImageData});
 if(typeof native.getImageData==='function'&&native.getImageData===prototype.getImageData)
  workerReadbacks.set(wrapper,{native,read:native.getImageData,forward:wrapper.getImageData});
 return workerNativeUploads.has(wrapper);
}
function nativeDisplayReadback(context){
 const registered=workerReadbacks.get(context);
 if(registered)return registered.native.getImageData===registered.read&&context.getImageData===registered.forward;
 const prototype=Object.getPrototypeOf(context);
 return (prototype===globalThis.CanvasRenderingContext2D?.prototype||prototype===globalThis.OffscreenCanvasRenderingContext2D?.prototype)&&
  !Object.hasOwn(context,'getImageData')&&typeof prototype?.getImageData==='function'&&context.getImageData===prototype.getImageData;
}
function displayUpload(display,width,height){
 const upload=display.upload;
 if(!upload?.main)return upload;
 const {context}=display;
 // A custom writer can keep the image. Only pool across calls to the stock methods.
 if(width*height<=mainDisplayUploadPixels&&Object.getPrototypeOf(context)===canvas2DPrototype&&
    !Object.hasOwn(context,'createImageData')&&!Object.hasOwn(context,'putImageData')&&
    Object.getOwnPropertyDescriptor(canvas2DPrototype,'createImageData')?.value===canvasCreateImageData&&
    Object.getOwnPropertyDescriptor(canvas2DPrototype,'putImageData')?.value===canvasPutImageData)return upload;
 return null;
}
function takeDisplayImage(display,upload,width,height){
 const image=upload?.image;
 if(image){
  upload.image=null; // Either DC can reenter this display during conversion or upload.
  if(image.width===width&&image.height===height)return image;
 }
 return display.context.createImageData(width,height);
}
// Publish borrowed WASM bytes only through an unchanged native writer. The
// worker wrapper marks its backing dirty after that synchronous copy. Custom
// writers receive independent storage from putDisplayImage instead.
function putBorrowedDisplayImage(display,upload,template,rgba,width,height,x,y){
 const worker=workerNativeUploads.get(display.context);
 const target=worker?.native??display.context,writer=worker?workerWriter:mainWriter;
 if(!writer||Object.getPrototypeOf(target)!==writer.prototype||
    Object.hasOwn(target,'putImageData')||Object.hasOwn(target,'createImageData')||
    Object.getOwnPropertyDescriptor(writer.prototype,'putImageData')?.value!==writer.put||
    Object.getOwnPropertyDescriptor(writer.prototype,'createImageData')?.value!==writer.create||
    (worker&&display.context.putImageData!==worker.forward)||
    Object.getOwnPropertyDescriptor(globalThis,'ImageData')?.value!==browserImage||
    Object.getPrototypeOf(template)!==browserImage.prototype)return false;
 const colorSpace=upload.colorSpace??(upload.colorSpace=Reflect.apply(imageSpace,template,[]));
 if(worker?.deferShadow&&!display.desktopTransparency){
  const view={data:rgba,width,height,colorSpace};
  if(worker.deferShadow(view,x,y)){
   if(template!==upload.template)upload.image=template;
   return true;
  }
 }
 let image;
 try{
  image=new browserImage(rgba,width,height,{colorSpace});
  if(Reflect.apply(imageSpace,image,[])!==colorSpace){upload.copyOnly=true;return false;}
  if(display.desktopTransparency)clearDesktopPixels(rgba);
  Reflect.apply(writer.put,target,[image,x,y]);
 }catch(error){
  // Some Canvas implementations expose the overload but reject a WASM view
  // or the source color space. Retry with this context's own ImageData.
  if(!(error instanceof TypeError)&&error?.name!=='NotSupportedError'&&error?.name!=='InvalidStateError')throw error;
  upload.copyOnly=true;return false;
 }
 worker?.dirty(image,x,y);
 if(template!==upload.template)upload.image=template;
 return true;
}
function putDisplayImage(display,upload,image,x,y,sourceRect){
 if(display.desktopTransparency)clearDesktopPixels(image.data);
 const {context}=display;
 if(upload?.main){
  const put=context.putImageData;
  Reflect.apply(put,context,sourceRect?[image,x,y,...sourceRect]:[image,x,y]);
  // A writer installed during conversion can retain the image.
  if(put===canvasPutImageData)upload.image=image;
  return;
 }
 if(sourceRect)context.putImageData(image,x,y,...sourceRect);
 else context.putImageData(image,x,y);
 if(upload)upload.image=image;
}
const dibSet=Uint8Array.prototype.set,dibSubarray=Uint8Array.prototype.subarray,dibCopyWithin=Uint8Array.prototype.copyWithin,dibFill=Uint8Array.prototype.fill;
const dibEvery=Uint8Array.prototype.every;
function matchingIndexedPalettes(source,destination){
 if(source.bitsPerPixel!==8||destination.bitsPerPixel!==8)return false;
 const a=source.palette,b=destination.palette;
 if(a.length!==b.length)return false;
 // A normal self-blit preserves indices, even for duplicate palette colours.
 // Shared storage and delegated comparisons keep the original live scan.
 if(source===destination&&a===b&&ArrayBuffer.isView(a)&&Object.getPrototypeOf(a)===Uint8Array.prototype&&
    !Object.hasOwn(a,'buffer')&&a.buffer instanceof ArrayBuffer&&!a.buffer.resizable&&a.buffer.byteLength>0&&
    !Object.hasOwn(a,'every')){
  const every=a.every;if(every===dibEvery)return true;
  return Reflect.apply(every,a,[(value,i)=>i%4===3||value===b[i]]);
 }
 return a.every((value,i)=>i%4===3||value===b[i]);
}
// True when a copy's equal-format rows may be read in place: the destination
// is the display (null) or bytes of another ordinary ArrayBuffer, and each
// source row (rowLength bytes from sourceX on rows firstY..lastY) lies inside
// the source bytes. Row offsets are monotonic, so the end rows bound them.
function directRows(source,sourcePixels,destinationPixels,sourceX,firstY,lastY,channels,rowLength){
 const buffer=sourcePixels.buffer;
 if(!(buffer instanceof ArrayBuffer)||(destinationPixels!==null&&(destinationPixels.buffer===buffer||!(destinationPixels.buffer instanceof ArrayBuffer))))return false;
 const first=(source.topDown?firstY:source.height-1-firstY)*source.stride+sourceX*channels,last=(source.topDown?lastY:source.height-1-lastY)*source.stride+sourceX*channels;
 return first>=0&&first+rowLength<=sourcePixels.length&&last>=0&&last+rowLength<=sourcePixels.length;
}
function packedBlitView(view){
 return ArrayBuffer.isView(view)&&Object.getPrototypeOf(view)===Uint8Array.prototype&&
  !Object.hasOwn(view,'set')&&!Object.hasOwn(view,'subarray')&&!Object.hasOwn(view,'constructor')&&
  !Object.hasOwn(view,'length')&&!Object.hasOwn(view,'buffer')&&!view.buffer.resizable;
}
function independentDibCopy(source,out){
 return packedBlitView(source)&&packedBlitView(out)&&source.buffer instanceof ArrayBuffer&&out.buffer instanceof ArrayBuffer&&
  source.buffer!==out.buffer&&source.subarray===dibSubarray&&out.set===dibSet&&!Object.hasOwn(Uint8Array,Symbol.species);
}
export class UnsupportedBrowserSurfaceError extends Error {
 constructor(message){super(`Browser surface adapter does not support ${message}.`);this.name='UnsupportedBrowserSurfaceError';}
}
// wasm: the pixel kernels, used once ready (null or not ready runs the JS
// loops; both give the same bytes).
export function createBrowserSurfacePlatform(memory,{maxPixelBytes=256*1024*1024,onDisplayWrite=()=>{},onBitmapDelete=()=>{},lastError={value:0},screenWindow=()=>null,wasm=nativeWasmKernels}={}){
 if(!memory?.hostServices||!Number.isSafeInteger(maxPixelBytes)||maxPixelBytes<1)throw new TypeError('Browser surface adapter requires native memory and a positive byte limit.');
 const bitmaps=new WeakMap(),contexts=new WeakMap(),brushes=new WeakMap(),selectedBitmaps=new WeakMap(),windows=new Map();let ownedBytes=0,ownedBitmaps=0,desktopDC=null;
 const stockBitmap=Object.freeze({kind:'browser-stock-bitmap'}),stockBrush=Object.freeze({kind:'browser-stock-brush'}),stockPen=Object.freeze({kind:'browser-stock-pen'}),nullPen=Object.freeze({kind:'browser-null-pen'});
 const unsupported=x=>{throw new UnsupportedBrowserSurfaceError(x);};
 const invalid=()=>{lastError.value=87;return null;};
 const nil=x=>x===null||x===0;
 function bytes(p){if(nativeRuntimeMemoryFor(p)!==memory)throw new TypeError('Browser surface adapter requires storage from its native heap.');return memory.bytes(p);}
 function bitmap(handle){const b=handle&&typeof handle==='object'?bitmaps.get(handle):null;if(!b||b.deleted)throw new Error('Browser surface adapter requires a live owned bitmap.');bytes(b.pixels);return b;}
 function createContext(kind){const dc=Object.freeze({kind,bitsPerPixel:24});contexts.set(dc,{bitmap:stockBitmap,brush:stockBrush,pen:stockPen});return dc;}
 function createDisplayContext(){return createContext('browser-display-context');}
 function createMemoryContext(){return createContext('browser-memory-context');}
 // A bound display is the game's actual Canvas backing, with explicit DC
 // leases. Its dimensions are read live; CSS scaling never changes native pixels.
 function bindWindow(hwnd,canvasOrContext){
  if(nil(hwnd)||windows.has(hwnd))throw new Error('Browser display requires a distinct non-NULL window.');
  const context=typeof canvasOrContext?.getContext==='function'?canvasOrContext.getContext('2d'):canvasOrContext;
  if(typeof context?.createImageData!=='function'||typeof context?.putImageData!=='function'||!context.canvas)throw new TypeError('Browser display requires a Canvas2D context with a canvas.');
  const main=typeof canvasCreateImageData==='function'&&typeof canvasPutImageData==='function'&&Object.getPrototypeOf(context)===canvas2DPrototype;
  const dc=createDisplayContext(),display={hwnd,context,leases:0,upload:main||workerDisplayContexts.has(context)?{image:null,main}:null};displaySize(display);
  contexts.get(dc).display=display;windows.set(hwnd,dc);return dc;
 }
 function displaySize(display){
  const {width,height}=display.context.canvas;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0)throw new Error('Browser display requires positive integer backing dimensions.');
  return {width,height};
 }
 function displayFor(dc){
  const display=contexts.get(dc)?.display;
  if(!display||display.leases<=0)unsupported('display access without an acquired window DC');
  return display;
 }
 function setDesktopWindow(hwnd){
  if(desktopDC&&contexts.get(desktopDC).display.leases)throw new Error('Browser desktop still has acquired DCs.');
  const window=nil(hwnd)?null:contexts.get(windows.get(hwnd))?.display;
  if(!nil(hwnd)&&!window)throw new Error('Browser desktop requires a bound window.');
  if(desktopDC)contexts.delete(desktopDC);desktopDC=null;
  if(window){desktopDC=createDisplayContext();contexts.get(desktopDC).display={hwnd:null,context:window.context,leases:0,sourceWindow:hwnd,upload:window.upload};}
 }
 function setDesktopTransparency(active,mainWindow){
  const desktop=contexts.get(desktopDC)?.display;
  if(!desktop)return;
  desktop.desktopTransparency=active;
  contexts.get(windows.get(desktop.sourceWindow)).display.desktopTransparency=active;
  const main=contexts.get(windows.get(mainWindow))?.display;
  if(main)main.desktopTransparency=active;
 }
 function getDC(hwnd){const dc=nil(hwnd)?desktopDC:windows.get(hwnd);if(!dc)return invalid();contexts.get(dc).display.leases++;return dc;}
 function releaseDC(hwnd,dc){const display=contexts.get(dc)?.display;if(!display||display.hwnd!==(nil(hwnd)?null:hwnd)||display.leases<=0)return 0;display.leases--;if(!display.leases){const state=contexts.get(dc);if(state.origin||state.at||state.pen!==stockPen){pens.get(state.pen)?.selected.delete(dc);state.origin=null;state.at=null;state.pen=stockPen;}}return 1;}
 function unbindWindow(hwnd){const dc=windows.get(hwnd);if(!dc)return false;if(contexts.get(dc).display.leases)throw new Error('Browser display still has acquired DCs.');if(desktopDC&&contexts.get(desktopDC).display.sourceWindow===hwnd)setDesktopWindow(null);windows.delete(hwnd);contexts.delete(dc);return true;}
 function createIC(driver,device,output,mode){if(driver!=='DISPLAY'||!nil(device)||!nil(output)||!nil(mode))unsupported('information contexts other than DISPLAY');return createContext('browser-information-context');}
 function createCompatibleDC(dc){if(!nil(dc)&&!contexts.has(dc))return invalid();return createMemoryContext();}
 function deleteDC(dc){const state=contexts.get(dc);if(!state||!['browser-memory-context','browser-information-context'].includes(dc.kind))return false;selectedBitmaps.delete(state.bitmap);brushes.get(state.brush)?.selected.delete(dc);contexts.delete(dc);return true;}
 function getDeviceCaps(dc,index){
  if(!contexts.has(dc))unsupported('device capabilities without an owned context');
  if(contexts.get(dc).display)displayFor(dc);
  if(index===12)return 24;if(index===14)return 1;
  if(index===8||index===10){const display=contexts.get(desktopDC)?.display;if(!display)unsupported('DISPLAY dimensions without an explicitly bound desktop');const size=displaySize(display);return index===8?size.width:size.height;}
  unsupported(`device capability ${index}`);
 }
 function drawingContext(dc){const state=contexts.get(dc);if(!state||dc.kind!=='browser-memory-context')unsupported('drawing without an owned memory context');return state;}
 function allocate(width,height,bitsPerPixel,topDown,palette,kind,rowAlignment=4){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||width>0x7fffffff||height>0x7fffffff)return invalid();
  const stride=Math.ceil(width*bitsPerPixel/(rowAlignment*8))*rowAlignment,size=stride*height;
  if(!Number.isSafeInteger(size)||size>maxPixelBytes){lastError.value=8;return null;}
  let pixels;
  try{pixels=memory.hostServices.allocateNativePetConstruction(size);}catch(e){if(!(e instanceof RangeError))throw e;lastError.value=8;return null;}
  if(nil(pixels)){lastError.value=8;return null;}
  if(bytes(pixels).length!==size){memory.hostServices.freeNativePetConstruction(pixels);throw new Error('Browser surface allocator returned an incorrect storage size.');}
  const handle=Object.freeze({kind:'browser-bitmap'});
  bitmaps.set(handle,{width,height,bitsPerPixel,topDown,stride,palette,pixels,kind,deleted:false});ownedBytes+=size;ownedBitmaps++;return handle;
 }
 // CreateBitmap preserves monochrome DDB depth and WORD-aligned scanlines.
 function createBitmap(width,height,planes,bits,pixels){
  if(planes===1&&bits===24&&nil(pixels))return allocate(width,height,24,false,null,'compatible');
  if(planes!==1||bits!==1)unsupported('CreateBitmap other than monochrome or empty display24');
  const stride=Math.ceil(width/16)*2,source=nil(pixels)?null:bytes(pixels);
  if(source&&source.length<stride*height)return invalid();
  const handle=allocate(width,height,1,true,new Uint8Array([0,0,0,0,255,255,255,0]),'monochrome',2);
  if(handle!==null&&source)bytes(bitmap(handle).pixels).set(source.subarray(0,stride*height));return handle;
 }
 function createDIBSection(_hdc,info,usage,outBits,section,_offset){
  bytes(outBits);memory.writePointer(outBits,0,null);
  if(usage!==0)unsupported('DIB_PAL_COLORS or unknown color usage');
  if(!nil(section))unsupported('file-mapped DIB sections');
  const raw=bytes(info);if(raw.length<40)return invalid();const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  if(d.getUint32(0,true)!==40)unsupported('headers other than BITMAPINFOHEADER40');
  const width=d.getInt32(4,true),signedHeight=d.getInt32(8,true),bits=d.getUint16(14,true);
  if(d.getUint16(12,true)!==1||width<=0||signedHeight===0)return invalid();
  if(d.getUint32(16,true)!==0)unsupported('compressed or bitfield DIBs');
  if(bits!==8&&bits!==24)unsupported(`${bits}-bit DIBs`);
  let palette=null;
  if(bits===8){const count=d.getUint32(32,true)||256;if(count>256||raw.length<40+count*4)return invalid();palette=raw.slice(40,40+count*4);}
  const handle=allocate(width,Math.abs(signedHeight),bits,signedHeight<0,palette,'DIB');
  if(handle!==null)memory.writePointer(outBits,0,bitmap(handle).pixels);return handle;
 }
 function createCompatibleBitmap(dc,width,height){
  if(!dc||!contexts.has(dc)||dc.kind!=='browser-display-context')unsupported('compatible bitmaps without an owned display context');
  if(width===0||height===0)unsupported('zero-size monochrome compatible bitmaps');
  //The DDB is modernized to a private bottom-up24-bit storage buffer.
  return allocate(width,height,24,false,null,'compatible');
 }
 // Thumbnail460110 uses CBM_INIT and literal RGB colors. A DDB adopts the
 // display format, so indexed source pixels are copied into owned24-bit BGR.
 // https://learn.microsoft.com/en-us/windows/win32/api/wingdi/nf-wingdi-createdibitmap
 function createDIBitmap(dc,header,flags,pixels,info,usage){
  if(flags!==4||usage!==0)unsupported('CreateDIBitmap without CBM_INIT/DIB_RGB_COLORS');
  if(!contexts.has(dc)||dc.kind!=='browser-display-context')unsupported('CreateDIBitmap without an owned display context');
  if(contexts.get(dc).display)displayFor(dc);
  const head=bytes(header),format=bytes(info),source=bytes(pixels);if(head.length<40||format.length<40)return invalid();
  const h=new DataView(head.buffer,head.byteOffset,head.length),d=new DataView(format.buffer,format.byteOffset,format.length);
  if(h.getUint32(0,true)!==40||d.getUint32(0,true)!==40)unsupported('CreateDIBitmap headers other than BITMAPINFOHEADER40');
  const width=h.getInt32(4,true),height=Math.abs(h.getInt32(8,true)),sourceWidth=d.getInt32(4,true),sourceHeight=d.getInt32(8,true),bits=d.getUint16(14,true);
  if(width<=0||height===0||d.getUint16(12,true)!==1)return invalid();
  if(sourceWidth!==width||Math.abs(sourceHeight)!==height)unsupported('CreateDIBitmap with mismatched dimensions');
  if(d.getUint32(16,true)!==0||![8,24].includes(bits))unsupported('compressed or non8/24-bit CreateDIBitmap sources');
  const stride=Math.ceil(width*bits/32)*4;if(source.length<stride*height)return invalid();
  const count=bits===8?(d.getUint32(32,true)||256):0;
  if(bits===8){
   if(count>256||format.length<40+count*4)return invalid();
   for(let row=0;row<height;row++)for(let col=0;col<width;col++)if(source[row*stride+col]>=count)return invalid();
  }
  const handle=createCompatibleBitmap(dc,width,height);if(handle===null)return null;
  const target=bitmap(handle),output=bytes(target.pixels);
  if(bits===24&&independentDibCopy(source,output)&&source.length>=stride*height){
   // Source padding belongs to its DIB. Leave the DDB's padding at its allocator value.
   if(sourceHeight>0&&stride===width*3&&target.stride===stride&&output.length>=stride*height){
    output.set(source.subarray(0,stride*height),0);
    return handle;
   }
   for(let row=0;row<height;row++){
    const input=(sourceHeight<0?row:height-1-row)*stride;
    output.set(source.subarray(input,input+width*3),(height-1-row)*target.stride);
   }
   return handle;
  }
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
   const input=(sourceHeight<0?row:height-1-row)*stride+col*(bits/8),destination=(height-1-row)*target.stride+col*3;
   if(bits===8){const color=40+source[input]*4;output[destination]=format[color];output[destination+1]=format[color+1];output[destination+2]=format[color+2];}
   else output.set(source.subarray(input,input+3),destination);
  }
  return handle;
 }
 function deleteObject(handle){
  const pen=handle&&typeof handle==='object'?pens.get(handle):null;
  if(pen){if(pen.deleted||pen.selected.size)return false;pen.deleted=true;return true;}
  const brush=handle&&typeof handle==='object'?brushes.get(handle):null;
  if(brush){if(brush.stock)return true;if(brush.deleted||brush.selected.size)return false;brush.deleted=true;return true;}
  const b=handle&&typeof handle==='object'?bitmaps.get(handle):null;
  if(!b||b.deleted||selectedBitmaps.has(handle))return false;
  memory.hostServices.freeNativePetConstruction(b.pixels);b.deleted=true;b.description=null;ownedBytes-=b.stride*b.height;ownedBitmaps--;onBitmapDelete(handle);return true;
 }
 function selectObject(dc,handle){
  const pen=handle&&typeof handle==='object'?pens.get(handle):null;
  if(pen||((handle===stockPen||handle===nullPen)&&contexts.get(dc)?.display)){const state=contexts.get(dc);if(!state||pen?.deleted)return null;if(state.display)displayFor(dc);const old=state.pen;pens.get(old)?.selected.delete(dc);pen?.selected.add(dc);state.pen=handle;return old;}
  if(contexts.get(dc)?.display){
   displayFor(dc);
   // A display DC cannot select a bitmap. Native43e970 deliberately selects
   // its display surface's NULL9c and later restores the returned NULL.
   if(nil(handle)||handle===stockBitmap||bitmaps.has(handle))return null;
   unsupported('non-bitmap display selection');
  }
  const state=drawingContext(dc),b=handle&&typeof handle==='object'?bitmaps.get(handle):null;
  let key;
  if(handle===stockBitmap||b){
   if(b&&(b.deleted||(selectedBitmaps.has(handle)&&selectedBitmaps.get(handle)!==dc)))return null;
   key='bitmap';
  }else if(handle===stockBrush||brushes.has(handle)){
   if(brushes.get(handle)?.deleted)return null;
   key='brush';
  }else if(handle===stockPen||handle===nullPen)key='pen';
  else return null;
  const old=state[key];
  if(key==='bitmap'){selectedBitmaps.delete(old);if(b)selectedBitmaps.set(handle,dc);}
  if(key==='brush'){brushes.get(old)?.selected.delete(dc);brushes.get(handle)?.selected.add(dc);}
  state[key]=handle;return old;
 }
 function createSolidBrush(color){
  color=Number(color)>>>0;
  if((color>>>24)!==0&&(color>>>24)!==2)unsupported('palette-index or unknown COLORREF brushes');
  const handle=Object.freeze({kind:'browser-solid-brush'});brushes.set(handle,{color:color&0xffffff,selected:new Set(),deleted:false});return handle;
 }
 const stockFills=new Map();
 function getStockObject(index){if(index===8)return nullPen;if(index!==0&&index!==4)unsupported(`stock object ${index}`);if(!stockFills.has(index)){const h=createSolidBrush(index===0?0xffffff:0);brushes.get(h).stock=true;stockFills.set(index,h);}return stockFills.get(index);}
 // Window origin (SetWindowOrgEx/GetWindowOrgEx), solid pens and MoveToEx/LineTo, as the Petz Profile's Family
 // Tree (4137b0/413260/413430) uses them on its window DC. The origin is subtracted by FillRect, BitBlt/StretchBlt,
 // LineTo and DrawTextA (font platform). A display DC's origin, pen and position reset when its last lease ends
 // (a common DC, no CS_OWNDC). Axis-aligned segments only, with the pixel footprints measured with Windows 11 GDI
 // on a 24-bit DIB for each direction: width 1 omits the end point; width 2 covers columns x-1..x (vertical) or rows
 // y-1 (without the start column) and y (horizontal), ends included; width 3 the end-capped 3-pixel band.
 const pens=new WeakMap(),origin=dc=>contexts.get(dc)?.origin??null;
 function setWindowOrgEx(dc,x,y,out){const state=contexts.get(dc);if(!state)return false;if(state.display)displayFor(dc);if(!nil(out))getWindowOrgEx(dc,out);state.origin=x===0&&y===0?null:{x:x|0,y:y|0};return true;}
 function getWindowOrgEx(dc,out){const state=contexts.get(dc);if(!state)return false;const o=state.origin,b=bytes(out),d=new DataView(b.buffer,b.byteOffset,8);d.setInt32(0,o?.x??0,true);d.setInt32(4,o?.y??0,true);return true;}
 function createPen(style,width,color){color=Number(color)>>>0;if(style!==0||![1,2,3].includes(width)||((color>>>24)!==0&&(color>>>24)!==2))unsupported('pens other than PS_SOLID widths 1 to 3 with RGB or PALETTERGB colors');const handle=Object.freeze({kind:'browser-solid-pen'});pens.set(handle,{width,color:color&0xffffff,selected:new Set(),deleted:false});return handle;}
 function moveToEx(dc,x,y,out){const state=contexts.get(dc);if(!state)return false;if(state.display)displayFor(dc);if(!nil(out)){const b=bytes(out),d=new DataView(b.buffer,b.byteOffset,8);d.setInt32(0,state.at?.x??0,true);d.setInt32(4,state.at?.y??0,true);}state.at={x:x|0,y:y|0};return true;}
 function lineTo(dc,x,y){
  const state=contexts.get(dc);if(!state)return false;const pen=pens.get(state.pen),from=state.at??{x:0,y:0};state.at={x:x|0,y:y|0};
  if(state.pen===nullPen)return true;if(!pen)unsupported('LineTo without an owned solid pen');if(from.x!==x&&from.y!==y)unsupported('diagonal lines');
  const o=origin(dc),ox=o?.x??0,oy=o?.y??0,x0=from.x-ox,y0=from.y-oy,x1=x-ox,y1=y-oy;
  const rgb=[pen.color&255,(pen.color>>>8)&255,(pen.color>>>16)&255],display=state.display;
  let target;
  if(display&&canCropDisplay(display)&&Number.isInteger(x1)&&Number.isInteger(y1)){
   const {width,height}=displaySize(displayFor(dc)),pad=pen.width===1?0:1;
   const left=Math.max(0,Math.min(x0,x1)-pad),top=Math.max(0,Math.min(y0,y1)-pad);
   const right=Math.min(width,Math.max(x0,x1)+pad+1),bottom=Math.min(height,Math.max(y0,y1)+pad+1);
   if(left<right&&top<bottom)target=croppedDisplayTarget(display,left,top,right-left,bottom-top,width,height);
   else if(width>0&&height>0)target=croppedDisplayTarget(display,0,0,1,1,width,height);
  }
  target??=textTarget(dc);
  const fill=(l,t,r,b)=>{for(let py=Math.max(0,t);py<=Math.min(target.height-1,b);py++)for(let px=Math.max(0,l);px<=Math.min(target.width-1,r);px++)target.write(px,py,rgb);};
  const lo=x0===x1?Math.min(y0,y1):Math.min(x0,x1),hi=x0===x1?Math.max(y0,y1):Math.max(x0,x1),w=pen.width;
  if(x0===x1&&y0===y1){if(w>1)unsupported('zero-length wide lines');}
  else if(w===1){if(x0===x1)fill(x0,y1>y0?y0:y1+1,x0,y1>y0?y1-1:y0);else fill(x1>x0?x0:x1+1,y0,x1>x0?x1-1:x0,y0);}
  else if(w===2){if(x0===x1)fill(x0-1,lo,x0,hi);else{fill(lo,y0,hi,y0);fill(x1>x0?lo+1:lo,y0-1,x1>x0?hi:hi-1,y0-1);}}
  else if(x0===x1){fill(x0,lo-1,x0,hi+1);fill(x0-1,lo,x0+1,hi);}else{fill(lo-1,y0,hi+1,y0);fill(lo,y0-1,hi,y0+1);}
  target.commit();return true;
 }
 function canCropDisplay(display){
  return display.upload&&displayUpload(display,1,1)&&
   (!display.upload.main||Object.getOwnPropertyDescriptor(canvas2DPrototype,'getImageData')?.value===canvasGetImageData)&&
   nativeDisplayReadback(display.context);
 }
 function croppedDisplayTarget(display,left,top,w,h,width,height){
  const context=display.context,image=context.getImageData(left,top,w,h),pixels=image.data;
  const at=(x,y)=>((y-top)*w+x-left)*4;
  return {width,height,fixedExtent:true,write(x,y,rgb){
   const p=at(x,y);
   pixels[p]=rgb[0];pixels[p+1]=rgb[1];pixels[p+2]=rgb[2];pixels[p+3]=255;
  },read(x,y){const p=at(x,y);return [pixels[p],pixels[p+1],pixels[p+2]];},
  raw:{bytes:pixels,at,r:0,g:1,b:2,alpha:true},commit(){context.putImageData(image,left,top);onDisplayWrite(context.canvas);}};
 }
 function fillRect(dc,input,handle){
  const brush=brushes.get(handle);if(!brush||brush.deleted)unsupported('FillRect without an owned solid brush');
  const raw=bytes(input),d=new DataView(raw.buffer,raw.byteOffset,raw.length),display=contexts.get(dc)?.display;
  const cropped=display&&canCropDisplay(display);
  const target=cropped?null:textTarget(dc),{width,height}=target??displaySize(displayFor(dc));
  const o=origin(dc),ox=o?.x??0,oy=o?.y??0;
  const left=Math.max(0,d.getInt32(0,true)-ox),top=Math.max(0,d.getInt32(4,true)-oy);
  const right=Math.min(width,d.getInt32(8,true)-ox),bottom=Math.min(height,d.getInt32(12,true)-oy);
  const red=brush.color&255,green=(brush.color>>>8)&255,blue=(brush.color>>>16)&255;
  if(cropped&&left<right&&top<bottom){
   const context=display.context,image=context.getImageData(left,top,right-left,bottom-top),pixels=image.data;
   for(let p=0;p<pixels.length;p+=4){pixels[p]=red;pixels[p+1]=green;pixels[p+2]=blue;pixels[p+3]=255;}
   context.putImageData(image,left,top);onDisplayWrite(context.canvas);
  }else if(cropped&&width>0&&height>0){
   // No brush pixel can land here. Keep the read (including taint errors),
   // upload and display notification without round-tripping the whole window.
   croppedDisplayTarget(display,0,0,1,1,width,height).commit();
  }else{
   const destination=target??textTarget(dc),rgb=[red,green,blue];
   for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)destination.write(x,y,rgb);
   destination.commit();
  }
  return 1;
 }
 function rectangle(dc,left,top,right,bottom){
  const state=drawingContext(dc),b=bitmap(state.bitmap),brush=brushes.get(state.brush);
  if(b.bitsPerPixel===1)unsupported('drawing into monochrome bitmaps');
  if(state.pen!==nullPen)unsupported('rectangle outlines');
  if(!brush||brush.deleted)unsupported('rectangle without an owned solid brush');
  if(![left,top,right,bottom].every(Number.isInteger))throw new TypeError('Rectangle requires integer coordinates.');
  if(right<left||bottom<top)unsupported('reversed rectangles');
  const red=brush.color&255,green=(brush.color>>>8)&255,blue=(brush.color>>>16)&255;
  let index=-1;
  if(b.bitsPerPixel===8){
   for(let n=0;n<b.palette.length;n+=4)if(b.palette[n]===blue&&b.palette[n+1]===green&&b.palette[n+2]===red){index=n/4;break;}
   if(index<0)unsupported('brush color absent from the bitmap palette');
  }
  const pixels=bytes(b.pixels),x0=Math.max(0,left),y0=Math.max(0,top),x1=Math.min(b.width,right-1),y1=Math.min(b.height,bottom-1);
  const channels=b.bitsPerPixel/8,rowBytes=(x1-x0)*channels;
  const repeat=rowBytes>=32&&y1-y0>1&&packedBlitView(pixels)&&pixels.buffer instanceof ArrayBuffer&&
   !Object.hasOwn(pixels,'copyWithin')&&pixels.copyWithin===dibCopyWithin&&pixels.length>=b.stride*b.height;
  // A solid brush gives every clipped row the same bytes. Reuse the first
  // painted row on private DIBs, leaving padding and adjacent pixels alone.
  const first=(b.topDown?y0:b.height-1-y0)*b.stride+x0*channels;
  for(let y=y0;y<y1;y++){
   let offset=(b.topDown?y:b.height-1-y)*b.stride+x0*channels;
   if(repeat&&y!==y0){dibCopyWithin.call(pixels,offset,first,first+rowBytes);continue;}
   for(let x=x0;x<x1;x++){
    if(b.bitsPerPixel===8)pixels[offset++]=index;
    else{pixels[offset++]=blue;pixels[offset++]=green;pixels[offset++]=red;}
   }
  }
  return true;
 }
 // A display DC as the source (the photo's screen copy, 440750 through 43e970 with
 // GetDC(NULL)): the Canvas backing's current pixels, read back as a top-down
 // 24-bit image. For the desktop DC (the workspace) the windows screenWindow(hwnd)
 // places ({x,y}: their client's screen origin) are laid over it in binding order.
 function readDisplay(display,crop){
  const size=displaySize(display);
  if(crop&&(crop.x<0||crop.y<0||crop.x+crop.width>size.width||crop.y+crop.height>size.height||!nativeDisplayReadback(display.context)))crop=null;
  if(crop&&display.hwnd===null)for(const dc of windows.values()){
   if(!nativeDisplayReadback(contexts.get(dc).display.context)){crop=null;break;}
  }
  const {width,height}=crop??size,pixels=new Uint8Array(width*height*3);
  function cropWindow(context,left,top){
   // Window positioning can bind a new context or replace its read method.
   if(typeof context.getImageData!=='function')unsupported('display copies without Canvas readback');
   const native=nativeDisplayReadback(context),{width:w,height:h}=context.canvas;
   const x=Math.max(0,crop.x-left),y=Math.max(0,crop.y-top);
   const endX=Math.min(w,crop.x+width-left),endY=Math.min(h,crop.y+height-top);
   if(x>=endX||y>=endY){
    // Even a disjoint window must surface a tainted or zero-size read in binding order.
    context.getImageData(0,0,native?Math.min(1,w):w,native?Math.min(1,h):h);return;
   }
   const rw=endX-x,rh=endY-y,rgba=(native?context.getImageData(x,y,rw,rh):context.getImageData(0,0,w,h)).data;
   for(let j=0;j<rh;j++){
    let i=(native?j*rw:(j+y)*w+x)*4;
    let o=((y+j+top-crop.y)*width+x+left-crop.x)*3;
    for(let n=0;n<rw;n++,i+=4){pixels[o++]=rgba[i+2];pixels[o++]=rgba[i+1];pixels[o++]=rgba[i];}
   }
  }
  if(crop){
   cropWindow(display.context,0,0);
   if(display.hwnd===null)for(const [hwnd,dc] of windows){const at=screenWindow(hwnd),other=contexts.get(dc)?.display;if(at&&other&&other!==display)cropWindow(other.context,at.x|0,at.y|0);}
   return{width,height,bitsPerPixel:24,stride:width*3,topDown:true,palette:null,readback:pixels,cropped:true};
  }
  const paste=(context,left,top)=>{if(typeof context.getImageData!=='function')unsupported('display copies without Canvas readback');const {width:w,height:h}=context.canvas,rgba=context.getImageData(0,0,w,h).data;
   for(let y=Math.max(0,-top);y<h&&y+top<height;y++)for(let x=Math.max(0,-left),i=(y*w+x)*4;x<w&&x+left<width;x++,i+=4){const o=((y+top)*width+x+left)*3;pixels[o]=rgba[i+2];pixels[o+1]=rgba[i+1];pixels[o+2]=rgba[i];}};
  paste(display.context,0,0);
  if(display.hwnd===null)for(const [hwnd,dc] of windows){const at=screenWindow(hwnd),other=contexts.get(dc)?.display;if(at&&other&&other!==display)paste(other.context,at.x|0,at.y|0);}
  return{width,height,bitsPerPixel:24,stride:width*3,topDown:true,palette:null,readback:pixels};
 }
 // Repeated dirty rectangles such as the Case read the same rows each
 // tick. Keep views of the live bytes only after a rectangle repeats.
 // Five height bands per source let a tall copy survive smaller blits.
 const rowCopies=new WeakMap();
 function repeatedRows(source,out,first,pitch,width,count){
  if(count<32||count>1024)return null;
  let bands=rowCopies.get(source);
  if(!bands)rowCopies.set(source,bands=new Array(5));
  const index=count>=512?4:Math.min(3,count>>>6),r=bands[index];
  if(!r){bands[index]={first,pitch,width,count,views:null};return null;}
  if(r.first!==first||r.pitch!==pitch||r.width!==width||r.count!==count){
   r.first=first;r.pitch=pitch;r.width=width;r.count=count;r.views=null;return null;
  }
  if(!independentDibCopy(source,out))return null;
  if(!r.views){
   const views=new Array(count);
   for(let i=0,at=first;i<count;i++,at+=pitch)views[i]=source.subarray(at,at+width);
   r.views=views;
  }
  return r.views;
 }
 function stretchBlt(destinationDC,x,y,width,height,sourceDC,sourceX,sourceY,sourceWidth,sourceHeight,operation,clipSource=false){
  const o=contexts.get(destinationDC)?.origin;if(o){x-=o.x;y-=o.y;}
  if(operation!==0xcc0020)unsupported('raster operations other than SRCCOPY');
  if(!(Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(width)&&Number.isInteger(height)&&
       Number.isInteger(sourceX)&&Number.isInteger(sourceY)&&Number.isInteger(sourceWidth)&&Number.isInteger(sourceHeight)))throw new TypeError('Bitmap copy requires integer coordinates.');
  const scaled=width!==sourceWidth||height!==sourceHeight;
  if(width<0||height<0||scaled&&(clipSource||width===0||height===0||sourceWidth<=0||sourceHeight<=0))unsupported('scaled or mirrored bitmap copies');
  let source;
  if(contexts.get(sourceDC)?.display){
   const targetContext=contexts.get(destinationDC);
   const crop=sourceWidth>0&&sourceHeight>0&&(targetContext?.display||bitmaps.get(targetContext?.bitmap)?.bitsPerPixel===24);
   source=readDisplay(displayFor(sourceDC),crop?{x:sourceX,y:sourceY,width:sourceWidth,height:sourceHeight}:null);
   if(source.cropped){sourceX=0;sourceY=0;}
  }else source=bitmap(drawingContext(sourceDC).bitmap);
  const display=contexts.get(destinationDC)?.display?displayFor(destinationDC):null;
  // A shrinking or stretching copy (PaintDIBToDlgItemHANDLE 41a390 mode 1/2, the
  // Petz Photo preview) samples the nearest source pixel, as COLORONCOLOR does; the
  // DC's default BLACKONWHITE combining of dropped pixels is not modeled.
  if(scaled){
   const target=display?null:bitmap(drawingContext(destinationDC).bitmap);
   if(target&&target.bitsPerPixel!==24)unsupported('scaled or mirrored bitmap copies into a palette bitmap');
   if(sourceX<0||sourceY<0||sourceX+sourceWidth>source.width||sourceY+sourceHeight>source.height)unsupported('out-of-bounds source copies');
   const from=source.readback??bytes(source.pixels);
   let left=0,top=0,right=width,bottom=height;
   // Ordinary palette bytes can be sampled without invoking user code.
   // An out-of-range index writes zero to a BGR byte in either output array.
   const indexed=source.bitsPerPixel===8&&packedBlitView(source.palette)&&
    source.palette.buffer instanceof ArrayBuffer;
   const plainSource=(source.bitsPerPixel===24||indexed)&&packedBlitView(from)&&from.buffer instanceof ArrayBuffer;
   if(target&&(source.readback||plainSource)){
    left=Math.max(0,-x);top=Math.max(0,-y);right=Math.min(width,target.width-x);bottom=Math.min(height,target.height-y);
    if(left>=right||top>=bottom)return true;
   }
   // A separate DIB or a completed screen snapshot can supply samples directly. Aliased surfaces
   // still require all reads to finish before their first write.
   const dest=target&&plainSource?bytes(target.pixels):null;
   const direct=dest&&independentDibCopy(from,dest)&&(!indexed||source.palette.buffer!==dest.buffer)&&dest.length>=target.stride*target.height&&from.length>=source.stride*source.height;
   const out=direct?dest:new Uint8Array((right-left)*(bottom-top)*3);
   const duplicateRows=display&&plainSource&&height>sourceHeight;
   let o=0,previousY=-1;
   for(let dy=top;dy<bottom;dy++){const sy=sourceY+Math.floor(dy*sourceHeight/height),row=(source.topDown?sy:source.height-1-sy)*source.stride;
    if(duplicateRows&&sy===previousY){
     const rowBytes=(right-left)*3;
     dibCopyWithin.call(out,o,o-rowBytes,o);o+=rowBytes;continue;
    }
    previousY=sy;
    if(direct)o=(target.topDown?y+dy:target.height-1-y-dy)*target.stride+(x+left)*3;
    for(let dx=left;dx<right;dx++,o+=3){const sx=sourceX+Math.floor(dx*sourceWidth/width);
     if(source.bitsPerPixel===8){const c=from[row+sx]*4;out[o]=source.palette[c];out[o+1]=source.palette[c+1];out[o+2]=source.palette[c+2];}
     else if(source.bitsPerPixel===24){const i=row+sx*3;out[o]=from[i];out[o+1]=from[i+1];out[o+2]=from[i+2];}
     else unsupported('scaled copies from this bitmap depth');}}
   if(direct)return true;
   x+=left;y+=top;width=right-left;height=bottom-top;
   source={width,height,bitsPerPixel:24,stride:width*3,topDown:true,palette:null,readback:out};sourceX=0;sourceY=0;sourceWidth=width;sourceHeight=height;
  }
  const destination=display?{...displaySize(display),bitsPerPixel:24}:bitmap(drawingContext(destinationDC).bitmap);
  if(source.bitsPerPixel===1||destination.bitsPerPixel===1)unsupported('monochrome DC color mapping');
  if(!clipSource&&(sourceX<0||sourceY<0||sourceX+width>source.width||sourceY+height>source.height))unsupported('out-of-bounds source copies');
  // SRCCOPY BitBlt clips both bitmap extents, preserving destination pixels
  // beyond the available source; checked against actual Windows GDI DIBs.
  const startX=Math.max(0,-x,clipSource?-sourceX:0),startY=Math.max(0,-y,clipSource?-sourceY:0),endX=Math.min(width,destination.width-x,clipSource?source.width-sourceX:width),endY=Math.min(height,destination.height-y,clipSource?source.height-sourceY:height);
  if(startX>=endX||startY>=endY)return true;
  const sourcePixels=source.readback??bytes(source.pixels),destinationPixels=display?null:bytes(destination.pixels),samePalette=matchingIndexedPalettes(source,destination);
  const channels=destination.bitsPerPixel/8,rowLength=(endX-startX)*channels;
  if(source===destination&&sourcePixels===destinationPixels&&(samePalette||source.bitsPerPixel===24)&&
     packedBlitView(sourcePixels)&&sourcePixels.buffer instanceof ArrayBuffer&&
     !Object.hasOwn(Uint8Array,Symbol.species)&&sourcePixels.set===dibSet&&sourcePixels.subarray===dibSubarray&&
     !Object.hasOwn(sourcePixels,'copyWithin')&&sourcePixels.copyWithin===dibCopyWithin&&
     sourcePixels.length>=source.height*source.stride){
   // Within one DIB, move logical rows away from the source before they can
   // overwrite the next read. copyWithin handles horizontal overlap per row.
   const descending=y>sourceY,step=descending?-1:1,stop=descending?startY-1:endY;
   const delta=(destination.topDown?y-sourceY:sourceY-y)*source.stride+(x-sourceX)*channels;
   if(rowLength===source.stride&&endY-startY>1){
    const first=source.topDown?sourceY+startY:source.height-sourceY-endY;
    const from=first*source.stride+(sourceX+startX)*channels;
    dibCopyWithin.call(sourcePixels,from+delta,from,from+(endY-startY)*rowLength);
    return true;
   }
   for(let row=descending?endY-1:startY;row!==stop;row+=step){
    const sy=sourceY+row,from=(source.topDown?sy:source.height-1-sy)*source.stride+(sourceX+startX)*channels;
    dibCopyWithin.call(sourcePixels,from+delta,from,from+rowLength);
   }
   return true;
  }
  //Equal formats read whole source rows. When every row lies inside the
  //source bytes and the destination is the display or another (unshared)
  //buffer, nothing this call writes can change the source, so the rows are
  //copied without the staging buffer below.
  if((samePalette||(source.bitsPerPixel===24&&channels===3))&&directRows(source,sourcePixels,destinationPixels,sourceX+startX,sourceY+startY,sourceY+endY-1,channels,rowLength)){
   const rowAt=row=>{const sy=sourceY+row;return (source.topDown?sy:source.height-1-sy)*source.stride+(sourceX+startX)*channels;};
   if(display){
    const width=endX-startX,height=endY-startY,rgbaLen=width*height*4;
    const upload=displayUpload(display,width,height);
    const workerUpload=workerNativeUploads.get(display.context);
    if(wasm===nativeWasmKernels&&workerUpload?.blitBgrShadow&&!display.desktopTransparency&&
       width*height<16384&&upload&&!upload.copyOnly&&
       workerWriter&&Object.getPrototypeOf(workerUpload.native)===workerWriter.prototype&&
       !Object.hasOwn(workerUpload.native,'putImageData')&&!Object.hasOwn(workerUpload.native,'createImageData')&&
       Object.getOwnPropertyDescriptor(workerWriter.prototype,'putImageData')?.value===workerWriter.put&&
       Object.getOwnPropertyDescriptor(workerWriter.prototype,'createImageData')?.value===workerWriter.create&&
       display.context.putImageData===workerUpload.forward&&
       packedBlitView(sourcePixels)&&sourcePixels.buffer instanceof ArrayBuffer){
     const first=rowAt(startY),step=source.topDown?source.stride:-source.stride;
     if(workerUpload.blitBgrShadow(sourcePixels,first,step,width,height,x+startX,y+startY)){
      onDisplayWrite(display.context.canvas,contexts.get(sourceDC)?.display?undefined:{source:drawingContext(sourceDC).bitmap,x:x+startX,y:y+startY,sourceX:sourceX+startX,sourceY:sourceY+startY,width,height});
      return true;
     }
    }
    if(wasm?.ready&&wasm===nativeWasmKernels&&workerUpload&&canWrapOutput&&upload&&!upload.copyOnly&&
       !Object.hasOwn(Uint8ClampedArray.prototype,'set')&&
       Object.getOwnPropertyDescriptor(typedArrayPrototype,'set')?.value===clampedSet){
     const first=rowAt(startY),last=rowAt(endY-1),low=Math.min(first,last),span=Math.abs(first-last)+rowLength;
     const capacity=wasm.aliasedCapacity?wasm.aliasedCapacity(sourcePixels.buffer,sourcePixels.buffer):(wasm.reserve(0).u8.buffer===sourcePixels.buffer?wasm.reserve(0).u8.byteLength:null);
     const packedBytes=rowLength*height;
     const singleSpan=span<=4*packedBytes&&span<=4*1024*1024&&height>1&&Boolean(nativeDisplayRows(wasm));
     const pack=capacity===null&&!singleSpan&&span>=2*packedBytes&&span-packedBytes>=1024&&
      !sourcePixels.buffer.resizable&&Object.getPrototypeOf(sourcePixels)===Uint8Array.prototype&&!Object.hasOwn(sourcePixels,'subarray');
     const at=((pack?packedBytes:span)+19)&~3,size=at+rgbaLen;
     if(capacity===null){
      const {u8,clamped}=wasm.reserve(size);
      if(pack){
       const views=repeatedRows(sourcePixels,u8,first,source.topDown?source.stride:-source.stride,rowLength,height);
       if(!views&&rowLength<=96){
        const step=source.topDown?source.stride:-source.stride;
        for(let row=startY,from=first,input=0;row<endY;row++,from+=step){
         for(let k=0;k<rowLength;k++)u8[input++]=sourcePixels[from+k];
        }
       }else for(let row=startY,input=0;row<endY;row++,input+=rowLength){
        const from=rowAt(row);u8.set(views?views[row-startY]:sourcePixels.subarray(from,from+rowLength),input);
       }
       wasm.bgrToRgba(0,at,width*height);
      }else{
       u8.set(sourcePixels.subarray(low,low+span));
       const rows=height>1&&nativeDisplayRows(wasm);
       if(rows)rows(first-low,at,width,height,source.topDown?source.stride:-source.stride);
       else for(let row=startY,out=at;row<endY;row++,out+=width*4)wasm.bgrToRgba(rowAt(row)-low,out,width);
      }
      const output=clamped.subarray(at,at+rgbaLen);
      if(nativeDisplayOutput(wasm,clamped,output,at,rgbaLen)&&output.buffer!==sourcePixels.buffer){
       const template=upload.template??(upload.template=display.context.createImageData(1,1));
       if(putBorrowedDisplayImage(display,upload,template,output,width,height,x+startX,y+startY)){
        onDisplayWrite(display.context.canvas,contexts.get(sourceDC)?.display?undefined:{source:drawingContext(sourceDC).bitmap,x:x+startX,y:y+startY,sourceX:sourceX+startX,sourceY:sourceY+startY,width,height});
        return true;
       }
      }
     }
    }
    const image=takeDisplayImage(display,upload,width,height),rgba=image.data;
    if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==rgbaLen)throw new TypeError('Canvas did not create matching ImageData.');
    let inputBytes=sourcePixels,bias=0,converted=false,submitted=false;
    // Keep a single upload for wide rows. A narrow dirty rectangle can span
    // most of the bitmap in memory, even though only its clipped rows draw.
    if(wasm?.ready){
     const first=rowAt(startY),last=rowAt(endY-1),low=Math.min(first,last),span=Math.abs(first-last)+rowLength;
     let capacity;
     if(wasm.aliasedCapacity)capacity=wasm.aliasedCapacity(sourcePixels.buffer,rgba.buffer);
     else{
      const current=wasm.reserve(0).u8;
      capacity=current.buffer===sourcePixels.buffer||current.buffer===rgba.buffer?current.byteLength:null;
     }
     const packedBytes=rowLength*(endY-startY),pack=capacity===null&&span>=2*packedBytes&&span-packedBytes>=1024&&
      !sourcePixels.buffer.resizable&&Object.getPrototypeOf(sourcePixels)===Uint8Array.prototype&&!Object.hasOwn(sourcePixels,'subarray');
     const at=((pack?packedBytes:span)+19)&~3,size=at+rgba.length;
     if(capacity!==null&&size>capacity){
      // Growing would detach the live DIB or ImageData. If they also alias
      // each other, snapshot before the first RGBA write.
      if(sourcePixels.buffer===rgba.buffer){inputBytes=new Uint8Array(sourcePixels.subarray(low,low+span));bias=low;}
     }else{
      const {u8,clamped}=wasm.reserve(size);
      if(pack){
       const views=repeatedRows(sourcePixels,u8,first,source.topDown?source.stride:-source.stride,rowLength,endY-startY);
       if(!views&&rowLength<=96&&wasm===nativeWasmKernels){
        const step=source.topDown?source.stride:-source.stride;
        for(let row=startY,from=first,input=0;row<endY;row++,from+=step){
         for(let k=0;k<rowLength;k++)u8[input++]=sourcePixels[from+k];
        }
       }else for(let row=startY,input=0;row<endY;row++,input+=rowLength){
        const from=rowAt(row);u8.set(views?views[row-startY]:sourcePixels.subarray(from,from+rowLength),input);
       }
       wasm.bgrToRgba(0,at,width*(endY-startY));
      }else{
       u8.set(sourcePixels.subarray(low,low+span));
       const rows=capacity===null&&endY-startY>1&&nativeDisplayRows(wasm);
       if(rows)rows(first-low,at,width,endY-startY,source.topDown?source.stride:-source.stride);
       else for(let row=startY,out=at;row<endY;row++,out+=width*4)wasm.bgrToRgba(rowAt(row)-low,out,width);
      }
      const output=clamped.subarray(at,at+rgba.length);
      if(canWrapOutput&&upload&&!upload.copyOnly&&capacity===null&&width*(endY-startY)>=directUploadPixels&&
         !Object.hasOwn(rgba,'set')&&!Object.hasOwn(Uint8ClampedArray.prototype,'set')&&
         Object.getOwnPropertyDescriptor(typedArrayPrototype,'set')?.value===clampedSet&&
         nativeDisplayOutput(wasm,clamped,output,at,rgba.length)&&
         output.buffer!==sourcePixels.buffer&&output.buffer!==rgba.buffer)
       submitted=putBorrowedDisplayImage(display,upload,image,output,width,endY-startY,x+startX,y+startY);
      if(!submitted)rgba.set(output);
      converted=true;
     }
    }
    if(!converted){
     let output=0;
     if(littleEndian&&rgba.byteOffset%4===0){
      const words=new Uint32Array(rgba.buffer,rgba.byteOffset,rgba.length>>2);
      const packed=rowLength>=24&&inputBytes.buffer!==rgba.buffer&&packedBlitView(inputBytes)&&
       !Object.hasOwn(inputBytes,'byteOffset')&&!Object.hasOwn(inputBytes,'byteLength')?nativeByteDataView(inputBytes):null;
      for(let row=startY;row<endY;row++){
       let input=rowAt(row)-bias;
       const end=input+rowLength;
       // In big-endian order the BGR bytes occupy the top 24 bits. Leave the
       // last pixel to the scalar loop so a fourth byte is always in the row.
       if(packed)for(;input+3<end;input+=3)words[output++]=0xff000000|(packed.getUint32(input,false)>>>8);
       for(;input<end;input+=3)words[output++]=0xff000000|inputBytes[input]<<16|inputBytes[input+1]<<8|inputBytes[input+2];
      }
     }
     else for(let row=startY;row<endY;row++)for(let input=rowAt(row)-bias,end=input+rowLength;input<end;input+=3,output+=4){rgba[output]=inputBytes[input+2];rgba[output+1]=inputBytes[input+1];rgba[output+2]=inputBytes[input];rgba[output+3]=255;}
    }
    if(!submitted)putDisplayImage(display,upload,image,x+startX,y+startY);
    onDisplayWrite(display.context.canvas,contexts.get(sourceDC)?.display?undefined:{source:drawingContext(sourceDC).bitmap,x:x+startX,y:y+startY,sourceX:sourceX+startX,sourceY:sourceY+startY,width:endX-startX,height:endY-startY});
   }else{
    // Matching packed pitches and orientation make the entire clipped band
    // contiguous, including when the first logical row is highest in memory.
    if(endY-startY>1&&source.stride===rowLength&&destination.stride===rowLength&&
       source.topDown===destination.topDown&&packedBlitView(sourcePixels)&&packedBlitView(destinationPixels)){
     const first=source.topDown?startY:endY-1,from=rowAt(first);
     const dy=y+first,to=(destination.topDown?dy:destination.height-1-dy)*destination.stride+(x+startX)*channels;
     const length=(endY-startY)*rowLength;
     if(to>=0&&to+length<=destinationPixels.length){
      destinationPixels.set(sourcePixels.subarray(from,from+length),to);
      return true;
     }
    }
    const views=repeatedRows(sourcePixels,destinationPixels,rowAt(startY),source.topDown?source.stride:-source.stride,rowLength,endY-startY);
    if(!views&&rowLength<=96&&independentDibCopy(sourcePixels,destinationPixels)){
     const srcStep=source.topDown?source.stride:-source.stride,dstStep=destination.topDown?destination.stride:-destination.stride;
     const dy0=y+startY;
     let src=rowAt(startY),dst=(destination.topDown?dy0:destination.height-1-dy0)*destination.stride+(x+startX)*channels;
     const lastDst=dst+(endY-startY-1)*dstStep;
     if(dst>=0&&dst+rowLength<=destinationPixels.length&&lastDst>=0&&lastDst+rowLength<=destinationPixels.length){
      for(let row=startY;row<endY;row++,src+=srcStep,dst+=dstStep){
       for(let k=0;k<rowLength;k++)destinationPixels[dst+k]=sourcePixels[src+k];
      }
      return true;
     }
    }
    for(let row=startY;row<endY;row++){
     const dy=y+row,offset=(destination.topDown?dy:destination.height-1-dy)*destination.stride+(x+startX)*channels,input=rowAt(row);
     destinationPixels.set(views?views[row-startY]:sourcePixels.subarray(input,input+rowLength),offset);
    }
   }
   return true;
  }
  // Native Surface::Blit can copy the indexed primary into a 24-bit memory
  // bitmap. A full RGBQUAD table covers every possible input byte. With private,
  // disjoint storage and ordinary writes, a later row cannot fail or observe
  // the previous write, so expand directly into the final BGR scanlines.
  if(source.bitsPerPixel===8&&!display&&channels===3&&source.palette.length===1024&&
     packedBlitView(sourcePixels)&&packedBlitView(source.palette)&&packedBlitView(destinationPixels)&&
     sourcePixels.buffer instanceof ArrayBuffer&&source.palette.buffer instanceof ArrayBuffer&&
     destinationPixels.buffer instanceof ArrayBuffer&&destinationPixels.buffer!==sourcePixels.buffer&&
     destinationPixels.buffer!==source.palette.buffer&&destinationPixels.set===dibSet&&
     sourcePixels.length>=source.height*source.stride&&destinationPixels.length>=destination.height*destination.stride){
   const palette=source.palette,width=endX-startX;
   for(let row=startY;row<endY;row++){
    const sy=sourceY+row,dy=y+row;
    let input=(source.topDown?sy:source.height-1-sy)*source.stride+sourceX+startX;
    let output=(destination.topDown?dy:destination.height-1-dy)*destination.stride+(x+startX)*3;
    if(width>=16&&tryCopyPackedNativeTextureSpan(destinationPixels,palette,output,sourcePixels,input,width,false,0))continue;
    for(const end=input+width;input<end;input++){
     const color=sourcePixels[input]*4;
     destinationPixels[output++]=palette[color];
     destinationPixels[output++]=palette[color+1];
     destinationPixels[output++]=palette[color+2];
    }
   }
   return true;
  }
  //Stage the clipped copy: overlapping rectangles must not consume pixels
  //already written by this call. Padding stays outside the copied pixel rows.
  const pixelCount=(endX-startX)*(endY-startY);
  const indexedDisplay=display&&source.bitsPerPixel===8&&pixelCount*2>source.palette.length&&
   packedBlitView(sourcePixels)&&packedBlitView(source.palette)&&sourcePixels.buffer instanceof ArrayBuffer&&
   source.palette.buffer instanceof ArrayBuffer&&sourcePixels.length>=source.stride*source.height;
  const copy=new Uint8Array(indexedDisplay?pixelCount:rowLength*(endY-startY));
  let rgbaPalette;
  let output=0;
  if(indexedDisplay){
   // Canvas allocation may edit the live DIB. Snapshot the indices and its
   // palette first, without expanding the whole rectangle into temporary BGR.
   const colors=source.palette.length/4;
   rgbaPalette=new Uint32Array(colors);
   for(let i=0;i<colors;i++){
    const c=i*4,p=source.palette;
    rgbaPalette[i]=0xff000000|p[c]<<16|p[c+1]<<8|p[c+2];
   }
   for(let row=startY;row<endY;row++){
    const sy=sourceY+row,from=(source.topDown?sy:source.height-1-sy)*source.stride+sourceX+startX;
    const stop=from+(endX-startX);
    if(colors===256){
     for(let i=from;i<stop;i++)copy[output++]=sourcePixels[i];
    }else for(let i=from;i<stop;i++){
     const index=sourcePixels[i];
     if(index>=colors)throw new RangeError('DIB pixel references an undefined palette entry.');
     copy[output++]=index;
    }
   }
  }else if(samePalette||(source.bitsPerPixel===24&&channels===3)){
   // Equal formats copy complete pixel rows; keep the snapshot for overlap.
   for(let row=startY;row<endY;row++){
    const sy=sourceY+row,offset=(source.topDown?sy:source.height-1-sy)*source.stride+(sourceX+startX)*channels;
    copy.set(sourcePixels.subarray(offset,offset+rowLength),output);output+=rowLength;
   }
  }else for(let row=startY;row<endY;row++)for(let col=startX;col<endX;col++){
   const sx=sourceX+col,sy=sourceY+row,offset=(source.topDown?sy:source.height-1-sy)*source.stride+sx*(source.bitsPerPixel/8);
   const colorOffset=source.bitsPerPixel===8?sourcePixels[offset]*4:offset,colorBytes=source.bitsPerPixel===8?source.palette:sourcePixels;
   if(colorOffset+2>=colorBytes.length)throw new RangeError('DIB pixel references an undefined palette entry.');
   const blue=colorBytes[colorOffset],green=colorBytes[colorOffset+1],red=colorBytes[colorOffset+2];
   if(channels===3){copy[output++]=blue;copy[output++]=green;copy[output++]=red;}
   else{
    let index=-1;for(let n=0;n<destination.palette.length;n+=4)if(destination.palette[n]===blue&&destination.palette[n+1]===green&&destination.palette[n+2]===red){index=n/4;break;}
    if(index<0)unsupported('copy color absent from the destination palette');copy[output++]=index;
   }
  }
  if(display){
   const upload=displayUpload(display,endX-startX,endY-startY);
   const image=takeDisplayImage(display,upload,endX-startX,endY-startY),rgba=image.data;
   if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==(endX-startX)*(endY-startY)*4)throw new TypeError('Canvas did not create matching ImageData.');
   // One opaque RGBA word per BGR pixel on little-endian hosts (the same bytes).
   if(indexedDisplay){
    if(littleEndian&&rgba.byteOffset%4===0){
     const words=new Uint32Array(rgba.buffer,rgba.byteOffset,pixelCount);
     for(let i=0;i<pixelCount;i++)words[i]=rgbaPalette[copy[i]];
    }else for(let i=0,o=0;i<pixelCount;i++){
     const color=rgbaPalette[copy[i]];
     rgba[o++]=color&255;rgba[o++]=color>>>8&255;rgba[o++]=color>>>16&255;rgba[o++]=255;
    }
   }else if(littleEndian&&rgba.byteOffset%4===0){const words=new Uint32Array(rgba.buffer,rgba.byteOffset,rgba.length>>2);for(let input=0,output=0;input<copy.length;input+=3,output++)words[output]=(0xff000000|copy[input]<<16|copy[input+1]<<8|copy[input+2])>>>0;}
   else for(let input=0,output=0;input<copy.length;input+=3,output+=4){rgba[output]=copy[input+2];rgba[output+1]=copy[input+1];rgba[output+2]=copy[input];rgba[output+3]=255;}
   putDisplayImage(display,upload,image,x+startX,y+startY);onDisplayWrite(display.context.canvas,contexts.get(sourceDC)?.display?undefined:{source:drawingContext(sourceDC).bitmap,x:x+startX,y:y+startY,sourceX:sourceX+startX,sourceY:sourceY+startY,width:endX-startX,height:endY-startY});
  }else for(let row=startY;row<endY;row++){
    const dy=y+row,offset=(destination.topDown?dy:destination.height-1-dy)*destination.stride+(x+startX)*channels;
    destinationPixels.set(copy.subarray((row-startY)*rowLength,(row-startY+1)*rowLength),offset);
   }
  return true;
 }
 // Readback uses the owned bitmap pixels; no synthetic bitmap/DIB handles.
 function getObjectA(handle,size,output){
  const b=bitmap(handle);if(nil(output))return 24;
  if(size!==24)unsupported('GetObjectA sizes other than the native32-bit BITMAP');
  const out=bytes(output);if(out.length<24)return 0;
  const d=new DataView(out.buffer,out.byteOffset,24);d.setInt32(0,0,true);d.setInt32(4,b.width,true);d.setInt32(8,b.height,true);d.setInt32(12,b.stride,true);d.setUint16(16,1,true);d.setUint16(18,b.bitsPerPixel,true);
  d.setUint32(20,b.kind==='DIB'?memory.token(b.pixels):0,true);return 24;
 }
 function getDIBits(dc,handle,start,count,output,info,usage){
  if(!contexts.has(dc))return 0;
  const b=bitmap(handle),header=bytes(info);if(header.length<40)return 0;
  const d=new DataView(header.buffer,header.byteOffset,header.length),width=d.getInt32(4,true),height=d.getInt32(8,true),bits=d.getUint16(14,true);
  if(d.getUint32(0,true)!==40||usage!==0||d.getUint32(16,true)!==0||bits!==24)unsupported('GetDIBits other than40-byte BI_RGB24/DIB_RGB_COLORS');
  if(width!==b.width||Math.abs(height)!==b.height||d.getUint16(12,true)!==1)return 0;
  if(!Number.isInteger(start)||!Number.isInteger(count)||start<0||count<0)return 0;
  const stride=Math.ceil(width*24/32)*4;
  d.setUint32(20,stride*b.height,true);d.setUint32(32,0,true);d.setUint32(36,0,true);
  if(nil(output))return 1;
  const lines=Math.min(count,Math.max(0,b.height-start)),out=bytes(output),source=bytes(b.pixels);
  if(out.length<stride*lines)return 0;
  const copyRow=lines>0&&b.bitsPerPixel===24&&independentDibCopy(source,out)&&source.length>=b.stride*b.height&&!Object.hasOwn(out,'fill')&&out.fill===dibFill;
  const copyPalette=lines>0&&b.bitsPerPixel!==24&&independentDibCopy(b.palette,out)&&
   packedBlitView(source)&&source.buffer instanceof ArrayBuffer&&source.length>=b.stride*b.height&&
   !Object.hasOwn(out,'fill')&&out.fill===dibFill;
  if(copyRow&&b.stride===stride&&b.topDown===(height<0)){
   const first=(b.topDown?b.height-start-lines:start)*stride;
   out.set(source.subarray(first,first+lines*stride),0);
   const rowBytes=width*3;
   if(rowBytes<stride)for(let end=stride;end<=lines*stride;end+=stride)out.fill(0,end-stride+rowBytes,end);
   return lines;
  }
  for(let row=0;row<lines;row++){
   const logical=height<0?b.height-start-lines+row:b.height-1-start-row,sourceRow=b.topDown?logical:b.height-1-logical;
   if(copyRow){const from=sourceRow*b.stride;out.set(source.subarray(from,from+width*3),row*stride);}
   else for(let x=0;x<width;x++){
    const from=sourceRow*b.stride+(b.bitsPerPixel===1?(x>>3):x*(b.bitsPerPixel===8?1:3)),to=row*stride+x*3;
    if(b.bitsPerPixel===24)out.set(source.subarray(from,from+3),to);
    else{
     const index=(b.bitsPerPixel===1?(source[from]>>(7-(x&7)))&1:source[from])*4;
     if(index+2>=b.palette.length)throw new RangeError('GetDIBits references an undefined palette entry.');
     // RGBQUAD stores BGR already. Copy its three colour bytes without creating a view per pixel.
     if(copyPalette){out[to]=b.palette[index];out[to+1]=b.palette[index+1];out[to+2]=b.palette[index+2];}
     else out.set(b.palette.subarray(index,index+3),to);
    }
   }
   out.fill(0,row*stride+width*3,(row+1)*stride);
  }
  return lines;
 }
 // Exact-font raster adapter accesses the same owned pixels as native drawing.
 function validateTextContext(dc){if(!contexts.has(dc))unsupported('text without an owned context');if(contexts.get(dc).display)displayFor(dc);return true;}
 function textTarget(dc,clip,stableClip=false){
  validateTextContext(dc);const display=contexts.get(dc).display;
  if(clip&&display&&canCropDisplay(display)){
   const {width,height}=displaySize(display);
   const left=Math.max(0,Math.floor(clip.field0)),top=Math.max(0,Math.floor(clip.field4));
   const right=Math.min(width,Math.ceil(clip.field8)),bottom=Math.min(height,Math.ceil(clip.fieldc));
   if(left<right&&top<bottom)return croppedDisplayTarget(display,left,top,right-left,bottom-top,width,height);
   // An offscreen draw still performs a Canvas read and notifies on commit.
   // Only a caller-owned clip guarantees that later reads cannot move it onscreen.
   if(stableClip&&width>0&&height>0&&(right<=left||bottom<=top))return croppedDisplayTarget(display,0,0,1,1,width,height);
  }
  if(display){const context=display.context,{width,height}=displaySize(display);if(typeof context.getImageData!=='function')unsupported('text display without Canvas readback');const image=context.getImageData(0,0,width,height);return {width,height,read(x,y){const p=(y*width+x)*4;return Array.from(image.data.subarray(p,p+3));},write(x,y,rgb){const p=(y*width+x)*4;image.data.set([...rgb,255],p);},raw:{bytes:image.data,at:(x,y)=>(y*width+x)*4,row:y=>y*width*4,step:4,r:0,g:1,b:2,alpha:true},commit(){context.putImageData(image,0,0);onDisplayWrite(context.canvas);}};}
  const b=bitmap(drawingContext(dc).bitmap);if(b.bitsPerPixel!==24)unsupported('font rasterization on indexed surfaces');const pixels=bytes(b.pixels),offset=(x,y)=>(b.topDown?y:b.height-1-y)*b.stride+x*3;
  return {width:b.width,height:b.height,fixedExtent:true,read(x,y){const p=offset(x,y);return [pixels[p+2],pixels[p+1],pixels[p]];},write(x,y,rgb){const p=offset(x,y);pixels[p]=rgb[2];pixels[p+1]=rgb[1];pixels[p+2]=rgb[0];},raw:{bytes:pixels,at:offset,row:y=>(b.topDown?y:b.height-1-y)*b.stride,step:3,r:2,g:1,b:0,alpha:false},commit(){}};
 }
 function describeBitmap(handle){
  const b=bitmap(handle);
  // Palette updates replace entries in place. Geometry, format and entry count
  // stay fixed from allocation until deletion, including across actor paints.
  return b.description??=createBrowserBitmapDescription(b.width,b.height,b.bitsPerPixel,b.stride,b.topDown,b.kind,(b.palette?.length??0)/4);
 }
 function bitmapPixels(handle){return bytes(bitmap(handle).pixels);}
 // Presentation readback (browser popup menus draw the original menu bitmaps):
 // top-down RGBA of a 1-, 8- or 24-bit owned bitmap, without a device context.
 function bitmapRgba(handle,image){
  const b=bitmap(handle),source=bytes(b.pixels);
  image??={width:b.width,height:b.height,data:new Uint8ClampedArray(b.width*b.height*4)};
  const out=image.data;
  for(let y=0;y<b.height;y++){const row=(b.topDown?y:b.height-1-y)*b.stride;for(let x=0;x<b.width;x++){const to=(y*b.width+x)*4;let at,colors=b.palette;
   if(b.bitsPerPixel===24){at=row+x*3;colors=source;}else at=(b.bitsPerPixel===1?(source[row+(x>>3)]>>(7-(x&7)))&1:source[row+x])*4;
   out[to]=colors[at+2];out[to+1]=colors[at+1];out[to+2]=colors[at];out[to+3]=255;}}
  return image;
 }
 //Explicit modern palette update; RGBQUAD entries, not a simulated DC API.
 function setBitmapPalette(handle,start,entries){
  const b=bitmap(handle);if(b.bitsPerPixel!==8)unsupported('palettes on direct-color bitmaps');
  if(!Number.isInteger(start)||start<0||!(entries instanceof Uint8Array)||entries.length%4||start*4+entries.length>b.palette.length)throw new RangeError('Palette update exceeds the existing RGBQUAD table.');
  b.palette.set(entries,start*4);return entries.length/4;
 }
 function drawPetPortrait(dc,bitmapHandle,left,top,width,height,over=false){
  const display=displayFor(dc),b=bitmap(bitmapHandle);
  const w=Math.min(width,b.width),h=Math.min(height,b.height);
  if(w<=0||h<=0)return;
  let upload=b.width*b.height<=mainDisplayUploadPixels?displayUpload(display,b.width,b.height):null;
  let image=bitmapRgba(bitmapHandle,takeDisplayImage(display,upload,b.width,b.height));
  const clearedBackdrop=applyPetPortraitCoverage(image,nativePetPortraitCoverage(bitmapHandle))||clearPetPortraitBackdrop(image);
  let sourceRect;
  if(w<b.width||h<b.height){
   const sx=Math.trunc((b.width-w)/2),sy=Math.trunc((b.height-h)/2);
   if(displayUpload(display,b.width,b.height))sourceRect=[sx,sy,w,h];
   else{
    upload=null;
    const cropped=display.context.createImageData(w,h);
    for(let y=0;y<h;y++){
     const start=((sy+y)*b.width+sx)*4;
     cropped.data.set(image.data.subarray(start,start+w*4),y*w*4);
    }
    image=cropped;
   }
  }
  const o=origin(dc),x=left+Math.trunc((width-w)/2)-(o?.x??0),y=top+Math.trunc((height-h)/2)-(o?.y??0);
  // The pledge has already painted its certificate into this same canvas.
  // putImageData replaces pixels even at zero alpha. Preserve the paper under
  // transparent portrait pixels, including holes inside a centred crop.
  if(over&&clearedBackdrop){
   let back;
   const sx=sourceRect?.[0]??0,sy=sourceRect?.[1]??0;
   for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const to=((sy+row)*image.width+sx+col)*4;
    if(image.data[to+3]!==0)continue;
    // A centred crop can exclude the whole transparent border.
    back??=display.context.getImageData(x,y,w,h).data;
    const from=(row*w+col)*4;
    image.data[to]=back[from];image.data[to+1]=back[from+1];image.data[to+2]=back[from+2];image.data[to+3]=back[from+3];
   }
  }
  if(sourceRect)putDisplayImage(display,upload,image,x-sourceRect[0],y-sourceRect[1],sourceRect);
  else putDisplayImage(display,upload,image,x,y);
  onDisplayWrite(display.context.canvas);
 }
 function bitmapForSurface(surface,secondary=false){bytes(surface);return memory.readPointer(surface,secondary?0xa0:0x9c);}
 // Native drawing adds these signed offsets before accessing bitmap pixels.
 function bitmapOriginForSurface(surface){const b=bytes(surface),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return{x:d.getInt32(0xc,true),y:d.getInt32(0x10,true)};}
 function present(surface,canvasOrContext,{x=0,y=0,secondary=false}={}){
  if(!Number.isInteger(x)||!Number.isInteger(y))throw new TypeError('Canvas publication requires integer destination coordinates.');
  const handle=bitmapForSurface(surface,secondary),b=bitmap(handle),pixels=bytes(b.pixels);
  const context=typeof canvasOrContext?.getContext==='function'?canvasOrContext.getContext('2d'):canvasOrContext;
  if(typeof context?.createImageData!=='function'||typeof context?.putImageData!=='function')throw new TypeError('Canvas publication requires a Canvas2D context.');
  const image=context.createImageData(b.width,b.height),rgba=image.data;
  if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==b.width*b.height*4)throw new TypeError('Canvas did not create matching ImageData.');
  for(let row=0;row<b.height;row++){
   let source=(b.topDown?row:b.height-1-row)*b.stride,destination=row*b.width*4;
   for(let col=0;col<b.width;col++,destination+=4){
    if(b.bitsPerPixel===24){rgba[destination]=pixels[source+2];rgba[destination+1]=pixels[source+1];rgba[destination+2]=pixels[source];source+=3;}
    else{const index=(b.bitsPerPixel===1?(pixels[source+(col>>3)]>>(7-(col&7)))&1:pixels[source++])*4;if(index>=b.palette.length)throw new RangeError('DIB pixel references an undefined palette entry.');rgba[destination]=b.palette[index+2];rgba[destination+1]=b.palette[index+1];rgba[destination+2]=b.palette[index];}
    rgba[destination+3]=255;
   }
  }
  context.putImageData(image,x,y);return image;
 }
 return {windowOrigin:origin,isTextContextActive:dc=>contexts.has(dc)&&(!contexts.get(dc).display||contexts.get(dc).display.leases>0),validateTextContext,textTarget,createDisplayContext,createMemoryContext,bindWindow,unbindWindow,setDesktopWindow,setDesktopTransparency,describeBitmap,bitmapPixels,bitmapRgba,drawPetPortrait,setBitmapPalette,bitmapForSurface,bitmapOriginForSurface,present,
  displayDiagnostics:()=>({windows:windows.size,leases:[...windows.values(),...(desktopDC?[desktopDC]:[])].reduce((n,dc)=>n+contexts.get(dc).display.leases,0)}),
  diagnostics:()=>({ownedBitmaps,ownedBytes}),hostServices:{setWindowOrgEx,getWindowOrgEx,createPen,moveToEx,lineTo,fillRect,bitBlt:(dc,x,y,w,h,source,sx,sy,operation)=>stretchBlt(dc,x,y,w,h,source,sx,sy,w,h,operation,true),createBitmap,getObjectA,getDIBits,createDIBSection,createDIBitmap,createCompatibleBitmap,createCompatibleDC,createIC,deleteDC,getDC,releaseDC,getDeviceCaps,deleteObject,selectObject,createSolidBrush,getStockObject,rectangle,stretchBlt,getLastError:()=>lastError.value}};
}

