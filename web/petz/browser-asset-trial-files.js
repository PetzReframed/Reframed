import {checkedItemAdjectives} from './browser-item-file.js';
import {browserStorageName} from '../shared/browser-storage-filename.js';
import {browserHexActorKey,browserHexPetKey,browserHexPetState} from './browser-hex-pets.js';
import {createBrowserPetSounds,readBrowserPetSoundFolder} from './browser-pet-sounds.js';
import {isolateTrialTextureCache} from './native-texture-sources.js';
import {localFileDigest,localFileKey} from '../shared/browser-local-files-store-core.js';
import {caseTextRgb} from './browser-case-text-color.js';
import {checkLocalFile,loadLocalBreedTools,localFileFolder} from './browser-local-files-types.js';
import {readLocalSavedPet} from './browser-rehoming-pet-file.js';
import {PET_INSPECTION_MAX_BYTES} from './pet-save.js';
import {readSavedPetSections} from './browser-export-target.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from './native-garment-resource-inventory.js';

// Only the trial may override these appearance switches. Derive defaults
// from its own support files, never from the player's saved preferences.
export function copyTrialHexOptions(value={},files=[]){
 if(!value||typeof value!=='object'||Array.isArray(value)||
    Object.keys(value).some(key=>!['enableTransparency','texturedIrises','enablePaletteSwaps'].includes(key)||typeof value[key]!=='boolean'))
  throw Error('Use only boolean enableTransparency, texturedIrises and enablePaletteSwaps in hexOptions.');
 const result={...value};
 if(files.some(file=>file.folder==='textures'&&file.transparentIndex===253))result.enableTransparency??=true;
 if(files.some(file=>file.folder==='palettes'))result.enablePaletteSwaps??=true;
 return result;
}

// Snapshot bytes before a template request waits for the game to become idle.
function copyTrialFiles(files=[],petPalette){
 if(!Array.isArray(files)||files.length>32)throw Error('Invalid Playpen file list.');
 const copies=[],seen=new Set();
 let total=0;
 for(const file of files){
  const {folder,name,bytes}=file??{};
  if(!['catz','dogz','pigz','bunnyz','horsez','palettes','textures','sounds','clothes'].includes(folder)||typeof name!=='string'||
     !(bytes instanceof Uint8Array)||(total+=bytes.length)>32*1024*1024)throw Error('Invalid Playpen support file.');
  const key=localFileKey(folder,name);
  if(seen.has(key))throw Error('Duplicate Playpen file: '+name);
  seen.add(key);
  if(folder==='sounds'&&copies.some(entry=>entry.folder==='sounds'))throw Error('Choose one voice per trial.');
  if(folder==='palettes'&&petPalette===undefined&&copies.some(entry=>entry.folder==='palettes'))
   throw Error('Choose one pet palette or an empty petPalette for item palettes only.');
  const adjectives=file.adjectives===undefined?undefined:checkedItemAdjectives('clothes',file.adjectives);
  if(adjectives&&folder!=='clothes')throw Error('Invalid Playpen support file.');
  copies.push({folder,name,bytes:new Uint8Array(bytes),transparentIndex:file.transparentIndex,...(adjectives?{adjectives}:{})});
 }
 return copies;
}

// Only the first appearance belongs to the pet in the pen. Unborn pets
// have their own tables. Slot zero is reserved in the 18-entry Petz 5 table.
function wornGarments(bytes){
 const {slots:[start]}=readSavedPetSections(bytes),worn=new Set();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 for(let i=1;i<18;i++){
  const at=start+i*196,path=bytes.subarray(at+4,at+68),end=path.indexOf(0);
  if(end<=0||!bytes[at+68]||view.getInt32(at,true)!==i)continue;
  const name=String.fromCharCode(...path.subarray(0,end)).split(/[\\/]/).pop();
  worn.add('clothes/'+name.toLowerCase());
 }
 return worn;
}

function copyItemPalettes(rows=[],bytes,toy,trialClothes=new Set()){
 if(!Array.isArray(rows)||rows.length>18)throw Error('Invalid Test Pen item palettes.');
 const items=new Map();
 let worn;
 for(const row of rows){
  const {templateId,palette,addballz}=row??{};
  if(typeof templateId!=='string'||palette===undefined&&addballz===undefined||
     Object.keys(row).some(field=>!['templateId','palette','addballz'].includes(field)))
   throw Error('Choose a Test Pen item and at least one palette.');
  const key=templateId.toLowerCase();
  if(items.has(key))throw Error('Duplicate Test Pen item palette.');
  if(templateId.startsWith('Clothes/')){
   if(!bytes)throw Error('Choose a pet to test a garment.');
   worn??=wornGarments(bytes);
   if(!worn.has(key)||!trialClothes.has(key)&&!NATIVE_GARMENT_RESOURCE_INVENTORY.some(({container})=>container===templateId))
    throw Error('Choose a garment worn by the staged pet.');
  }else if(!/^Toyz\/[^\\/\0]+\.toy$/.test(templateId)||templateId!==toy&&templateId.slice(5)!==toy)
   throw Error('Choose the selected Test Pen toy.');
  items.set(key,{palette,addballz});
 }
 return items;
}

// Validate the whole request before the Test Pen changes the running game's resources.
async function prepareTrialFiles(files,prepareItem){
 if(files.length)await loadLocalBreedTools();
 const prepared=[];
 for(const {folder,name,bytes,transparentIndex,adjectives} of files){
  if(folder==='clothes'){
   if(typeof prepareItem!=='function')throw Error('Clothing trial support is unavailable.');
   const {info,resources}=await prepareItem(name,bytes);
   if(info.kind!=='clothes'||info.replaces!==null)throw Error('Choose a standalone clothing file for the trial.');
   prepared.push({folder,name:info.name,bytes,info,resources,...(adjectives?{adjectives}:{})});
   continue;
  }
  const entry=checkLocalFile(folder,name,bytes);
  if(folder==='textures'&&transparentIndex===253)entry.transparentIndex=253;
  prepared.push(entry);
 }
 return prepared;
}

// No pet exists yet to own a voice. A draft breed can bring its textures
// and a palette, using the same conflict checks and rollback as a live trial.
export function prepareDraftBreed(draftFiles){
 const copies=copyTrialFiles(draftFiles);
 const breed=file=>['catz','dogz','pigz','bunnyz','horsez'].includes(file.folder);
 if(copies.filter(breed).length!==1||copies.some(file=>file.folder==='sounds'||file.folder==='clothes'))
  throw Error('Choose one breed with optional textures and palette.');
 return async()=>{
  const files=await prepareTrialFiles(copies);
  const {info}=files.find(breed);
  if(info.petz4)throw Error('Petz 4 breed templates are for export only.');
  return {breedPath:'\\Resource\\'+info.container.replace('/','\\'),mount:context=>mountFiles(files,null,context)};
 };
}

// The worker holds its save boundary during installation and removal. Only the
// in-memory loaders run here, without publishing changes to File Manager.
async function mountFiles(files,pet,{world,fs,registry,trialOverrides,prepareLocalResource,customBreeds,bindPalettes},items,hexOptions){
 const undo=[],textures=new Map();
 async function cleanup(){
  let failure;
  while(undo.length)try{await undo.pop()();}catch(error){failure??=error;}
  if(failure)throw failure;
 }
 const conflict=name=>{throw Error('The Test Pen cannot replace an installed file: '+name);};
 try{
  if((items?.size||files.some(file=>file.folder==='palettes'))&&!world.nativePetPalettes)
   undo.push(()=>{delete world.nativePetPalettes;});
  if(typeof world?.getNativeTextureCache==='function')undo.push(isolateTrialTextureCache(world));
  for(const {folder,name,bytes} of files)if(folder==='textures'){
   const directory=localFileFolder(folder).path,path=directory+'\\'+name;
   if(!fs.directoryExists(directory))fs.createDirectory(directory);
   if(fs.fileExists(path)){
    if(!fs.fileMatches(path,bytes))conflict(name);
   }else undo.push(fs.mountReadOnlyFile({path,bytes}));
   textures.set(name.toLowerCase(),path);
  }
  // An empty trial must also hide the game's loose textures.
  if(world){
   world.trialTexturePath=path=>{
    const text=typeof path==='string'?path:String.fromCharCode(...path.subarray(0,path.indexOf(0)));
    const name=text.slice(Math.max(text.lastIndexOf('/'),text.lastIndexOf('\\'))+1);
    return textures.get(name.toLowerCase())??null;
   };
   undo.push(()=>{delete world.trialTexturePath;});
  }
  // Install palettes before the breeds that refer to them. A null file undoes
  // an addition or brings back the shipped provider for a replacement breed.
  for(const folder of ['palettes','catz','dogz','pigz','bunnyz','horsez'])for(const file of files){
   if(file.folder!==folder)continue;
   const {name,bytes,info}=file;
   if(folder==='palettes'){
    const existing=customBreeds?.palette(info.palette);
    if(existing){
     const {readPalette}=await loadLocalBreedTools();
     if(!readPalette(bytes).every((value,i)=>value===existing[i]))conflict(name);
     continue;
    }
   }else{
    const installed=fs.fileExists(info.path);
    if(installed&&fs.fileMatches(info.path,bytes))continue;
    // Replacing a failed import would also erase its diagnostic in File Manager.
    const catalog=customBreeds?.snapshot(),same=entry=>entry.fileName.toLowerCase()===name.toLowerCase();
    if((installed&&!info.replaces)||catalog?.mounted.some(same)||catalog?.failed.some(same))conflict(name);
   }
   undo.push(()=>prepareLocalResource(folder,name,null));
   await prepareLocalResource(folder,name,file);
  }
  const clothesFiles=files.filter(file=>file.folder==='clothes');
  if(clothesFiles.length){
   const [{installNativeItem,detachNativeItem,installedNativeItemTemplate},{nativeItemTemplateResources}]=
    await Promise.all([import('./native-starter-toy-module-platform.js'),import('./native-texture-resources.js')]);
   for(const {name,info,resources,adjectives} of clothesFiles){
    if(fs.fileExists(info.path)){
     const existing=installedNativeItemTemplate(registry,info.container);
     if(existing?.templateId!==info.templateId)conflict(name);
     const base=nativeItemTemplateResources(registry,info.templateId);
     const baseKeys=new Set(base.map(row=>row.type+':'+row.name.toUpperCase()));
     if(resources.some(row=>!baseKeys.has(row.type+':'+row.name.toUpperCase())))conflict(name);
     if(trialOverrides){
      const map=new Map(base.map(row=>[row.type+':'+row.name.toUpperCase(),row.bytes]));
      for(const row of resources)map.set(row.type+':'+row.name.toUpperCase(),row.bytes);
      if(adjectives)map.set('ADJ',adjectives);
      trialOverrides.set(existing.container,map);
      undo.push(()=>trialOverrides.delete(existing.container));
     }
     continue;
    }
    const unmount=fs.mountReadOnlyFile({path:info.path,bytes:new Uint8Array(1)});
    try{
     installNativeItem(registry,info,resources);
    }catch(error){
     unmount();
     throw error;
    }
    if(adjectives&&trialOverrides){
     trialOverrides.set(info.container,[{type:'ADJ',values:adjectives}]);
    }
    undo.push(()=>{
     trialOverrides?.delete(info.container);
     detachNativeItem(registry,info);
     unmount();
    });
   }
  }
  if(items?.size){
   if(!world.nativePetPalettes)await bindPalettes();
   undo.push(world.nativePetPalettes.trialItems(items));
  }
  const palette=files.find(file=>file.folder==='palettes')?.info.palette;
  const appearance=copyTrialHexOptions(hexOptions,files);
  const key=pet&&browserHexPetKey(pet.subarray(0x320,0x330));
  if(palette&&appearance.enablePaletteSwaps)appearance.petPalette=palette;
  if(Object.keys(appearance).length){
   const previous=world.nativeHexForPet;
   world.nativeHexForPet=actor=>{
    const normal=previous?.(actor)??world.nativeHexOptions;
    const identity=pet&&browserHexActorKey(actor);
    // A breed preview can draw its pet before it has a saved identity.
    // Toys also lack an identity and must retain their own rendering.
    if(identity?identity!==key:!browserHexPetState(actor))return normal;
    return {...normal,...appearance};
   };
   undo.push(()=>{if(previous===undefined)delete world.nativeHexForPet;else world.nativeHexForPet=previous;});
  }
  const voice=files.find(file=>file.folder==='sounds');
  if(voice){
   const id=voice.name;
   if(!key)throw Error('The staged pet needs a saved identity for its voice.');
   const clips=readBrowserPetSoundFolder(voice.bytes);
   for(const clip of clips)clip.sha256=await localFileDigest(clip.bytes);
   const draft=createBrowserPetSounds({folders:[{id,clips}],pets:{[key]:id}});
   const previous=world.nativePetSounds;
   world.nativePetSounds={
    list:name=>draft.list?.(name)??previous?.list?.(name),
    resolve:(...args)=>draft.resolve(...args)??previous?.resolve(...args)??null
   };
   undo.push(()=>{if(previous===undefined)delete world.nativePetSounds;else world.nativePetSounds=previous;});
  }
  return cleanup;
 }catch(error){await cleanup();throw error;}
}

export async function prepareDesktopAssetTrial({desktopBuild,desktopAssetEditor,assetTrial,assetOverrides},prepareItem){
 const pet=assetTrial?.pet;
 const missing=pet===undefined&&!assetTrial?.toy&&!assetTrial?.toyFile;
 const invalid=pet!==undefined&&(!(pet?.bytes instanceof Uint8Array)||pet.bytes.length>PET_INSPECTION_MAX_BYTES);
 if(desktopBuild!==true||desktopAssetEditor!==true||missing||invalid)
  throw Error('An editor trial requires a staged desktop pet or toy.');
 let bytes,name;
 if(pet){
  bytes=new Uint8Array(pet.bytes);
  name=readLocalSavedPet(bytes).name+'.pet';
  if(pet.name!==name&&pet.name!==browserStorageName(name))throw Error('The staged filename does not match the pet.');
 }
 const background=assetTrial.background==='transparent'?'transparent':caseTextRgb(assetTrial.background);
 if(assetTrial.background!==undefined&&!background)throw Error('Expected "transparent" or a six-digit Test Pen background color.');
 let {toy}=assetTrial;
 const {toyFile,petPalette}=assetTrial;
 // Snapshot mutable request arrays before any await boundary.
 const rawFiles=copyTrialFiles(assetTrial.files,petPalette);
 const rawClothes=new Set(rawFiles.filter(file=>file.folder==='clothes').map(file=>('clothes/'+file.name).toLowerCase()));
 const rawItemPalettes=assetTrial.itemPalettes;
 const hexOptions=copyTrialHexOptions(assetTrial.hexOptions);
 const copiedItems=toyFile===undefined?copyItemPalettes(rawItemPalettes,bytes,toy,rawClothes):null;
 const itemPaletteSnapshot=toyFile!==undefined&&Array.isArray(rawItemPalettes)?rawItemPalettes.map(row=>row&&typeof row==='object'?{...row}:row):rawItemPalettes;
 // Only the worker's item reader may supply resized resources. Ordinary
 // editor overrides are fixed-length arrays of patches to the stock file.
 for(const [,rows] of assetOverrides??[])if(!Array.isArray(rows))throw Error('Invalid trial appearance.');
 if(toyFile!==undefined){
  if(toy!==undefined||!(toyFile?.bytes instanceof Uint8Array))throw Error('Choose one trial toy.');
  const {info,resources}=await prepareItem(toyFile.name,toyFile.bytes);
  if(info.kind!=='toy')throw Error('Choose a toy file.');
  toy=info.templateId;
  assetOverrides=new Map(assetOverrides);
  const overrides=new Map(resources.map(row=>[row.type+':'+row.name.toUpperCase(),row.bytes]));
  if(toyFile.adjectives!==undefined)overrides.set('ADJ',checkedItemAdjectives('toy',toyFile.adjectives));
  assetOverrides.set(toy,overrides);
 }
 const files=await prepareTrialFiles(rawFiles,prepareItem);
 const trialClothes=new Set(files.filter(file=>file.folder==='clothes').map(({info})=>info.container.toLowerCase()));
 const items=copiedItems??copyItemPalettes(itemPaletteSnapshot,bytes,toy,trialClothes);
 if(copiedItems){
  for(const key of items.keys()){
   if(key.startsWith('clothes/')&&!trialClothes.has(key)&&!NATIVE_GARMENT_RESOURCE_INVENTORY.some(({container})=>container.toLowerCase()===key))
    throw Error('Choose a garment worn by the staged pet.');
  }
 }
 if(!pet&&(petPalette||files.some(file=>file.folder!=='textures'&&(file.folder!=='palettes'||!items.size))))
  throw Error('A toy on its own can use textures and item palettes only.');
 const palettes=files.filter(file=>file.folder==='palettes');
 if(petPalette!==undefined&&petPalette!==''&&!palettes.some(file=>file.info.palette===petPalette))
  throw Error('Choose a pet palette supplied with the trial.');
 if(items.size){
  const {readPalette}=await loadLocalBreedTools();
  const tables=new Map(palettes.map(file=>[file.info.palette,readPalette(file.bytes)]));
  function resolve(name){
   if(name===undefined)return undefined;
   if(name==='')return null;
   if(!tables.has(name))throw Error('Choose an item palette supplied with the trial.');
   return tables.get(name);
  }
  for(const row of items.values()){
   row.palette=resolve(row.palette);
   row.addballz=resolve(row.addballz);
  }
 }
 // Only the pet palette needs a name in the breed registry. With no
 // explicit choice a lone palette keeps its original pet-wide meaning.
 const mounted=petPalette===undefined?files:files.filter(file=>file.folder!=='palettes'||file.info.palette===petPalette);
 const breedPaths=mounted.filter(file=>['catz','dogz','pigz','bunnyz','horsez'].includes(file.folder))
  .map(({info})=>('\\Resource\\'+info.container.replace('/','\\')).toLowerCase());
 return {pet:pet&&{name,bytes},toy,background,assetOverrides,breedPaths,mount:context=>mountFiles(mounted,bytes,context,items,hexOptions)};
}
