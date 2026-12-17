import {nativeUnixTime} from '../../web/shared/browser-system-time.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';
import {changedResources} from './editor-assets.js';

const folders={palette:'palettes',texture:'textures',cat:'catz',dog:'dogz',sound:'sounds'};
export const overrideKind=kind=>['toy','clothes','pig','bunny'].includes(kind);
const key='petz.editor.overlays';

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
 function remove(id){
  if(id===null)storage.removeItem(key);
  else save(entries().filter(entry=>entry.templateId!==id));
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
 async function overrides(){
  const result=new Map();
  for(const {kind,templateId,edits} of entries()){
   if(!overrideKind(kind))throw Error('Unsupported appearance.');
   const original=await templates.template(kind,templateId),bytes=original.slice();
   for(const [offset,values] of edits)bytes.set(values,offset);
   const rows=changedResources({kind,name:templateId.split('/').pop(),templateId,bytes},original);
   result.set(templateId,rows);
  }
  return result;
 }
 async function install(asset){
  const {kind,name,bytes,templateId}=asset;
  const game=application()?.localFiles;
  if(!game)throw Error('Return to a running Petz room to install.');
  if(overrideKind(kind)){
   const original=await templates.template(kind,templateId);
   changedResources(asset,original);
   const copy=entries().filter(entry=>entry.templateId!==templateId);
   save([...copy,{kind,templateId,edits:differences(original,bytes)}]);
   return 'Appearance saved. Restart Petz to apply it.';
  }
  if(kind==='pet'){
   const result=await game.pets('import5',{name,bytes:bytes.slice()});
   if(!result.ok)throw Error('Pet could not be added. Check for a duplicate name and the required breed.');
   return result.ready?'Added to Petz.':'Pet saved. Check the required breed in File Manager.';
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
  const applied=await game.sync({folder,name});
  return applied?.applied?'Added to File Manager.':'Saved in File Manager. Check the file there before restarting.';
 }
 return {install,entries,remove,overrides};
}
