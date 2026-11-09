// Deterministic test-only IDB request/transaction model. NOT browser atomicity evidence.
export function idbModel(){const rows=new Map(),trace=[],pending=[];let running=false,initialized=false,abortPut=null;
 function drain(){if(running||!pending.length)return;running=true;const t=pending.shift(),draft=new Map(rows);let aborted=false,ops=[],started=false;
  t.abort=()=>{if(aborted)return;aborted=true;};t.objectStore=()=>({get(key){const q={};ops.push(()=>{trace.push(['get',key]);q.result=structuredClone(draft.get(key));q.onsuccess?.();});return q;},put(value,key){const q={};const copy=structuredClone(value);ops.push(()=>{trace.push(['put',key]);draft.set(key,copy);q.result=key;q.onsuccess?.();if(abortPut===key){abortPut=null;t.abort();}});return q;},delete(key){ops.push(()=>{trace.push(['delete',key]);draft.delete(key);});return{};}});
  // The transaction object is exposed synchronously before its queued turn starts.
  t._ready(t.objectStore());
  function step(){if(aborted){t.onabort?.();running=false;drain();return;}if(ops.length){try{ops.shift()();}catch(e){t.error=e;aborted=true;}queueMicrotask(step);return;}if(t.mode==='readwrite'){rows.clear();for(const[k,v]of draft)rows.set(k,v);}t.oncomplete?.();running=false;drain();}
  queueMicrotask(step);
 }
 function db(){return{close(){},createObjectStore(){},transaction(_name,mode){const queued=[];let activeStore=null;const dispatch=f=>activeStore?f(activeStore):queued.push(f);const t={mode,objectStore(){return{get(key){const q={};dispatch(s=>{const actual=s.get(key);actual.onsuccess=()=>{q.result=actual.result;q.onsuccess?.();};});return q;},put(v,k){dispatch(s=>s.put(v,k));return{};},delete(k){dispatch(s=>s.delete(k));return{};}};},abort(){t._aborted=true;},_ready(store){activeStore=store;const was=t._aborted;for(const action of queued)action(store);if(was)t.abort();}};pending.push(t);queueMicrotask(drain);return t;}};}
 const indexedDB={open(){const q={};queueMicrotask(()=>{q.result=db();if(!initialized){initialized=true;q.onupgradeneeded?.({oldVersion:0});}q.onsuccess?.();});return q;}};
 return{indexedDB,rows,trace,abortNextPut:key=>abortPut=key};}
