import {browserStorageName} from '../shared/browser-storage-filename.js';
import {browserHexPetKey} from './browser-hex-pets.js';
import {createBrowserPetSounds,readBrowserPetSoundFolder} from './browser-pet-sounds.js';
import {isolateTrialTextureCache} from './native-texture-sources.js';
import {localFileDigest,localFileKey} from '../shared/browser-local-files-store-core.js';
import {caseTextRgb} from './browser-case-text-color.js';
import {checkLocalFile,loadLocalBreedTools,localFileFolder} from './browser-local-files-types.js';
import {readLocalSavedPet} from './browser-rehoming-pet-file.js';
import {PET_INSPECTION_MAX_BYTES} from './pet-save.js';

// Snapshot bytes before a template request waits for the game to become idle.
function copyTrialFiles(files=[]){
 if(!Array.isArray(files)||files.length>32)throw Error('Invalid Playpen file list.');
 const copies=[],seen=new Set();
 let total=0;
 for(const file of files){
  const {folder,name,bytes}=file??{};
  if(!['catz','dogz','palettes','textures','sounds'].includes(folder)||typeof name!=='string'||
     !(bytes instanceof Uint8Array)||(total+=bytes.length)>32*1024*1024)throw Error('Invalid Playpen support file.');
  const key=localFileKey(folder,name);
  if(seen.has(key))throw Error('Duplicate Playpen file: '+name);
  seen.add(key);
  if((folder==='palettes'||folder==='sounds')&&copies.some(entry=>entry.folder===folder))throw Error('Choose one palette and one voice per trial.');
  copies.push({folder,name,bytes:new Uint8Array(bytes),transparentIndex:file.transparentIndex});
 }
 return copies;
}

// Validate the whole request before the Test Pen changes the running game's resources.
async function prepareTrialFiles(files){
 if(files.length)await loadLocalBreedTools();
 return files.map(({folder,name,bytes,transparentIndex})=>{
  const entry=checkLocalFile(folder,name,bytes);
  if(folder==='textures'&&transparentIndex===253)entry.transparent=true;
  return entry;
 });
}

// No pet exists yet to own a voice. A draft breed can bring its textures
// and a palette, using the same conflict checks and rollback as a live trial.
export function prepareDraftBreed(draftFiles){
 const copies=copyTrialFiles(draftFiles);
 const breed=file=>file.folder==='catz'||file.folder==='dogz';
 if(copies.filter(breed).length!==1||copies.some(file=>file.folder==='sounds'))
  throw Error('Choose one cat or dog breed with optional textures and palette.');
 return async()=>{
  const files=await prepareTrialFiles(copies);
  const {info}=files.find(breed);
  if(info.petz4)throw Error('Petz 4 breed templates are for export only.');
  return {breedPath:'\\Resource\\'+info.folder+'\\'+info.fileName,mount:context=>mountFiles(files,null,context)};
 };
}

// The worker holds its save boundary during installation and removal. Only the
// in-memory loaders run here, without publishing changes to File Manager.
async function mountFiles(files,pet,{world,fs,prepareLocalResource,customBreeds}){
 const undo=[],textures=new Map();
 async function cleanup(){
  let failure;
  while(undo.length)try{await undo.pop()();}catch(error){failure??=error;}
  if(failure)throw failure;
 }
 const conflict=name=>{throw Error('The Test Pen cannot replace an installed file: '+name);};
 try{
  if(typeof world?.getNativeTextureCache==='function')undo.push(isolateTrialTextureCache(world));
  for(const {folder,name,bytes} of files)if(folder==='textures'){
   const directory=localFileFolder(folder).path,path=directory+'\\'+name;
   if(!fs.directoryExists(directory))fs.createDirectory(directory);
   if(fs.fileExists(path)){
    if(!fs.fileMatches(path,bytes))conflict(name);
   }else undo.push(fs.mountReadOnlyFile({path,bytes}));
   textures.set(name.toLowerCase(),path);
  }
  if(textures.size){
   const previous=world.localTexturePath;
   world.localTexturePath=path=>{
    const text=typeof path==='string'?path:String.fromCharCode(...path.subarray(0,path.indexOf(0)));
    const name=text.slice(Math.max(text.lastIndexOf('/'),text.lastIndexOf('\\'))+1);
    return textures.get(name.toLowerCase())??previous?.(path)??null;
   };
   undo.push(()=>{if(previous===undefined)delete world.localTexturePath;else world.localTexturePath=previous;});
  }
  // Install palettes before the breeds that refer to them. A null file undoes
  // an addition or brings back the shipped provider for a replacement breed.
  for(const folder of ['palettes','catz','dogz'])for(const file of files){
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
  const palette=files.find(file=>file.folder==='palettes')?.info.palette;
  const transparent=files.some(file=>file.transparent);
  if(palette||transparent){
   const previous=world.nativeHexForPet;
   world.nativeHexForPet=actor=>({
    ...(previous?.(actor)??world.nativeHexOptions),
    ...(palette?{enablePaletteSwaps:true,petPalette:palette}:{}),
    ...(transparent?{enableTransparency:true}:{})
   });
   undo.push(()=>{if(previous===undefined)delete world.nativeHexForPet;else world.nativeHexForPet=previous;});
  }
  const voice=files.find(file=>file.folder==='sounds');
  if(voice){
   const id=voice.name,key=browserHexPetKey(pet.subarray(0x320,0x330));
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

export async function prepareDesktopAssetTrial({desktopBuild,desktopAssetEditor,assetTrial,assetOverrides}){
 const pet=assetTrial?.pet;
 if(desktopBuild!==true||desktopAssetEditor!==true||!(pet?.bytes instanceof Uint8Array)||pet.bytes.length>PET_INSPECTION_MAX_BYTES)
  throw Error('An editor trial requires a staged desktop pet.');
 const bytes=new Uint8Array(pet.bytes),name=readLocalSavedPet(bytes).name+'.pet';
 if(pet.name!==name&&pet.name!==browserStorageName(name))throw Error('The staged filename does not match the pet.');
 const background=caseTextRgb(assetTrial.background);
 if(assetTrial.background!==undefined&&!background)throw Error('Expected a six-digit Test Pen background color.');
 const files=await prepareTrialFiles(copyTrialFiles(assetTrial.files));
 return {pet:{name,bytes},toy:assetTrial.toy,background,assetOverrides,mount:context=>mountFiles(files,bytes,context)};
}
