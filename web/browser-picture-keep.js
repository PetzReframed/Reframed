import {loadBrowserPictureJxl,browserPictureJxlLayout,browserPictureJxlPack,browserPictureJxlUnpack,browserPictureJxlPixels,writeBrowserPictureJxlPackage,readBrowserPictureJxlPackage} from './browser-picture-jxl.js';
// How the player's pictures are kept in this browser (port addition): as JPEG XL packages (browser-picture-jxl.js),
// while the game, every download and every backup get the bitmap's own bytes. The stores (frame pictures, photos,
// uploads, Local Files) keep a picture as its BMP when it is committed and exchange it for its package afterwards;
// this module is the one place that packs and unpacks for them.
// - A kept picture is {bytes} (the BMP) or {jxl, sum, size}: its package, the package's SHA-256 and the BMP's
//   length. The package's recipe names the BMP's SHA-256, which is the picture's content ID in every store.
// - packBrowserPictureNow gives a BMP's package, or null for a picture that stays as it is: one the packer does not
//   take, one whose package would not be smaller (a small palette bitmap), and one that does not come back from its
//   package with its exact bytes.
// - A keeper runs the codec away from the game: in a module worker (browser-picture-keep-worker.js) that is started
//   for a job and ended a few seconds after the last one, so the codec's memory (about 48 MiB to unpack and 111 MiB
//   to pack a 1024 x 768 picture) goes with it. The page and the game's worker each have a keeper; all of them, in
//   every tab, share BROWSER_PICTURE_KEEP_LOCK's slots through Web Locks, one on a phone-class device and two
//   elsewhere (browserPictureKeepSlots), so no more codecs than that run at once. Unpacking waits for a slot;
//   packing in the background takes the last slot only while nobody holds it, and on a one-slot device only for a
//   picture of at most BROWSER_PICTURE_KEEP_SMALL_PIXELS. Where a worker cannot be started, unpacking runs on the
//   calling thread between two turns of the event loop and nothing is packed.
// - unpackNow is the synchronous unpack for a file the game opens before it was unpacked ahead (ready() first); it
//   cannot wait for a slot.
// - pixels decodes a JPEG XL picture that is only shown (browserPictureJxlPixels: an Intro page's image) the same way as
//   an unpack, to {width, height, rgba}.
export const BROWSER_PICTURE_KEEP_LOCK='petz-picture-codec',BROWSER_PICTURE_KEEP_SMALL_PIXELS=1048576,BROWSER_PICTURE_KEEP_QUIET_MS=20000,BROWSER_PICTURE_KEEP_WARM_BYTES=48*1024*1024;
const IDLE_MS=5000,RETRY_MS=1000;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const turn=()=>new Promise(resolve=>setTimeout(resolve,0));
const unavailable=cause=>Object.assign(Error('The picture codec is unavailable.'+(cause?' '+String(cause?.message??cause):'')),{unavailable:true});
// One codec at a time on a phone or a small computer, two elsewhere.
export function browserPictureKeepSlots(navigator){
 const mobile=navigator?.userAgentData?.mobile===true||/Mobi|Android|iPhone|iPad|iPod/.test(String(navigator?.userAgent??'')),cores=Number(navigator?.hardwareConcurrency)||1,memory=Number(navigator?.deviceMemory)||8;
 return mobile||cores<=4||memory<=4?1:2;
}
export function packBrowserPictureNow(bytes){
 try{const parts=browserPictureJxlPack(bytes);if(!parts)return null;const packed=writeBrowserPictureJxlPackage(parts);if(packed.length>=bytes.length)return null;
  const back=browserPictureJxlUnpack(readBrowserPictureJxlPackage(packed));return back.length===bytes.length&&back.every((x,i)=>x===bytes[i])?packed:null;}
 catch(error){if(error?.reason)return null;throw error;}
}
export const unpackBrowserPictureNow=packed=>browserPictureJxlUnpack(readBrowserPictureJxlPackage(packed));
// What a package says of its bitmap without decoding it: {sha256, size, width, height, bits, head (the bytes before
// the first pixel row)}; throws (Error.reason) on a package that is not one.
export function browserPictureKeptInfo(packed){
 const {recipe}=readBrowserPictureJxlPackage(packed),{sha256,size,width,height,bits,head}=recipe??{};
 if(typeof sha256!=='string'||!/^[0-9a-f]{64}$/.test(sha256)||!Number.isSafeInteger(size)||size<1||typeof head!=='string'||head.length%2||!/^[0-9a-f]*$/.test(head))throw Object.assign(Error('Unusable picture (recipe).'),{reason:'recipe'});
 return{sha256,size,width,height,bits,head:Uint8Array.from({length:head.length/2},(_,i)=>parseInt(head.slice(i*2,i*2+2),16))};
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
function localLocks(){
 const held=new Map();
 return{request(name,options,work){const tail=held.get(name);if(options.ifAvailable&&tail)return Promise.resolve(work(null));
  const run=(tail??Promise.resolve()).then(()=>work({name})),settled=run.then(()=>{},()=>{}).then(()=>{if(held.get(name)===settled)held.delete(name);});held.set(name,settled);return run;}};
}
// inline: pack on the calling thread too where there is no worker (the tests, the tools). quiet: how long background
// work (later) waits, so that a starting game is not slowed.
export function createBrowserPictureKeeper({Worker=globalThis.Worker,locks=globalThis.navigator?.locks??null,slots=browserPictureKeepSlots(globalThis.navigator),url=null,inline=false,quiet=BROWSER_PICTURE_KEEP_QUIET_MS}={}){
 const names=Array.from({length:slots===1?1:2},(_,i)=>BROWSER_PICTURE_KEEP_LOCK+'.'+(i+1)),own=locks??localLocks(),idle=[];let workerless=typeof Worker!=='function',closed=false;
 const end=unit=>{clearTimeout(unit.timer);unit.worker.terminate();};
 function run(op,bytes){return new Promise((resolve,reject)=>{
  let unit;try{unit=idle.pop()??{worker:new Worker(url??new URL('./browser-picture-keep-worker.js',import.meta.url),{type:'module'}),used:false,timer:null};}catch(error){workerless=true;reject(unavailable(error));return;}
  clearTimeout(unit.timer);
  const done=(settle,value,keep)=>{unit.worker.onmessage=unit.worker.onerror=unit.worker.onmessageerror=null;if(keep&&!closed){unit.used=true;unit.timer=setTimeout(()=>{idle.splice(idle.indexOf(unit),1);end(unit);},IDLE_MS);unit.timer?.unref?.();idle.push(unit);}else end(unit);settle(value);};
  unit.worker.onmessage=({data})=>data?.error?done(reject,Object.assign(Error(String(data.error.message)),data.error.reason?{reason:data.error.reason}:{}),true):done(resolve,op==='pixels'&&data?.bytes?{width:data.width,height:data.height,rgba:data.bytes}:data?.bytes??null,true);
  // A worker that fails before its first answer could not be started here (its script, module workers): none is tried again.
  unit.worker.onerror=unit.worker.onmessageerror=event=>{event?.preventDefault?.();if(!unit.used)workerless=true;done(reject,unavailable(event?.message),false);};
  const copy=bytes.slice();unit.worker.postMessage({op,bytes:copy},[copy.buffer]);
 });}
 async function job(op,bytes){
  if(!workerless)try{return await run(op,bytes);}catch(error){if(!error.unavailable||!workerless)throw error;}
  if(op==='pack'&&!inline)throw unavailable();
  await loadBrowserPictureJxl({encoder:op==='pack'});await turn();
  try{return op==='pack'?packBrowserPictureNow(bytes):op==='pixels'?browserPictureJxlPixels(bytes):unpackBrowserPictureNow(bytes);}finally{await turn();}
 }
 async function slot(background,work){
  const attempt=async name=>{const held=await own.request(name,{ifAvailable:true},lock=>lock?work().then(value=>({value})):null);return held;};
  if(background){for(;;){if(closed)throw unavailable();const held=await attempt(names.at(-1));if(held)return held.value;await new Promise(resolve=>{const timer=setTimeout(resolve,RETRY_MS);timer?.unref?.();});}}
  for(const name of names){const held=await attempt(name);if(held)return held.value;}
  return own.request(names[0],{},()=>work());
 }
 // A BMP's package; null for a picture that stays as it is for good; undefined when it is not packed here or now.
 async function pack(bytes,{background=false}={}){
  let layout;try{layout=browserPictureJxlLayout(bytes);}catch{return null;}
  if(closed||workerless&&!inline||names.length===1&&layout.width*layout.height>BROWSER_PICTURE_KEEP_SMALL_PIXELS)return undefined;
  try{return await slot(background,()=>job('pack',bytes));}catch{return undefined;}
 }
 const unpack=packed=>slot(false,()=>job('unpack',packed)),pixels=bytes=>slot(false,()=>job('pixels',bytes));
 const later=work=>{const timer=setTimeout(()=>{if(!closed)work();},quiet);timer?.unref?.();};
 function close(){closed=true;for(const unit of idle.splice(0))end(unit);}
 return{pack,unpack,pixels,unpackNow:unpackBrowserPictureNow,ready:()=>loadBrowserPictureJxl(),later,close,slots:names.length};
}
// The exchange of BMPs for packages in one store, one picture after the other in the background. pending() answers
// the tokens of the pictures still kept as BMP; read(token) answers {bytes, ...} for one that is, else null;
// write(token, value, form) puts the kept form (browserPictureKeptForm; null: it does not pack and is marked so) in
// its place in one transaction, only while the store still holds that BMP, so a pass that stops anywhere leaves every
// picture readable. The function it answers converts the given tokens, or every pending one, after whatever it was
// asked before; it never rejects, and a picture that cannot be packed now is left as it is.
export function createBrowserPictureConversion({keeper,pending,read,write,stopped=()=>false}){
 let running=Promise.resolve();
 async function one(token){if(stopped())return;const value=await read(token);if(!value)return;const packed=await keeper.pack(value.bytes,{background:true});if(packed===undefined||stopped())return;await write(token,value,packed?await browserPictureKeptForm(packed):null);}
 return tokens=>running=running.then(async()=>{try{for(const token of tokens??await pending())await one(token);}catch{}});
}
let shared=null;
export const browserPictureKeeper=()=>shared??=createBrowserPictureKeeper();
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
   const from=entry.packed;entry.packed=null;if(ahead)return ahead;
   try{const bytes=keeper.unpackNow(from);check?.(bytes);return bytes;}catch(error){failed(path,error);return null;}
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
