import {browserStorageName} from '../shared/browser-storage-filename.js';
import {localFileKey} from '../shared/browser-local-files-store-core.js';
import {caseTextRgb} from './browser-case-text-color.js';
import {checkLocalFile,loadLocalBreedTools,localFileFolder} from './browser-local-files-types.js';
import {readLocalSavedPet} from './browser-rehoming-pet-file.js';
import {PET_INSPECTION_MAX_BYTES} from './pet-save.js';

// Validate the whole request before the Test Pen changes the running game's resources.
async function prepareTrialFiles(files=[]){
 if(!Array.isArray(files)||files.length>32)throw Error('Invalid Playpen file list.');
 const checked=[],seen=new Set();
 let total=0;
 if(files.length)await loadLocalBreedTools();
 for(const file of files){
  const {folder,name,bytes}=file??{};
  if(!['catz','dogz','palettes','textures'].includes(folder)||typeof name!=='string'||
     !(bytes instanceof Uint8Array)||(total+=bytes.length)>32*1024*1024)throw Error('Invalid Playpen support file.');
  const key=localFileKey(folder,name);
  if(seen.has(key))throw Error('Duplicate Playpen file: '+name);
  seen.add(key);
  checked.push(checkLocalFile(folder,name,new Uint8Array(bytes)));
 }
 return checked;
}

// The worker holds its save boundary during installation and removal. Only the
// in-memory loaders run here, without publishing changes to File Manager.
async function mountFiles(files,{world,fs,prepareLocalResource,customBreeds}){
 const undo=[],textures=new Map();
 async function cleanup(){
  let failure;
  while(undo.length)try{await undo.pop()();}catch(error){failure??=error;}
  if(failure)throw failure;
 }
 const conflict=name=>{throw Error('The Test Pen cannot replace an installed file: '+name);};
 try{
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
 const files=await prepareTrialFiles(assetTrial.files);
 return {pet:{name,bytes},toy:assetTrial.toy,background,assetOverrides,mount:context=>mountFiles(files,context)};
}
