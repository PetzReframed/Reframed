import {resetBrowserGame} from '/petz/browser-game-reset.js';
import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {openBrowserFileLibrary} from '/petz/browser-file-library.js';
const check=(v,m)=>{if(!v)throw Error(m);},delay=()=>new Promise(r=>setTimeout(r,40));
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};};
const bounded=p=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(Error('race gate not reached')),3000))]);
export async function races({prefix,bytes,changed,third,times,count}){
 const results=[],stores=[];const open=async(name,library)=>{const s=await openBrowserNativePetStorage({name,library});stores.push(s);return s;};
 try{
  const name=prefix+'-races',s=await open(name),peer=await open(name);let h=await s.commit({name:'Race.pet',bytes,stat:times,expectedId:null});
  // Pause verification of the stored Blob AFTER heads were read. Another
  // client's replacement/GC must wait until the old bytes are materialized.
  const original=Blob.prototype.arrayBuffer,entered=deferred(),release=deferred();let once=false,read,write;
  Blob.prototype.arrayBuffer=function(){if(!once){once=true;entered.resolve();return release.promise.then(()=>original.call(this));}return original.call(this);};
  try{read=s.loadFiles();await bounded(entered.promise);let done=false;write=peer.commit({name:'Race.pet',bytes:changed,stat:times,expectedId:h.id}).finally(()=>done=true);await delay();check(!done,'GC crossed active read');release.resolve();check(equal((await read)[0].bytes,bytes),'paused read lost prior bytes');h=await write;}
  finally{release.resolve();Blob.prototype.arrayBuffer=original;await Promise.allSettled([read,write].filter(Boolean));}
  results.push('head-to-blob read protected from replacement GC');
  // Use a real library with a wrapper AFTER its durable import returns. Both
  // native clients coordinate heads; injected library itself is never collected.
  const lib=await openBrowserFileLibrary({name:name+'.blobs'});stores.push(lib);const imported=deferred(),publish=deferred();let pauseImport=true;
  const adapter={...lib,importFile:async f=>{const v=await lib.importFile(f);if(pauseImport){imported.resolve(v);await publish.promise;}return v;}};
  const writer=await open(name,adapter);let pending,collecting;
  try{pending=writer.commit({name:'Race.pet',bytes:third,stat:times,expectedId:h.id});const importedRow=await bounded(imported.promise);check((await count(name+'.blobs')).includes(importedRow.entry.id),'import not durable before gate');let done=false;collecting=peer.commit({name:'Other.pet',bytes,stat:times,expectedId:null}).finally(()=>done=true);await delay();check(!done,'GC crossed imported-before-CAS writer');publish.resolve();h=await pending;await collecting;check(equal((await s.loadFiles()).find(x=>x.name==='Race.pet').bytes,third),'published import was collected');}
  finally{pauseImport=false;publish.resolve();await Promise.allSettled([pending,collecting].filter(Boolean));}
  results.push('durable imported blob protected until CAS publication');
  // Stale CAS must retain current head; its orphan is collected on the next
  // successful mutation, without reporting that successful publication failed.
  let rejected=false;try{await s.commit({name:'Race.pet',bytes:changed,stat:times,expectedId:'0'.repeat(64)});}catch{rejected=true;}check(rejected,'stale CAS accepted');check(equal((await s.loadFiles()).find(x=>x.name==='Race.pet').bytes,third),'stale CAS changed head');check((await count(name+'.blobs')).length===3,'failed CAS orphan missing from setup');
  await s.move({source:h.path,target:'C:\\Petz\\RunAway Petz\\Race.pet',expectedId:h.id});check((await count(name+'.blobs')).length===2,'later successful mutation did not collect failed CAS orphan');results.push('stale CAS preserves head; later success reclaims orphan');
  // Abort the real blob write with a quota-shaped DOMException.
  const add=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(...args){if(this.name==='files')throw new DOMException('injected quota','QuotaExceededError');return add.apply(this,args);};
  try{rejected=false;try{await s.commit({name:'Quota.pet',bytes:changed,stat:times,expectedId:null});}catch(e){rejected=e.name==='QuotaExceededError';}check(rejected,'quota write did not reject');}finally{IDBObjectStore.prototype.add=add;}
  check((await s.loadFiles()).length===2,'quota failure altered heads');results.push('blob quota abort preserves existing heads');
  const del=IDBObjectStore.prototype.delete;IDBObjectStore.prototype.delete=function(...args){if(this.name==='files')throw Error('injected maintenance failure');return del.apply(this,args);};
  let newer;try{newer=await s.commit({name:'Other.pet',bytes:changed,stat:times,expectedId:(await s.loadFiles()).find(x=>x.name==='Other.pet').id});check(s.diagnostics().maintenanceError?.includes('injected maintenance failure'),'maintenance diagnostic missing');}finally{IDBObjectStore.prototype.delete=del;}
  check(equal((await s.loadFiles()).find(x=>x.name==='Other.pet').bytes,changed),'maintenance failure lost published head');await s.commit({name:'Other.pet',bytes:changed,stat:times,expectedId:newer.id});check(s.diagnostics().maintenanceError===null,'maintenance recovery diagnostic');results.push('post-publication GC failure remains successful save');
  const queued=await open(name),hold=deferred(),held=deferred();const lock=navigator.locks.request('petz-native-pet-storage:'+name,()=>{held.resolve();return hold.promise;});await held.promise;const wait=queued.loadFiles().then(()=>false,()=>true);queued.close();hold.resolve();await lock;check(await wait,'closed queued client accessed database');results.push('close while lock queued rejects safely');
  const workerName=prefix+'-worker',workerStore=await open(workerName);await workerStore.commit({name:'Worker.pet',bytes,stat:times,expectedId:null});
  const worker=new Worker('/worker.mjs',{type:'module'}),workerReady=deferred(),workerDone=deferred(),workerRelease=deferred(),workerHeld=deferred();let finished=false;
  worker.onmessage=({data})=>{if(data.phase==='ready')workerReady.resolve(data);else{finished=true;workerDone.resolve(data);}};worker.onerror=e=>workerDone.resolve({phase:'error',error:e.message});
  const windowLock=navigator.locks.request('petz-native-pet-storage:'+workerName,()=>{workerHeld.resolve();return workerRelease.promise;});
  try{await workerHeld.promise;worker.postMessage({name:workerName,write:Array.from(changed)});check((await bounded(workerReady.promise)).locks,'Worker missing Web Locks');await delay();check(!finished,'Worker bypassed Window storage lock');workerRelease.resolve();await windowLock;const done=await bounded(workerDone.promise);check(done.phase==='done',done.error??'Worker did not finish');check(equal(done.before[0].bytes,bytes)&&done.written&&done.diagnostics.coordinated,'Worker read/write result');check(equal((await workerStore.loadFiles())[0].bytes,changed)&&(await count(workerName+'.blobs')).length===1,'Worker publication/GC mismatch');results.push('Window/Worker share lock and exact current-byte storage');}
  finally{workerRelease.resolve();await windowLock;worker.terminate();}
  const resetName='petz-native.pet-heads.v1',resetStore=await open(resetName);await resetStore.commit({name:'Reset.pet',bytes,stat:times,expectedId:null});
  const closeGate=deferred(),lockGate=deferred(),lockReady=deferred();let reloaded=0,closeCalled=false;
  const blocking=navigator.locks.request('petz-native-pet-storage:'+resetName,()=>{lockReady.resolve();return lockGate.promise;});await lockReady.promise;
  const resetting=resetBrowserGame({scope:'all',storage:{length:0},close:async()=>{closeCalled=true;await closeGate.promise;resetStore.close();return true;},reload:()=>reloaded++});
  await delay();check(closeCalled&&!(await navigator.locks.query()).pending.some(x=>x.name==='petz-native-pet-storage:'+resetName),'Reset locks before native Close');
  closeGate.resolve();await delay();check((await count(resetName+'.blobs')).length===1&&reloaded===0,'Reset ignored exclusive boundary');lockGate.resolve();await blocking;check(await resetting,'Reset result');
  const afterReset=await open(resetName);check((await afterReset.loadFiles()).length===0&&(await count(resetName+'.blobs')).length===0&&reloaded===1,'Reset did not clear heads/blobs together under lock');results.push('Reset waits Close then exclusive native-storage boundary');
  return results;
 }finally{for(const s of stores.reverse())s.close();}
}
