import {LOCAL_FILE_HEAD_BYTES,LocalFileError} from './browser-local-files-core.js';
import {localFileBlob,localFileDigest,localFileKey,localFileTimes} from './browser-local-files-store-core.js';
import {crc32} from './browser-file-backup.js';

const root='/__desktop/resources';
const headers={'X-Reframed-Resources':'1'};
const fail=(code,detail)=>{throw new LocalFileError(code,detail);};
const address=(folder,name)=>root+'/'+encodeURIComponent(folder)+'/'+encodeURIComponent(name);
const etag=id=>'"'+id+'"';
const compare=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
async function mapConcurrent(items,limit,fn){
 const out=new Array(items.length);let next=0;
 async function worker(){while(next<items.length){const i=next++;out[i]=await fn(items[i],i);}}
 await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));
 return out;
}

export function createDesktopLocalFiles({kinds,limits,fetch=globalThis.fetch}){
 let closed=false;
 async function request(url,options={}){
  if(closed)fail('store','closed');
  const response=await fetch(url,{...options,cache:'no-store',headers:{...headers,...options.headers}});
  if(response.status===404)fail('missing');
  if(response.status===409||response.status===412)fail('exists',decodeURIComponent(url.split('/').at(-1)));
  if(!response.ok){const body=await response.json().catch(()=>({}));fail('store',body.detail||String(response.status));}
  return response;
 }
 let resourcePath='',lastInventory=new Map();
 async function list(){
  const inventory=await (await request(root)).json();resourcePath=inventory.path;
  const rows=inventory.files.filter(f=>kinds.kept(f.folder)).map(f=>({
   folder:f.folder,name:f.name,id:f.id,size:f.size,key:localFileKey(f.folder,f.name),
   stat:{mtime:Math.floor(f.modifiedMs/1000),ctime:Math.floor((f.createdMs??f.modifiedMs)/1000)}
  })).sort(compare);
  lastInventory=new Map(rows.map(row=>[row.key,row]));
  return rows;
 }
 async function snapshot(row){
  const blob=await (await request(address(row.folder,row.name),{headers:{'If-Match':etag(row.id)}})).blob();
  if(blob.size>limits.fileBytes)fail('too-large',String(limits.fileBytes/1048576));
  if(blob.size!==row.size)fail('stored','size');
  return blob;
 }
 async function checked(row){
  await kinds.prepare?.([row.folder]);
  const blob=await snapshot(row),bytes=new Uint8Array(await blob.arrayBuffer());
  if(bytes.length!==row.size||await localFileDigest(bytes)!==row.id)fail('stored','checksum');
  const found=kinds.checkStored(row.folder,row.name,bytes);
  return {file:{...row,bytes,blob},found};
 }
 async function read(key){
  const cached=lastInventory.get(key);
  if(cached){
   try{return (await checked(cached)).file;}
   catch(error){if(error.code!=='exists'&&error.code!=='missing')throw error;}
  }
  const row=(await list()).find(r=>r.key===key);
  return row?(await checked(row)).file:null;
 }
 async function selected(rows,select,wantBlob){
  const chosen=rows.filter(select),files=[],damaged=[];
  if(!chosen.length)return {files,damaged};
  await kinds.prepare?.([...new Set(chosen.map(row=>row.folder))]);
  const outcomes=await mapConcurrent(chosen,8,async row=>{
   try{
    if(wantBlob&&kinds.checkHead){
     const blob=await snapshot(row);
     const head=new Uint8Array(await blob.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer());
     kinds.checkHead(row.folder,row.name,head,row.size);
     return {file:{...row,blob}};
    }
    return {file:(await checked(row)).file};
   }catch(error){return {damaged:{folder:row.folder,name:row.name,code:error.code??'stored'}};}
  });
  for(const outcome of outcomes){if(outcome.file)files.push(outcome.file);else damaged.push(outcome.damaged);}
  return {files,damaged};
 }
 async function readVerifiedBytes(keys){
  if(!keys.length)return {files:[],damaged:[]};
  const wanted=new Set(keys);
  const rows=lastInventory.size&&keys.every(k=>lastInventory.has(k))?[...wanted].map(k=>lastInventory.get(k)).sort(compare):(await list()).filter(r=>wanted.has(r.key));
  const files=[],damaged=[];
  const outcomes=await mapConcurrent(rows,8,async row=>{
   try{
    const blob=await snapshot(row),bytes=new Uint8Array(await blob.arrayBuffer());
    if(bytes.length!==row.size||await localFileDigest(bytes)!==row.id)fail('stored','checksum');
    return {file:{...row,bytes,blob}};
   }catch(error){
    if(error.code==='exists'||error.code==='missing'){
     try{
      const refreshed=(await list()).find(r=>r.key===row.key);
      if(!refreshed)return {damaged:{folder:row.folder,name:row.name,code:'missing'}};
      const blob=await snapshot(refreshed),bytes=new Uint8Array(await blob.arrayBuffer());
      if(bytes.length!==refreshed.size||await localFileDigest(bytes)!==refreshed.id)fail('stored','checksum');
      return {file:{...refreshed,bytes,blob}};
     }catch(retryError){error=retryError;}
    }
    return {damaged:{folder:row.folder,name:row.name,code:error.code??'stored'}};
   }
  });
  for(const outcome of outcomes){if(outcome.file)files.push(outcome.file);else damaged.push(outcome.damaged);}
  return {files,damaged};
 }
 function fitsRows(rows,entries,replace=false){
  if(!kinds.folderLimits)return true;
  const files=new Map(rows.map(row=>[row.key,row]));
  for(const entry of entries){
   const key=localFileKey(entry.folder,entry.name);
   if(replace||!files.has(key))files.set(key,entry);
  }
  for(const folder of new Set(entries.map(entry=>entry.folder))){
   const cap=kinds.folderLimits(folder);
   if(!cap)continue;
   const here=[...files.values()].filter(row=>row.folder===folder);
   if(here.length>cap.files)fail('folder-count',String(cap.files));
   if(here.reduce((sum,row)=>sum+row.size,0)>cap.totalBytes)fail('folder-quota',String(cap.totalBytes/1048576));
  }
  return true;
 }
 async function put({folder,name,bytes,stat,replace=false}){
  await kinds.prepare?.([folder]);kinds.check(folder,name,bytes);
  const rows=await list(),key=localFileKey(folder,name),old=rows.find(r=>r.key===key);
  if(old&&!replace)fail('exists',name);
  stat=localFileTimes(stat);
  fitsRows(rows,[{folder,name,size:bytes.length}],replace);
  const conditions=old?{'If-Match':etag(old.id)}:{'If-None-Match':'*'};
  await request(address(folder,old?.name??name),{method:'PUT',body:bytes,headers:{...conditions,'X-Reframed-Modified-Ms':String(stat.mtime*1000),'X-Reframed-Created-Ms':String(stat.ctime*1000)}});
  return {key,folder,name:old?.name??name,id:await localFileDigest(bytes),size:bytes.length,stat};
 }
 async function restoreFiles(entries,{exclusive=false}={}){
  if(kinds.folderLimits)fitsRows(await list(),entries);
  const manifest=[],payload=[];
  for(const entry of entries){
   const blob=localFileBlob(entry.blob??entry.bytes);
   manifest.push({folder:entry.folder,name:entry.name,size:blob.size,id:entry.id,createdMs:entry.stat.ctime*1000,modifiedMs:entry.stat.mtime*1000});payload.push(blob);
  }
  const json=new TextEncoder().encode(JSON.stringify(manifest)),length=new Uint8Array(4);
  new DataView(length.buffer).setUint32(0,json.length);
  return (await request(root+'/restore',{method:'POST',headers:exclusive?{'If-None-Match':'*'}:{},body:new Blob([length,json,...payload])})).json();
 }
 return {list,read,put,limits,get path(){return resourcePath;},records:async()=>({rows:await list(),damaged:[]}),
  handles:async keys=>{const selectedKeys=new Set(keys);const rows=lastInventory.size&&keys.every(k=>lastInventory.has(k))?[...lastInventory.values()]:await list();return selected(rows,row=>selectedKeys.has(row.key),true);},
  loadFiles:async({folders=null,keys=null}={})=>{const keySet=keys===null?null:new Set(keys);const rows=keySet&&lastInventory.size&&keys.every(k=>lastInventory.has(k))?[...lastInventory.values()]:await list();return selected(rows,row=>(!folders||folders.includes(row.folder))&&(!keySet||keySet.has(row.key)),false);},
  readVerifiedBytes,
  async inspect(folders,pick){const result=[];for(const row of await list()){if(folders.includes(row.folder)){const {found}=await checked(row);result.push(pick(found,row));}}return result;},
  async backupEntry(key){
   const row=lastInventory.get(key);
   let file;
   if(row){
    try{file=(await checked(row)).file;}
    catch(error){if(error.code!=='exists'&&error.code!=='missing')throw error;}
   }
   file??=await read(key);
   return file&&{...file,crc:crc32(file.bytes)};
  },
  async rename({key,name}){const file=await read(key);if(!file)fail('missing');if(file.name===name)return file;
   kinds.check(file.folder,name,file.bytes);
   await request(address(file.folder,file.name),{method:'POST',headers:{'Content-Type':'application/json','If-Match':etag(file.id)},body:JSON.stringify({name})});
   return {...file,name,key:localFileKey(file.folder,name)};
  },
  async remove(key,expectedId){
   const row=(await list()).find(r=>r.key===key);if(!row)fail('missing');
   if(expectedId!==undefined&&row.id!==expectedId)fail('file-changed');
   await request(address(row.folder,row.name),{method:'DELETE',headers:{'If-Match':etag(row.id)}});
   return true;
  },
  fits:async entries=>fitsRows(await list(),entries),restoreFiles,async convert(){},close(){closed=true;}
 };
}
