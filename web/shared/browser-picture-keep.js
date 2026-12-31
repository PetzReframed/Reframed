import {BROWSER_PICTURE_PNG_FORMAT,loadBrowserPictureJxl,browserPictureJxlPack,browserPictureJxlUnpack,browserPictureJxlPackTurns,browserPictureJxlUnpackTurns,browserPictureJxlThumbTurns,browserPictureJxlPixels,browserPictureJxlChosen,browserPictureJxlPhotoTurns,writeBrowserPictureJxlPackage,readBrowserPictureJxlPackage,BROWSER_PICTURE_JXL_THUMB} from './browser-picture-jxl.js';
// How the player's pictures are kept in this browser (port addition): only as JPEG XL packages (browser-picture-jxl.js),
// while the game, every download and every backup get the file's own bytes, rebuilt in memory when they are asked for.
// The stores (frame pictures, photos, uploads, Local Files) pack a picture before they write it: its old form (BMP,
// PNG, GIF) lives only in memory until its package is stored. This module is the one place that packs and unpacks.
// - A kept picture is {jxl, sum, size}: its package, the package's SHA-256 and the file's length (with a thumbnail,
//   thumb: browser-picture-jxl.js). The package's recipe names the file's SHA-256, which is the picture's content ID in
//   every store. A record from before (a browser that stored pictures before this form) is {bytes}, read as before and
//   packed after a start (createBrowserPictureConversion).
// - packBrowserPictureTurns gives a file's package, made and then rebuilt and compared byte for byte, or {reason} for a
//   file the packer cannot describe exactly (a bitmap with run-length coding, a PNG another program wrote: Error.reason
//   of browser-picture-jxl.js, or 'rebuild'). Whatever its size, the package is kept: it replaces the file, never sits
//   beside it.
// - A keeper runs the codec away from the game: in a module worker (browser-picture-keep-worker.js) that is started
//   for a job and ended a few seconds after the last one, so the codec's memory goes with it (a picture over 1 MP is
//   packed band by band with one encoder and one decoder for the job, so its memory does not grow with the picture's
//   size: browser-picture-jxl.js). The page and
//   the game's worker each have a keeper; all of them, in every tab, share BROWSER_PICTURE_KEEP_LOCK's slots through
//   Web Locks, one on a phone-class device and BROWSER_PICTURE_KEEP_SLOTS elsewhere (browserPictureKeepSlots), so no
//   more codecs than that run at once. Packing and unpacking for a reader wait for a slot; work in the background
//   (packing what a start finds in an old form, a thumbnail for a package without one) takes the last slot only while
//   nobody holds it. Where a worker cannot be started, every job runs on the calling thread, the event loop turning
//   between codestreams.
// - A worker that cannot be used is never waited for. A worker says {ready: true} once its modules have
//   run. Before any worker has started on the visit, one that cannot be made, fails to load or says nothing at all
//   within BROWSER_PICTURE_KEEP_START_MS (plus a short grace for a busy thread) ends the use of workers for the visit,
//   as does a codec start failure ({error: {start: true}}), running that job and every later one on the calling thread
//   (yielding via MessageChannel) with one console warning. Once a worker has started, a later worker that stalls or
//   dies has its job run once more on the calling thread while workers stay in use. A worker that started and is only
//   slow keeps the job's own deadline (timeout), as before.
// - Web Locks that the browser refuses (a SecurityError where site data is blocked) are replaced, for the visit, by
//   locks of this realm alone: the codec count is then no longer shared with other tabs, which costs memory at worst.
// - unpackNow is the synchronous unpack for a file the game opens before it was unpacked ahead (ready() first); it
//   cannot wait for a slot.
// - pixels decodes a JPEG XL picture that is only shown (browserPictureJxlPixels: an Intro page's image, a thumbnail)
//   the same way as an unpack, to {width, height, rgba}. chosen does so for a JPEG XL file a player chose from the
//   computer (browserPictureJxlChosen: Select a Picture, Postcards' Browse For Picture, the Picture Gallery's Add
//   pictures...), and rejects with the reader's Error.reason for a file it does not take.
// - photo makes a JPEG XL photo's file (browserPictureJxlPhotoTurns: a photo taken in the JPEG XL format is kept as
//   its own .jxl file, not as a package), with its thumbnail and whether it has transparent pixels.
// - Sounds (browser-sound-flac.js) go through the same keeper, told by their content: pack takes a RIFF/WAVE file and
//   answers its sound package (PZSF) only where that is smaller than the file and rebuilds it byte for byte, else
//   {reason: 'sound' (not PCM the packer takes), 'larger' or 'rebuild'}: such a sound stays as its bytes, which is no
//   failure. unpack and unpackNow rebuild a sound package's WAV, checked against its recipe's SHA-256. A kept sound has
//   the kept form of a picture ({jxl, sum, size}: jxl is the package, whatever its mark). No picture codec is loaded
//   for a sound.
import {packBrowserSound,unpackBrowserSound,readBrowserSoundFlacPackage} from './browser-sound-flac.js';
import {browserPictureKeepSlots} from './browser-picture-codec-slots.js';
export {BROWSER_PICTURE_KEEP_SLOTS,browserPictureKeepSlots} from './browser-picture-codec-slots.js';
export const BROWSER_PICTURE_KEEP_LOCK='petz-picture-codec',BROWSER_PICTURE_KEEP_QUIET_MS=20000,BROWSER_PICTURE_KEEP_WARM_BYTES=48*1024*1024;
const IDLE_MS=5000,RETRY_MS=1000,START_GRACE_MS=500;
export const BROWSER_PICTURE_KEEP_START_MS=8000;
const exactUnpack=Symbol('exact application picture'),applicationKeepers=new WeakMap();
// Only the normal codec worker can supply a fresh, exclusively transferred reply.
// Replacement methods and other keepers keep their usual borrowed-result contract.
export function unpackExactApplicationPicture(keeper,packed,options){
 const unpack=keeper.unpack,privateKeeper=applicationKeepers.get(keeper);
 if(privateKeeper&&unpack===privateKeeper.unpack)return privateKeeper.exact(packed,options);
 return Promise.resolve(unpack.call(keeper,packed,options)).then(bytes=>({bytes,owned:false}));
}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const turn=typeof MessageChannel==='function'
 ?()=>new Promise(resolve=>{const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();resolve();};port2.postMessage(null);port2.close();})
 :()=>new Promise(resolve=>setTimeout(resolve,0));
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const unavailable=cause=>Object.assign(Error('The picture codec is unavailable.'+(cause?' '+String(cause?.message??cause):'')),{unavailable:true});
const marks=(bytes,at,text)=>bytes instanceof Uint8Array&&bytes.length>=at+text.length&&[...text].every((c,i)=>bytes[at+i]===c.charCodeAt(0));
// A RIFF/WAVE file; a sound package.
export const browserSoundFile=bytes=>marks(bytes,0,'RIFF')&&marks(bytes,8,'WAVE'),browserSoundKept=bytes=>marks(bytes,0,'PZSF');
// A sound file's package, {packed, thumb: null}, kept only where it is smaller and rebuilds the file; else {reason}.
export function packBrowserSoundNow(bytes){
 const packed=packBrowserSound(bytes);if(!packed)return{reason:'sound'};if(packed.length>=bytes.length)return{reason:'larger'};
 let back;try{back=unpackBrowserSound(packed);}catch(error){if(error?.reason)return{reason:'rebuild'};throw error;}
 if(back.length!==bytes.length)return{reason:'rebuild'};for(let i=0;i<back.length;i++)if(back[i]!==bytes[i])return{reason:'rebuild'};
 return{packed,thumb:null};
}
export function packBrowserPictureNow(bytes){
 try{const parts=browserPictureJxlPack(bytes);if(!parts)return null;const packed=writeBrowserPictureJxlPackage(parts);return same(browserPictureJxlUnpack(readBrowserPictureJxlPackage(packed)),bytes)?packed:null;}
 catch(error){if(error?.reason)return null;throw error;}
}
export async function packBrowserPictureTurns(bytes,{thumb=0}={}){
 if(browserSoundFile(bytes))return packBrowserSoundNow(bytes);
 const made=await browserPictureJxlPackTurns(bytes,{thumb});if(made.reason)return{reason:made.reason};
 const packed=writeBrowserPictureJxlPackage(made);let back;try{back=await browserPictureJxlUnpackTurns(readBrowserPictureJxlPackage(packed));}catch(error){if(error?.reason)return{reason:'rebuild'};throw error;}
 return same(back,bytes)?{packed,thumb:made.thumb??null}:{reason:'rebuild'};
}
export const unpackBrowserPictureNow=packed=>browserSoundKept(packed)?unpackBrowserSound(packed):browserPictureJxlUnpack(readBrowserPictureJxlPackage(packed));
export const unpackBrowserPictureTurns=async packed=>browserSoundKept(packed)?unpackBrowserSound(packed):browserPictureJxlUnpackTurns(readBrowserPictureJxlPackage(packed));
// A package's thumbnail, made from its picture (a package stored before thumbnails were).
export const thumbBrowserPictureTurns=(packed,side=BROWSER_PICTURE_JXL_THUMB)=>browserPictureJxlThumbTurns(readBrowserPictureJxlPackage(packed),side);
// What a package says of its bitmap without decoding it: {sha256, size, width, height, bits, head (the bytes before
// the first pixel row), alpha (whether the picture has an alpha channel: a Transparent photo's PNG, a 32-bit bitmap
// whose fourth byte varies)}; throws (Error.reason) on a package that is not one. Of a sound package: {sha256, size,
// head (the bytes before the first sample)}.
export function browserPictureKeptInfo(packed){
 const {recipe}=browserSoundKept(packed)?readBrowserSoundFlacPackage(packed):readBrowserPictureJxlPackage(packed),{sha256,size,width,height,bits,head}=recipe??{};
 if(typeof sha256!=='string'||!/^[0-9a-f]{64}$/.test(sha256)||!Number.isSafeInteger(size)||size<1||typeof head!=='string'||head.length%2||!/^[0-9a-f]*$/.test(head))throw Object.assign(Error('Unusable picture (recipe).'),{reason:'recipe'});
 const bytes=Uint8Array.from({length:head.length/2},(_,i)=>parseInt(head.slice(i*2,i*2+2),16));
 return{sha256,size,width,height,bits,head:bytes,alpha:recipe.alpha===true||recipe.format===BROWSER_PICTURE_PNG_FORMAT&&bytes[25]===6};
}
// The kept forms. browserPictureKeptForm: a package as it is stored. browserPictureKeptCheck: whether a kept picture
// is, at rest and without decoding, the picture of that content ID. browserPictureKeptBytes: its BMP (a damaged
// package throws).
const kept=value=>value!==null&&typeof value==='object'&&(value.bytes instanceof Uint8Array)!==(value.jxl instanceof Uint8Array);
export const browserPictureKeptSize=value=>kept(value)?value.jxl?value.size:value.bytes.length:null;
export const browserPictureKeptForm=async packed=>({jxl:packed,sum:await digest(packed),size:browserPictureKeptInfo(packed).size});
export async function browserPictureKeptCheck(value,id){
 if(!kept(value))return false;if(value.bytes)return await digest(value.bytes)===id;
 try{const info=browserPictureKeptInfo(value.jxl);return info.sha256===id&&info.size===value.size&&await digest(value.jxl)===value.sum;}catch{return false;}
}
export async function browserPictureKeptBytes(value,id,keeper=browserPictureKeeper()){
 if(!await browserPictureKeptCheck(value,id))throw Object.assign(Error('Unusable picture (checksum).'),{reason:'checksum'});
 return value.bytes??keeper.unpack(value.jxl);
}
const pictureAbort=signal=>signal.reason??new DOMException('Picture work was aborted.','AbortError');
function pictureWait(work,signal){
 if(signal.aborted)return Promise.reject(pictureAbort(signal));
 return new Promise((resolve,reject)=>{
  const stop=()=>{signal.removeEventListener('abort',stop);reject(pictureAbort(signal));};signal.addEventListener('abort',stop,{once:true});
  Promise.resolve().then(()=>{if(signal.aborted)throw pictureAbort(signal);return work();}).then(value=>{signal.removeEventListener('abort',stop);resolve(value);},error=>{signal.removeEventListener('abort',stop);reject(error);});
 });
}
function localLocks(){
 const held=new Map();
 return{request(name,options,work){if(options.signal?.aborted)return Promise.reject(pictureAbort(options.signal));const tail=held.get(name);if(options.ifAvailable&&tail)return Promise.resolve(work(null));
  const run=(tail??Promise.resolve()).then(()=>{if(options.signal?.aborted)throw pictureAbort(options.signal);return work({name});}),settled=run.then(()=>{},()=>{}).then(()=>{if(held.get(name)===settled)held.delete(name);});held.set(name,settled);
  return options.signal?pictureWait(()=>run,options.signal):run;}};
}
// quiet: how long background work (later) waits, so that a starting game is not slowed.
// timeout: foreground lock + codec deadline in milliseconds. unpack(bytes, {signal}) also accepts caller cancellation.
// start: how long a new worker may stay silent before it is given up (BROWSER_PICTURE_KEEP_START_MS).
export function createBrowserPictureKeeper({Worker=globalThis.Worker,locks=globalThis.navigator?.locks??null,slots=browserPictureKeepSlots(globalThis.navigator),url=null,quiet=BROWSER_PICTURE_KEEP_QUIET_MS,clock=globalThis,timeout=120000,start=BROWSER_PICTURE_KEEP_START_MS}={}){
 const names=Array.from({length:Math.max(1,slots|0)},(_,i)=>BROWSER_PICTURE_KEEP_LOCK+'.'+(i+1)),local=localLocks(),idle=[],active=new Set(),pending=new Set();let workerless=typeof Worker!=='function',proven=false,closed=false,granted=typeof locks?.request==='function'?locks:null;
 // The browser's locks while it grants them. A request it refuses before the work began (site data blocked: Firefox
 // rejects with SecurityError) is asked of this realm's own locks, and so is every later one: only this tab's codecs
 // are then counted, since the browser gave no lock to share with the others.
 const own={request(name,options,work){
  if(!granted)return local.request(name,options,work);
  let entered=false,asked;try{asked=Promise.resolve(granted.request(name,options,lock=>{entered=true;return work(lock);}));}catch(error){asked=Promise.reject(error);}
  return asked.catch(error=>{
   if(entered||!['SecurityError','NotAllowedError','InvalidStateError','NotSupportedError'].includes(error?.name))throw error;
   if(granted){granted=null;globalThis.console?.warn('Web Locks are refused by this browser ('+error.name+': '+error.message+'); the picture codec is limited within this tab only.');}
   return local.request(name,options,work);
  });
 }};
 const end=unit=>{clock.clearTimeout(unit.timer);unit.worker.terminate();};
 // No worker is started again on this visit; said once, with the reason.
 const giveUp=reason=>{if(workerless)return;workerless=true;globalThis.console?.warn('The picture codec worker is not used on this visit ('+reason+'); pictures are decoded on the calling thread.');};
 const answer=(op,data)=>op==='pixels'||op==='chosen'?(data?.bytes?{width:data.width,height:data.height,rgba:data.bytes}:null):op==='pack'?(data?.bytes?{packed:data.bytes,thumb:data.thumb??null}:{reason:data?.reason??'corrupt'}):op==='photo'?(data?.bytes?{file:data.bytes,thumb:data.thumb??null,alpha:data.alpha===true}:{reason:data?.reason??'corrupt'}):data?.bytes??null;
 function run(op,bytes,side,signal,maxPixels=0){return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(pictureAbort(signal));return;}
  let unit;try{unit=idle.pop()??{worker:new Worker(url??new URL('./browser-picture-keep-worker.js',import.meta.url),{type:'module'}),used:false,started:false,timer:null};}catch(error){giveUp('it could not be created: '+String(error?.message??error));reject(unavailable(error));return;}
  // Root active workers in the keeper, not only in their own event-handler closure cycle.
  active.add(unit);clock.clearTimeout(unit.timer);let settled=false,waking=null;
  const stop=()=>done(reject,pictureAbort(signal),false);
  const done=(settle,value,keep)=>{if(settled)return;settled=true;clock.clearTimeout(waking);active.delete(unit);unit.cancel=null;signal.removeEventListener('abort',stop);unit.worker.onmessage=unit.worker.onerror=unit.worker.onmessageerror=null;if(keep&&!closed){unit.used=true;unit.timer=clock.setTimeout(()=>{idle.splice(idle.indexOf(unit),1);end(unit);},IDLE_MS);unit.timer?.unref?.();idle.push(unit);}else end(unit);settle(value);};
  unit.cancel=()=>done(reject,new DOMException('The picture keeper is closed.','AbortError'),false);
  // A new worker that says nothing (not even that it started) is not waited for until the job's deadline. The grace
  // lets a message that was already waiting behind a busy thread arrive before the worker is given up.
  if(!unit.started){
   const silent=()=>{
    if(!proven)giveUp('it did not start within '+start/1000+' seconds');
    else globalThis.console?.warn('A picture codec worker did not start within '+start/1000+' seconds; its job runs again on the calling thread.');
    done(reject,unavailable('Its worker did not start.'),false);
   };
   waking=clock.setTimeout(()=>{waking=clock.setTimeout(silent,START_GRACE_MS);waking?.unref?.();},start);waking?.unref?.();
  }
  unit.worker.onmessage=({data})=>{
   if(!unit.started){unit.started=true;clock.clearTimeout(waking);waking=null;}
   if(data?.error?.start===true){giveUp('its codec did not start: '+String(data.error.message));done(reject,unavailable(data.error.message),false);return;}
   proven=true;
   if(data?.ready===true)return;
   if(data?.error)done(reject,Object.assign(Error(String(data.error.message)),data.error.reason?{reason:data.error.reason}:{}),true);
   else done(resolve,op===exactUnpack?{bytes:data?.bytes,owned:true}:answer(op,data),true);
  };
  // A worker that fails before any worker has started here could not be started (its script, module workers): none is
  // tried again. Once workers have proven usable, a stalled or failed worker has its job run once on the calling thread.
  unit.worker.onerror=unit.worker.onmessageerror=event=>{
   if(settled)return;event?.preventDefault?.();
   const said=String(event?.message??'no message from the browser');
   if(!unit.used&&!proven)giveUp('it failed to load or run: '+said);
   else globalThis.console?.warn('A picture codec worker stopped ('+said+'); its job runs again on the calling thread.');
   done(reject,unavailable(event?.message),false);
  };
  signal.addEventListener('abort',stop,{once:true});
  try{const copy=bytes.slice();unit.worker.postMessage({op:op===exactUnpack?'unpack':op,bytes:copy,side,...(maxPixels?{maxPixels}:{})},[copy.buffer]);}catch(error){done(reject,error,false);}
 });}
 async function job(op,bytes,side=0,signal,maxPixels=0){
  if(signal.aborted)throw pictureAbort(signal);
  if(!workerless)try{return await run(op,bytes,side,signal,maxPixels);}catch(error){if(!error.unavailable)throw error;}
  if(signal.aborted)throw pictureAbort(signal);
  if(!browserSoundFile(bytes)&&!browserSoundKept(bytes))await loadBrowserPictureJxl({encoder:op==='pack'||op==='thumb'||op==='photo'});await turn();
  if(signal.aborted)throw pictureAbort(signal);
  try{
   if(op==='pack'){const made=await packBrowserPictureTurns(bytes,{thumb:side});return answer(op,made.packed?{bytes:made.packed,thumb:made.thumb}:made);}
   if(op==='photo'){const made=await browserPictureJxlPhotoTurns(bytes,{thumb:side,...(maxPixels?{maxPixels}:{})}).catch(error=>{if(error?.reason)return{reason:error.reason};throw error;});return answer(op,made.jxl?{bytes:made.jxl,thumb:made.thumb,alpha:made.alpha}:made);}
   if(op===exactUnpack)return {bytes:await unpackBrowserPictureTurns(bytes),owned:false};
   return op==='pixels'?browserPictureJxlPixels(bytes):op==='chosen'?browserPictureJxlChosen(bytes):op==='thumb'?await thumbBrowserPictureTurns(bytes,side):await unpackBrowserPictureTurns(bytes);
  }finally{await turn();}
 }
 async function slot(background,work,signal){
  const guarded=()=>pictureWait(work,signal);
  const attempt=async name=>{if(signal.aborted)throw pictureAbort(signal);return own.request(name,{ifAvailable:true},lock=>lock?guarded().then(value=>({value})):null);};
  if(background){for(;;){if(signal.aborted)throw pictureAbort(signal);const held=await attempt(names.at(-1));if(held)return held.value;await pictureWait(()=>new Promise(resolve=>{const timer=clock.setTimeout(resolve,RETRY_MS);timer?.unref?.();}),signal);}}
  for(const name of names){const held=await attempt(name);if(held)return held.value;}
  return own.request(names[0],{signal},guarded);
 }
 // Bound the complete foreground wait, including an occupied origin lock. Cancellation ends a worker rather than
 // retrying a timed-out codec on the game thread; inline codecs can stop only between their asynchronous turns.
 async function perform(op,bytes,side=0,background=false,signal,maxPixels=0){
  if(closed)throw new DOMException('The picture keeper is closed.','AbortError');
  const controller=new AbortController(),stop=()=>controller.abort(pictureAbort(signal));let timer;
  pending.add(controller);if(signal?.aborted)stop();else signal?.addEventListener('abort',stop,{once:true});
  if(!background)timer=clock.setTimeout(()=>controller.abort(new DOMException('Picture work timed out after '+timeout/1000+' seconds.','TimeoutError')),timeout);
  try{return await pictureWait(()=>slot(background,()=>job(op,bytes,side,controller.signal,maxPixels),controller.signal),controller.signal);}
  finally{clock.clearTimeout(timer);signal?.removeEventListener('abort',stop);pending.delete(controller);}
 }
 // A file's package, {packed, thumb} (thumb: a thumbnail of at most that side, else null); {reason} for a file the
 // packer cannot describe exactly; undefined when it cannot be packed now (the keeper closed, the codec did not load).
 async function pack(bytes,{background=false,thumb=0}={}){
  if(closed)return undefined;
  try{return await perform('pack',bytes,thumb,background);}catch{return undefined;}
 }
 // A package's thumbnail (side; in the background unless asked otherwise), or undefined.
 async function thumb(packed,{background=true,side=BROWSER_PICTURE_JXL_THUMB}={}){
  if(closed)return undefined;
  try{return await perform('thumb',packed,side,background)??undefined;}catch{return undefined;}
 }
 // A JPEG XL photo's file made from the photo writer's PNG, or a .jxl photo file looked at: {file, thumb, alpha}, {reason}
 // for one it cannot make or read, undefined when the codec cannot run now (browserPictureJxlPhotoTurns).
 async function photo(bytes,{background=false,thumb=0,maxPixels=0}={}){
  if(closed)return undefined;
  try{return await perform('photo',bytes,thumb,background,undefined,maxPixels);}catch{return undefined;}
 }
 const unpack=(packed,{signal}={})=>perform('unpack',packed,0,false,signal),pixels=bytes=>perform('pixels',bytes),chosen=bytes=>perform('chosen',bytes);
 const later=work=>{const timer=setTimeout(()=>{if(!closed)work();},quiet);timer?.unref?.();};
 function close(){closed=true;for(const controller of pending)controller.abort(new DOMException('The picture keeper is closed.','AbortError'));for(const unit of active)unit.cancel();for(const unit of idle.splice(0))end(unit);}
 const keeper={pack,thumb,photo,unpack,pixels,chosen,unpackNow:unpackBrowserPictureNow,ready:()=>loadBrowserPictureJxl(),later,close,slots:names.length};
 if(typeof Worker==='function'&&Worker===globalThis.Worker&&url===null&&locks===(globalThis.navigator?.locks??null))
  applicationKeepers.set(keeper,{unpack,exact:(packed,{signal})=>perform(exactUnpack,packed,0,false,signal)});
 return keeper;
}
// The pictures a start finds in an old form, packed one after the other in the background. pending() answers the tokens
// of the pictures to work on; read(token) answers {id, bytes} for one kept as its old form (BMP, PNG, GIF), {id, jxl} for
// a package without its thumbnail (when thumb(token), the side, asks for one), else null; write(token, value, form) puts
// the kept form (browserPictureKeptForm, with thumb when asked; {thumb} alone for a package) in its place in one
// transaction, only while the store still holds what was read, so a pass that stops anywhere leaves every picture
// readable: the old bytes go only once their package has been rebuilt and compared byte for byte. The function it
// answers works on the given tokens, or every pending one, after whatever it was asked before; it never rejects. A
// picture the packer cannot describe exactly stays as it is and is reported through refused(token, reason); one that
// cannot be packed now (no codec) is left for the next start. A sound whose package is not kept (not PCM, not smaller)
// stays as its bytes, which is no failure: plain(token, value) lets the store mark it, so that it is not tried again.
export function createBrowserPictureConversion({keeper,pending,read,write,stopped=()=>false,thumb=0,plain=()=>{},refused=(token,reason)=>console.warn('A stored picture cannot be kept as JPEG XL and stays as it is: '+token+' ('+reason+').')}){
 let running=Promise.resolve();
 async function one(token){
  if(stopped())return;const value=await read(token);if(!value)return;
  const side=typeof thumb==='function'?thumb(token):thumb;
  if(value.bytes){const made=await keeper.pack(value.bytes,{background:true,thumb:side});if(made===undefined||stopped())return;if(made.reason){if(browserSoundFile(value.bytes))await plain(token,value);else refused(token,made.reason);return;}await write(token,value,{...await browserPictureKeptForm(made.packed),...(made.thumb?{thumb:made.thumb}:{})});}
  else if(value.jxl&&side){const small=await keeper.thumb(value.jxl,{side});if(!small||stopped())return;await write(token,value,{thumb:small});}
 }
 return tokens=>running=running.then(async()=>{try{for(const token of tokens??await pending())await one(token);}catch{}});
}
let shared=null;
export const browserPictureKeeper=()=>shared??=createBrowserPictureKeeper();
// Pack missing backup files outside IndexedDB. Recheck every unprepared name
// inside the same transaction that will publish the files. Another tab can
// remove or replace a previously stored picture while the codec is running.
// beforeCommit runs synchronously inside the final write transaction so a refused settings write
// can abort the picture changes too. It never runs on a preparation pass.
export async function restoreBrowserPictureFiles(entries,transaction,record,prepare,beforeCommit){
 const prepared=new Map();
 for(;;){
  const missing=[];
  const result=await transaction('readwrite',(store,done,observe)=>{
   const index=store.index('key'),skipped=[];
   let probe=0,write=0,imported=0,duplicates=0,kept=0;
   function checkNames(){
    while(probe<entries.length&&prepared.has(entries[probe].key))probe++;
    if(probe===entries.length){
     if(missing.length)done();else merge();
     return;
    }
    const entry=entries[probe++];
    observe(index.getKey(entry.key),ordinal=>{
     if(ordinal===undefined)missing.push(entry);
     checkNames();
    });
   }
   function merge(){
    if(write===entries.length){
     const result={imported,duplicates,kept,total:entries.length,...(skipped.length?{skipped}:{})};
     beforeCommit?.(result);
     done(result);
     return;
    }
    const entry=entries[write++];
    observe(index.get(entry.key),previous=>{
     if(previous!==undefined){
      if(record(previous).id===entry.id)duplicates++;else kept++;
     }else{
      const row=prepared.get(entry.key);
      if(row){store.put(row);imported++;}else skipped.push(entry.name);
     }
     merge();
    });
   }
   checkNames();
  });
  if(!missing.length)return result;
  for(const entry of missing)prepared.set(entry.key,await prepare(entry));
 }
}

// Packed pictures as files of the game's filesystem (browser-runtime-filesystem.js mountFile's load): listed with the
// bitmap's size, rebuilt when the game first opens them. file() answers the record to mount; warm() then rebuilds
// them ahead in the keeper's worker, in the order they were given, while no more than budget bytes of rebuilt
// pictures wait unopened, so that the game's open finds its bytes ready instead of unpacking on its own thread. A
// package that does not unpack opens as a missing file and is reported once through failed(path, error).
export function createBrowserPictureFiles({keeper=browserPictureKeeper(),budget=BROWSER_PICTURE_KEEP_WARM_BYTES,failed=(path,error)=>console.error('A stored picture could not be opened: '+path,error)}={}){
 const waiting=[],ready=new Map();let held=0;
 function file({path,size,stat=null,packed,check=null}){
  const entry={path,size,packed};waiting.push(entry);
  return{path,size,...(stat?{stat}:{}),load(){
   const ahead=ready.get(entry);if(ahead){ready.delete(entry);held-=size;}
   const from=entry.packed;entry.packed=null;
   try{const bytes=ahead??keeper.unpackNow(from);check?.(bytes);return bytes;}catch(error){failed(path,error);return null;}
  }};
 }
 async function warm(){
  for(const entry of waiting.splice(0)){
   if(!entry.packed||held+entry.size>budget)continue;
   let bytes;try{bytes=await keeper.unpack(entry.packed);}catch{continue;} //the game's own open reports it
   if(entry.packed&&bytes.length===entry.size){ready.set(entry,bytes);held+=entry.size;}
  }
 }
 return{file,warm};
}
