import {applyOddballzEggPack} from './egg-pack.js';

const manifestLimit=4*1024*1024;
const blobName=/^[a-f0-9]{64}\.bin$/;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
 byte=>byte.toString(16).padStart(2,'0')).join('');

export async function openLocalOddballzEggs(base,baseBytes,openStorage){
 // Concurrent blob reads share a connection. The last operation closes it so
 // an idle playpen does not hold up a database reset in another tab.
 let active=0,opening;
 async function withStorage(action){
  active++;
  try{
   opening??=Promise.resolve(openStorage());
   return await action(await opening);
  }finally{
   if(--active===0){
    const last=opening;opening=undefined;
    if(last)await last.then(db=>db.close(),()=>{});
   }
  }
 }
 const fingerprint=await digest(baseBytes);
 let packs;
 try{packs=await withStorage(db=>db.getEggPacks(fingerprint));}
 catch{return null;} // Storage is optional; retail eggs still work.
 const merge=(installed,pack)=>applyOddballzEggPack(base,installed,pack,fingerprint);
 let manifest;
 try{manifest=packs.reduce(merge,base);}
 catch(error){throw Object.assign(Error('Could not restore the installed Oddballz eggs.',{cause:error}),{installedEggPack:true});}
 let shipped;
 function shipsFile(name){
  shipped??=new Set(Object.values(base.files).map(row=>row.file));
  return shipped.has(name);
 }
 const localFiles=new Set();
 for(const pack of packs)for(const row of Object.values(pack.files)){
  if(!shipsFile(row.file))localFiles.add(row.file);
 }

 async function installEggPack(files){
  if(files.length>2048)throw Error('Too many files for an Oddballz egg pack.');
  const selected=new Map();
  for(const file of files){
   if(selected.has(file.name)||file.name!=='pack.json'&&!blobName.test(file.name))
    throw Error('Select pack.json and the .bin files from one prepared egg pack.');
   selected.set(file.name,file);
  }
  const descriptor=selected.get('pack.json');
  if(!descriptor||!descriptor.size||descriptor.size>manifestLimit)throw Error('Select a valid pack.json from the egg pack.');
  selected.delete('pack.json');
  const pack=JSON.parse(await descriptor.text());
  return withStorage(async db=>{
   let existing=await db.getEggPacks(fingerprint);
   merge(existing.reduce(merge,base),pack);
   const records=new Map(Object.values(pack.files).map(row=>[row.file,row]));
   if(records.size!==selected.size)throw Error('Select every .bin file listed in pack.json.');
   const blobs=new Map();
   for(const [name,row] of records){
    const file=selected.get(name);
    if(file?.size!==row.size||await digest(await file.arrayBuffer())!==row.sha256)
     throw Error('Missing or damaged egg pack file: '+name);
    if(!shipsFile(name))blobs.set(row.sha256,file);
   }
   for(;;){
    try{
     await db.installEggPack(fingerprint,pack,blobs,existing.map(p=>p.egg.code));
     return pack.egg.name;
    }catch(error){
     if(error?.code!=='oddballz-egg-roster-changed')throw error;
     const latest=await db.getEggPacks(fingerprint);
     // Installation only appends eggs. Retry only on actual progress, and
     // recheck slot ownership and shared descriptors before committing.
     if(latest.length<=existing.length)throw error;
     merge(latest.reduce(merge,base),pack);
     existing=latest;
    }
   }
  });
 }
 async function readBlob(row){
  const file=await withStorage(db=>db.getEggPackBlob(row.sha256));
  if(!file||file.size!==row.size)throw Error('Missing or damaged installed egg file: '+row.file);
  return new Uint8Array(await file.arrayBuffer());
 }
 return {manifest,hasInstalled:packs.length>0,localFiles,readBlob,installEggPack};
}
