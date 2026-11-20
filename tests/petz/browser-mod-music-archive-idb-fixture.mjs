import {encodeBackupArchive} from '../../web/shared/browser-file-backup.js';
// Asset-free browser test support. No runtime activation or original resources.
import {createMusicPackStore,openMusicPackBackend,sha256} from '../../web/petz/browser-mod-music-storage.js';
import {pcm} from './mod-music-pcm-fixture.mjs';
let backend,store,name;
export async function open(db){name=db;backend=await openMusicPackBackend({name});store=createMusicPackStore(backend);return store.metadata();}
export async function input(id){const files=new Map([['music/test.wav',pcm()],['notices/LICENSE.txt',new TextEncoder().encode('Synthetic authored PCM; MIT test fixture.')]]),manifest={manifestVersion:1,id,version:'1.0.0',name:{en:'Synthetic'},description:{en:'IDB transaction test'},authors:[{name:'Test author'}],license:'MIT',notices:['notices/LICENSE.txt'],compatibility:{engine:'*',assetApi:1,capabilities:[]},categories:['music'],dependencies:[],conflicts:[],overrides:[],files:[]};for(const[path,b]of files)manifest.files.push({path,bytes:b.length,sha256:await sha256(b),type:path.endsWith('.wav')?'music':'notice',...(path.endsWith('.wav')?{target:id+':test'}:{})});const manifestBytes=new TextEncoder().encode(JSON.stringify(manifest));return{manifestBytes,files,expectedManifestSha256:await sha256(manifestBytes),engineVersion:'git-'+'a'.repeat(40)};}
export async function archiveInput(id,revision){const p=await input(id),manifest=JSON.parse(new TextDecoder().decode(p.manifestBytes)),raw=encodeBackupArchive('manifest.json',manifest,Object.fromEntries(p.files));return{file:new File([raw],'synthetic.petzmod'),options:{expectedArchiveBytes:raw.length,expectedArchiveSha256:await sha256(raw),expectedManifestSha256:p.expectedManifestSha256,expectedId:id,expectedVersion:manifest.version,engineVersion:p.engineVersion,expectedRevision:revision}};}
export async function install(id,revision){try{return{ok:true,meta:await (async()=>{const a=await archiveInput(id,revision);return store.installArchive(a.file,a.options);})()};}catch(e){return{ok:false,name:e.name,error:String(e.message)};}}
export async function read(id){const p=await store.read(id+'@1.0.0');return p?{key:p.key,manifestHash:p.manifestSha256,files:await Promise.all(p.files.map(async([path,b])=>({path,bytes:b.length,sha256:await sha256(b)})))}:null;}
export const metadata=()=>store.metadata();
export async function abortAfterPackWrite(id,revision){
 const original=IDBObjectStore.prototype.put;let fired=0;
 IDBObjectStore.prototype.put=function(value,key){const request=original.call(this,value,key);if(this.transaction.db.name===name&&typeof key==='string'&&key.startsWith('pack:')){const tx=this.transaction;request.addEventListener('success',()=>{fired++;tx.abort();},{once:true});}return request;};
 try{return{result:await install(id,revision),abortAfterSuccessfulPackPut:fired};}finally{IDBObjectStore.prototype.put=original;}
}
export async function quota(id,revision){const limited=createMusicPackStore(backend,{maxBytes:1});try{await (async()=>{const a=await archiveInput(id,revision);return limited.installArchive(a.file,a.options);})();return{ok:true};}catch(e){return{ok:false,error:e.message};}}
export async function closePendingOperation(connection){const prior=await connection.metadata();let mutateCalled=false;const pending=connection.change('never@1.0.0',prior.revision,meta=>{mutateCalled=true;return{record:null,meta:{...meta,revision:meta.revision+1}};});connection.close();try{return{ok:true,meta:await pending,mutateCalled,revisionBefore:prior.revision};}catch(e){return{ok:false,name:e.name,error:e.message,mutateCalled,revisionBefore:prior.revision};}}

export const closePending=()=>closePendingOperation(backend);

export async function remove(id,revision){try{return{ok:true,meta:await store.remove(id+'@1.0.0',{expectedRevision:revision})};}catch(e){return{ok:false,name:e.name,error:e.message};}}
export const close=()=>backend.close();
export async function erase(){await new Promise((resolve,reject)=>{const q=indexedDB.deleteDatabase(name);q.onsuccess=resolve;q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Cleanup blocked'));});}
