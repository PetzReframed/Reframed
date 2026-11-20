// A small in-memory model of IndexedDB for the Local Files store's unit tests (tests/browser-local-files*.test.mjs):
// requests are answered in order; getAll answers in key order, as IndexedDB does; a transaction's writes are kept when
// it completes and dropped when it aborts; a Blob is kept as it is (it cannot change), anything else is cloned. It shows the store's rules, not IndexedDB's own
// behaviour, which tests/petz/check_browser_local_files.py exercises in a browser.
export function memoryIndexedDB(){
 const data={files:new Map(),bytes:new Map()};let made=false;
 const db={createObjectStore(){made=true;},close(){},transaction(_names,mode){
  const draft={files:new Map(data.files),bytes:new Map(data.bytes)},queue=[];let done=false,running=false;
  const run=()=>{if(running)return;running=true;queueMicrotask(function step(){if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite')Object.assign(data,draft);tx.oncomplete?.();});};
  const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});run();return request;};
  const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;queueMicrotask(()=>tx.onabort?.());},
   objectStore(name){const map=draft[name],clone=v=>v instanceof Blob?v:structuredClone(v);
    return{getAll:()=>ask(()=>[...map.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,value])=>clone(value))),get:key=>ask(()=>clone(map.get(key))),put:(value,key)=>ask(()=>{map.set(key??value.key,clone(value));return key??value.key;}),delete:key=>ask(()=>{map.delete(key);})};}};
  run();return tx;}};
 return{data,indexedDB:{open(){const request={};queueMicrotask(()=>{request.result=db;if(!made)request.onupgradeneeded?.();request.onsuccess?.();});return request;}}};
}
