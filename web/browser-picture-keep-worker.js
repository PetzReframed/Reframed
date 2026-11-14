import {loadBrowserPictureJxl,browserPictureJxlPixels} from './browser-picture-jxl.js';
import {packBrowserPictureNow,unpackBrowserPictureNow} from './browser-picture-keep.js';
// The codec worker of browser-picture-keep.js: one job at a time, {op: 'pack' | 'unpack' | 'pixels', bytes}, answered with
// {bytes} (null for a picture that does not pack; for 'pixels' the picture's RGBA samples, with its width and height)
// or {error: {message, reason}}; every job is answered.
globalThis.onmessage=async({data})=>{
 try{
  await loadBrowserPictureJxl({encoder:data.op==='pack'});
  if(data.op==='pixels'){const {width,height,rgba}=browserPictureJxlPixels(data.bytes);globalThis.postMessage({bytes:rgba,width,height},[rgba.buffer]);return;}
  const bytes=data.op==='pack'?packBrowserPictureNow(data.bytes):unpackBrowserPictureNow(data.bytes);
  globalThis.postMessage({bytes},bytes?[bytes.buffer]:[]);
 }catch(error){globalThis.postMessage({error:{message:String(error?.message??error),reason:error?.reason??null}});}
};
