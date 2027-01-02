import {nativeUnixTime} from '../../web/shared/browser-system-time.js';
import {checkLocalFile,loadLocalBreedTools} from '../../web/petz/browser-local-files-types.js';
import {checkedItemAdjectives} from '../../web/petz/browser-item-file.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {inspectLnzFields} from '../../web/petz/editor/lnz-fields.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {changedResources} from './editor-assets.js';

export const folders={palette:'palettes',texture:'textures',skin:'skinz',music:'songz',cat:'catz',dog:'dogz',pig:'pigz',bunny:'bunnyz',horse:'horsez',toy:'toyz',clothes:'clothes',sound:'sounds'};
export const overrideKind=kind=>['toy','clothes','pig','bunny'].includes(kind);
const key='petz.editor.overlays';
const adjectivesKey='petz.editor.itemAdjectives';
const breedKinds=['cat','dog','pig','bunny','horse'];
const itemKinds=['toy','clothes'];
const breedFolders=['catz','dogz','pigz','bunnyz','horsez'];
// Install loose textures and palettes before breeds, clothes and voices, and
// install all supporting files before pets so live rescans find them immediately.
const installPriority={texture:0,palette:1,cat:2,dog:2,pig:2,bunny:2,horse:2,clothes:3,toy:3,sound:4,skin:5,music:5};

export async function assetHash(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

function canonicalSoundPath(value){
 return String(value).trim().replaceAll('/','\\').replace(/^\\?/,'\\').toLowerCase()
  .replace(/^\\resource\\(cat|dog)z(?=\\|$)/,'\\ptzfiles\\$1');
}

function petInstallNeeds(petAsset,allAssets){
 let pet;
 try{pet=inspectPetAppearance(petAsset.bytes);}catch{return null;}
 let texturedIrises=false,hasPalette=Boolean(petAsset.paletteDraft),rawSoundPath=null;
 const usedTextures=new Set();
 for(const stage of ['adult','juvenile']){
  const {offset,byteLength}=pet.appearance[stage];
  const lnz=inspectLnzFields(petAsset.bytes.subarray(offset,offset+byteLength));
  for(const row of lnz.sections.get('texture list')??[]){
   const name=row.text.split(/\s+/)[0]?.split(/[\\/]/).pop();
   if(name)usedTextures.add(name.toLowerCase());
  }
  const eyes=lnz.sections.get('eyes');
  if(eyes?.length>=2){
   for(const token of eyes[1].tokens??[]){
    const irisId=token.value;
    if(Number.isInteger(irisId)&&lnz.balls[irisId]){
     const tex=lnz.findBallToken(irisId,'texture');
     if(tex&&tex.value>=0)texturedIrises=true;
    }
   }
  }
  if(stage==='adult'&&lnz.sections.get('palette')?.[0]?.text)hasPalette=true;
  rawSoundPath??=lnz.sections.get('sounds')?.[0]?.text??null;
 }
 const breedAsset=petAsset.breedDraft?allAssets.find(a=>a.assetId===petAsset.breedDraft):null;
 const linkedTexIds=new Set([
  ...Object.values(petAsset.textureDrafts??{}),
  ...Object.values(breedAsset?.textureDrafts??{})
 ]);
 const enableTransparency=allAssets.some(a=>
  a.kind==='texture'&&a.transparentIndex===253&&(
   usedTextures.has(a.name.toLowerCase())||
   (a.assetId&&linkedTexIds.has(a.assetId))
  )
 );
 let voiceAsset=petAsset.soundDraft?allAssets.find(a=>a.assetId===petAsset.soundDraft&&a.kind==='sound'):null;
 if(!voiceAsset&&rawSoundPath){
  const wanted=canonicalSoundPath(rawSoundPath);
  voiceAsset=allAssets.find(a=>{
   if(a.kind!=='sound')return false;
   try{return readBrowserPetSoundFolder(a.bytes).list?.path===wanted;}catch{return false;}
  })??null;
 }
 return {texturedIrises,enableTransparency,hasPalette,voiceName:voiceAsset?.name??null};
}

// Install new standalone files and their required dependencies into File Manager
// without replacing built-in assets. Legacy overlay entries remain readable so
// players can restore them.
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

 async function applyPetPostInstall(game,petAsset,allAssets){
  if(typeof game.snapshot!=='function')return;
  const needs=petInstallNeeds(petAsset,allAssets);
  if(!needs)return;
  let snap;
  try{snap=await game.snapshot();}catch{return;}
  const petRow=snap?.pets?.find(row=>row.file.toLowerCase()===petAsset.name.toLowerCase());
  let petKey=petRow?.hexPetKey??null;
  if(!petKey&&typeof game.pets==='function'){
   try{
    const saved=await game.pets('read',{file:petAsset.name});
    if(saved?.bytes?.length>=0x330)petKey=browserHexPetKey(saved.bytes.subarray(0x320,0x330));
   }catch{}
  }
  if(!petKey&&petAsset.bytes?.length>=0x330)petKey=browserHexPetKey(petAsset.bytes.subarray(0x320,0x330));
  if(!petKey)return;
  if(needs.voiceName&&typeof game.setPetSounds==='function'&&snap?.petSounds?.folders?.includes(needs.voiceName)){
   try{
    await game.setPetSounds({
     pets:{...snap.petSounds.pets,[petKey]:needs.voiceName},
     breeds:snap.petSounds.breeds
    });
   }catch{}
  }
  const paletteSwapNeeded=needs.hasPalette&&snap?.hex?.options?.enablePaletteSwaps===false;
  if((needs.enableTransparency||needs.texturedIrises||paletteSwapNeeded)&&petRow?.file&&typeof game.hexApply==='function'){
   const current=snap?.hex?.pets?.find(row=>row.key===petKey)?.options??{};
   const next={...current};
   if(needs.enableTransparency)next.enableTransparency=true;
   if(needs.texturedIrises)next.texturedIrises=true;
   if(paletteSwapNeeded)next.enablePaletteSwaps=true;
   try{await game.hexApply(petRow.file,next,petKey);}catch{}
  }
 }

 async function installAll(primaryAssets,supportAssets=[]){
  if(!Array.isArray(primaryAssets)||!primaryAssets.length)throw Error('Choose at least one draft to install.');
  const game=application()?.localFiles;
  if(!game)throw Error('Return to a running Petz room to install.');
  const primarySet=new Set(primaryAssets);
  const all=[];
  for(const candidate of [...supportAssets,...primaryAssets]){
   if(!candidate)continue;
   if(candidate.petz4||candidate.kind==='wallpaper')throw Error('Petz 4 templates are for export only.');
   if(candidate.previewOnly)throw Error('Custom preview drafts cannot be installed.');
   if(!all.includes(candidate))all.push(candidate);
  }
  const storeCandidates=[],playscenes=[],pets=[];
  for(const asset of all){
   if(asset.kind==='pet')pets.push(asset);
   else if(asset.kind==='playscene')playscenes.push(asset);
   else if(folders[asset.kind])storeCandidates.push(asset);
   else throw Error('No installer for this kind.');
  }
  storeCandidates.sort((a,b)=>(installPriority[a.kind]??9)-(installPriority[b.kind]??9));

  const snap=typeof game.snapshot==='function'?await game.snapshot():null;
  const seenPetNames=new Set();
  for(const pet of pets){
   const lower=pet.name.toLowerCase();
   if(seenPetNames.has(lower))throw Error('Choose distinct pet names before installing.');
   seenPetNames.add(lower);
   if(snap?.pets?.some(row=>row.file.toLowerCase()===lower)){
    throw Error('Pet could not be added. A pet named '+pet.name.replace(/\.pet$/i,'')+' already exists.');
   }
  }
  const seenSceneNames=new Set();
  for(const scene of playscenes){
   const lower=scene.name.toLowerCase();
   if(seenSceneNames.has(lower))throw Error('Choose distinct playscene names before installing.');
   seenSceneNames.add(lower);
   if(snap?.playscenes?.some(row=>row.name.toLowerCase()===lower)){
    throw Error('Playscene could not be added. Check for a duplicate name.');
   }
  }

  const plannedStore=[];
  let allStoreApplied=true;
  if(storeCandidates.length){
   const breeds=await loadLocalBreedTools();
   const bySlot=new Map();
   for(const asset of storeCandidates){
    const folder=folders[asset.kind];
    const {info}=checkLocalFile(folder,asset.name,asset.bytes);
    if(breedKinds.includes(asset.kind)&&info.replaces!==null){
     throw Error('Built-in breeds cannot be replaced. Choose a new breed name and ID.');
    }
    if(itemKinds.includes(asset.kind)&&info.replaces!==null){
     throw Error('Built-in items cannot be replaced. Choose a new item name and ID.');
    }
    const originalFolder=snap?.folders?.find(row=>row.id===folder);
    if(originalFolder?.originals?.some(row=>row.name.toLowerCase()===asset.name.toLowerCase())){
     throw Error('Existing built-in files cannot be replaced. Choose a new name.');
    }
    const digest=await assetHash(asset.bytes);
    const slotKey=folder+'/'+asset.name.toLowerCase();
    const prior=bySlot.get(slotKey);
    if(prior){
     if(prior.digest!==digest)throw Error('Two required files share the name '+asset.name+' with different contents.');
     if(!prior.itemAdjectives&&itemKinds.includes(asset.kind)&&asset.adjectives!==undefined){
      prior.itemAdjectives=checkedItemAdjectives(asset.kind,asset.adjectives);
     }
     continue;
    }
    const itemAdjectives=itemKinds.includes(asset.kind)&&asset.adjectives!==undefined
     ?checkedItemAdjectives(asset.kind,asset.adjectives):undefined;
    const entry={asset,folder,info,digest,itemAdjectives,alreadyStored:false};
    bySlot.set(slotKey,entry);
    plannedStore.push(entry);
   }

   const store=await files.openBrowserLocalFilesStore({configuration});
   try{
    const before=await store.list();
    const existingBreeds=[],existingItemsByFolder=new Map();
    for(const row of before){
     const matchingPlan=plannedStore.find(p=>p.folder===row.folder&&p.asset.name.toLowerCase()===row.name.toLowerCase());
     if(matchingPlan){
      const stored=await store.read(row.key);
      const sameBytes=Boolean(stored)&&(stored.id===matchingPlan.digest||await assetHash(stored.bytes)===matchingPlan.digest);
      if(!sameBytes){
       throw Error(matchingPlan.asset.name+' is already installed in File Manager with different contents.');
      }
      // Reuse an identical dependency or file already present in File Manager.
      if(all.length===1&&primarySet.has(matchingPlan.asset)){
       throw Error(matchingPlan.asset.name+' is already installed in File Manager.');
      }
      matchingPlan.alreadyStored=true;
      continue;
     }
     if(breedFolders.includes(row.folder)){
      const other=await store.read(row.key);
      if(other)existingBreeds.push(breeds.inspect(other.name,other.bytes));
     }
     if(row.folder==='toyz'||row.folder==='clothes'){
      const other=await store.read(row.key);
      if(other){
       const inspected=breeds.items.inspectItemFile(other.name,other.bytes,true);
       const list=existingItemsByFolder.get(row.folder)??[];
       list.push({name:other.name,id:inspected.id});
       existingItemsByFolder.set(row.folder,list);
      }
     }
    }

    const batchBreeds=[];
    const batchItemsByFolder=new Map();
    for(const plan of plannedStore){
     if(plan.alreadyStored)continue;
     if(breedKinds.includes(plan.asset.kind)){
      if(breeds.clash(plan.info,[...existingBreeds,...batchBreeds])){
       throw Error('This breed conflicts with another installed breed ('+plan.asset.name+').');
      }
      batchBreeds.push(plan.info);
     }
     if(itemKinds.includes(plan.asset.kind)){
      const existingList=existingItemsByFolder.get(plan.folder)??[];
      const batchList=batchItemsByFolder.get(plan.folder)??[];
      const hit=[...existingList,...batchList].find(other=>other.id===plan.info.id);
      if(hit)throw Error('This item ID conflicts with another installed item ('+hit.name+').');
      batchList.push({name:plan.asset.name,id:plan.info.id});
      batchItemsByFolder.set(plan.folder,batchList);
     }
    }

    const toWrite=plannedStore.filter(plan=>!plan.alreadyStored);
    if(toWrite.length){
     const now=nativeUnixTime(Date.now());
     for(const plan of toWrite){
      await store.put({
       folder:plan.folder,
       name:plan.asset.name,
       bytes:plan.asset.bytes.slice(),
       stat:{ctime:now,mtime:now},
       replace:false
      });
     }
     const rows=await store.list();
     files.setBrowserLocalFilesActive(storage,rows.length);
     files.setBrowserLocalBreedsActive(storage,rows);
    }
   }finally{store.close();}

   const adjectiveUpdates=plannedStore.filter(plan=>plan.itemAdjectives);
   if(adjectiveUpdates.length&&storage){
    const current=savedAdjectives();
    for(const plan of adjectiveUpdates)current[plan.info.container]=plan.itemAdjectives;
    saveAdjectives(current);
   }
   for(const plan of plannedStore){
    let applied;
    try{
     applied=await game.sync({
      folder:plan.folder,
      name:plan.asset.name,
      ...(plan.itemAdjectives?{editorAdjectives:plan.itemAdjectives}:{})
     });
    }catch{}
    if(!applied?.applied)allStoreApplied=false;
   }
  }

  for(const scene of playscenes){
   const result=await game.playscene('add',{name:scene.name,bytes:scene.bytes.slice(),replace:false});
   if(!result.ok)throw Error('Playscene could not be added. Check for a duplicate name.');
  }

  let allPetsReady=true;
  for(const pet of pets){
   const result=await game.pets('import5',{name:pet.name,bytes:pet.bytes.slice()});
   if(!result.ok)throw Error('Pet could not be added. Check for a duplicate name and the required breed.');
   if(!result.ready)allPetsReady=false;
   await applyPetPostInstall(game,pet,all);
  }

  const installedAssets=[
   ...plannedStore.map(plan=>plan.asset),
   ...playscenes,
   ...pets
  ];
  let message;
  if(all.length===1){
   const [only]=all;
   if(only.kind==='pet')message=allPetsReady?'Added to Petz.':'Pet saved. Check the required breed in File Manager.';
   else if(only.kind==='playscene')message='Playscene added to File Manager.';
   else message=allStoreApplied?'Added to File Manager.':'Saved in File Manager. Restart Petz to load the file.';
  }else if(pets.length===1&&primaryAssets.length===1&&primaryAssets[0].kind==='pet'){
   const extra=installedAssets.length-1;
   const suffix=' (with '+extra+' required '+(extra===1?'asset':'assets')+').';
   message=(allPetsReady&&allStoreApplied?'Added to Petz':'Pet and files saved in File Manager')+suffix;
  }else{
   const count=installedAssets.length;
   message=(allPetsReady&&allStoreApplied?'Added ':'Saved ')+count+' files in File Manager'+(allPetsReady&&allStoreApplied?'.':'. Restart Petz to load pending files.');
  }
  return {message,installed:installedAssets};
 }

 async function install(asset,support=[]){
  const {message}=await installAll([asset],support);
  return message;
 }

 return {install,installAll,entries,remove,overrides,appearance,adjectives};
}
