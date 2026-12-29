import {nativeStorageName} from '../shared/browser-storage-filename.js';
import {localFileDigest} from '../shared/browser-local-files-store-core.js';
import {createDesktopLocalFiles} from '../shared/desktop-local-files.js';

const root='/__desktop/resources';
const petFolders={
 'Adopted Petz':'petz','Returned Petz':'returned','RunAway Petz':'runaway',
 'Invalid Petz II Petz':'invalid','Petz Missing Breedz':'missing-breedz'
};

export async function clearDesktopPetSaves(fetch){
 const headers={'X-Reframed-Resources':'1'};
 const listing=await fetch(root,{headers,cache:'no-store'});
 if(!listing.ok)throw Error('Cannot list desktop pet saves ('+listing.status+').');
 const petDirectories=new Set(Object.values(petFolders));
 for(const row of (await listing.json()).files){
  if(!petDirectories.has(row.folder))continue;
  const url=root+'/'+row.folder+'/'+encodeURIComponent(row.name);
  const response=await fetch(url,{method:'DELETE',headers:{...headers,'If-Match':'"'+row.id+'"'}});
  if(!response.ok&&response.status!==404)throw Error('Cannot reset '+row.name+' ('+response.status+').');
 }
}

export async function openDesktopNativeSaveStore({name,sceneDirectory,locatePet,validateName,validateBytes,validateNewName,locks=globalThis.navigator?.locks,fetch=globalThis.fetch}){
 const folders=sceneDirectory?{[sceneDirectory]:'area'}:petFolders;
 const primary=sceneDirectory??'Adopted Petz';
 const restore=createDesktopLocalFiles({kinds:{kept:folder=>Object.values(folders).includes(folder)},limits:{},fetch});
 let closed=false;
 const directoryOf=slug=>Object.keys(folders).find(directory=>folders[directory]===slug);
 const resource=(directory,name)=>root+'/'+folders[directory]+'/'+encodeURIComponent(name);
 async function request(url,options={}){
  if(closed)throw Error('Desktop save store is closed.');
  const response=await fetch(url,{...options,cache:'no-store',headers:{'X-Reframed-Resources':'1',...options.headers}});
  if(!response.ok)throw Object.assign(Error('Desktop save file operation failed ('+response.status+').'),{win32Error:response.status===404?2:response.status===409?183:32});
  return response;
 }
 function record(file){
  const directory=directoryOf(file.folder);
  if(!directory)throw Error('Unexpected desktop save folder.');
  const key=validateName(file.name);
  const path=(sceneDirectory??('C:\\Petz\\'+directory))+'\\'+nativeStorageName(file.name);
  return {...file,directory,key:directory===primary?key:directory.toLowerCase()+'/'+key,path,
   stat:{mtime:Math.trunc(file.modifiedMs/1000)|0,ctime:Math.trunc((file.createdMs??file.modifiedMs)/1000)|0}};
 }
 async function list(){
  const rows=[];
  for(const slug of Object.values(folders)){
   const result=await (await request(root+'/'+slug)).json();
   for(const file of result.files)rows.push(record(file));
  }
  return rows;
 }
 async function readBytes(row){
  const reply=await request(resource(row.directory,row.name),{headers:{'If-Match':'"'+row.id+'"'}});
  const bytes=new Uint8Array(await reply.arrayBuffer());
  if(bytes.length!==row.size||await localFileDigest(bytes)!==row.id)throw Error('Desktop save file changed during read.');
  return bytes;
 }
 async function loadFiles({budget}={}){
  const rows=await list();
  for(const row of rows){budget?.count();budget?.reserve(row.size);}
  let next=0;
  async function worker(){while(next<rows.length){const row=rows[next++];Object.assign(row,{bytes:await readBytes(row),owned:true});}}
  await Promise.all(Array.from({length:Math.min(8,rows.length)},worker));
  return rows;
 }
 function conditions(id){
  if(id===null)return {'If-None-Match':'*'};
  if(!/^[0-9a-f]{64}$/.test(id))throw Error('Expected the previous saved content ID.');
  return {'If-Match':'"'+id+'"'};
 }
 const times=stat=>stat?{'X-Reframed-Modified-Ms':String(stat.mtime*1000),'X-Reframed-Created-Ms':String(stat.ctime*1000)}:{};
 async function updated(url,options){return record((await (await request(url,options)).json()).file);}
 async function commit({name,expectedId,bytes,stat}){
  validateName(name);if(expectedId===null)validateNewName?.(name);validateBytes(bytes);
  return updated(resource(primary,name),{method:'PUT',headers:{...conditions(expectedId),...times(stat)},body:bytes});
 }
 async function rename({source,target,name,to,bytes,expectedId,stat}){
  const from=source?locatePet(source):{directory:primary,name};
  const dest=target?locatePet(target):{directory:primary,name:to};
  validateName(dest.name);
  const headers={...conditions(expectedId),...times(stat)};
  let body;
  if(bytes!==undefined){
   validateNewName?.(dest.name);validateBytes(bytes);
   if(from.name===dest.name&&from.directory===dest.directory)return commit({name:from.name,bytes,stat,expectedId});
   Object.assign(headers,{'Content-Type':'application/octet-stream','X-Reframed-Target-Name':encodeURIComponent(dest.name),'X-Reframed-Target-Folder':folders[dest.directory]});
   body=bytes;
  }else{
   headers['Content-Type']='application/json';
   body=JSON.stringify({name:dest.name,folder:folders[dest.directory]});
  }
  return updated(resource(from.directory,from.name),{method:'POST',headers,body});
 }
 async function remove({name,path,expectedId}){
  const file=path?locatePet(path):{name,directory:primary};
  if(expectedId===null){
   if((await list()).some(r=>r.directory===file.directory&&r.name.toLowerCase()===file.name.toLowerCase()))throw Error('Desktop save file changed before removal.');
   return false;
  }
  await request(resource(file.directory,file.name),{method:'DELETE',headers:conditions(expectedId)});return true;
 }
 const restoreFiles=entries=>restore.restoreFiles(entries.map(row=>({...row,folder:folders[row.directory??primary]})));
 const store={loadFiles,mountFiles:loadFiles,listNames:async()=>(await list()).map(row=>row.name.toLowerCase()),restoreFiles,commit,rename,move:rename,remove,
  async withBreedPaths(action){
   const {readSavedPetBreedPaths}=await import('./browser-rehoming-pet-file.js'),paths=new Set();
   const seen=new Set();
   for(const row of await list()){
    if(seen.has(row.id))continue;
    seen.add(row.id);
    for(const path of readSavedPetBreedPaths(await readBytes(row)))paths.add(path);
   }
   return action(paths);
  },
  async convert(){},close(){closed=true;restore.close();},diagnostics:()=>({filesystem:true})};
 if(locks){
  const reads=new Set(['loadFiles','mountFiles','listNames','withBreedPaths']);
  for(const method of [...reads,'commit','rename','move','remove','restoreFiles']){
   const execute=store[method],mode=reads.has(method)?'shared':'exclusive';
   store[method]=(...args)=>locks.request('petz-native-save-files:'+name,{mode},()=>execute(...args));
  }
 }
 return store;
}
