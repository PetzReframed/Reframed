// Only the returned operation may write files or change the running game.
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {localFileDigest} from '../shared/browser-local-files-store-core.js';
import {browserHexPetKey} from './browser-hex-pets.js';
import {readBrowserPetSoundFolder} from './browser-pet-sounds.js';
import {checkLocalFile,loadLocalBreedTools,LocalFileError} from './browser-local-files-types.js';
import {localFileKey,openBrowserLocalFilesStore,readBrowserLocalFilesOff,setBrowserLocalBreedsActive,setBrowserLocalFilesActive} from './browser-local-files-store.js';
import {rehomingFileReferences} from './browser-rehoming-files.js';
import {readRehomingPet} from './browser-rehoming-pet-file.js';
import {additiveBreedClash} from './custom-breed-file.js';

const breedFolder=folder=>folder==='catz'||folder==='dogz';
const conflict=name=>{throw new LocalFileError('exists',name);};

// Playback looks up an embedded list by its native path across all banks.
// A File Manager rename leaves that path unchanged. Older two-letter banks
// can supply the corresponding stock list without embedding it.
async function checkSoundPath(entry,rows,store){
 const path=readBrowserPetSoundFolder(entry.bytes).list?.path;
 if(!path)return;
 const code=path.match(/^\\ptzfiles\\(?:cat|dog)\\(\w\w)\\\1snd\.txt$/)?.[1];
 for(const row of rows.values()){
  if(row.folder!=='sounds')continue;
  const file=await store.read(row.key);
  if(file?.id!==row.id)conflict(row.name);
  const list=readBrowserPetSoundFolder(file.bytes).list;
  if(list?list.path===path:code&&row.name.toLowerCase()===code+'.pzsound')conflict(row.name);
 }
}

export async function prepareRehomingInstall(bytes,files,{storage,localFiles,configuration,open=()=>openBrowserLocalFilesStore({configuration})}={}){
 if(!Array.isArray(files)||files.length>64)throw new LocalFileError('folder-count');
 if(!files.length)return async()=>{};
 readRehomingPet(bytes);
 const refs=rehomingFileReferences(bytes),key=browserHexPetKey(bytes.subarray(0x320,0x330));
 const names=new Set(),entries=[];
 let total=0,breed,palette,sound;
 for(const file of files){
  const {folder,name,bytes:data}=file??{};
  if(typeof name!=='string'||/^(?:\.|mod_|(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\.)/i.test(name)||!(data instanceof Uint8Array))throw new LocalFileError('name');
  if((total+=data.length)>32*1024*1024)throw new LocalFileError('folder-quota');
  const lower=name.toLowerCase(),id=localFileKey(folder,name);
  if(names.has(id))conflict(name);
  names.add(id);
  if(breedFolder(folder)&&folder===refs.folder&&lower===refs.name)breed=true;
  else if(folder==='palettes'&&!palette)palette=name;
  else if(folder==='sounds'&&!sound)sound=name;
  else if(folder!=='textures'||!refs.textures.has(lower))throw new LocalFileError('folder',folder);
  entries.push({key:id,folder,name,size:data.length,bytes:data,sha256:file.sha256});
 }
 if(typeof localFiles?.sync!=='function'||typeof localFiles.snapshot!=='function'||!storage||
    (palette||sound)&&(!key||typeof localFiles.rehomeAppearance!=='function'))throw new LocalFileError('store');
 // Keep only the checked byte ranges across asynchronous reads and confirmation.
 for(const entry of entries)entry.bytes=new Uint8Array(entry.bytes);
 if(breed||palette)await loadLocalBreedTools();
 for(const entry of entries){
  const checked=checkLocalFile(entry.folder,entry.name,entry.bytes);
  if(breedFolder(entry.folder))breed=checked.info;
  entry.id=await localFileDigest(entry.bytes);
  if(entry.sha256!==undefined&&entry.id!==entry.sha256)throw new LocalFileError('files-changed',entry.name);
 }

 // Recheck on confirmation. The player can change a file or disable it
 // while the question is open. Restore also enforces quotas at commit.
 async function process(install){
  const game=await localFiles.snapshot(),store=await open();
  try{
   const off=readBrowserLocalFilesOff(storage),rows=new Map((await store.list()).map(row=>[row.key,row]));
   const adding=[],refresh=[];
   for(const entry of entries){
    const {folder,name,key,id}=entry,row=rows.get(key);
    if(off.has(key)||game.hidden.some(file=>localFileKey(file.folder,file.name)===key))throw new LocalFileError('disabled',name);
    if(row){
     if(row.id!==id||(await store.read(key))?.id!==id)conflict(name);
    }else{
     if(game.folders.find(f=>f.id===folder)?.originals.some(file=>localFileKey(folder,file.name)===key))conflict(name);
     if(folder==='sounds')await checkSoundPath(entry,rows,store);
     if(breedFolder(folder)){
      const clash=additiveBreedClash(breed,await store.breedInventory());
      if(clash)throw new LocalFileError('breed:'+clash.code,clash.detail);
     }
     adding.push(entry);
    }
    const mounted=game.mounted.find(file=>file.key===key);
    if(mounted&&mounted.id!==id)conflict(name);
    if(!mounted)refresh.push(entry);
   }
   if(adding.length){
    await store.fits(adding);
    if(!install&&breed)await store.preflightBreedRestore?.(adding);
   }
   if(!install)return;
   if(adding.length){
    const now=nativeUnixTime(Date.now());
    await store.restoreFiles(adding.map(entry=>({...entry,stat:{ctime:now,mtime:now}})),{exclusive:true});
    const after=await store.list();
    setBrowserLocalFilesActive(storage,after.length);
    setBrowserLocalBreedsActive(storage,after);
   }
   // Mount the palette and loose files before registering a new breed.
   refresh.sort((a,b)=>Number(breedFolder(a.folder))-Number(breedFolder(b.folder)));
   for(const {folder,name} of refresh){
    if(!(await localFiles.sync({folder,name}))?.applied)throw new LocalFileError('mount',name);
   }
   const current=refresh.length?(await localFiles.snapshot()).mounted:game.mounted;
   for(const entry of entries){
    const file=current.find(row=>row.key===entry.key&&row.id===entry.id);
    if(!file)throw new LocalFileError('mount',entry.name);
    if(entry.folder==='palettes')palette=file.name;
    if(entry.folder==='sounds')sound=file.name;
   }
   if(palette||sound)await localFiles.rehomeAppearance({key,palette:palette?.slice(0,-4),sound});
  }finally{store.close();}
 }
 await process(false);
 return ()=>process(true);
}
