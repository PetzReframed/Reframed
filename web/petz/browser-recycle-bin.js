// Deleted items stay out of the game's mounted stores and backups. List just
// the index, even when the bin holds large files or sets of linked drafts.
const lifetime=3*24*60*60*1000;
const name='petz-recycle-bin.v1';

// Resume the expiry timer without creating a database on a new installation.
export async function resumeRecycleBin(view){
 const {indexedDB}=view;
 if(!indexedDB)return;
 if(indexedDB.databases&&!(await indexedDB.databases()).some(db=>db.name===name))return;
 await createRecycleBin('files',{indexedDB}).list();
}

export function createRecycleBin(scope,{indexedDB=globalThis.indexedDB}={}){
 let timer;
 const listeners=new Set();
 async function access(work){
  if(!indexedDB)throw Error('The Recycle Bin needs local storage.');
  const db=await new Promise((resolve,reject)=>{
   const open=indexedDB.open(name,1);
   open.onupgradeneeded=()=>{
    open.result.createObjectStore('files');
    open.result.createObjectStore('bytes');
   };
   open.onerror=()=>reject(open.error);
   open.onsuccess=()=>resolve(open.result);
  });
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction(['files','bytes'],'readwrite');
    const files=tx.objectStore('files'),bytes=tx.objectStore('bytes');
    const remove=id=>{files.delete(id);bytes.delete(id);};
    let answer;
    tx.oncomplete=()=>resolve(answer);
    tx.onabort=()=>reject(tx.error??Error('Could not update the Recycle Bin.'));
    try{work(files,bytes,remove,value=>{answer=value;});}
    catch(error){tx.abort();reject(error);}
   });
  }finally{db.close();}
 }
 function schedule(expires){
  clearTimeout(timer);
  timer=null;
  if(!expires)return;
  timer=setTimeout(async()=>{
   try{
    await list();
    for(const notify of listeners)await notify();
   }catch(error){console.error(error);}
  },Math.max(0,expires-Date.now()));
  timer.unref?.();
 }
 async function list(){
  if(!indexedDB)return [];
  const rows=[];
  let next;
  await access((files,bytes,remove)=>{
   const all=files.getAll();
   all.onsuccess=()=>{
    const now=Date.now();
    for(const item of all.result){
     if(item.expires<=now)remove(item.id);
     else{
      if(!next||item.expires<next)next=item.expires;
      if(item.scope===scope)rows.push(item);
     }
    }
   };
  });
  rows.sort((a,b)=>b.expires-a.expires);
  schedule(next);
  return rows;
 }
 async function add(meta,data){
  const item={...meta,scope,id:crypto.getRandomValues(new Uint32Array(4)).join('-'),expires:Date.now()+lifetime};
  await access((files,bytes)=>{
   files.put(item,item.id);
   bytes.put(data,item.id);
  });
  if(!timer)schedule(item.expires);
  return item;
 }
 const erase=id=>access((files,bytes,remove)=>remove(id));
 const eraseMany=ids=>access((files,bytes,remove,done)=>{
  const unique=[...new Set(ids)].filter(id=>typeof id==='string'&&id);
  if(!unique.length){done(0);return;}
  let count=0,pending=unique.length;
  for(const id of unique){
   const read=files.get(id);
   read.onsuccess=()=>{
    if(read.result?.scope===scope){remove(id);count++;}
    if(--pending===0)done(count);
   };
  }
 });
 const clear=()=>access((files,bytes,remove,done)=>{
  const all=files.getAll();
  all.onsuccess=()=>{
   let count=0;
   for(const item of all.result){
    if(item.scope!==scope)continue;
    remove(item.id);
    count++;
   }
   done(count);
  };
 });
 const migrateScope=(fromScope,toScope=scope)=>access((files,bytes,remove,done)=>{
  if(fromScope===toScope){done(0);return;}
  const all=files.getAll();
  all.onsuccess=()=>{
   const now=Date.now();
   let count=0;
   for(const item of all.result){
    if(item.scope!==fromScope)continue;
    if(item.expires<=now){remove(item.id);continue;}
    files.put({...item,scope:toScope},item.id);
    count++;
   }
   done(count);
  };
 });
 async function moveMany(ids,toScope){
  if(typeof toScope!=='string'||!toScope)throw Error('Choose a destination Recycle Bin.');
  if(toScope===scope)throw Error('Choose a different destination session.');
  const unique=[...new Set(ids)].filter(id=>typeof id==='string'&&id);
  if(!unique.length)throw Error('Choose at least one discarded item.');
  const result=await access((files,_bytes,remove,done)=>{
   const found=[];
   let pending=unique.length,missing=false;
   const now=Date.now();
   for(const id of unique){
    const read=files.get(id);
    read.onsuccess=()=>{
     const item=read.result;
     if(item?.scope!==scope)missing=true;
     else if(item.expires<=now){remove(id);missing=true;}
     else found.push(item);
     if(--pending===0){
      if(missing){done(null);return;}
      for(const entry of found)files.put({...entry,scope:toScope},entry.id);
      done(found.map(({id:recycleId,name,kind,size,expires})=>({recycleId,name,kind,size,expires})));
     }
    };
   }
  });
  if(!result)throw Object.assign(Error('The item is no longer in the Recycle Bin.'),{code:'missing'});
  return result;
 }
 async function restore(id,apply){
  const data=await access((files,bytes,remove,done)=>{
   const row=files.get(id);
   row.onsuccess=()=>{
    if(row.result?.scope!==scope)return;
    if(row.result.expires<=Date.now()){remove(id);return;}
    const read=bytes.get(id);
    read.onsuccess=()=>done(read.result);
   };
  });
  if(data===undefined)throw Object.assign(Error('The item is no longer in the Recycle Bin.'),{code:'missing'});
  const result=await apply(data);
  await erase(id);
  return result;
 }
 function watch(notify){
  listeners.add(notify);
  return ()=>listeners.delete(notify);
 }
 return {list,add,restore,erase,eraseMany,clear,migrateScope,moveMany,watch};
}
