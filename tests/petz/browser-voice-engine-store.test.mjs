import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {createBrowserVoiceEngineStore,BrowserVoiceEngineError,BROWSER_VOICE_ENGINE_CACHE} from '../../web/shared/browser-voice-engine-store.js';
// The Voice Commands Engine store with a stand-in Cache Storage and server: nothing here needs the real 76 MB files.
const ORIGIN='https://game.test',sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const body=(name,length)=>Uint8Array.from({length},(_,i)=>(name.length*31+i*7)&255);
const FILES={'vosk/engine/vosk-engine.mjs':body('engine',5000),'vosk/model/m/am/final.mdl':body('mdl',70000),'vosk/model/m/README':body('readme',40),'dictionary/cmudict-sounds.txt.gz':body('dictionary',900)};
const rows=(names=Object.keys(FILES))=>names.map(path=>({path,size:FILES[path].length,sha256:sha(FILES[path])}));
// Cache Storage as the store uses it: open, has, delete; a cache's match, put, delete and keys. full: put fails.
function fakeCaches({full=false}={}){
 const caches=new Map(),log=[];
 const address=key=>typeof key==='string'?key:key.url; //a URL or a Request, as a real cache takes
 const cache=name=>{const entries=caches.get(name);return{
  async match(key){const e=entries.get(address(key));return e?new Response(e.bytes.slice(),{headers:e.headers}):undefined;},
  async put(key,response){log.push(['put',address(key)]);if(full)throw new DOMException('Quota exceeded.','QuotaExceededError');entries.set(address(key),{bytes:new Uint8Array(await response.arrayBuffer()),headers:[...response.headers]});},
  async delete(key){return entries.delete(address(key));},
  async keys(){return[...entries.keys()].map(url=>({url}));}};};
 return{log,caches,async open(name){log.push(['open',name]);if(!caches.has(name))caches.set(name,new Map());return cache(name);},async has(name){return caches.has(name);},async delete(name){log.push(['delete',name]);return caches.delete(name);}};
}
// The server's /voice/ folder. served: the bytes it answers with (the listed ones unless a test changes them).
function fakeServer(served={...FILES}){
 const requests=[];
 return{requests,served,fetch:async(url,options)=>{
  assert.equal(options?.cache,'no-store');assert.ok(String(url).startsWith(ORIGIN+'/voice/'));const path=String(url).slice((ORIGIN+'/voice/').length);requests.push(path);
  const bytes=served[path];if(bytes===undefined)return new Response('{"error":"Voice engine file not found"}',{status:404});
  if(bytes instanceof Error)throw bytes;
  // Sent in pieces, as a network body arrives.
  return new Response(new ReadableStream({start(controller){for(let at=0;at<bytes.length;at+=16384)controller.enqueue(bytes.slice(at,at+16384));controller.close();}}));
 }};
}
const store=(cacheStorage,server)=>createBrowserVoiceEngineStore({cacheStorage,fetchImpl:server?.fetch,cryptoImpl:webcrypto,origin:ORIGIN});
const refused=(code,detail)=>error=>error instanceof BrowserVoiceEngineError&&error.code===code&&(detail===undefined||error.detail===detail);

test('an empty store downloads every listed file once, checks it and keeps it',async()=>{
 const caches=fakeCaches(),server=fakeServer(),s=store(caches,server),progress=[];
 assert.deepEqual(await s.usage(),{files:0,bytes:0,complete:false});assert.equal(caches.caches.size,0,'looking does not create the cache');
 const total=rows().reduce((n,r)=>n+r.size,0);
 assert.deepEqual(await s.ensure(rows(),{onProgress:p=>progress.push(p)}),{downloaded:4,files:4,bytes:total});
 assert.deepEqual(server.requests,Object.keys(FILES),'one request a file, in the list\'s order');
 assert.deepEqual([...caches.caches.keys()],[BROWSER_VOICE_ENGINE_CACHE]);
 assert.deepEqual(await s.usage(),{files:4,bytes:total,complete:true});
 for(const row of rows())assert.deepEqual(new Uint8Array(await s.read(row)),FILES[row.path]);
 // Progress counts the list's bytes, never goes back, ends at the total, and says a download is running.
 assert.ok(progress.length>8&&progress.every((p,i)=>p.total===total&&p.downloading===true&&(i===0||p.loaded>=progress[i-1].loaded)));assert.equal(progress.at(-1).loaded,total);
 // A kept entry carries the SHA-256 it was checked against.
 const kept=caches.caches.get(BROWSER_VOICE_ENGINE_CACHE).get(ORIGIN+'/voice/vosk/model/m/README');assert.equal(new Headers(kept.headers).get('X-Petz-Verified-Sha256'),sha(FILES['vosk/model/m/README']));
});

test('a second session downloads nothing and reads the kept files',async()=>{
 const caches=fakeCaches(),first=fakeServer();await store(caches,first).ensure(rows());
 const second=fakeServer(),s=store(caches,second),progress=[];
 assert.deepEqual(await s.ensure(rows(),{onProgress:p=>progress.push(p)}),{downloaded:0,files:4,bytes:rows().reduce((n,r)=>n+r.size,0)});
 assert.deepEqual(second.requests,[]);assert.ok(progress.every(p=>p.downloading===false),'nothing is said to download');
 assert.deepEqual(new Uint8Array(await s.read(rows()[1])),FILES['vosk/model/m/am/final.mdl']);
 // The store alone is enough: a server that is gone changes nothing.
 const offline=store(caches,fakeServer({}));assert.equal((await offline.ensure(rows())).downloaded,0);
});

test('a file that is not the listed one is refused and never kept',async()=>{
 const path='vosk/model/m/am/final.mdl';
 for(const [label,wrong]of [['other bytes of the listed size',FILES[path].map(b=>b^1)],['a shorter file',FILES[path].slice(0,-1)],['a longer file',Uint8Array.from([...FILES[path],1])],['an empty answer',new Uint8Array(0)]]){
  const caches=fakeCaches(),server=fakeServer({...FILES,[path]:wrong}),s=store(caches,server);
  await assert.rejects(s.ensure(rows()),refused('mismatch',path),label);
  const kept=caches.caches.get(BROWSER_VOICE_ENGINE_CACHE);assert.ok(!kept.has(ORIGIN+'/voice/'+path),label);assert.equal(await s.read(rows()[1]),null,label);
  // What was checked before it stays; the store is not whole.
  assert.deepEqual(await s.usage(),{files:1,bytes:5000,complete:false},label);
  // With the right file there, the next try fetches only what is missing.
  server.served[path]=FILES[path];server.requests.length=0;assert.equal((await s.ensure(rows())).downloaded,3,label);assert.deepEqual(server.requests,Object.keys(FILES).slice(1),label);
  assert.equal((await s.usage()).complete,true,label);
 }
});

test('a server that does not have the files, or a broken connection, is a download error',async()=>{
 const caches=fakeCaches();
 await assert.rejects(store(caches,fakeServer({})).ensure(rows()),refused('download','vosk/engine/vosk-engine.mjs: HTTP 404'));
 await assert.rejects(store(caches,fakeServer({...FILES,'vosk/model/m/README':new TypeError('Failed to fetch')})).ensure(rows()),refused('download','vosk/model/m/README'));
 assert.deepEqual(await store(caches).usage(),{files:2,bytes:75000,complete:false},'the files finished before the failure are kept');
 // A body that breaks off part way.
 const broken=async()=>new Response(new ReadableStream({start(controller){controller.enqueue(FILES['vosk/model/m/README'].slice(0,10));controller.error(new TypeError('network error'));}}));
 await assert.rejects(createBrowserVoiceEngineStore({cacheStorage:fakeCaches(),fetchImpl:broken,cryptoImpl:webcrypto,origin:ORIGIN}).ensure(rows(['vosk/model/m/README'])),refused('download','vosk/model/m/README'));
});

test('no storage, or storage that is full, is said so and nothing is half kept',async()=>{
 const server=fakeServer();
 await assert.rejects(store(null,server).ensure(rows()),refused('unavailable'));assert.deepEqual(server.requests,[],'nothing is downloaded without a place to keep it');
 assert.deepEqual(await store(null).usage(),{files:0,bytes:0,complete:false});assert.deepEqual(await store(null).remove(),{files:0,bytes:0,complete:false});
 const denied={open:async()=>{throw new DOMException('The operation is insecure.','SecurityError');},has:async()=>{throw new DOMException('The operation is insecure.','SecurityError');}};
 await assert.rejects(store(denied,server).ensure(rows()),refused('unavailable','SecurityError'));assert.deepEqual(await store(denied).usage(),{files:0,bytes:0,complete:false});
 const full=fakeCaches({full:true}),s=store(full,server);
 await assert.rejects(s.ensure(rows()),refused('storage','QuotaExceededError'));
 assert.deepEqual(await s.usage(),{files:0,bytes:0,complete:false});assert.equal(await s.read(rows()[0]),null);
});

test('Delete removes everything kept and says what it freed; the next use downloads again',async()=>{
 const caches=fakeCaches(),server=fakeServer(),s=store(caches,server);await s.ensure(rows());
 const total=rows().reduce((n,r)=>n+r.size,0);
 assert.deepEqual(await s.remove(),{files:4,bytes:total,complete:true});
 assert.equal(caches.caches.size,0);assert.deepEqual(await s.usage(),{files:0,bytes:0,complete:false});assert.equal(await s.read(rows()[0]),null);
 assert.deepEqual(await s.remove(),{files:0,bytes:0,complete:false},'deleting nothing is no error');
 server.requests.length=0;assert.equal((await s.ensure(rows())).downloaded,4);assert.equal(server.requests.length,4);
});

test('the dictionary alone (the other engine) leaves the kept Vosk files alone, and the other way round',async()=>{
 const caches=fakeCaches(),server=fakeServer(),s=store(caches,server),dictionary=rows(['dictionary/cmudict-sounds.txt.gz']);
 await s.ensure(dictionary);assert.deepEqual(await s.usage(),{files:1,bytes:900,complete:true});
 await s.ensure(rows());assert.equal((await s.usage()).files,4);
 server.requests.length=0;assert.equal((await s.ensure(dictionary)).downloaded,0);assert.deepEqual(server.requests,[]);
 assert.deepEqual(await s.usage(),{files:4,bytes:rows().reduce((n,r)=>n+r.size,0),complete:true});
});

test('a kept entry is used only as the file it was checked as',async()=>{
 const caches=fakeCaches(),server=fakeServer(),s=store(caches,server);await s.ensure(rows());
 const row=rows()[2],entries=caches.caches.get(BROWSER_VOICE_ENGINE_CACHE);
 // The server's list names other bytes for the path (a newer engine): the old entry is not that file.
 const newer={...row,sha256:sha(Uint8Array.of(1,2,3)),size:3};assert.equal(await s.read(newer),null);
 server.served[row.path]=Uint8Array.of(1,2,3);server.requests.length=0;
 assert.equal((await s.ensure([newer])).downloaded,1);assert.deepEqual(server.requests,[row.path]);assert.deepEqual(new Uint8Array(await s.read(newer)),Uint8Array.of(1,2,3));
 // An entry without the mark (written by something else) is never read.
 entries.set(ORIGIN+'/voice/'+row.path,{bytes:Uint8Array.of(1,2,3),headers:[['x-petz-size','3']]});assert.equal(await s.read(newer),null);
 // An entry cut short on disk is dropped, and the store is no longer whole.
 const mdl=rows()[1];entries.get(ORIGIN+'/voice/'+mdl.path).bytes=FILES[mdl.path].slice(0,100);
 assert.equal(await s.read(mdl),null);assert.ok(!entries.has(ORIGIN+'/voice/'+mdl.path));assert.equal((await s.usage()).complete,false);
});

test('only a plain list of files below /voice/ is accepted',async()=>{
 const good=rows()[2];
 for(const bad of [null,[],[{...good,path:'../secret'}],[{...good,path:'/etc/passwd'}],[{...good,path:'a/../b'}],[{...good,path:'https://other.test/x'}],[{...good,path:'a\\b'}],[{...good,path:'a//b'}],[{...good,path:'a?b'}],
  [{...good,size:0}],[{...good,size:1.5}],[{...good,size:300*1024*1024}],[{...good,sha256:'abc'}],[{...good,sha256:good.sha256.toUpperCase()}],[good,good],Array.from({length:257},(_,i)=>({...good,path:'f'+i}))]){
  const server=fakeServer();await assert.rejects(store(fakeCaches(),server).ensure(bad),refused('download','list'));assert.deepEqual(server.requests,[]);
 }
 assert.equal(await store(fakeCaches(),fakeServer()).read({...good,path:'../secret'}),null);
});

test('the backup and the Local Files store do not know the cache',async()=>{
 const {readFileSync}=await import('node:fs');
 for(const name of ['petz/browser-player-backup.js','shared/browser-back-up-now.js','petz/browser-local-files-store.js','shared/browser-file-backup.js']){
  const source=readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');assert.ok(!source.includes('petz-voice-engine')&&!/\bcaches\b/.test(source),name);
 }
});

// The voice controller (browser-voice-capture.js) with a stand-in page, server and recognizer worker.
const {createBrowserVoiceCommands}=await import('../../web/shared/browser-voice-capture.js');
function controller({engines,install=null,stored=null,snapshot=()=>({words:[],names:[],focus:null}),storageKey,vocabularyPath}){
 const values=new Map(stored?[['petz-port.voice',JSON.stringify(stored)]]:[]),workers=[],calls=[],fetched=[];
 class Worker{constructor(address,options){this.address=address;this.options=options;this.posted=[];this.terminated=false;workers.push(this);}postMessage(message){this.posted.push(message);}terminate(){this.terminated=true;}}
 const view={console:{error:reason=>calls.push(['console',String(reason)])},localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)},Worker,addEventListener(){},removeEventListener(){},setInterval:()=>0,clearInterval(){},
  __REFRAMED_DESKTOP__:Boolean(install),fetch:async (path,options)=>(fetched.push(path),path).startsWith('/__desktop/voice/')?install(path,options):path==='/api/voice-engine'?Response.json({engines}):path==='/api/voice-vocabulary'?Response.json({resources:[]}):new Response('',{status:404})};
 const application={voiceOptions:{enable:value=>{calls.push(['enable']);fetched.push(value);},disable:()=>{calls.push(['disable']);},snapshot,words(){}}};
 return{voice:createBrowserVoiceCommands({view,application,...(storageKey?{storageKey}:{}),...(vocabularyPath!==undefined?{vocabularyPath}:{})}),workers,calls,values,fetched,option:()=>JSON.parse(values.get('petz-port.voice')??'null')};
}
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
const VOSK={vosk:{available:true,engine:'vosk-browser 0.0.8',model:'m',files:['am/final.mdl','README'],store:rows()},moonshine:{available:false,store:[]}};

test('turning Voice Commands on hands the worker the server\'s list, and the download is told apart from the loading',async()=>{
 const c=controller({engines:VOSK}),state=await c.voice.enable();
 assert.equal(state.enabled,true);assert.equal(state.engine,'loading');assert.deepEqual(c.option(),{version:1,enabled:true,engine:'vosk'});
 const [worker]=c.workers;assert.deepEqual(worker.posted[0],{type:'load',engine:'vosk',model:'m',files:['am/final.mdl','README'],store:rows()});
 worker.onmessage({data:{type:'progress',phase:'download',fraction:0.25}});assert.deepEqual([c.voice.snapshot().progress,c.voice.snapshot().phase],[0.25,'download']);
 worker.onmessage({data:{type:'progress',fraction:0.5}});assert.deepEqual([c.voice.snapshot().progress,c.voice.snapshot().phase],[0.5,null]);
 worker.onmessage({data:{type:'ready'}});assert.deepEqual([c.voice.snapshot().engine,c.voice.snapshot().phase,c.voice.snapshot().errorCode],['ready',null,null]);
});

test('the option is kept under Petz 5\'s name unless the page names its own, and another game\'s leaves Petz 5\'s alone',async()=>{
 const petz=controller({engines:VOSK});await petz.voice.enable();
 assert.deepEqual([...petz.values.keys()],['petz-port.voice']);assert.deepEqual(petz.option(),{version:1,enabled:true,engine:'vosk'});
 // Petz 5's option, on and with Moonshine chosen, neither chooses the other game's engine nor changes when that game turns its own on.
 const other=controller({engines:VOSK,stored:{version:1,enabled:true,engine:'moonshine'},storageKey:'other-game.voice'});
 assert.equal(other.voice.snapshot().speechEngine,null);await other.voice.enable();
 assert.deepEqual(JSON.parse(other.values.get('other-game.voice')),{version:1,enabled:true,engine:'vosk'});
 assert.deepEqual(other.option(),{version:1,enabled:true,engine:'moonshine'});
});

test('Petz 5 hands its game the vocabulary resources, and a page that carries its own words fetches none',async()=>{
 const petz=controller({engines:VOSK});await petz.voice.enable();
 assert.ok(petz.fetched.includes('/api/voice-vocabulary'));assert.deepEqual(petz.fetched.at(-1),{resources:[]});
 const own=controller({engines:VOSK,vocabularyPath:null});const state=await own.voice.enable();
 assert.equal(state.enabled,true);assert.ok(!own.fetched.includes('/api/voice-vocabulary'));assert.equal(own.fetched.at(-1).resources,undefined);
});

test('an engine that cannot be kept or fetched turns Voice Commands off again, with the reason, and it stays off',async()=>{
 for(const [code,detail]of [['storage','QuotaExceededError'],['unavailable',''],['download','vosk/model/m/README: HTTP 404'],['mismatch','vosk/model/m/README']]){
  const c=controller({engines:VOSK,stored:{version:1,enabled:true,engine:'vosk'}});await c.voice.enable();
  const [worker]=c.workers;worker.onmessage({data:{type:'error',message:'Voice engine: '+code,code,detail}});await settle();
  const state=c.voice.snapshot();
  assert.deepEqual([state.enabled,state.engine,state.errorCode,state.errorDetail,state.error,state.progress],[false,'unknown',code,detail,'',null],code);
  assert.equal(worker.terminated,true,code);assert.deepEqual(c.calls,[['enable'],['disable']],code);
  assert.deepEqual(c.option(),{version:1,enabled:false,engine:'vosk'},code+': not tried again at the next start');
  // Turning it on again is a new try and clears the reason.
  await c.voice.enable();assert.equal(c.voice.snapshot().errorCode,null,code);assert.equal(c.workers.length,2,code);
 }
});

test('a refusal that arrives while Voice Commands is still being turned on leaves it off',async()=>{
 // The worker answers before the game's own answer to the page returns.
 let answer;const c=controller({engines:VOSK,snapshot:()=>new Promise(resolve=>{answer=()=>resolve({words:[],names:[],focus:null});})});
 const turning=c.voice.enable();await settle();assert.equal(c.workers.length,1);assert.equal(c.voice.snapshot().enabled,false);
 c.workers[0].onmessage({data:{type:'error',message:'x',code:'unavailable',detail:''}});await settle();answer();
 const state=await turning;await settle();assert.equal(c.workers[0].terminated,true);
 assert.equal(c.voice.snapshot().enabled,false);assert.equal(c.voice.snapshot().errorCode,'unavailable');assert.notEqual(c.option()?.enabled,true);assert.equal(state.enabled,false);
});

test('a server without the engine says so and starts nothing; any other engine error keeps its own text',async()=>{
 const none=controller({engines:{vosk:{available:false,store:[]},moonshine:{available:false,store:[]}}}),state=await none.voice.enable();
 assert.deepEqual([state.enabled,state.engine,state.errorCode,state.error],[false,'missing','missing','']);assert.equal(none.workers.length,0);assert.equal(none.option(),null);assert.deepEqual(none.calls,[]);
 const c=controller({engines:VOSK});await c.voice.enable();c.workers[0].onmessage({data:{type:'error',message:'Unknown voice model m'}});
 assert.deepEqual([c.voice.snapshot().enabled,c.voice.snapshot().engine,c.voice.snapshot().errorCode,c.voice.snapshot().error],[true,'error',null,'Voice engine: Unknown voice model m']);
});

test('desktop waits for the chosen pinned engine and can retry a failed switch offline',async()=>{
 const engines={...VOSK,moonshine:{available:true,model:'base-en',store:[]}};
 const requested=[],first=Promise.withResolvers();
 const c=controller({engines,install:(url,options)=>{assert.equal(options.method,'POST');requested.push(url);return requested.length===1?first.promise:Promise.resolve(requested.length===2?Response.json({detail:'offline'},{status:503}):Response.json({installed:true}));}});
 assert.deepEqual(requested,[]);
 const enabling=c.voice.enable();await settle();assert.equal(c.workers.length,0);
 assert.equal(c.voice.snapshot().phase,'install');
 first.resolve(Response.json({installed:true}));await enabling;
 const firstWorker=c.workers[0];firstWorker.onmessage({data:{type:'ready'}});
 await c.voice.useEngine('moonshine');assert.equal(firstWorker.terminated,false);
 assert.equal(c.voice.snapshot().speechEngine,'vosk');
 assert.equal(c.voice.snapshot().errorDetail,'offline');
 await c.voice.useEngine('moonshine');assert.equal(firstWorker.terminated,true);
 assert.equal(c.workers[1].posted[0].engine,'moonshine');
 assert.deepEqual(requested,['/__desktop/voice/vosk','/__desktop/voice/moonshine','/__desktop/voice/moonshine']);
 c.voice.dispose();
});

test('turning desktop voice off during installation never starts recognition',async()=>{
 const pending=Promise.withResolvers(),c=controller({engines:VOSK,install:()=>pending.promise});
 const turning=c.voice.enable();await settle();await c.voice.disable();
 pending.resolve(Response.json({installed:true}));await turning;
 assert.equal(c.voice.snapshot().enabled,false);assert.equal(c.workers.length,0);assert.equal(c.option().enabled,false);
});
