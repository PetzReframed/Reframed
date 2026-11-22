// A small in-memory model of one site origin that also holds a Local Files database (the shared store,
// web/shared/browser-local-files-store-core.js), for the unit tests of the store's core and of Oddballz's Local Files.
// Everything but that database is tests/oddballz/oddballz-origin-storage-model.mjs (localStorage, the games' other
// databases, caches). The Local Files database is modelled as tests/petz/local-files-idb-model.mjs models Petz 5's
// (two object stores; requests answered in order; getAll in key order; a transaction's writes kept when it completes
// and dropped when it aborts; a Blob kept as it is, anything else cloned), and further:
// - the database exists only once an open's upgrade was not aborted: an open that aborts its upgrade (the store's
//   create: false) fails with AbortError and leaves no database, as a browser does;
// - transactions run one after the other, each on the data the one before left, so two pages that write in turn are
//   shown as IndexedDB orders them;
// - deleteDatabase removes it.
// It shows the store's rules, not IndexedDB's own behaviour, which the browser checks exercise.
import {memoryOrigin} from '../oddballz/oddballz-origin-storage-model.mjs';
export function localFilesOrigin({name='oddballz.local-files.v1',...options}={}){
 const origin=memoryOrigin(options);
 let data=null,tail=Promise.resolve();
 const failure=(kind,message)=>Object.assign(Error(message),{name:kind});
 const clone=value=>value instanceof Blob?value:structuredClone(value);
 const connection=()=>({close(){},transaction(_names,mode='readonly'){
  const queue=[];let done=false,draft=null,release;
  const turn=tail;tail=new Promise(resolve=>{release=resolve;});
  const finish=()=>{done=true;release();};
  const ask=work=>{if(done)throw failure('TransactionInactiveError','The transaction has finished.');const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});return request;};
  const tx={error:null,
   abort(){if(done)throw failure('InvalidStateError','The transaction has finished.');finish();queueMicrotask(()=>tx.onabort?.());},
   objectStore(store){
    const writing=()=>{if(mode!=='readwrite')throw failure('ReadOnlyError','The transaction is read-only.');};
    return{getAll:()=>ask(()=>[...draft[store].entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,value])=>clone(value))),get:key=>ask(()=>clone(draft[store].get(key))),
     put(value,key){writing();return ask(()=>{draft[store].set(key??value.key,clone(value));return key??value.key;});},delete(key){writing();return ask(()=>{draft[store].delete(key);});}};
   }};
  turn.then(()=>{
   if(done)return;
   if(!data){finish();tx.error=failure('InvalidStateError','The database was deleted.');tx.onabort?.();return;}
   draft={files:new Map(data.files),bytes:new Map(data.bytes)};
   (function step(){
    if(done)return;
    const next=queue.shift();
    if(next){next();queueMicrotask(step);return;}
    if(mode==='readwrite'){data.files=draft.files;data.bytes=draft.bytes;}
    finish();tx.oncomplete?.();
   })();
  });
  return tx;
 }});
 const indexedDB={...origin.indexedDB,
  open(wanted,version){
   if(wanted!==name)return origin.indexedDB.open(wanted,version);
   const request={};
   queueMicrotask(()=>{
    if(!data){
     let aborted=false;
     request.result={createObjectStore(){}};request.transaction={abort(){aborted=true;}};
     request.onupgradeneeded?.({oldVersion:0,newVersion:version??1});
     request.transaction=null;
     if(aborted){request.result=undefined;request.error=failure('AbortError','The upgrade was aborted.');request.onerror?.({preventDefault(){}});return;}
     data={files:new Map(),bytes:new Map()};
    }
    request.result=connection();request.onsuccess?.();
   });
   return request;
  },
  deleteDatabase(wanted){
   if(wanted!==name)return origin.indexedDB.deleteDatabase(wanted);
   const request={};queueMicrotask(()=>{data=null;request.onsuccess?.();});return request;
  }};
 // local(): the Local Files database's two maps as they are now ({files, bytes}), or null while there is none.
 return{...origin,indexedDB,local:()=>data};
}
