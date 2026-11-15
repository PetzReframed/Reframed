import {loadBrowserPictureJxl,browserPictureJxlPixels} from './browser-picture-jxl.js';
import {packBrowserPictureTurns,unpackBrowserPictureTurns,thumbBrowserPictureTurns} from './browser-picture-keep.js';
// The codec worker of browser-picture-keep.js: one job at a time, {op: 'pack' | 'unpack' | 'thumb' | 'pixels', bytes,
// side}, answered with {bytes}: for 'pack' the package (with thumb, a thumbnail of at most side pixels a side, when
// side asks for one) or null with its reason; for 'thumb' a package's thumbnail; for 'pixels' the picture's RGBA
// samples, with its width and height. A picture of bands lets the event loop turn after each codestream, so the codec
// instances it let go can be collected. {error: {message, reason}} otherwise; every job is answered.
globalThis.onmessage=async({data})=>{
 try{
  await loadBrowserPictureJxl({encoder:data.op==='pack'||data.op==='thumb'});
  if(data.op==='pixels'){const {width,height,rgba}=browserPictureJxlPixels(data.bytes);globalThis.postMessage({bytes:rgba,width,height},[rgba.buffer]);return;}
  if(data.op==='pack'){const made=await packBrowserPictureTurns(data.bytes,{thumb:data.side||0});globalThis.postMessage({bytes:made.packed??null,thumb:made.thumb??null,reason:made.reason??null},[made.packed?.buffer,made.thumb?.buffer].filter(Boolean));return;}
  const bytes=data.op==='thumb'?await thumbBrowserPictureTurns(data.bytes,data.side||undefined):await unpackBrowserPictureTurns(data.bytes);
  globalThis.postMessage({bytes},bytes?[bytes.buffer]:[]);
 }catch(error){globalThis.postMessage({error:{message:String(error?.message??error),reason:error?.reason??null}});}
};
