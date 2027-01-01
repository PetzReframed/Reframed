// Local Files (port addition): the game's side, on the page or in its worker (browser-native-application.js).
// - start(), as a game starts with stored files: each skin and song that is on is added to the virtual filesystem
//   under its own name before native startup; one that is off is never read. In a worker (readSync, its
//   FileReaderSync) a file is listed with its size and read only when the game first opens it: the store checks its
//   record, size and header first (handles), which for a skin or a song decides what checking the whole file decides.
//   The game opens files synchronously (the Music Box's songs at the lid, its countdown, a pet's use), and only a
//   worker can read a Blob synchronously; on the page each file is read now instead, verified against its content ID
//   and checked again as its kind, one after the other, and kept without a second copy. A file named like one of the
//   game's own takes its place for this game; the game's file comes from the server again at every start, so removing
//   the player's file brings it back. A file that fails any check is left out and named in failed; whatever goes
//   wrong, the game starts.
// - snapshot(), for the window: what each folder held before the player's files entered it (the game's own files),
//   which of the player's files this game has, and which were left out.
// - sync() publishes a change from the store. switchFiles() keeps disabled
//   files in storage and restores the original when an override is removed.
// - skins(): the player's skins this game has, for the Select Skinz picker's list.
// - off: the content the player switched off (localFilesOff). start() does not add a stored file that is off, and
//   takes a file of the game's that is off out of its folder before native startup: the game then finds the folder
//   without it, exactly as if the file had never been there (the Music Box lists the songs it finds). Nothing is
//   deleted, and a name that cannot be switched off (localFileKept) is left alone. snapshot() names what was left out.
// - Breed and palette files (prepared folders) are not mounted here: the breed loader took them from the store before
//   this start (native-custom-breeds.js; breeds(): its snapshot, or null when it did not run) and put each breed it
//   accepted in its folder. They are listed as held by this game when the loader ran, and a breed the player added is
//   kept out of the game's own files of its folder.
// - The Playscenes folder is external: its files are the game's playscene store's (playscenes: its owner in this game,
//   browser-native-playscene-storage.js). snapshot() lists them as the player's, with the game's own scenes beside
//   them; they are changed through native-playscene-files.js, never mounted or synced here.
// - Petz holds the player's pet files, the game's pet storage's: browser-local-files-pets.js lists them; nothing here.
// - Hosts holds no files: snapshot() lists the room hosts as the game's own (hostRows).
// - A skin the store keeps as its JPEG XL package (packed) reaches the game as its BMP: on the page the store unpacks
//   it as it reads it; in a worker its package is read and unpacked when the game first opens it (keeper.unpackNow).
//   After a start, the skins and palettes a browser stored as BMP before are packed in the background (store.convert).
//   A song the store keeps as its sound package reaches the game as its WAV the same way (the picture decoder is not
//   needed for it), and the songs stored as WAV before are packed in that same pass.
// Loaded only when the settings key says the store holds files, or when File > Local Files... is opened.
import {LOCAL_FILE_FOLDERS,LocalFileError,loadLocalBreedTools,checkStoredLocalFile,localFileFolder,localFilesOff,localFileOffKey,localFileKept} from './browser-local-files-types.js';
import {localFileKey,openBrowserLocalFilesStore} from './browser-local-files-store.js';
import {BROWSER_PET_SOUND_LIMITS,BROWSER_PET_SOUND_KEY,browserOriginalPetSounds,checkBrowserPetSoundSettings,createBrowserPetSounds,readBrowserPetSoundFolder} from './browser-pet-sounds.js';
import {localFileDigest,localFileIdValid} from '../shared/browser-local-files-store-core.js';
import {openBrowserPreparedItemsCache,preparedItemCacheKey} from './browser-prepared-items-cache.js';
import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
// The Hosts folder's rows: the hosts that visit the game's rooms, in the game's order of rooms, each under the name of
// its LnZ resource (the name its box is kept by), with its room and breed for the window's words.
const hostRows=()=>NATIVE_ROOM_HOSTS.flatMap(room=>room.original.map(host=>({name:host.lnz,size:0,room:room.key,breed:host.breed,species:host.species})));
// The files of one folder of the virtual filesystem, through the game's own directory search.
export function listLocalFilesFolder(filesystem,path){
 const host=filesystem.hostServices,out=new Uint8Array(320),data=new DataView(out.buffer),rows=[];
 if(!filesystem.directoryExists(path))return rows;
 const handle=host.findFirstFileA(path+'\\*.*',out);if(handle===-1)return rows;
 do{if(!(data.getUint32(0,true)&16))rows.push({name:String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))),size:data.getUint32(32,true)});}while(rows.length<4096&&host.findNextFileA(handle,out));
 host.findClose(handle);return rows;
}
// readSync(blob): a synchronous read of a stored file's Blob (a worker's FileReaderSync); null where there is none.
const workerRead=typeof globalThis.FileReaderSync==='function'?blob=>new globalThis.FileReaderSync().readAsArrayBuffer(blob):null;
const yieldTurn=typeof MessageChannel==='function'
 ?()=>new Promise(resolve=>{const {port1,port2}=new MessageChannel();port1.onmessage=()=>{port1.close();resolve();};port2.postMessage(null);port2.close();})
 :()=>new Promise(resolve=>setTimeout(resolve,0));
let loadedItemTools=null;
const getItemTools=()=>loadedItemTools??=Promise.all([
 loadLocalBreedTools(),
 import('./native-texture-resources.js'),
 import('./native-starter-toy-module-platform.js'),
]).then(([tools,textures,platform])=>({items:tools.items,textures,platform})).catch(error=>{loadedItemTools=null;throw error;});
export function createBrowserLocalFilesRuntime({filesystem,registry,world={},editorOverrides,hexSettings=null,stockSounds=[],storage=null,open=()=>openBrowserLocalFilesStore(),openItemCache=()=>openBrowserPreparedItemsCache(),playscenes=null,off=null,breeds=()=>null,prepare=null,readSync=workerRead,keeper=browserPictureKeeper(),onProgress=null}={}){
 if(!filesystem||!['directoryExists','mountFile','removeFile'].every(k=>typeof filesystem[k]==='function')||typeof filesystem.hostServices?.findFirstFileA!=='function')throw TypeError('Local files require the game filesystem.');
 const mounted=new Map(),failed=[],hidden=[],unticked=localFilesOff(off),isOff=(folder,name)=>localFileFolder(folder)?.switch===true&&unticked.has(localFileOffKey(folder,name))&&localFileKept(folder,name)===null; /*a folder whose boxes switch off an offer keeps every file (native-content-switch.js)*/let originals=null,started=false;
 // A breed the player added is in its folder already (the breed loader put it there): it is not one of the game's own.
 const added=()=>new Set((breeds()?.mounted??[]).filter(breed=>breed.replaces===null).flatMap(breed=>[breed.fileName,breed.container?.split('/').pop()].filter(Boolean).map(name=>name.toLowerCase())));
 const capture=()=>originals??=new Map(LOCAL_FILE_FOLDERS.filter(f=>f.accepts&&!f.external).map(f=>{const mine=f.prepared?added():null;return[f.id,listLocalFilesFolder(filesystem,f.path).filter(row=>!mine?.has(row.name.toLowerCase()))];}));
 const originalsKept=new Map();
 function keepOriginal(folder,name){
  const key=localFileKey(folder,name);
  if(originalsKept.has(key))return originalsKept.get(key);
  const row=capture().get(folder)?.find(row=>row.name.toLowerCase()===name.toLowerCase());
  if(!row)return null;
  const path=localFileFolder(folder).path+'\\'+row.name,bytes=filesystem.fileBytes(path);
  if(!bytes)throw new LocalFileError('missing',row.name);
  const original={path,bytes};
  originalsKept.set(key,original);
  return original;
 }
 // file: a stored file the store has verified and checked (read), whose bytes nothing else keeps; or, lazy, one
 // checked by its record and header (handles), whose Blob is read when the game first opens it. A read that fails
 // then, or bytes that are not the file that was checked, open as a missing file and are named in failed.
 function place(file,lazy=false){
  const folder=localFileFolder(file.folder),path=folder?.path+'\\'+file.name;
  if(file.folder==='textures'&&!filesystem.directoryExists(folder.path))filesystem.createDirectory(folder.path);
  if(!folder?.accepts||folder.external||folder.prepared||folder.item||!filesystem.directoryExists(folder.path)||filesystem.directoryExists(path))throw new LocalFileError('folder',file.folder);
  if(!lazy)checkStoredLocalFile(file.folder,file.name,file.bytes);
  keepOriginal(file.folder,file.name);
  if(lazy)filesystem.mountFile({path,size:file.size,load:()=>{try{let bytes=new Uint8Array(readSync(file.blob));if(file.packed)bytes=keeper.unpackNow(bytes);if(bytes.length!==file.size)throw new LocalFileError('stored','size');checkStoredLocalFile(file.folder,file.name,bytes);return bytes;}catch(error){failed.push({folder:file.folder,name:file.name,code:error instanceof LocalFileError?error.code:'read'});mounted.delete(file.key);return null;}}});
  else filesystem.mountFile({path,bytes:file.bytes,owned:true});
  mounted.set(file.key,{key:file.key,folder:file.folder,name:file.name,id:file.id,size:file.size});
  if(file.folder==='textures')world.localTexturePath=localTexturePath;
 }
 // Hexed pets can name the same loose texture under several installation paths.
 // Only return the mounted file's own path, never a path supplied by the pet.
 function localTexturePath(path){
  const text=typeof path==='string'?path:String.fromCharCode(...path.subarray(0,path.indexOf(0)));
  const name=text.slice(Math.max(text.lastIndexOf('/'),text.lastIndexOf('\\'))+1);
  if(!/\.bmp$/i.test(name))return null;
  const file=mounted.get(localFileKey('textures',name));
  return file?localFileFolder('textures').path+'\\'+file.name:null;
 }
 // The stored playscenes this game holds, with their sizes from the folder; rest: the folder's other files (the game's).
 function scenes(){
  const folder=LOCAL_FILE_FOLDERS.find(f=>f.accepts==='playscene'),listed=listLocalFilesFolder(filesystem,folder.path),own=new Map((playscenes?.list()??[]).map(head=>[head.path.slice(head.path.lastIndexOf('\\')+1).toLowerCase(),head]));
  return{id:folder.id,rows:listed.filter(row=>own.has(row.name.toLowerCase())).map(row=>{const head=own.get(row.name.toLowerCase());return{key:localFileKey(folder.id,head.name),folder:folder.id,name:head.name,id:head.id,size:row.size};}),rest:listed.filter(row=>!own.has(row.name.toLowerCase()))};
 }
 // Sound folders remain outside the game's filesystem. All recordings must
 // be ready when the mixer asks synchronously, including in a worker.
 const {banks,originals:recordings}=browserOriginalPetSounds(stockSounds);
 const stockNames=recordings.map(bank=>bank.id);
 let soundNames=stockNames,assignments={pets:{},breeds:{}};
 function petSounds(includeClips=true){return {...(includeClips&&recordings.length?{originals:recordings}:{}),folders:[...soundNames],pets:{...assignments.pets},breeds:{...assignments.breeds}};}
 function saveSounds(value){
  if(Object.keys(value.pets).length||Object.keys(value.breeds).length)storage?.setItem(BROWSER_PET_SOUND_KEY,JSON.stringify({version:1,...value}));
  else storage?.removeItem(BROWSER_PET_SOUND_KEY);
 }
 let playback;
 function applySounds(next){
  assignments=next;
  playback?.assign(next);
  world.nativePetSounds=playback?.list||Object.keys(next.pets).length||Object.keys(next.breeds).length?playback:undefined;
 }
 function setPetSounds({pets,breeds}){
  const next=checkBrowserPetSoundSettings({version:1,pets,breeds});
  for(const name of [...Object.values(pets),...Object.values(breeds)])if(!soundNames.includes(name))throw new LocalFileError('missing',name);
  saveSounds(next);
  playback??=createBrowserPetSounds({stock:banks});
  applySounds(next);
  return petSounds(false);
 }
 async function refreshSounds(store,rows,change=null){
  const folders=[],loaded=[],limits=BROWSER_PET_SOUND_LIMITS,soundRows=rows.filter(row=>row.folder==='sounds');
  const batched=soundRows.length>1&&typeof store.readVerifiedBytes==='function'
   ?await store.readVerifiedBytes(soundRows.filter(row=>row.size<=limits.totalBytes).map(row=>row.key)):null;
  const rawByKey=batched?new Map(batched.files.map(file=>[file.key,file])):null;
  const damagedByKey=batched?new Map(batched.damaged.map(row=>[localFileKey(row.folder,row.name),row])):null;
  let total=0;
  for(const row of soundRows){
   try{
    if(folders.length>=limits.files||total+row.size>limits.totalBytes)throw new LocalFileError('folder-quota');
    if(damagedByKey?.has(row.key)){failed.push(damagedByKey.get(row.key));continue;}
    const file=rawByKey?rawByKey.get(row.key):await store.read(row.key);
    if(!file||file.id!==row.id)throw new LocalFileError('missing');
    const clips=readBrowserPetSoundFolder(file.bytes);
    await Promise.all(clips.map(async clip=>{if(!clip.sha256)clip.sha256=await localFileDigest(clip.bytes);}));
    total+=file.bytes.length;
    folders.push({id:row.name,clips});
    loaded.push({key:row.key,folder:row.folder,name:row.name,id:row.id,size:row.size});
   }catch(error){failed.push({folder:row.folder,name:row.name,code:error?.code??'stored'});}
  }
  const names=new Map([...folders.map(folder=>folder.id),...stockNames].map(id=>[id.toLowerCase(),id]));
  let next={pets:{},breeds:{}};
  try{next=checkBrowserPetSoundSettings(JSON.parse(storage?.getItem(BROWSER_PET_SOUND_KEY)??'null'));}catch{}
  let changed=false;
  for(const map of [next.pets,next.breeds])for(const [key,name] of Object.entries(map)){
   const rename=change?.previousName?.toLowerCase()===name.toLowerCase();
   const folder=names.get((rename?change.name:name).toLowerCase());
   if(folder)map[key]=folder;
   else delete map[key];
   if(change&&name!==folder&&(rename||name.toLowerCase()===change.name.toLowerCase()))changed=true;
  }
  playback=createBrowserPetSounds({folders,stock:banks});
  soundNames=[...names.values()];
  applySounds(next);
  for(const [key,row] of mounted)if(row.folder==='sounds')mounted.delete(key);
  for(const row of loaded)mounted.set(row.key,row);
  if(changed)saveSounds(next);
 }
 function snapshot(){
  const external=scenes();
  return{started,petSounds:petSounds(false),folders:LOCAL_FILE_FOLDERS.map(f=>({id:f.id,originals:(f.pets?[]:f.hosts?hostRows():f.id===external.id?external.rest:f.accepts?capture().get(f.id):listLocalFilesFolder(filesystem,f.path)).map(row=>({...row}))})),mounted:[...mounted.values()].map(row=>({...row})),failed:failed.map(row=>({...row})),hidden:hidden.map(row=>({...row})),playscenes:external.rows};
 }
 // Keep the directory entry for each extra item until its file is deleted.
 // Turning its offer off must not break a saved room or outfit.
 const itemsInUse=new Map(),recentCheckedItems=new WeakMap();
 function prepareItemWithTools(tools,name,bytes){
  return tools.items.prepareItemResources(name,bytes,templateId=>tools.textures.nativeItemTemplateResources(registry,templateId,{readonly:true}),{stored:true});
 }
 async function prepareItem(name,bytes){
  const cached=recentCheckedItems.get(bytes);
  if(cached&&cached.name===name&&cached.length===bytes.length)return cached.prepared;
  const tools=await getItemTools();
  const prepared=prepareItemWithTools(tools,name,bytes);
  recentCheckedItems.set(bytes,{name,length:bytes.length,prepared});
  return prepared;
 }
 function applyPreparedItem(tools,key,file,next,liveResources=null){
  const before=itemsInUse.get(key);
  const info=next?.info??before.info,clothes=info.kind==='clothes';
  const {installNativeItem,detachNativeItem}=tools.platform;
  const extra=!info.replaces;
  // Do not yield between updating the module, directory and catalog.
  // The original executable is never mounted, only a directory marker.
  capture();
  const restore=before&&detachNativeItem(registry,before.info);
  let unmount=before?.unmount;
  try{
   if(next){
    if(extra&&!before)unmount=filesystem.mountReadOnlyFile({path:info.path,bytes:new Uint8Array(1)});
    installNativeItem(registry,info,next.resources);
   }
  }catch(error){
   if(!before)unmount?.();
   restore?.();
   throw error;
  }
  if(next){
   itemsInUse.set(key,{info,unmount});
   mounted.set(key,{key,folder:file.folder,name:file.name,id:file.id,size:file.size,source:info.source,itemId:info.id,behavior:info.behavior,fallback:next.fallback});
   if(info.adjectives&&!world.editorItemAdjectives&&tools.items.itemAdjectiveRows){
    world.editorItemAdjectives=module=>tools.items.itemAdjectiveRows(module?.container,registry.itemAdjectives?.(module));
   }
   if(info.palettes&&hexSettings?.items){
    const itemKey=info.folder+'/'+info.name.toLowerCase();
    try{
     if(info.palettes.ballz&&!hexSettings.items.has(itemKey))hexSettings.itemApply(info.folder,info.name,info.palettes.ballz,false);
     if(info.palettes.addballz&&info.palettes.addballz!==':same'&&!hexSettings.items.has('addballz/'+itemKey))hexSettings.itemApply(info.folder,info.name,info.palettes.addballz,true);
    }catch{}
    world.bindPaintPalettes?.();
   }
  }else{
   unmount?.();
   itemsInUse.delete(key);
   mounted.delete(key);
   if(extra&&editorOverrides instanceof Map)editorOverrides.delete(before.info.container);
   if(extra&&storage){
    try{
     const raw=storage.getItem('petz.editor.itemAdjectives');
     if(raw){
      const map=JSON.parse(raw);
      if(map&&typeof map==='object'&&Object.hasOwn(map,before.info.container)){
       delete map[before.info.container];
       if(Object.keys(map).length)storage.setItem('petz.editor.itemAdjectives',JSON.stringify(map));
       else storage.removeItem('petz.editor.itemAdjectives');
      }
     }
    }catch{}
   }
  }
  if(extra&&!clothes){
   // The Case also offers custom toys without writing them to its saved
   // unlock list. The Hermit Crab has no Case filmstrip.
   // File Manager displays the unsigned ID. LoadInfo stores it as a signed WORD.
   const toys=world.localCaseToys??=new Set();
   if(before)toys.delete((before.info.id<<16)>>16);
   if(next&&info.templateId!=='Toyz/Hermit Crab.toy')toys.add((info.id<<16)>>16);
  }
  if(liveResources?.scan){
   const directory=localFileFolder(info.folder).path.slice(7);
   liveResources.scan.createNativeCatalogDirectoryRefresh(world).toys(null,Uint8Array.from(directory+'\0',c=>c.charCodeAt(0)),Number(clothes),before&&next?info.name:null);
  }
  if(liveResources?.shelves){
   if(!extra)(world.localItemFilms??=new Map()).set(info.container,{});
   liveResources.shelves.dirtyNativeItemShelves(world,clothes);
  }
 }
 async function publishItem(key,file,live){
  const before=itemsInUse.get(key);
  if(file?mounted.get(key)?.id===file.id:!before)return;
  const tools=await getItemTools();
  let next=null;
  if(file){
   const reframed=tools.items.isReframedItemBytes?.(file.bytes)===true;
   const cacheKey=!reframed?preparedItemCacheKey(file.id,file.name):null;
   if(cacheKey&&openItemCache){
    let cache=null;
    try{cache=await openItemCache();next=(await cache?.getMany([file]))?.get(cacheKey)??null;}catch{}
    finally{try{cache?.close();}catch{}}
   }
   if(!next){
    next=await prepareItem(file.name,file.bytes);
    if(cacheKey&&openItemCache){
     let cache=null;
     try{cache=await openItemCache();await cache?.putMany([{id:file.id,name:file.name,size:file.size,...next}]);}catch{}
     finally{try{cache?.close();}catch{}}
    }
   }
  }
  const info=next?.info??before.info,extra=!info.replaces;
  const shelves=live?await import('./native-directory-change-messages.js'):null;
  const scan=live&&extra?await import('./native-catalog-directory-refresh.js'):null;
  applyPreparedItem(tools,key,file,next,live?{shelves,scan}:null);
 }
 async function mountItemsBatch(store,itemRows,reportProgress){
  if(!itemRows.length)return;
  const tools=await getItemTools();
  let cache=null,cached=new Map();
  try{
   cache=openItemCache?await openItemCache():null;
   if(cache)cached=await cache.getMany(itemRows);
  }catch{cached=new Map();}
  const activeCacheKeys=new Set(),misses=[];
  for(const row of itemRows){
   const cacheKey=preparedItemCacheKey(row.id,row.name);
   if(cacheKey)activeCacheKeys.add(cacheKey);
   if(!cacheKey||!cached.has(cacheKey))misses.push(row);
  }
  let rawByKey=null,damagedByKey=null;
  if(misses.length&&typeof store.readVerifiedBytes==='function'){
   const batched=await store.readVerifiedBytes(misses.map(row=>row.key));
   rawByKey=new Map(batched.files.map(file=>[file.key,file]));
   damagedByKey=new Map(batched.damaged.map(row=>[localFileKey(row.folder,row.name),row]));
  }
  const newlyPrepared=[];
  let lastYield=performance.now();
  for(const row of itemRows){
   const cacheKey=preparedItemCacheKey(row.id,row.name);
   let prepared=cacheKey?cached.get(cacheKey)??null:null;
   try{
    if(prepared){
     applyPreparedItem(tools,row.key,row,prepared);
    }else if(damagedByKey?.has(row.key)){
     failed.push(damagedByKey.get(row.key));
    }else{
     const file=rawByKey?rawByKey.get(row.key):await store.read(row.key);
     if(!file||file.id!==row.id)throw new LocalFileError('missing');
     prepared=prepareItemWithTools(tools,file.name,file.bytes);
     applyPreparedItem(tools,row.key,file,prepared);
     if(cacheKey&&tools.items.isReframedItemBytes?.(file.bytes)!==true)newlyPrepared.push({id:file.id,name:file.name,size:file.size,...prepared});
     if(!readSync&&performance.now()-lastYield>=25){await yieldTurn();lastYield=performance.now();}
    }
   }catch(error){
    failed.push({folder:row.folder,name:row.name,code:error?.code??'mount'});
   }
   reportProgress?.();
  }
  if(cache){
   try{if(newlyPrepared.length||cached.size)await cache.putMany(newlyPrepared,activeCacheKeys);}catch{}
   finally{try{cache.close();}catch{}}
  }
 }
 async function start(){
  if(started)return snapshot();started=true;capture();let store=null;
  try{store=await open();const wanted=[],itemRows=[],placed=(file,lazy)=>{try{place(file,lazy);}catch(error){failed.push({folder:file.folder,name:file.name,code:error instanceof LocalFileError?error.code:'mount'});}};
   // A breed or palette file was handed to the breed loader when the game started (breeds() says what became of it).
   const {rows,damaged}=await store.records();failed.push(...damaged);
   let soundCount=0;
   for(const row of rows){
    if(row.folder==='sounds'){soundCount++;continue;}
    if(localFileFolder(row.folder)?.item){itemRows.push(row);continue;}
    if(localFileFolder(row.folder)?.browserOnly){mounted.set(row.key,{key:row.key,folder:row.folder,name:row.name,id:row.id,size:row.size});continue;}
    if(isOff(row.folder,row.name))hidden.push({folder:row.folder,name:row.name,size:row.size});
    else if(localFileFolder(row.folder)?.prepared){if(breeds()!==null)mounted.set(row.key,{key:row.key,folder:row.folder,name:row.name,id:row.id,size:row.size});}
    else wanted.push(row);
   }
   const totalProgress=soundCount+itemRows.length+(readSync?(wanted.length?1:0):wanted.length);
   let doneProgress=0;
   const stepProgress=(n=1)=>{
    if(!totalProgress||typeof onProgress!=='function')return;
    doneProgress=Math.min(totalProgress,doneProgress+n);
    try{onProgress({stage:'localFiles',done:doneProgress,total:totalProgress});}catch{}
   };
   if(totalProgress>0)stepProgress(0);
   if(banks.size||soundCount){await refreshSounds(store,rows);if(soundCount)stepProgress(soundCount);}
   if(itemRows.length)await mountItemsBatch(store,itemRows,()=>stepProgress(1));
   if(readSync){
    if(wanted.length){
     const {files,damaged}=await store.handles(wanted.map(row=>row.key));failed.push(...damaged);
     if(files.some(file=>file.packed&&localFileFolder(file.folder)?.accepts!=='music'))try{await keeper.ready();}catch{} /*without the decoder a packed skin opens as a missing file and is named in failed*/
     for(const file of files)placed(file,true);
     stepProgress(1);
    }
   }else if(wanted.length&&typeof store.readVerifiedBytes==='function'&&typeof store.loadFiles==='function'){
    const loaded=await store.loadFiles({keys:wanted.map(row=>row.key)});
    failed.push(...loaded.damaged);
    for(const file of loaded.files){placed(file,false);stepProgress(1);}
   }else for(const row of wanted){
    let file=null;try{file=await store.read(row.key);}catch(error){failed.push({folder:row.folder,name:row.name,code:error?.code??'stored'});}
    if(file)placed(file,false);
    stepProgress(1);
   }
  }catch(error){failed.push({folder:'',name:'',code:error instanceof LocalFileError?error.code:'store'});}
  finally{try{store?.close();}catch{}}
  keeper.later(async()=>{let later=null;try{later=await open();await later.convert?.();}catch{}finally{try{later?.close();}catch{}}});
  // The game's own files that are off leave their folder (a stored file of the same name that is on has taken the place).
  for(const folder of LOCAL_FILE_FOLDERS)if(folder.switch===true&&!folder.external)for(const row of capture().get(folder.id)??[]){if(!isOff(folder.id,row.name)||[...mounted.values()].some(m=>m.folder===folder.id&&m.name.toLowerCase()===row.name.toLowerCase()))continue;try{keepOriginal(folder.id,row.name);if(filesystem.removeFile(folder.path+'\\'+row.name)&&!hidden.some(h=>h.folder===folder.id&&h.name.toLowerCase()===row.name.toLowerCase()))hidden.push({folder:folder.id,name:row.name,size:row.size});}catch{}}
  return snapshot();
 }
 async function sync({folder,name,previousName,checkItem,editorAppearance,editorAdjectives}={}){
  if(localFileFolder(folder)?.item&&checkItem instanceof Uint8Array){
   try{
    const {info,fallback}=await prepareItem(name,checkItem);
    return {applied:false,verified:true,id:info.id,fallback};
   }catch(error){return {applied:false,verified:false,reason:error?.detail||error?.message};}
  }
  const where=localFileFolder(folder);if(!where?.live||typeof name!=='string'||where.prepared&&!prepare)return{applied:false};
  const key=localFileKey(folder,name);
  if(where.item&&editorAppearance!==undefined){
   if(!(editorOverrides instanceof Map))return {applied:false};
   const clothes=folder==='clothes',container=(clothes?'Clothes/':'Toyz/')+name;
   const {dirtyNativeItemShelves}=await import('./native-directory-change-messages.js');
   if(editorAppearance===null)editorOverrides.delete(container);
   else{
    if(itemsInUse.has(key))return {applied:false,reason:'Remove the replacement in File Manager before installing this appearance.'};
    editorOverrides.set(container,editorAppearance);
   }
   (world.localItemFilms??=new Map()).set(container,{});
   dirtyNativeItemShelves(world,clothes);
   return {applied:true};
  }
  if(where.item&&editorAdjectives!==undefined&&editorOverrides instanceof Map){
   const {items}=await loadLocalBreedTools();
   const kind=folder==='clothes'?'clothes':'toy';
   const container=(kind==='clothes'?'Clothes/':'Toyz/')+name;
   editorOverrides.set(container,[{type:'ADJ',values:items.checkedItemAdjectives(kind,editorAdjectives)}]);
  }
  let store=null,file;try{store=await open();
   if(folder==='sounds'){
    for(let i=failed.length-1;i>=0;i--)if(failed[i].folder==='sounds')failed.splice(i,1);
    const {rows,damaged}=await store.records();failed.push(...damaged.filter(row=>row.folder==='sounds'));
    await refreshSounds(store,rows,{name,previousName});return {applied:true};
   }
   file=await store.read(key);}finally{try{store?.close();}catch{}}
  await publish(folder,name,file,isOff(folder,name));
  return{applied:true};
 }
 async function publish(folder,name,file,disabled){
  const where=localFileFolder(folder),key=localFileKey(folder,name),before=mounted.get(key);
  if(where.item)await publishItem(key,file,true);
  else if(where.prepared){
   await prepare(folder,name,disabled?null:file);
   if(!disabled&&file)mounted.set(key,{key,folder,name:file.name,id:file.id,size:file.size});
   else mounted.delete(key);
  }else if(!disabled&&file)place(file);
  else{
   const original=keepOriginal(folder,name);
   if(!disabled&&original)filesystem.mountFile(original);
   else if(original||before)filesystem.removeFile(original?.path??where.path+'\\'+before.name);
   mounted.delete(key);
  }
  for(const rows of [hidden,failed]){
   for(let i=rows.length-1;i>=0;i--)if(localFileKey(rows[i].folder,rows[i].name)===key)rows.splice(i,1);
  }
  if(disabled&&(file||originalsKept.has(key)))hidden.push({folder,name,size:file?.size??originalsKept.get(key).bytes.length});
  if(folder==='songz')world.localSongRevision=(world.localSongRevision??0)+1;
 }
 async function switchFiles(folder,off){
  const next=localFilesOff(off),keys=new Set([...unticked,...next]);
  const changed=[...keys].filter(key=>key.startsWith(folder+'\\')&&unticked.has(key)!==next.has(key));
  if(!changed.length)return;
  const store=await open(),applied=[];
  try{
   for(const key of changed){
    const name=key.slice(folder.length+1);
    if(localFileKept(folder,name)!==null)continue;
    const file=await store.read(key);
    await publish(folder,name,file,next.has(key));
    applied.push(key);
   }
  }catch(error){
   for(const key of applied.reverse())await publish(folder,key.slice(folder.length+1),await store.read(key),unticked.has(key));
   throw error;
  }finally{store.close();}
  for(const key of changed)if(next.has(key))unticked.add(key);else unticked.delete(key);
 }
 const skins=()=>[...mounted.values()].filter(row=>row.folder==='skinz').map(row=>({label:row.name.replace(/\.bmp$/i,''),path:localFileFolder('skinz').path+'\\'+row.name})).sort((a,b)=>a.label.localeCompare(b.label,'en',{sensitivity:'base'}));
 return Object.freeze({start,snapshot,sync,switchFiles,prepareItem,skins,petSounds,setPetSounds,previewSound:(id,name)=>banks.get(id)?.preview(name)});
}
