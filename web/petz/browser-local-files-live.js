import {reloadNativePlaypenWallpaper} from './native-playpen-area.js';
import {localFileOffKey} from '../shared/browser-local-files-core.js';
import {nativePigsBunniesValue,nativePigsBunniesRoster,nativePigsBunniesFilePath} from './native-pigs-bunnies.js';
import {PETZ_SPECIES,PETZ_ENGINE_TYPES} from './species.js';

// A visitor has a saved identity before it has a file in Adopted Petz.
// Never change a resident pet or replace a choice already made for this identity.
export function applyRehomingAppearance({key,palette,sound},files,hex,roster){
 if(typeof key!=='string'||!/^[0-9a-f]{32}$/.test(key)||/^0+$/.test(key))throw TypeError('Invalid visitor identity.');
 if(roster.some(row=>row.hexPetKey===key))return;
 const visitor=[{file:key,hexPetKey:key}],appearance=hex.petSnapshot(visitor),sounds=files.petSounds(false);
 if(palette&&!appearance.palettes.includes(palette)||sound&&!sounds.folders.includes(sound))throw Error('Missing visitor resources.');
 const {options}=appearance.pets[0];
 if(palette&&!Object.hasOwn(options,'defaultPalette'))hex.petApply(visitor,key,{...options,defaultPalette:palette},key);
 if(sound&&!Object.hasOwn(sounds.pets,key))files.setPetSounds({pets:{...sounds.pets,[key]:sound},breeds:sounds.breeds});
}

export async function updateLocalBreed(folder,name,file,{world,fs,registry,breeds,breedSource,customBreeds,breedProvider,routing,breedPlatform}){
 const {detachNativeBreedModule}=await import('./native-texture-resources.js');
 const {createNativeCatalogDirectoryRefresh}=await import('./native-catalog-directory-refresh.js');
 const species=PETZ_SPECIES.find(s=>s.key===folder),engine=PETZ_SPECIES.find(s=>s.animal===species.engine);
 const container=engine.folder+'/'+name.slice(0,-species.extension.length)+engine.extension;
 const path=nativePigsBunniesFilePath('C:\\Petz\\Resource\\'+container.replace('/','\\'),world.nativePigsBunniesPaths??world.nativePigsBunnies);
 const matches=module=>module.container.toLowerCase()===container.toLowerCase();
 const index=breeds.findIndex(b=>matches(b.provider.modules[0])),prior=breeds[index];
 const stock=breedSource.breeds.find(packet=>matches(packet.modules[0]));
 if(!file&&!prior?.custom)return;
 await customBreeds.replace(name,file,async custom=>{
  const undo=[],packet=custom?.packet??stock;
  let next=null;
  try{
   if(prior)undo.push(detachNativeBreedModule(registry,prior.provider.modules[0]));
   if(packet){
    const provider=await breedProvider(packet,fn=>undo.push(fn));
    const {factory}=await routing.registerStartupProvider(provider,fn=>undo.push(fn));
    next={provider,factory,custom};
   }
   breedPlatform.replace(path,next);
  }catch(error){for(const fn of undo.reverse())fn();throw error;}
  if(prior)breeds.splice(index,1);
  if(next){
   breeds.splice(index<0?breeds.length:index,0,next);
   fs.mountFile({path,bytes:next.provider.breedModuleBytes});
   world.nativePetPalettes?.assign(next.provider.modules[0],custom?.palette??null,custom?.description.palette);
  }else fs.removeFile(path);
  const slash=path.lastIndexOf('\\'),dir=Uint8Array.from(path.slice(7,slash)+'\0',c=>c.charCodeAt(0));
  createNativeCatalogDirectoryRefresh(world).breeds(null,dir,PETZ_ENGINE_TYPES[species.engine],prior&&next?path.slice(slash+1):null);
 });
}

// Local Files' check boxes that switch off an offer (port addition, native-content-switch.js): the window sends the
// whole list with the one box that was unticked; that box is refused with its reason while the game uses the content
// (asked at a moment the game is idle), otherwise the list is the game's from now on.
export function switchLocalFiles(request,{world,contentSwitch,localContentSwitch,localFilePets,afterAutosave,busy,debugPause,saveBoundary,localFilesRuntime}){
 const off=Array.isArray(request?.off)?request.off:[],untick=request?.untick??null,ask=request?.ask===true; //ask: only whether the box could be unticked (the window's delete question for a breed)
 if(!ask&&request?.folder==='petz')return (contentSwitch===null?localContentSwitch([]):Promise.resolve()).then(()=>localFilePets('switchPets',off));
 if(!ask&&!request?.animal&&!request?.disableFolder&&contentSwitch===null&&off.length===0)return Promise.resolve({ok:true});
 return(contentSwitch===null?localContentSwitch([]):Promise.resolve(contentSwitch)).then(owner=>afterAutosave(()=>{
  if(busy())return{ok:false,code:'busy'};
  if(request?.animal==='pig'||request?.animal==='bunny'){
   const {animal,enabled}=request;
   if(!enabled&&nativePigsBunniesRoster(world)[animal])return{ok:false,code:'off-'+animal+'-pet'};
   return import('./native-area-directory-refresh.js').then(({createNativeAreaDirectoryRefresh})=>{
    world.nativePigsBunnies=nativePigsBunniesValue({...world.nativePigsBunnies,[animal]:enabled});
    createNativeAreaDirectoryRefresh(world).sort();
    owner.set(owner.off);
    return{ok:true};
   });
  }
  if(!ask&&['songz','textures','palettes'].includes(request?.folder)){
   return debugPause.run(()=>saveBoundary.run(async()=>{
    await (await localFilesRuntime()).switchFiles(request.folder,off);
    owner.set(off);
    return{ok:true};
   }));
  }
  const previous=!ask&&request?.folder==='wallpapers'?owner.off:null;
  try{
   let result={ok:true};
   if(request?.disableFolder)result=owner.disableFolder(request.disableFolder);
   else{
    if(untick!==null){const code=owner.refusal(untick);if(code!==null)return{ok:false,code};}
    if(!ask)owner.set(off);
   }
   if(previous&&result.ok)reloadNativePlaypenWallpaper(world,name=>previous.includes(localFileOffKey('wallpapers',name))!==owner.has('wallpapers',name));
   return result;
  }catch(error){
   if(previous)owner.set(previous);
   console.error(error);return{ok:false,code:'other'};
  }
 }));
}

export async function syncLocalFileEntry(entry,{afterAutosave,busy,debugBusy,debugPause,saveBoundary,localFilesRuntime,caseSkinPath,localFileSkin,fs}){
 const result=await afterAutosave(()=>busy()||debugBusy()?{applied:false}:debugPause.run(()=>saveBoundary.run(async()=>(await localFilesRuntime()).sync(entry))));
 if(result.applied&&entry.folder==='skinz'){
  const path='C:\\Petz\\Skinz\\'+entry.name;
  // The Case caches its frames. Select the updated skin after leaving the save boundary.
  const current=caseSkinPath()?.toLowerCase().replace(/^c:\\petz(?=\\)/,'');
  if(current==='\\skinz\\'+entry.name.toLowerCase())await localFileSkin({path:fs.fileExists(path)?path:'C:\\Petz\\Skinz\\Default.bmp'});
 }
 return result;
}
