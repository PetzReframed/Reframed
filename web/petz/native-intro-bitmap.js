import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeIntroDibBitmap} from './native-intro-dib-bitmap.js';
//419d20..419f2c resource ownership;43ce10..43ce8b DIB information;
//41a390..41a6ab dialog bitmap placement/drawing. No image pixels are guessed.
export function createNativeIntroBitmap(world,heap){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Intro bitmap requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Intro bitmap requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 function copy(out,input,count){const a=bytes(input),b=bytes(out),source=new DataView(a.buffer,a.byteOffset,a.length),target=new DataView(b.buffer,b.byteOffset,b.length);let i=0;for(;i+4<=count;i+=4)target.setUint32(i,source.getUint32(i,true),true);for(;i<count;i++)target.setUint8(i,source.getUint8(i));}
 function error(code,line,parameter){const state=call('getRawMemoryErrorState');if(parameter!==undefined)state.parameter=String(parameter);state.code=code;call('reportRawMemoryDiagnostic',0x63ac58,0x63bb88,line,code);throw Object.assign(Error('Native Intro bitmap resource failure'),{nativeCode:state.code});}
 function load(module,id,throwing=0){const resource=call('findResource',module,id&65535,2);if(nil(resource)){if(throwing&255)error(4,0x2044,id);return null;}const handle=call('loadResource',module,resource);if(nil(handle)){if(throwing&255)error(5,0x204a,id);return null;}const size=call('sizeofResource',module,resource),owned=call('globalAlloc',2,size);if(nil(owned))error(1,0x2050,size);const source=call('lockResource',handle);if(nil(source))error(3,0x2052);const target=call('globalLock',owned);if(nil(target))error(3,0x2054);copy(target,source,size);call('globalUnlock',owned);call('freeResource',handle);return owned;}
 function information(handle,out){if(nil(handle))return 0;const raw=call('globalLock',handle);copy(out,raw,40);const b=bytes(out),data=new DataView(b.buffer,b.byteOffset,b.length);if(data.getUint32(0,true)!==12){if(data.getInt32(20,true)===0){let value=(Math.imul(data.getUint16(14,true),data.getInt32(4,true))+31)|0;value=((value+((value>>31)&31))|0)>>5;data.setInt32(20,Math.imul(value,data.getInt32(8,true))<<2,true);}if(data.getInt32(32,true)===0){const bits=data.getUint16(14,true);data.setInt32(32,bits===1?2:bits===4?16:bits===8?256:0,true);}}call('globalUnlock',handle);return 1;}
 const half=x=>((x-(x>>31))|0)>>1,div=(a,b)=>{if(!b||a===-2147483648&&b===-1)throw Error('Native Intro bitmap signed DIV fault.');return Math.trunc(a/b)|0;};
 function draw(handle,hwnd,dc,id,fill=0,mode=0){
  if(nil(handle))return 0;const supplied=call('getNativeIntroBitmapStackBytes',0x8c);if(!(supplied instanceof Uint8Array)||supplied.length!==0x8c)throw Error('Native Intro bitmap requires0x8c automatic bytes.');
  const raw=heap.registerStackStorage(supplied),views=createNativeHeapRecordViews(heap,raw),rect=views.record(0x34,16),point=views.record(0x1c,8),header=heap.bytes(raw,0x64,40),data=new DataView(header.buffer,header.byteOffset,header.length);
  try{
   information(handle,header);const width=data.getInt16(4,true),height=data.getInt16(8,true);call('getWindowRect',call('getDlgItem',hwnd,id),rect);point.field0=0;point.field4=0;call('clientToScreen',hwnd,point);call('offsetRect',rect,-point.field0,-point.field4);call('inflateRect',rect,-2,-2);
   if(fill)call('fillRect',dc,rect,call('getStockObject',0));
   let left=rect.field0,top=rect.field4,right=rect.field8,bottom=rect.fieldc,sourceX=0,sourceY=0;
   if(mode===2){const w=(right-left)|0,h=(bottom-top)|0;if(div(Math.imul(w,1000),width)<div(Math.imul(h,1000),height)){const delta=half((div(Math.imul(w,height),width)-bottom+top+1)|0);top=(top-delta)|0;bottom=(bottom+delta)|0;}else{const delta=half((div(Math.imul(width,h),height)-right+left+1)|0);left=(left-delta)|0;right=(right+delta)|0;}}
   else if(mode===0){if(width<((right-left)|0)){const delta=half((right-left-width)|0);left=(left+delta)|0;right=(right+delta)|0;}if(width>((right-left)|0))sourceX=half((left-right+width)|0);if(height<((bottom-top)|0)){const delta=half((bottom-top-height)|0);top=(top+delta)|0;bottom=(bottom+delta)|0;}if(height>((bottom-top)|0))sourceY=half((top-bottom+height)|0);}
   let oldPalette=null;const palette=world.global6626a8;if(!nil(palette)){oldPalette=call('selectPalette',dc,palette,0);call('realizePalette',dc);}
   const memoryDC=call('createCompatibleDC',dc),bitmap=world.createNativeIntroDibBitmap43d430===undefined?createNativeIntroDibBitmap(world).create(handle,world.global6626a8):call('createNativeIntroDibBitmap43d430',handle,world.global6626a8),old=call('selectObject',memoryDC,bitmap);
   const status=mode?call('stretchBlt',dc,left,top,(right-left)|0,(bottom-top)|0,memoryDC,0,0,(width-sourceX)|0,(height-sourceY)|0,0xcc0020):call('bitBlt',dc,left,top,(right-left)|0,(bottom-top)|0,memoryDC,sourceX,sourceY,0xcc0020);
   if(!status)call('getLastError');call('selectObject',memoryDC,old);call('deleteObject',bitmap);call('deleteDC',memoryDC);const result=nil(oldPalette)?0:call('selectPalette',dc,oldPalette,0);heap.releaseStackStorage(raw);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 return{load,information,draw};
}
