import {nativeUnixTime} from '../../web/shared/browser-system-time.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';
import {changedResources} from './editor-assets.js';

export const folders={palette:'palettes',texture:'textures',skin:'skinz',music:'songz',cat:'catz',dog:'dogz',sound:'sounds'};
export const overrideKind=kind=>['toy','clothes','pig','bunny'].includes(kind);
const key='petz.editor.overlays';

export async function assetHash(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

// Persist the edits and the template identity, never a complete game module.
// Replay the edit against verified installed bytes on every start.
export function editorInstaller({storage,files,configuration,application},templates){
 const entries=()=>{
  const list=JSON.parse(storage.getItem(key)??'[]');
  if(!Array.isArray(list)||list.length>32)throw Error('Invalid appearance collection.');
  return list;
 };
 function save(list){
  const text=JSON.stringify(list);
  if(text.length>1024*1024||list.length>32)throw Error('Remove an appearance before adding another.');
  if(list.length)storage.setItem(key,text);
  else storage.removeItem(key);
 }
 async function publish(entry,resources,previous){
  if(entry.kind!=='toy'&&entry.kind!=='clothes')return false;
  const folder=entry.kind==='toy'?'toyz':'clothes',name=entry.templateId.split('/').pop();
  try{
   const result=await application()?.localFiles?.sync({folder,name,editorAppearance:resources});
   if(!result?.applied)throw Error(result?.reason||'The game is busy. Try again in a moment.');
   return true;
  }catch(error){save(previous);throw error;}
 }
 async function remove(id){
  if(id===null){storage.removeItem(key);return false;}
  const previous=entries(),entry=previous.find(row=>row.templateId===id);
  if(!entry)throw Error('This appearance was removed.');
  save(previous.filter(row=>row!==entry));
  return publish(entry,null,previous);
 }
 function differences(original,bytes){
  const edits=[];
  for(let i=0;i<bytes.length;i++){
   if(original[i]===bytes[i])continue;
   let end=i+1;
   while(end<bytes.length&&original[end]!==bytes[end])end++;
   edits.push([i,Array.from(bytes.subarray(i,end))]);
   if(edits.length>32000)throw Error('Appearance has too many changes.');
   i=end-1;
  }
  return edits;
 }
 async function replay({kind,templateId,sha256,edits,adjectives}){
  if(!overrideKind(kind))throw Error('Unsupported appearance.');
  const original=await templates.template(kind,templateId);
  if(await assetHash(original)!==sha256)throw Error('The installed template changed. Rebuild this appearance.');
  const bytes=original.slice();
  for(const [offset,values] of edits)bytes.set(values,offset);
  return {bytes,adjectives,resources:changedResources({kind,templateId,bytes,adjectives},original)};
 }
 async function appearance(id){
  const entry=entries().find(row=>row.templateId===id);
  if(!entry)throw Error('This appearance was removed.');
  return replay(entry);
 }
 async function overrides(onSkipped){
  const result=new Map();
  for(const entry of entries()){
   try{
    result.set(entry.templateId,(await replay(entry)).resources);
   }catch(error){
    if(!onSkipped)throw error;
    onSkipped(error,entry?.templateId);
   }
  }
  return result;
 }
 async function install(asset){
  if(asset.petz4)throw Error('Petz 4 templates are for export only.');
  const {kind,name,bytes,templateId}=asset;
  const game=application()?.localFiles;
  if(!game)throw Error('Return to a running Petz room to install.');
  if(overrideKind(kind)){
   const original=await templates.template(kind,templateId);
   const resources=changedResources(asset,original);
   const sha256=await assetHash(original),previous=entries();
   const entry={kind,templateId,sha256,edits:differences(original,bytes),adjectives:asset.adjectives};
   save([...previous.filter(row=>row.templateId!==templateId),entry]);
   if(await publish(entry,resources,previous))return 'Appearance saved. Take the item out again to see the change.';
   return 'Appearance saved. Restart Petz to apply it.';
  }
  if(kind==='pet'){
   const result=await game.pets('import5',{name,bytes:bytes.slice()});
   if(!result.ok)throw Error('Pet could not be added. Check for a duplicate name and the required breed.');
   return result.ready?'Added to Petz.':'Pet saved. Check the required breed in File Manager.';
  }
  if(kind==='playscene'){
   const result=await game.playscene('add',{name,bytes:bytes.slice(),replace:false});
   if(!result.ok)throw Error('Playscene could not be added. Check for a duplicate name.');
   return 'Playscene added to File Manager.';
  }
  const folder=folders[kind];
  if(!folder)throw Error('No installer for this kind.');
  const breeds=await loadLocalBreedTools();
  const {info}=checkLocalFile(folder,name,bytes);
  const store=await files.openBrowserLocalFilesStore({configuration});
  try{
   const before=await store.list();
   if(kind==='cat'||kind==='dog'){
    const others=[];
    for(const row of before)if(row.folder==='catz'||row.folder==='dogz'){
     const other=await store.read(row.key);
     others.push(breeds.inspect(other.name,other.bytes));
    }
    if(breeds.clash(info,others))throw Error('This breed conflicts with another installed breed.');
   }
   const now=nativeUnixTime(Date.now());
   await store.put({folder,name,bytes:bytes.slice(),stat:{ctime:now,mtime:now},replace:false});
   const rows=await store.list();
   files.setBrowserLocalFilesActive(storage,rows.length);
   files.setBrowserLocalBreedsActive(storage,rows);
  }finally{store.close();}
  // A live refresh can fail after the durable write succeeded.
  let applied;
  try{applied=await game.sync({folder,name});}catch{}
  return applied?.applied?'Added to File Manager.':'Saved in File Manager. Restart Petz to load the file.';
 }
 return {install,entries,remove,overrides,appearance};
}
