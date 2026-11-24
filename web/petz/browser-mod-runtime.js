// Mods (port addition, petz/interface/mods.md): the content adapters of a starting game. The active selection is read from the
// store once, each pack verified in full, and its files are added to the game's virtual filesystem before
// native startup, under names of their own that no shipped, saved or other pack's file has:
// - music: <root>\Resource\Songz\mod_<digest>.wav, where the Music Box lists *.wav (native-music-box.js). The
//   name never begins with "love", so a pack track is ordinary music, not a romance song;
// - skins: <root>\Skinz\mod_<digest>.bmp, offered by Options > Select Skinz... beside the file picker.
// The digest is SHA-256 of the pack version, the target and the file hash, so a path identifies exact bytes.
// A pack never replaces a file: a name already present makes that pack fail. A pack that fails (and each pack
// that requires it) is left out, the reason is reported to the page and the game starts without it.
// Mounted versions are held with shared Web Locks so another tab cannot remove them under a running game.
import {sha256} from './browser-mod-music-storage.js';
import {playsceneLookupKeys} from './browser-playscene-file.js';
import {createModPackStore,openModPackBackend} from './browser-mod-store.js';
import {ModPackError,modPlaysceneFileName} from './browser-mod-content-types.js';
import {modPackLimits} from './browser-mod-pack.js';
import {MOD_ENGINE_VERSION} from './browser-mod-engine.js';
import {BROWSER_MODS_CHANNEL} from './browser-mod-boot.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
export const MOD_MOUNT_FOLDERS=Object.freeze({music:'C:\\Petz\\Resource\\Songz',skins:'C:\\Petz\\Skinz',playscenes:'C:\\Petz\\Resource\\Area'});
const ENDING=Object.freeze({music:'.wav',skins:'.bmp'});
export const modMountedLockName=key=>'petz-mods.mounted.'+key;
// The name a track or skin is shown by: the part of its target after the pack id.
export const modContentLabel=(key,target)=>target.slice(key.slice(0,key.indexOf('@')).length+1);
export async function modContentPath(key,item){
 if(item.type==='breeds'){
  const name=item.path.split('/').pop();
  if(!/^[^\\/:*?"<>|]+\.(cat|dog)$/i.test(name))throw new ModPackError('target-namespace',item.target);
  return 'C:\\Petz\\Resource\\'+(/\.cat$/i.test(name)?'Catz':'Dogz')+'\\'+name;
 }
 if(!Object.hasOwn(MOD_MOUNT_FOLDERS,item.type))throw new ModPackError('unsupported-type',String(item.type));
 if(item.type==='playscenes'){
  const label=modContentLabel(key,item.target);
  return MOD_MOUNT_FOLDERS.playscenes+'\\'+modPlaysceneFileName(label,item.target);
 }
 const digest=await sha256(new TextEncoder().encode(JSON.stringify([key,item.target,item.sha256])));
 return MOD_MOUNT_FOLDERS[item.type]+'\\mod_'+digest+ENDING[item.type];
}
// Adds the verified packs to filesystem, pack by pack and all or nothing for each pack.
export async function mountModPacks(packs,filesystem,{alreadyFailed=[],bindBreeds=null}={}){
 if(!filesystem||!['normalizePath','fileExists','directoryExists','mountFile','removeFile'].every(k=>typeof filesystem[k]==='function'))throw new ModPackError('filesystem');
 const mounted=[],failed=[...alreadyFailed],skins=[],tracks=[],playscenes=[],breeds=[],good=new Set();
 let existingRoomKeys;
 for(const pack of packs){
  const missing=pack.manifest.dependencies.find(d=>!d.optional&&!good.has(d.id+'@'+d.version));
  if(missing){failed.push({key:pack.key,code:'dependency-failed',detail:missing.id+'@'+missing.version});continue;}
  const files=new Map(pack.files),plan=[],placed=[],plannedRoomKeys=new Set();
  try{
   for(const item of pack.content){
    const path=filesystem.normalizePath(await modContentPath(pack.key,item)),folder=path.slice(0,path.lastIndexOf('\\'));
    if(path.length>=256||!/^[\x20-\x7e]+$/.test(path)||!filesystem.directoryExists(folder))throw new ModPackError('mount-folder',item.type);
    if(item.type==='playscenes'){
     // Player files have been mounted by now, including files added since this pack was selected.
     existingRoomKeys??=new Set(filesystem.listFileNames(folder).filter(name=>/\.env$/i.test(name)).flatMap(playsceneLookupKeys));
     for(const key of playsceneLookupKeys(path.slice(folder.length+1))){
      if(existingRoomKeys.has(key)||plannedRoomKeys.has(key))throw new ModPackError('path-collision',item.target);
      plannedRoomKeys.add(key);
     }
    }
    if(filesystem.fileExists(path)||filesystem.directoryExists(path)||plan.some(p=>p.path.toLowerCase()===path.toLowerCase()))throw new ModPackError('path-collision',item.target);
    plan.push({path,type:item.type,target:item.target,label:modContentLabel(pack.key,item.target),bytes:files.get(item.path)});
   }
   for(const file of plan){
    const record={path:file.path,bytes:file.bytes};
    if(file.type==='playscenes'||file.type==='breeds')placed.push(filesystem.mountReadOnlyFile(record));
    else{filesystem.mountFile(record);placed.push(()=>filesystem.removeFile(file.path));}
   }
   const breedFiles=plan.filter(file=>file.type==='breeds');
   if(breedFiles.length){
    if(!bindBreeds)throw new ModPackError('mount','Breed factory unavailable');
    await bindBreeds(pack.key,breedFiles.map(file=>({fileName:file.path.slice(file.path.lastIndexOf('\\')+1),bytes:file.bytes})));
   }
  }catch(error){
   for(const undo of placed.reverse())try{undo();}catch{}
   failed.push({key:pack.key,code:error instanceof ModPackError?error.code:'mount',detail:String(error?.detail??error?.message??'').slice(0,160)});continue;
  }
  for(const key of plannedRoomKeys)existingRoomKeys.add(key);
  good.add(pack.key);mounted.push({key:pack.key,name:pack.manifest.name.en.slice(0,200)});
  for(const file of plan)(file.type==='skins'?skins:file.type==='playscenes'?playscenes:file.type==='breeds'?breeds:tracks).push({pack:pack.key,label:file.label,path:file.path});
 }
 return{mounted,failed,skins,tracks,playscenes,breeds};
}
// Opens the store, takes the active selection for this build and closes the store again. Returns null when
// nothing is selected. mount(filesystem) is then called once by the starting Application.
export async function openBrowserModRuntime({engineVersion,indexedDB=globalThis.indexedDB,locks=globalThis.navigator?.locks,limits,allowBreedPacks=false}={}){
 const backend=await openModPackBackend({indexedDB});let snapshot;
 try{snapshot=await createModPackStore(backend,{limits,allowBreedPacks}).activeSnapshot({currentEngineVersion:engineVersion});}finally{backend.close();}
 if(!snapshot.entries.length)return null;
 return createBrowserModMountSession(snapshot,locks,async()=>{
  const reader=await openModPackBackend({indexedDB});
  try{return (await reader.overview()).active;}finally{reader.close();}
 });
}

// The verified startup snapshot can predate another tab's selection change. Bind a breed only
// after acquiring the same version lock used for selection changes and rechecking the generation.
export function createBrowserModMountSession(snapshot,locks,readSelection){
 let report=null,started=false,mounting=false,closed=false;
 const releases=new Map();
 const waiting=new AbortController();
 function releaseKey(key){releases.get(key)?.();releases.delete(key);}
 function release(){closed=true;waiting.abort();if(!mounting)for(const key of releases.keys())releaseKey(key);}
 async function hold(key){
  if(typeof locks?.request!=='function')return false;
  return new Promise(resolve=>{
   Promise.resolve().then(()=>locks.request(modMountedLockName(key),{mode:'shared',signal:waiting.signal},lock=>{
    if(!lock||closed){resolve(false);return;}
    return new Promise(done=>{releases.set(key,done);resolve(true);});
   })).catch(()=>resolve(false));
  });
 }
 async function mount(filesystem,bindBreeds){
  if(started||closed)throw new ModPackError('mount','twice');
  started=true;mounting=true;
  try{
   const breedKeys=snapshot.packs.filter(pack=>pack.content.some(item=>item.type==='breeds')).map(pack=>pack.key).sort();
   const skipped=new Map();
   for(const key of breedKeys)if(!await hold(key))skipped.set(key,'mount');
   if(releases.size){
    let active;
    try{active=await readSelection();}catch{ /* Fail closed for persistent breed identities. */ }
    for(const key of releases.keys()){
     const expected=snapshot.entries.find(row=>row.key===key);
     if(!expected||active?.generation!==snapshot.generation||!active.entries.some(row=>row.key===key&&row.manifestSha256===expected.manifestSha256)){
      skipped.set(key,'revision-conflict');releaseKey(key);
     }
    }
   }
   if(closed)throw new ModPackError('mount','closed');
   const failures=[...snapshot.failed,...Array.from(skipped,([key,code])=>({key,code}))];
   const result=await mountModPacks(snapshot.packs.filter(pack=>!skipped.has(pack.key)),filesystem,{alreadyFailed:failures,bindBreeds});
   const mounted=new Set(result.mounted.map(row=>row.key));
   for(const key of releases.keys())if(!mounted.has(key))releaseKey(key);
   for(const key of mounted)if(!releases.has(key)&&!closed)await hold(key);
   if(closed)throw new ModPackError('mount','closed');
   report=Object.freeze({generation:snapshot.generation,revision:snapshot.revision,mounted:Object.freeze(result.mounted),failed:Object.freeze(result.failed),skins:Object.freeze(result.skins),tracks:Object.freeze(result.tracks),playscenes:Object.freeze(result.playscenes),breeds:Object.freeze(result.breeds)});
   return report;
  }finally{
   snapshot.packs=[];mounting=false;
   if(!report||closed)for(const key of releases.keys())releaseKey(key);
  }
 }
 return{generation:snapshot.generation,mount,report:()=>report,release};
}
// What the starting Application calls (browser-native-application.js), on the page or in its worker. It never
// throws: whatever goes wrong, the game starts, and the report says which packs were left out. The report is
// also posted to the page (browser-mod-boot.js), which may ask for it again or ask for the versions to be let go.
// references() gives the mounted paths the running game has taken into use since it started (a skin chosen in
// Select Skinz... is saved only when the game closes); they travel with every report.
export async function startBrowserModRuntime({filesystem,configuration={},references=null,bindBreeds=null,indexedDB=globalThis.indexedDB,locks=globalThis.navigator?.locks,Channel=globalThis.BroadcastChannel}={}){
 const session=configuration.modsSession??null,mods=configuration.mods??{};let runtime=null,report;
 try{
  runtime=await openBrowserModRuntime({engineVersion:mods.engineVersion??MOD_ENGINE_VERSION,indexedDB,locks,allowBreedPacks:mods.allowBreedPacks===true,limits:modPackLimits({archiveBytes:mods.maxDownloadBytes,expandedBytes:mods.maxExpandedBytes,files:mods.maxFiles})});
  report=runtime?await runtime.mount(filesystem,bindBreeds):Object.freeze({generation:0,revision:0,mounted:[],failed:[],skins:[],tracks:[],playscenes:[],breeds:[]});
 }catch(error){report=Object.freeze({generation:null,revision:null,mounted:[],failed:[{key:'',code:error instanceof ModPackError?error.code:'store',detail:String(error?.detail??error?.message??'').slice(0,160)}],skins:[],tracks:[],playscenes:[],breeds:[]});}
 // The versions stored before converted forms are packed in the background, after the start (the backend's convert).
 browserPictureKeeper().later(async()=>{let backend=null;try{backend=await openModPackBackend({indexedDB});await backend.convert();}catch{}finally{try{backend?.close();}catch{}}});
 try{
  if(typeof Channel==='function'){
   const port=new Channel(BROWSER_MODS_CHANNEL);let closed=false;
   port.onmessage=async({data})=>{
    if(closed||data?.session!==session)return;
    if(data.type==='release'){closed=true;runtime?.release();port.close();return;}
    if(data.type!=='ask'||!Number.isSafeInteger(data.request))return;
    let paths=null;
    try{
     paths=references?await references(report):report.playscenes.length?null:[];
     // Every bound breed is selectable in this live adoption catalog until the game closes.
     if(Array.isArray(paths)&&report.breeds.length)paths=[...new Set([...paths,...report.breeds.map(breed=>breed.path)])];
    }catch{paths=null;}
    if(!closed)port.postMessage({session,type:'references',request:data.request,references:paths});
   };
   port.postMessage({session,type:'report',report:JSON.parse(JSON.stringify(report))});
  }
 }catch{}
 return report;
}
