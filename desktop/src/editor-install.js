import {nativeUnixTime} from '../../web/shared/browser-system-time.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';
import {checkedItemAdjectives} from '../../web/petz/browser-item-file.js';
import {changedResources} from './editor-assets.js';

export const folders={palette:'palettes',texture:'textures',skin:'skinz',music:'songz',cat:'catz',dog:'dogz',pig:'pigz',bunny:'bunnyz',toy:'toyz',clothes:'clothes',sound:'sounds'};
export const overrideKind=kind=>['toy','clothes','pig','bunny'].includes(kind);
const key='petz.editor.overlays';
const adjectivesKey='petz.editor.itemAdjectives';
const breedFolders=['catz','dogz','pigz','bunnyz'];

export async function assetHash(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

// Install new standalone files into File Manager without replacing built-in
// assets. Legacy overlay entries remain readable so players can restore them.
export function editorInstaller({storage,files,configuration,application},templates){
 const entries=()=>{
  const list=JSON.parse(storage?.getItem(key)??'[]');
  if(!Array.isArray(list)||list.length>32)throw Error('Invalid appearance collection.');
  return list;
 };
 function save(list){
  const text=JSON.stringify(list);
  if(text.length>1024*1024||list.length>32)throw Error('Remove an appearance before adding another.');
  if(list.length)storage.setItem(key,text);
  else storage.removeItem(key);
 }
 function savedAdjectives(){
  const raw=storage?.getItem(adjectivesKey);
  if(!raw)return {};
  const parsed=JSON.parse(raw);
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||Object.keys(parsed).length>256)
   throw Error('Invalid item adjectives collection.');
  return parsed;
 }
 function saveAdjectives(map){
  if(!storage)return;
  const keys=Object.keys(map);
  const text=JSON.stringify(map);
  if(text.length>256*1024||keys.length>256)throw Error('Too many saved item adjective overrides.');
  if(keys.length)storage.setItem(adjectivesKey,text);
  else storage.removeItem(adjectivesKey);
 }
 function adjectives(container){
  try{
   const values=savedAdjectives()[container];
   if(!values)return undefined;
   return checkedItemAdjectives(container.startsWith('Clothes/')?'clothes':'toy',values);
  }catch{return undefined;}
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
  try{
   for(const [container,values] of Object.entries(savedAdjectives())){
    if(result.has(container))continue;
    try{
     const kind=container.startsWith('Clothes/')?'clothes':container.startsWith('Toyz/')?'toy':null;
     if(!kind)throw Error('Invalid item container.');
     result.set(container,[{type:'ADJ',values:checkedItemAdjectives(kind,values)}]);
    }catch(error){
     if(!onSkipped)throw error;
     onSkipped(error,container);
    }
   }
  }catch(error){
   if(!onSkipped)throw error;
   onSkipped(error,'itemAdjectives');
  }
  return result;
 }
 async function install(asset){
  if(asset.petz4)throw Error('Petz 4 templates are for export only.');
  const {kind,name,bytes}=asset;
  const game=application()?.localFiles;
  if(!game)throw Error('Return to a running Petz room to install.');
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
  if(['cat','dog','pig','bunny'].includes(kind)&&info.replaces!==null){
   throw Error('Built-in breeds cannot be replaced. Choose a new breed name and ID.');
  }
  if(['toy','clothes'].includes(kind)&&info.replaces!==null){
   throw Error('Built-in items cannot be replaced. Choose a new item name and ID.');
  }
  if(typeof game.snapshot==='function'){
   const snap=await game.snapshot();
   const originalFolder=snap?.folders?.find(row=>row.id===folder);
   if(originalFolder?.originals?.some(row=>row.name.toLowerCase()===name.toLowerCase())){
    throw Error('Existing built-in files cannot be replaced. Choose a new name.');
   }
  }
  const itemAdjectives=['toy','clothes'].includes(kind)&&asset.adjectives!==undefined
   ?checkedItemAdjectives(kind,asset.adjectives):undefined;
  const store=await files.openBrowserLocalFilesStore({configuration});
  try{
   const before=await store.list();
   if(['cat','dog','pig','bunny'].includes(kind)){
    const others=[];
    for(const row of before)if(breedFolders.includes(row.folder)){
     const other=await store.read(row.key);
     others.push(breeds.inspect(other.name,other.bytes));
    }
    if(breeds.clash(info,others))throw Error('This breed conflicts with another installed breed.');
   }
   if(['toy','clothes'].includes(kind)){
    for(const row of before)if(row.folder===folder){
     const other=await store.read(row.key);
     const existing=breeds.items.inspectItemFile(other.name,other.bytes,true);
     if(existing.id===info.id)throw Error('This item ID conflicts with another installed item ('+other.name+').');
    }
   }
   const now=nativeUnixTime(Date.now());
   await store.put({folder,name,bytes:bytes.slice(),stat:{ctime:now,mtime:now},replace:false});
   const rows=await store.list();
   files.setBrowserLocalFilesActive(storage,rows.length);
   files.setBrowserLocalBreedsActive(storage,rows);
  }finally{store.close();}
  if(itemAdjectives&&storage){
   const current=savedAdjectives();
   current[info.container]=itemAdjectives;
   saveAdjectives(current);
  }
  // A live refresh can fail after the durable write succeeded.
  let applied;
  try{applied=await game.sync({folder,name,...(itemAdjectives?{editorAdjectives:itemAdjectives}:{})});}catch{}
  return applied?.applied?'Added to File Manager.':'Saved in File Manager. Restart Petz to load the file.';
 }
 return {install,entries,remove,overrides,appearance,adjectives};
}
