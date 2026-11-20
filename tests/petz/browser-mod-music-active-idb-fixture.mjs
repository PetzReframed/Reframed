import {createMusicPackStore,openMusicPackBackend,sha256} from '../../web/petz/browser-mod-music-storage.js';
import {openMusicPackBackend as openOldBackend} from './mod-music-legacy-v1-storage.mjs';
import {pcm} from './mod-music-pcm-fixture.mjs';
const A='git-'+'a'.repeat(40),B='git-'+'b'.repeat(40);let backend,store,name,race=null;
export async function open(db){name=db;backend=await openMusicPackBackend({name});store=createMusicPackStore(backend);return store.metadata();}
export async function input(id){const files=new Map([['music/test.wav',pcm()],['notices/LICENSE.txt',new TextEncoder().encode('Synthetic authored PCM; MIT test fixture.')]]),manifest={manifestVersion:1,id,version:'1.0.0',name:{en:'Synthetic'},description:{en:'IDB transaction test'},authors:[{name:'Test author'}],license:'MIT',notices:['notices/LICENSE.txt'],compatibility:{engine:'*',assetApi:1,capabilities:[]},categories:['music'],dependencies:[],conflicts:[],overrides:[],files:[]};for(const[path,b]of files)manifest.files.push({path,bytes:b.length,sha256:await sha256(b),type:path.endsWith('.wav')?'music':'notice',...(path.endsWith('.wav')?{target:id+':test'}:{})});const manifestBytes=new TextEncoder().encode(JSON.stringify(manifest));return{manifestBytes,files,expectedManifestSha256:await sha256(manifestBytes),engineVersion:'git-'+'a'.repeat(40)};}
const outcome=async f=>{try{return{ok:true,value:await f()};}catch(e){return{ok:false,name:e.name,error:e.message};}};
export async function install(id,revision,exact=false){const p=await input(id);if(exact){const m=JSON.parse(new TextDecoder().decode(p.manifestBytes));m.compatibility.engine=A;p.manifestBytes=new TextEncoder().encode(JSON.stringify(m));p.expectedManifestSha256=await sha256(p.manifestBytes);}return outcome(()=>store.install(p,{expectedRevision:revision}));}
export const select=(keys,revision)=>outcome(()=>store.select(keys,{expectedRevision:revision,currentEngineVersion:A}));
export async function snapshot(engine=A){return outcome(async()=>{const s=await store.activeSnapshot({currentEngineVersion:engine});return{...s,packs:await Promise.all(s.packs.map(async p=>({key:p.key,manifestSha256:p.manifestSha256,engineVersion:p.engineVersion,files:await Promise.all(p.files.map(async([path,b])=>({path,bytes:b.length,sha256:await sha256(b)})))})))};});}
export const wrongEngine=()=>snapshot(B);
export const metadata=()=>store.metadata();export const remove=(key,revision)=>outcome(()=>store.remove(key,{expectedRevision:revision}));
async function raw(mode,operation){const db=await new Promise((resolve,reject)=>{const q=indexedDB.open(name,2);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});try{return await new Promise((resolve,reject)=>{const t=db.transaction('records',mode);let value;t.oncomplete=()=>resolve(value);t.onabort=()=>reject(t.error??Error('raw aborted'));operation(t.objectStore('records'),v=>value=v);});}finally{db.close();}}
export async function dump(){const rows=await raw('readonly',(s,done)=>{const keys=s.getAllKeys(),values=s.getAll();values.onsuccess=()=>done(keys.result.map((k,i)=>[k,values.result[i]]));});return sha256(new TextEncoder().encode(JSON.stringify(rows)));}
export async function abortSelection(keys,revision){const original=IDBObjectStore.prototype.put,success=[];IDBObjectStore.prototype.put=function(value,key){const q=original.call(this,value,key);if(this.transaction.db.name===name){const tx=this.transaction;q.addEventListener('success',()=>{success.push(key);if(key==='meta')tx.abort();},{once:true});}return q;};try{return{result:await select(keys,revision),successfulPuts:success};}finally{IDBObjectStore.prototype.put=original;}}
export function armRace(keys,revision){if(race)throw Error('race already armed');const original=backend.publishSelection;race={ready:false,revision,keys,release:null,pending:null};backend.publishSelection=async(entries,expected)=>{race.ready=true;race.capturedRevision=expected;await new Promise(resolve=>race.release=resolve);return original(entries,expected);};race.channel=new BroadcastChannel(name+'-selection-race');race.channel.onmessage=event=>{if(event.data==='release')releaseRace();};race.pending=select(keys,revision).finally(()=>{backend.publishSelection=original;race.channel.close();});return true;}
export const raceState=()=>race?{ready:race.ready,revision:race.revision,capturedRevision:race.capturedRevision}:null;
export const releaseRace=()=>{if(!race?.ready)throw Error('race not ready');race.release();return true;};
export const raceResult=async()=>{const result=await race.pending;race=null;return result;};
export async function aggregateGate(keys,revision){const originals=await raw('readonly',(s,done)=>{const out=[];for(const key of keys){const q=s.get('summary:'+key);q.onsuccess=()=>{out.push([key,q.result]);if(out.length===keys.length)done(out);};}});await raw('readwrite',(s)=>{for(const[key,v]of originals)s.put({...v,storedBytes:100*1024*1024},'summary:'+key);});const get=IDBObjectStore.prototype.get,gets=[];IDBObjectStore.prototype.get=function(key){if(this.transaction.db.name===name)gets.push(key);return get.call(this,key);};try{return{result:await select(keys,revision),gets};}finally{IDBObjectStore.prototype.get=get;await raw('readwrite',s=>{for(const[key,v]of originals)s.put(v,'summary:'+key);});}}
export async function legacyGate(key,revision){const original=await raw('readonly',(s,done)=>{const q=s.get('summary:'+key);q.onsuccess=()=>done(q.result);});await raw('readwrite',s=>s.delete('summary:'+key));try{const before=await dump(),result=await select([key],revision),after=await dump();return{before,result,after};}finally{await raw('readwrite',s=>s.put(original,'summary:'+key));}}
export const close=()=>backend.close();
export async function erase(){await new Promise((resolve,reject)=>{const q=indexedDB.deleteDatabase(name);q.onsuccess=resolve;q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('cleanup blocked'));});}

// Exercise the exact currently shipped version-1 backend, not a simulated close hook.
export async function upgradeLegacy(dbName){
 const old=await openOldBackend({name:dbName});
 await old.change('legacy-sentinel',0,()=>({record:{sentinel:'preserved'},meta:{revision:1,bytes:1,count:1}}));
 let modern;
 try{
  modern=await openMusicPackBackend({name:dbName});
  return {oldClosed:await outcome(()=>old.metadata()),oldReopen:await outcome(()=>openOldBackend({name:dbName})),meta:await modern.metadata(),record:await modern.read('legacy-sentinel')};
 }finally{old.close();modern?.close();await new Promise((resolve,reject)=>{const q=indexedDB.deleteDatabase(dbName);q.onsuccess=resolve;q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('upgrade cleanup blocked'));});}
}

export function broadcastRace(){const channel=new BroadcastChannel(name+'-selection-race');channel.postMessage('release');channel.close();return true;}

let heldSnapshot=null;
async function heldDigest(){if(!heldSnapshot)throw Error('no held snapshot');return {revision:heldSnapshot.revision,generation:heldSnapshot.generation,validatedEngineVersion:heldSnapshot.validatedEngineVersion,entries:heldSnapshot.entries,packs:await Promise.all(heldSnapshot.packs.map(async p=>({key:p.key,manifestSha256:await sha256(p.manifestBytes),files:await Promise.all(p.files.map(async([path,bytes])=>({path,bytes:bytes.length,sha256:await sha256(bytes)})))})))};}
export async function holdSnapshot(){heldSnapshot=await store.activeSnapshot({currentEngineVersion:A});return heldDigest();}
export const heldSnapshotDigest=()=>heldDigest();
