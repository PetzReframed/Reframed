// A small in-memory model of what one site origin keeps in a browser, for tests/oddballz/oddballz-shell.test.mjs: localStorage,
// IndexedDB (named databases, object stores with a key path) and Cache Storage (named caches). Petz 5 and Oddballz
// share an origin, so one model holds the data of both. Requests are answered in order, one per microtask; a
// transaction completes when its requests are done. It models what the two games' storage and reset code ask of a
// browser, not IndexedDB itself, which tests/shared/check_browser_game_chooser.py exercises in a browser.
export function memoryOrigin({onPut}={}){
 const values=new Map(),databases=new Map(),caches=new Map(),later=work=>queueMicrotask(work);
 const failure=(name,message)=>Object.assign(Error(message),{name});
 const storage={get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:key=>values.get(key)??null,setItem(key,value){values.set(key,String(value));},removeItem(key){values.delete(key);}};
 function connection(name){
  const record=databases.get(name);
  return{name,createObjectStore(store,{keyPath}){record.stores.set(store,{keyPath,rows:new Map(),transactions:[]});},close(){},
   transaction(store,mode='readonly'){
    if(!record.stores.has(store))throw failure('NotFoundError','No object store '+store+' in '+name);
    const {keyPath,rows,transactions}=record.stores.get(store),queue=[];let done=false;
    const step=()=>{
     const next=queue.shift();
     if(next){next();later(step);return;}
     done=true;
     try{tx.oncomplete?.();}finally{
      transactions.shift();
      if(transactions.length)later(transactions[0]);
     }
    };
    const ask=(work,request={})=>{if(done)throw failure('TransactionInactiveError','The transaction has finished.');queue.push(()=>{request.result=work();request.onsuccess?.();});return request;};
    const writing=()=>{if(mode!=='readwrite')throw failure('ReadOnlyError','The transaction is read-only.');};
    const records={
     put(value){writing();return ask(()=>{onPut?.(name,store,value[keyPath]);rows.set(value[keyPath],structuredClone(value));return value[keyPath];});},
     get:key=>ask(()=>structuredClone(rows.get(key))),getAll:()=>ask(()=>[...rows.values()].map(value=>structuredClone(value))),
     clear(){writing();return ask(()=>{rows.clear();});},delete(key){writing();return ask(()=>{rows.delete(key);});},
     openCursor(){
      const request={};let keys,at=0;
      const visit=()=>ask(()=>{
       keys??=[...rows.keys()];
       return at<keys.length?{value:structuredClone(rows.get(keys[at])),delete(){writing();rows.delete(keys[at]);},continue(){at++;visit();}}:null;
      },request);
      return visit();
     }};
    const tx={error:null,objectStore:()=>records};
    // Overlapping read/write transactions cannot observe the same stale row
    // while merging age and First Time. This model serializes a store's users.
    transactions.push(step);if(transactions.length===1)later(step);
    return tx;
   }};
 }
 const indexedDB={
  open(name,version){
   const request={};
   later(()=>{
    const existing=databases.get(name),current=existing?.version??0,wanted=version??(current||1);
    if(wanted<current){request.error=failure('VersionError','The database is newer.');request.onerror?.();return;}
    if(wanted>current){
     const before=existing&&{version:current,stores:new Map(existing.stores)};
     databases.set(name,{version:wanted,stores:existing?.stores??new Map()});
     let aborted=false;request.result=connection(name);request.transaction={abort(){aborted=true;}};
     request.onupgradeneeded?.({oldVersion:current,newVersion:wanted});
     if(aborted){
      if(before)databases.set(name,before);else databases.delete(name);
      request.result=undefined;request.error=failure('AbortError','The upgrade was aborted.');later(()=>request.onerror?.());return;
     }
    }else request.result=connection(name);
    request.transaction=null;request.onsuccess?.();
   });
   return request;
  },
  deleteDatabase(name){const request={};later(()=>{databases.delete(name);request.onsuccess?.();});return request;}};
 const cacheStorage={keys:async()=>[...caches.keys()],delete:async name=>caches.delete(name),
  open:async name=>{if(!caches.has(name))caches.set(name,new Map());const entries=caches.get(name);return{put:async(url,body)=>{entries.set(url,body);},match:async url=>entries.get(url)};}};
 // Everything the origin holds whose name passes `named`, as plain data for a comparison.
 const snapshot=(named=()=>true)=>({
  keys:[...values].filter(([key])=>named(key)).sort(),
  databases:[...databases].filter(([name])=>named(name)).sort().map(([name,{stores}])=>[name,[...stores].sort().map(([store,{rows}])=>[store,[...rows.values()].map(value=>structuredClone(value))])]),
  caches:[...caches].filter(([name])=>named(name)).sort().map(([name,entries])=>[name,[...entries].sort()])});
 return{storage,indexedDB,cacheStorage,snapshot};
}
