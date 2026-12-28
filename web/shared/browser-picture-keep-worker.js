import {loadBrowserPictureJxl,browserPictureJxlPixels,browserPictureJxlChosen,browserPictureJxlPhotoTurns} from './browser-picture-jxl.js';
import {packBrowserPictureTurns,unpackBrowserPictureTurns,thumbBrowserPictureTurns,browserSoundFile,browserSoundKept} from './browser-picture-keep.js';
// The codec worker of browser-picture-keep.js: one job at a time, {op: 'pack' | 'unpack' | 'thumb' | 'pixels' |
// 'chosen' | 'photo', bytes, side}, answered with {bytes}: for 'pack' the package (with thumb, a thumbnail of at most
// side pixels a side, when side asks for one) or null with its reason; for 'thumb' a package's thumbnail; for 'pixels'
// and 'chosen' the picture's RGBA samples, with its width and height; for 'photo' a JPEG XL photo's file (with thumb
// and alpha) or null with its reason. A picture of bands lets the event loop turn after each codestream, so the codec
// instances it let go can be collected. {error: {message, reason}} otherwise; every job is answered. A sound ('pack' of
// a RIFF/WAVE file, 'unpack' of a sound package) takes the same two jobs and loads no picture codec.
globalThis.onmessage=async({data})=>{
 try{
  // A codec that does not start here (its script or WebAssembly file) is told apart from a job that fails: the keeper
  // then runs this job, and every later one of the visit, on its own thread.
  if(!browserSoundFile(data.bytes)&&!browserSoundKept(data.bytes))try{await loadBrowserPictureJxl({encoder:data.op==='pack'||data.op==='thumb'||data.op==='photo'});}catch(error){globalThis.postMessage({error:{message:String(error?.message??error),reason:null,start:true}});return;}
  if(data.op==='pixels'||data.op==='chosen'){const {width,height,rgba}=(data.op==='chosen'?browserPictureJxlChosen:browserPictureJxlPixels)(data.bytes);globalThis.postMessage({bytes:rgba,width,height},[rgba.buffer]);return;}
  if(data.op==='photo'){let made;try{made=await browserPictureJxlPhotoTurns(data.bytes,{thumb:data.side||0,...(data.maxPixels?{maxPixels:data.maxPixels}:{})});}catch(error){if(!error?.reason)throw error;made={reason:error.reason};}globalThis.postMessage({bytes:made.jxl??null,thumb:made.thumb??null,alpha:made.alpha===true,reason:made.reason??null},[made.jxl?.buffer,made.thumb?.buffer].filter(Boolean));return;}
  if(data.op==='pack'){const made=await packBrowserPictureTurns(data.bytes,{thumb:data.side||0});globalThis.postMessage({bytes:made.packed??null,thumb:made.thumb??null,reason:made.reason??null},[made.packed?.buffer,made.thumb?.buffer].filter(Boolean));return;}
  const bytes=data.op==='thumb'?await thumbBrowserPictureTurns(data.bytes,data.side||undefined):await unpackBrowserPictureTurns(data.bytes);
  globalThis.postMessage({bytes},bytes?[bytes.buffer]:[]);
 }catch(error){globalThis.postMessage({error:{message:String(error?.message??error),reason:error?.reason??null}});}
};
// Said once every module above has loaded and run: the keeper's proof that this worker started (its start deadline).
globalThis.postMessage({ready:true});
