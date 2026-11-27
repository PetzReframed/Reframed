import {decodeOddballzSavedRows,encodeOddballzSavedRows} from './backup.js';

const file='/__desktop/resources/profiles/Oddballz.json';
const headers={'X-Reframed-Resources':'1'};
let queue=Promise.resolve();
function serial(work){
 const result=queue.then(work);
 queue=result.catch(()=>{});
 return result;
}
function check(response){
 if(!response.ok)throw Error('Oddballz.json: HTTP '+response.status+(response.status===412?' (the file changed during this save)':''));
}

export async function openDesktopOddballzProfiles({fetch=globalThis.fetch}={}){
 async function read(){
  const response=await fetch(file,{headers,cache:'no-store'});
  if(response.status===404)return {rows:[],etag:null};
  check(response);
  const etag=response.headers.get('etag');
  if(!/^"[0-9a-f]{64}"$/.test(etag??''))throw Error('Oddballz.json has no revision.');
  return {rows:decodeOddballzSavedRows(new Uint8Array(await response.arrayBuffer())),etag};
 }
 async function write(rows,etag){
  const condition=etag?{'If-Match':etag}:{'If-None-Match':'*'};
  const body=encodeOddballzSavedRows(rows);
  const response=await fetch(file,{method:'PUT',headers:{...headers,...condition},body,cache:'no-store'});
  check(response);
 }
 // Keep the gameplay store's native row merge/guard rules. Its requests and the success
 // callbacks that enqueue further requests all run against one snapshot before publishing it.
 let version=null,closed=false;
 return{
  close(){closed=true;},
  transaction(){
   if(closed)throw Error('Oddballz profiles are closed.');
   const requests=[];
   let cancelled=false;
   const tx={abort(){cancelled=true;},objectStore:()=>store};
   function request(work){const req={};requests.push(rows=>{req.result=work(rows);req.onsuccess?.();});return req;}
   let dirty=false;
   const store={
    get:id=>request(rows=>structuredClone(id==='version'?version:rows.get(id))),
    getAll:()=>request(rows=>structuredClone([...rows.values()])),
    put(row){
     const owned=structuredClone(row);
     return request(rows=>{if(row.id==='version')version=owned;else{dirty=true;rows.set(row.id,owned);}return row.id;});
    },
    delete:id=>request(rows=>{if(rows.delete(id))dirty=true;}),
   };
   serial(async()=>{
    const snapshot=await read(),rows=new Map(snapshot.rows.map(row=>[row.id,row]));
    // A read's success handler can append requests to this same transaction.
    for(const run of requests){if(cancelled)break;run(rows);}
    if(cancelled)throw Error('Oddballz profile transaction aborted.');
    if(dirty)await write([...rows.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),snapshot.etag);
   }).then(()=>tx.oncomplete?.(),error=>{tx.error=error;tx.onabort?.();});
   return tx;
  }
 };
}

export async function removeDesktopOddballzProfiles({fetch=globalThis.fetch}={}){
 await serial(async()=>{
  const response=await fetch(file,{method:'HEAD',headers,cache:'no-store'});
  if(response.status!==404){
   check(response);
   const etag=response.headers.get('etag');
   if(!etag)throw Error('Oddballz.json has no revision.');
   check(await fetch(file,{method:'DELETE',headers:{...headers,'If-Match':etag}}));
  }
 });
}
