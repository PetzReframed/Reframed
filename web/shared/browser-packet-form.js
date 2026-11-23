// The JPEG XL form of a byte file of the application bundle (port addition; docs formats/jpeg-xl-pictures.md, "Shipped
// pictures"). A byte file (native-application-loader.js) whose bytes hold pictures of the game (RT_BITMAP and BMP
// resources of its modules, loose .bmp files) travels only in this form, which the bundle's export
// (server/petz/native_application_bundle.py, tools/petz/bundle_jxl.py) writes in its place: the byte file with its pictures' bytes
// taken out, and each different picture as a package of browser-picture-jxl.js (the asset tree's JPEG XL picture and
// its recipe). The manifest names it in the byte file's row ({jxl: {file, size, sha256}}). The loader fetches it and
// keeps it as it is, and rebuilds the byte file from it when the game needs that file; the game's code never sees it.
// Both games read their packets with this one module: Oddballz's start packets (web/oddballz/bundle.js; written by
// tools/oddballz/assets/bundle.py with the same writer) are byte files in this form too.
//
// The form, integers uint32 little-endian:
//   'PZJF', the version (1 or 2), three zero bytes, the number of places n, the number of packages k;
//   n places: the offset in the byte file, the length and the package of a picture, offsets increasing, apart;
//   k package lengths;
//   version 2 only: k kind bytes, a package's kind (docs formats/converted-formats.md): 0 a picture (browser-picture-jxl.js),
//   1 a sprite (browser-sprite-package.js), 2 a PCM sound (browser-sound-flac.js), 3 a body animation
//   (browser-animation-package.js). A version 1 form holds pictures only, and a form with pictures only is written
//   as version 1;
//   the byte file's other bytes, in order;
//   the k packages, each placed wherever its picture lies (equal pictures share one).
// A sprite, sound or animation package is unpacked here, on the thread that rebuilds, before the pictures go to the
// keeper: plain loops, no codec. Their own SHA-256 checks are left out, because the caller checks the whole file's.
import {unpackExactApplicationPicture} from './browser-picture-keep.js';
import {unpackBrowserSprite} from './browser-sprite-package.js';
import {unpackBrowserSound} from './browser-sound-flac.js';
import {unpackBrowserAnimation} from './browser-animation-package.js';
export const NATIVE_APPLICATION_JXL_VERSION=1;
const MAGIC=[0x50,0x5a,0x4a,0x46],MOST=65536,HEAD=16;
// By kind: the package's fourth magic letter after 'PZ' and its third (a picture's is not looked at here: the keeper
// reads it), its least length, and what unpacks it.
const KINDS=[{least:12},{magic:[0x53,0x50],least:60,unpack:unpackBrowserSprite},{magic:[0x53,0x46],least:12,unpack:unpackBrowserSound},{magic:[0x41,0x4e],least:56,unpack:unpackBrowserAnimation}];
const PAUSE=30,pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const refuse=reason=>{throw Object.assign(Error(`Unusable JPEG XL form (${reason}).`),{reason});};
// {places:[{offset,length,package}], packages:[{start,end,kind}], rest} of a form for a byte file of size bytes, or a throw
// (Error.reason 'form') when it is not one.
export function readNativeApplicationJxl(form,size){
 if(!(form instanceof Uint8Array)||form.length<HEAD||MAGIC.some((x,i)=>form[i]!==x)||form[4]!==1&&form[4]!==2||form[5]||form[6]||form[7]||!Number.isSafeInteger(size)||size<1)refuse('form');
 const v=new DataView(form.buffer,form.byteOffset,form.byteLength),n=v.getUint32(8,true),k=v.getUint32(12,true),kinds=HEAD+n*12+k*4,table=kinds+(form[4]===2?k:0);
 if(n<1||n>MOST||k<1||k>n||table>form.length)refuse('form');
 const places=[],used=new Uint8Array(k);let end=0,taken=0;
 for(let i=0,at=HEAD;i<n;i++,at+=12){
  const offset=v.getUint32(at,true),length=v.getUint32(at+4,true),index=v.getUint32(at+8,true);
  if(offset<end||length<1||offset+length>size||index>=k)refuse('form');
  places.push({offset,length,package:index});used[index]=1;end=offset+length;taken+=length;
 }
 const rest=table,packages=[];let at=rest+size-taken;
 for(let j=0,row=HEAD+n*12;j<k;j++,row+=4){const length=v.getUint32(row,true),kind=form[4]===2?form[kinds+j]:0;if(kind>3||length<KINDS[kind].least||!used[j])refuse('form');packages.push({start:at,end:at+length,kind});at+=length;}
 if(at!==form.length)refuse('form');
 for(const {start,kind} of packages)if(kind&&(form[start]!==0x50||form[start+1]!==0x5a||form[start+2]!==KINDS[kind].magic[0]||form[start+3]!==KINDS[kind].magic[1]))refuse('form');
 return{places,packages,rest};
}
// The form of a byte file (data) whose packages lie at places [{offset, length, package, kind}], offsets increasing
// and apart: package is the package's bytes (places of equal bytes pass the same array and share it), kind its kind
// (0, a picture, when absent). Byte for byte what tools/petz/bundle_jxl.py form() writes: version 2 only with a kind
// other than 0. For a player's file kept as a form (browser-container-form.js); nothing is checked here.
export function writeNativeApplicationJxl(data,places){
 const index=new Map(),packages=[],kinds=[];let taken=0,packed=0;
 for(const place of places){taken+=place.length;if(index.has(place.package))continue;index.set(place.package,packages.length);packages.push(place.package);kinds.push(place.kind??0);packed+=place.package.length;}
 const version=kinds.some(Boolean)?2:1,rest=HEAD+places.length*12+packages.length*(version===2?5:4),out=new Uint8Array(rest+data.length-taken+packed),v=new DataView(out.buffer);
 out.set(MAGIC);out[4]=version;v.setUint32(8,places.length,true);v.setUint32(12,packages.length,true);
 let row=HEAD,from=0,at=rest;
 for(const place of places){
  v.setUint32(row,place.offset,true);v.setUint32(row+4,place.length,true);v.setUint32(row+8,index.get(place.package),true);row+=12;
  out.set(data.subarray(from,place.offset),at);at+=place.offset-from;from=place.offset+place.length;
 }
 out.set(data.subarray(from),at);at+=data.length-from;
 for(const made of packages){v.setUint32(row,made.length,true);row+=4;}
 if(version===2)out.set(kinds,row);
 for(const made of packages){out.set(made,at);at+=made.length;}
 return out;
}
// At most `slots` packages of this realm wait for the keeper at once: the keeper's slots, which every tab shares, decide
// how many decode, and a queue here keeps the others from all waiting on its first slot.
let running=0,pumping=false;const waiting=[];
const abortReason=signal=>signal.reason??new DOMException('Native application picture rebuild was aborted.','AbortError');
function pump(){
 if(pumping)return;pumping=true;
 queueMicrotask(()=>{pumping=false;while(waiting.length&&running<waiting[0].slots)waiting.shift().go();});
}
function limited(slots,signal,work){return new Promise((resolve,reject)=>{
 let started=false,settled=false;
 const done=(settle,value)=>{
  if(settled)return;settled=true;signal.removeEventListener('abort',cancel);
  if(started)running--;else{const at=waiting.indexOf(entry);if(at>=0)waiting.splice(at,1);}
  settle(value);pump();
 };
 const cancel=()=>done(reject,abortReason(signal));
 const entry={slots,go(){
  if(signal.aborted){cancel();return;}started=true;running++;
  Promise.resolve().then(()=>{if(signal.aborted)throw abortReason(signal);return work();}).then(value=>done(resolve,value),error=>done(reject,error));
 }};
 signal.addEventListener('abort',cancel,{once:true});
 if(signal.aborted){cancel();return;}waiting.push(entry);pump();
});}
// The byte file a form rebuilds (a fresh Uint8Array of size bytes). keeper.unpack(package,{signal})
// answers a picture's bytes, each checked against its recipe's SHA-256. onProgress({done,count}) starts
// at zero and counts distinct packages after their bytes have been checked and copied to every place.
// Cancellation or a failed package aborts sibling jobs and removes this rebuild's queued packages;
// late answers cannot write bytes or progress. The caller verifies the whole file's SHA-256.
export async function rebuildNativeApplicationJxl(form,size,keeper,{signal,onProgress=()=>{}}={}){
 const controller=new AbortController(),cancel=()=>controller.abort(abortReason(signal));
 const check=()=>{if(controller.signal.aborted)throw abortReason(controller.signal);};
 signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
 try{
  check();const {places,packages,rest}=readNativeApplicationJxl(form,size);
  let from=rest,at=0,done=0,out;
  // Snapshot literal spans before calling the progress handler or waiting
  // for a decoder. A file made entirely of pictures needs no output buffer yet.
  function copyLiterals(length){
   if(length){(out??=new Uint8Array(size)).set(form.subarray(from,from+length),at);from+=length;}
  }
  for(const place of places){
   copyLiterals(place.offset-at);at=place.offset+place.length;
   const range=packages[place.package];
   if(range.first===undefined)range.first=place;
   else (range.repeats??=[]).push(place);
  }
  copyLiterals(size-at);onProgress({done,count:packages.length});check();
  const slots=Math.max(1,Math.floor(Number(keeper.slots)||1));
  function writePicture(bytes,place){
   if(!(bytes instanceof Uint8Array)||bytes.length!==place.length)refuse('picture');
   (out??=new Uint8Array(size)).set(bytes,place.offset);
  }
  // The sprites, sounds and animations, here and now; the event loop turns now and then so that a cancellation and
  // the progress get through.
  let pictures=0;
  for(let index=0,since=performance.now();index<packages.length;index++){
   const range=packages[index];if(!range.kind){pictures++;continue;}
   const bytes=KINDS[range.kind].unpack(form.subarray(range.start,range.end),{verify:false});
   writePicture(bytes,range.first);if(range.repeats)for(const place of range.repeats)writePicture(bytes,place);
   onProgress({done:++done,count:packages.length});check();
   if(performance.now()-since>PAUSE){await pause();check();since=performance.now();}
  }
  let next=0;
  async function decodePictures(){
   while(next<packages.length){
    check();
    const index=next++,range=packages[index];if(range.kind)continue;
    await limited(slots,controller.signal,async()=>{
     try{
      const packed=form.subarray(range.start,range.end),options={signal:controller.signal};
      if(places.length===1&&range.first.length===size){
       const {bytes,owned}=await unpackExactApplicationPicture(keeper,packed,options);check();
       if(owned&&bytes instanceof Uint8Array&&bytes.length===size&&bytes.byteOffset===0&&
          bytes.buffer instanceof ArrayBuffer&&bytes.buffer.byteLength===size&&!bytes.buffer.resizable)out=bytes;
       else writePicture(bytes,range.first);
      }else{
       const bytes=await keeper.unpack(packed,options);check();writePicture(bytes,range.first);
       if(range.repeats)for(const place of range.repeats)writePicture(bytes,place);
      }
      onProgress({done:++done,count:packages.length});check();
     }catch(error){controller.abort(error);throw error;}
    });
   }
  }
  await Promise.all(Array.from({length:Math.min(slots,pictures)},decodePictures));
  check();return out;
 }catch(error){controller.abort(error);throw error;}
 finally{signal?.removeEventListener('abort',cancel);}
}
