// Mods (port addition, mods.md): the content adapters of a starting game. The active selection is read from the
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
import {createModPackStore,openModPackBackend} from './browser-mod-store.js';
import {ModPackError} from './browser-mod-content-types.js';
import {modPackLimits,MOD_ENGINE_UNKNOWN} from './browser-mod-pack.js';
import {BROWSER_MODS_CHANNEL} from './browser-mod-boot.js';
export const MOD_MOUNT_FOLDERS=Object.freeze({music:'C:\\Petz\\Resource\\Songz',skins:'C:\\Petz\\Skinz'});
const ENDING=Object.freeze({music:'.wav',skins:'.bmp'});
export const modMountedLockName=key=>'petz-mods.mounted.'+key;
// The name a track or skin is shown by: the part of its target after the pack id.
export const modContentLabel=(key,target)=>target.slice(key.slice(0,key.indexOf('@')).length+1);
export async function modContentPath(key,item){
 if(!Object.hasOwn(MOD_MOUNT_FOLDERS,item.type))throw new ModPackError('unsupported-type',String(item.type));
 const digest=await sha256(new TextEncoder().encode(JSON.stringify([key,item.target,item.sha256])));
 return MOD_MOUNT_FOLDERS[item.type]+'\\mod_'+digest+ENDING[item.type];
}
// Adds the verified packs to filesystem, pack by pack and all or nothing for each pack.
export async function mountModPacks(packs,filesystem,{alreadyFailed=[]}={}){
 if(!filesystem||!['normalizePath','fileExists','directoryExists','mountFile','removeFile'].every(k=>typeof filesystem[k]==='function'))throw new ModPackError('filesystem');
 const mounted=[],failed=[...alreadyFailed],skins=[],tracks=[],good=new Set();
 for(const pack of packs){
  const missing=pack.manifest.dependencies.find(d=>!d.optional&&!good.has(d.id+'@'+d.version));
  if(missing){failed.push({key:pack.key,code:'dependency-failed',detail:missing.id+'@'+missing.version});continue;}
  const files=new Map(pack.files),plan=[],placed=[];
  try{
   for(const item of pack.content){
    const path=filesystem.normalizePath(await modContentPath(pack.key,item)),folder=path.slice(0,path.lastIndexOf('\\'));
    if(path.length>=256||!/^[\x20-\x7e]+$/.test(path)||!filesystem.directoryExists(folder))throw new ModPackError('mount-folder',item.type);
    if(filesystem.fileExists(path)||filesystem.directoryExists(path)||plan.some(p=>p.path.toLowerCase()===path.toLowerCase()))throw new ModPackError('path-collision',item.target);
    plan.push({path,type:item.type,target:item.target,label:modContentLabel(pack.key,item.target),bytes:files.get(item.path)});
   }
   for(const file of plan){filesystem.mountFile({path:file.path,bytes:file.bytes});placed.push(file.path);}
  }catch(error){
   for(const path of placed)try{filesystem.removeFile(path);}catch{}
   failed.push({key:pack.key,code:error instanceof ModPackError?error.code:'mount',detail:String(error?.detail??error?.message??'').slice(0,160)});continue;
  }
  good.add(pack.key);mounted.push({key:pack.key,name:pack.manifest.name.en.slice(0,200)});
  for(const file of plan)(file.type==='skins'?skins:tracks).push({pack:pack.key,label:file.label,path:file.path});
 }
 return{mounted,failed,skins,tracks};
}
// Opens the store, takes the active selection for this build and closes the store again. Returns null when
// nothing is selected. mount(filesystem) is then called once by the starting Application.
export async function openBrowserModRuntime({engineVersion,indexedDB=globalThis.indexedDB,locks=globalThis.navigator?.locks,limits}={}){
 const backend=await openModPackBackend({indexedDB});let snapshot;
 try{snapshot=await createModPackStore(backend,limits?{limits}:{}).activeSnapshot({currentEngineVersion:engineVersion});}finally{backend.close();}
 if(!snapshot.entries.length)return null;
 let report=null;const releases=[];
 async function mount(filesystem){
  if(report)throw new ModPackError('mount','twice');
  const result=await mountModPacks(snapshot.packs,filesystem,{alreadyFailed:snapshot.failed});
  // A shared lock for each mounted version, held until release() or the end of this page or worker.
  if(typeof locks?.request==='function')for(const {key}of result.mounted){let granted;const held=new Promise(resolve=>{granted=resolve;});void locks.request(modMountedLockName(key),{mode:'shared'},()=>new Promise(resolve=>{releases.push(resolve);granted();})).catch(()=>granted());await held;}
  snapshot.packs=[];
  report=Object.freeze({generation:snapshot.generation,revision:snapshot.revision,mounted:Object.freeze(result.mounted),failed:Object.freeze(result.failed),skins:Object.freeze(result.skins),tracks:Object.freeze(result.tracks)});
  return report;
 }
 return{generation:snapshot.generation,mount,report:()=>report,release(){for(const done of releases.splice(0))done();}};
}
// What the starting Application calls (browser-native-application.js), on the page or in its worker. It never
// throws: whatever goes wrong, the game starts, and the report says which packs were left out. The report is
// also posted to the page (browser-mod-boot.js), which may ask for it again or ask for the versions to be let go.
// references() gives the mounted paths the running game has taken into use since it started (a skin chosen in
// Select Skinz... is saved only when the game closes); they travel with every report.
export async function startBrowserModRuntime({filesystem,configuration={},references=null,indexedDB=globalThis.indexedDB,locks=globalThis.navigator?.locks,Channel=globalThis.BroadcastChannel}={}){
 const session=configuration.modsSession??null,mods=configuration.mods??{};let runtime=null,report;
 try{
  runtime=await openBrowserModRuntime({engineVersion:mods.engineVersion??MOD_ENGINE_UNKNOWN,indexedDB,locks,limits:modPackLimits({archiveBytes:mods.maxDownloadBytes,expandedBytes:mods.maxExpandedBytes,files:mods.maxFiles})});
  report=runtime?await runtime.mount(filesystem):Object.freeze({generation:0,revision:0,mounted:[],failed:[],skins:[],tracks:[]});
 }catch(error){report=Object.freeze({generation:null,revision:null,mounted:[],failed:[{key:'',code:error instanceof ModPackError?error.code:'store',detail:String(error?.detail??error?.message??'').slice(0,160)}],skins:[],tracks:[]});}
 try{
  if(typeof Channel==='function'){
   const port=new Channel(BROWSER_MODS_CHANNEL),send=()=>port.postMessage({session,type:'report',report:JSON.parse(JSON.stringify(report)),references:(typeof references==='function'?references():[]).map(String).slice(0,16)});
   port.onmessage=({data})=>{if(data?.session!==session)return;if(data.type==='release'){runtime?.release();port.close();}else if(data.type==='ask')send();};send();
  }
 }catch{}
 return report;
}
