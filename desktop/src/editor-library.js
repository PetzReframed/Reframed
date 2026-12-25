import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {folders,overrideKind,assetHash} from './editor-install.js';
import {targetNames} from './editor-target.js';
import {savedPetFilename} from './editor-pets.js';

// Keep draft bytes out of the mounted game folders. A directory listing only
// reads the index, even when the player has saved large voice packs.
async function access(mode,work){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('petz-editor',1);
  request.onupgradeneeded=()=>{
   request.result.createObjectStore('index',{keyPath:'id'});
   request.result.createObjectStore('drafts',{autoIncrement:true});
  };
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>resolve(request.result);
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(['index','drafts'],mode);
   const index=tx.objectStore('index'),drafts=tx.objectStore('drafts');
   let read;
   tx.oncomplete=()=>resolve(read?.result);
   tx.onabort=()=>reject(tx.error??Error('Could not update the Editor folder.'));
   try{read=work(index,drafts);}
   catch(error){tx.abort();reject(error);}
  });
 }finally{db.close();}
}

export function editorLibrary({application,files,configuration},installer,templates){
 async function save(snapshot){
  const {assets,target}=snapshot,{kind,name}=assets.at(-1);
  const size=assets.reduce((n,file)=>n+file.bytes.length+(file.legacyOriginal?.length??0),0);
  let savedName;
  await access('readwrite',(index,drafts)=>{
   const write=drafts.add(snapshot);
   write.onsuccess=()=>{
    savedName=name+' ('+write.result+')';
    index.add({id:'draft:'+write.result,name:savedName,kind,size,target:targetNames[target],installed:false});
   };
  });
  return savedName;
 }
 async function remove({id}){
  if(!id.startsWith('draft:'))throw Error('Remove installed files from their game folder.');
  await access('readwrite',(index,drafts)=>{
   drafts.delete(Number(id.slice(6)));
   index.delete(id);
  });
 }
 // Index confirmed installations by identity. File Manager still owns the
 // real file, including any later saves of a pet.
 async function installed({kind,name,bytes,templateId}){
  // Import may assign a fresh GUID when the source was a copy of another pet.
  let identity;
  if(kind==='pet'){
   const game=application().localFiles;
   const {pets}=await game.snapshot();
   const pet=pets.find(row=>row.file.toLowerCase()===name.toLowerCase());
   identity=pet?.hexPetKey??browserHexPetKey((await game.pets('read',{file:name})).bytes?.subarray(0x320,0x330));
   if(!identity)throw Error('The installed pet has no permanent identity.');
  }else identity=await assetHash(bytes);
  const id='installed:'+kind+':'+name.toLowerCase();
  await access('readwrite',index=>index.put({id,kind,name,templateId,identity,installed:true,target:targetNames.reframed}));
 }
 async function list({rows,game}){
  const items=await access('readonly',index=>index.getAll()),result=[];
  for(const item of items){
   if(!item.installed){result.push(item);continue;}
   const {kind,name,identity}=item;
   if(kind==='pet'){
    const pet=game?.pets?.find(p=>p.file.toLowerCase()===name.toLowerCase()&&(!p.hexPetKey||identity===p.hexPetKey));
    if(pet)result.push({...item,name:pet.file,size:pet.size});
   }else{
    const file=rows.find(r=>r.folder===(kind==='playscene'?'area':folders[kind])&&r.name.toLowerCase()===name.toLowerCase());
    if(file&&file.id===identity)result.push({...item,key:file.key,name:file.name,size:file.size});
   }
  }
  // A broken appearance can be reset from the editor. Keep independent
  // drafts available while the player repairs that collection.
  let appearances;
  try{appearances=installer.entries();}catch{return result;}
  for(const row of appearances){
   if(!overrideKind(row?.kind))continue;
   const {kind,templateId}=row;
   const template=templates.templates(kind).find(row=>row.id===templateId);
   if(template)result.push({id:'appearance:'+templateId,templateId,name:template.name,kind,installed:true,target:targetNames.reframed});
  }
  return result;
 }
 async function read(entry){
  const {id,kind,name,templateId}=entry;
  if(!entry.installed){
   const saved=await access('readonly',(_,drafts)=>drafts.get(Number(id.slice(6))));
   if(!saved)throw Error('This draft is no longer in the Editor folder.');
   return saved;
  }
  const game=application()?.localFiles;
  let file;
  if(id.startsWith('appearance:'))file=await installer.appearance(templateId);
  else if(kind==='pet')file=await game?.pets('read',{file:name});
  else if(kind==='playscene')file=await game?.playscene('read',{name});
  else{
   const store=await files.openBrowserLocalFilesStore({configuration});
   try{file=await store.read(entry.key);}finally{store.close();}
   if(file?.id!==entry.identity)throw Error('The installed file changed. Refresh File Manager.');
   if((kind==='toy'||kind==='clothes')&&installer.adjectives){
    const adj=installer.adjectives((kind==='clothes'?'Clothes/':'Toyz/')+name);
    if(adj)file={...file,adjectives:adj};
   }
  }
  if(!file?.bytes)throw Error('This installed file is no longer available.');
  if(kind==='playscene'&&await assetHash(file.bytes)!==entry.identity)throw Error('The playscene changed. Refresh File Manager.');
  if(kind==='pet'&&browserHexPetKey(file.bytes.subarray(0x320,0x330))!==entry.identity)
   throw Error('The pet changed. Refresh File Manager.');
  const filename=kind==='pet'?savedPetFilename(file.bytes):name;
  return {target:'reframed',assets:[{kind,name:filename,bytes:file.bytes,assetId:'draft-1',templateId,...(file.adjectives?{adjectives:file.adjectives}:{})}]};
 }
 return {save,remove,installed,list,read};
}
