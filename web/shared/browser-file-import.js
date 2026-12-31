// An import can span several categories. Paths here describe display folders only.
export const IMPORT_LIMITS={files:1024,entries:1536,bytes:64*1024*1024};
export const archive=/\.(?:zip|7z|rar|tar|tar\.gz|tgz|tar\.bz2|tbz2?|tar\.xz|txz)$/i;
export function importPath(path){
 const parts=path.replaceAll('\\','/').replace(/^(\.\/)+/,'').normalize('NFC').split('/');
 if(parts.length>17||parts.some((part,i)=>!part.trim()||part.length>(i===parts.length-1?255:80)||/[<>:"|?*\x00-\x1f]|\.$/.test(part.trim())))throw Error('path');
 return parts;
}

// Snapshot the handles during the drop event. Directory readers can supply many batches.
export function droppedFiles(transfer){
 const items=Array.from(transfer.items??[]).filter(item=>!item.kind||item.kind==='file');
 const entries=items.map(item=>item.webkitGetAsEntry?.()??item.getAsFile?.());
 return entries.some(entry=>entry?.isDirectory)?entries:Array.from(transfer.files??[]);
}

function decode(file,fileBytes,remaining){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./browser-file-archive-worker.js',import.meta.url),{type:'module'});
  const timer=setTimeout(()=>finish({error:'timeout'}),30000);
  function finish({files,error}){
   clearTimeout(timer);worker.terminate();
   if(files)resolve(files);else reject(Error(error||'archive'));
  }
  worker.onmessage=event=>finish(event.data);
  worker.onerror=event=>{event.preventDefault();finish({error:'archive'});};
  worker.onmessageerror=()=>finish({error:'archive'});
  try{worker.postMessage({file,fileBytes,remaining});}catch{finish({error:'archive'});}
 });
}

// Finish validating a selection before calling any of the games' storage hooks.
// Ordinary files stay on disk until their turn. Never unpack an archive inside another.
export async function prepareFileImport(sources,fileBytes,alive,refuse){
 const remaining={files:IMPORT_LIMITS.files,bytes:IMPORT_LIMITS.bytes},rows=[];
 let entries=0,compressed=0,archives=0;
 async function visit(entry,parent){
  if(!alive())return;
  if(!entry)throw Error('read');
  if(++entries>IMPORT_LIMITS.entries)throw Error('limit');
  if(entry.isDirectory){
   const prefix=parent+entry.name+'/';
   importPath(prefix+'file');
   const reader=entry.createReader();
   while(alive()){
    const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
    if(!batch.length)break;
    for(const child of batch)await visit(child,prefix);
   }
   return;
  }
  const file=entry.isFile?await new Promise((resolve,reject)=>entry.file(resolve,reject)):entry;
  const parts=importPath(parent?parent+file.name:file.webkitRelativePath||file.name);
  const name=parts.pop();
  if(archive.test(name)){
   compressed+=file.size;
   if(++archives>32||compressed>IMPORT_LIMITS.bytes||file.size>fileBytes)throw Error('limit');
   let unpacked;
   try{unpacked=await decode(file,fileBytes,remaining);}
   catch(error){
    if(!refuse)throw error;
    refuse(name,error);return;
   }
   for(const member of unpacked){
    const path=parts.concat(member.parts),leaf=path.pop();
    if(path.length>16)throw Error('path');
    remaining.bytes-=member.data.length;remaining.files--;
    rows.push({path,file:new File([member.data],leaf,{lastModified:file.lastModified}),archive:name.replace(archive,''),archiveIndex:archives});
   }
  }else{
   // A loose file over the individual limit gets its own refusal in the window.
   if(file.size<=fileBytes)remaining.bytes-=file.size;
   else if(parts.length)throw Error('limit');
   if(remaining.bytes<0||--remaining.files<0)throw Error('limit');
   rows.push({path:parts,file});
  }
 }
 for(const entry of sources)await visit(entry,'');
 if(!rows.length&&!archives)throw Error('empty');
 return rows;
}

// A WAV folder in Petz Sounds is a single selectable set. Keep sibling sets separate.
export function importGroups(rows,sounds){
 const groups=new Map();
 for(const {path,file,archive,folder,soundSet} of rows){
  const set=soundSet??(sounds&&/(?:\.wav|snd\.txt)$/i.test(file.name)?path.at(-1)||archive:null);
  const parent=set?path.slice(0,-1):path,key=JSON.stringify([parent,set,folder]);
  if(!groups.has(key))groups.set(key,{path:parent,set,folder,files:[]});
  groups.get(key).files.push(file);
 }
 return groups.values();
}
