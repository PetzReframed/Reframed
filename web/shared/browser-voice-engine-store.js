// Voice Commands Engine (port addition): the speech engine's files as this browser keeps them. Voice Commands (off
// until the player turns it on) needs the Vosk engine and model and the pronouncing dictionary, about 76 MB that
// are not part of the game's own files. The recognizer worker (browser-voice-recognizer-worker.js) downloads them
// once from the server's /voice/ folder into the Cache Storage cache below and loads the engine from there, so a
// later session downloads nothing. The server names each file with its size and SHA-256 (/api/voice-engine, from
// server/petz/voice_engine_files.py): a file is written to the cache only after both matched, marked with that SHA-256,
// and a marked entry of that size is used without hashing it again (the bundle loader's rule,
// native-application-loader.js). A file that does not match is refused and nothing of it is kept.
// File > Local Files shows what is kept and deletes it (browser-local-files-panel.js); Reset > everything removes
// it (browser-game-reset.js); a backup never contains it.
// Cache Storage, as for the game's own files: a worker reads an entry straight into memory, one call removes the
// whole cache, and the player's own data stays alone in IndexedDB.
export const BROWSER_VOICE_ENGINE_CACHE='petz-voice-engine-v1';
const VERIFIED='X-Petz-Verified-Sha256',SIZE='X-Petz-Size',BASE='/voice/',COMPLETE='.complete',MiB=1024*1024;
// Stable codes; the Voice Commands panel has a sentence for each (voice.error.<code>). unavailable: this browser
// gives the page no storage. storage: the browser refused to store a file (full, or not allowed). download: the
// server did not send a file. mismatch: a file is not the one the server's list names.
export class BrowserVoiceEngineError extends Error{constructor(code,detail=''){super('Voice engine: '+code+(detail?' ('+detail+')':''));this.name='BrowserVoiceEngineError';this.code=code;this.detail=String(detail);}}
// A row of the server's list: a plain path below /voice/, its size and its SHA-256.
const validRow=row=>typeof row?.path==='string'&&row.path.length<=200&&/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/.test(row.path)&&Number.isSafeInteger(row.size)&&row.size>0&&row.size<=256*MiB&&typeof row.sha256==='string'&&/^[a-f0-9]{64}$/.test(row.sha256);
export function createBrowserVoiceEngineStore({cacheStorage=(()=>{try{return globalThis.caches??null;}catch{return null;}})(),fetchImpl=(...args)=>globalThis.fetch(...args),cryptoImpl=globalThis.crypto,origin=globalThis.location?.origin??'http://localhost'}={}){
 const url=path=>origin+BASE+path,whole=url(COMPLETE);
 const digest=async bytes=>Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 async function open(){if(!cacheStorage)throw new BrowserVoiceEngineError('unavailable');try{return await cacheStorage.open(BROWSER_VOICE_ENGINE_CACHE);}catch(reason){throw new BrowserVoiceEngineError('unavailable',reason?.name??'');}}
 const marked=async(cache,row)=>{const response=await cache.match(url(row.path));return response&&response.headers.get(VERIFIED)===row.sha256&&response.headers.get(SIZE)===String(row.size)?response:null;};
 // What is kept: {files, bytes, complete}; complete once a download finished and nothing was begun since. It never
 // throws and never creates the cache: no storage, or none yet, reads as nothing kept.
 async function usage(){
  const none={files:0,bytes:0,complete:false};
  try{
   if(!cacheStorage||!await cacheStorage.has(BROWSER_VOICE_ENGINE_CACHE))return none;
   const cache=await cacheStorage.open(BROWSER_VOICE_ENGINE_CACHE);let files=0,bytes=0,complete=false;
   for(const request of await cache.keys()){
    if(request.url===whole){complete=true;continue;}
    const size=Number((await cache.match(request))?.headers.get(SIZE));if(Number.isSafeInteger(size)&&size>0){files++;bytes+=size;}
   }
   return{files,bytes,complete:complete&&files>0};
  }catch{return none;}
 }
 // One listed file from the server, as its checked bytes. The body arrives decoded whatever representation the
 // server sent, so at most the listed size is read.
 async function download(row,report){
  let response;try{response=await fetchImpl(url(row.path),{cache:'no-store'});}catch{throw new BrowserVoiceEngineError('download',row.path);}
  if(!response.ok)throw new BrowserVoiceEngineError('download',row.path+': HTTP '+response.status);
  const bytes=new Uint8Array(row.size);let at=0;
  try{
   const reader=response.body.getReader();
   for(;;){const {done,value}=await reader.read();if(done)break;if(at+value.length>row.size){void reader.cancel().catch(()=>{});throw new BrowserVoiceEngineError('mismatch',row.path);}bytes.set(value,at);at+=value.length;report(at);}
  }catch(reason){throw reason instanceof BrowserVoiceEngineError?reason:new BrowserVoiceEngineError('download',row.path);}
  if(at!==row.size||await digest(bytes)!==row.sha256)throw new BrowserVoiceEngineError('mismatch',row.path);
  return bytes;
 }
 // Makes every listed file kept: what is already kept as that file is left alone, the rest is downloaded one at a
 // time, checked and stored. onProgress({loaded,total,downloading}) counts the list's bytes; downloading is false
 // while nothing had to be fetched. A failure leaves the files finished before it kept, so a second try goes on
 // from there. Files of another list (the other engine's) are left alone.
 async function ensure(files,{onProgress=()=>{}}={}){
  if(!Array.isArray(files)||!files.length||files.length>256||!files.every(validRow)||new Set(files.map(row=>row.path)).size!==files.length)throw new BrowserVoiceEngineError('download','list');
  const cache=await open(),total=files.reduce((sum,row)=>sum+row.size,0);let loaded=0,fetched=0;
  const stored=async(key,response)=>{try{await cache.put(key,response);}catch(reason){throw new BrowserVoiceEngineError('storage',reason?.name??'');}};
  for(const row of files){
   if(!await marked(cache,row)){
    if(!fetched++)await cache.delete(whole);
    const bytes=await download(row,at=>onProgress({loaded:loaded+at,total,downloading:true}));
    await stored(url(row.path),new Response(bytes,{headers:{'Content-Type':'application/octet-stream',[SIZE]:String(row.size),[VERIFIED]:row.sha256}}));
   }
   loaded+=row.size;onProgress({loaded,total,downloading:fetched>0});
  }
  if(fetched||!await cache.match(whole))await stored(whole,new Response('',{headers:{'Content-Type':'text/plain'}}));
  return{downloaded:fetched,files:files.length,bytes:total};
 }
 // The kept bytes of a listed file (an ArrayBuffer), or null when it is not kept as that file.
 async function read(row){
  if(!validRow(row))return null;const cache=await open(),response=await marked(cache,row);if(!response)return null;
  const bytes=await response.arrayBuffer();if(bytes.byteLength===row.size)return bytes;
  await cache.delete(url(row.path));await cache.delete(whole);return null;
 }
 // Removes everything kept and answers what that was (usage()).
 async function remove(){const kept=await usage();if(cacheStorage)await cacheStorage.delete(BROWSER_VOICE_ENGINE_CACHE);return kept;}
 return Object.freeze({usage,ensure,read,remove});
}
