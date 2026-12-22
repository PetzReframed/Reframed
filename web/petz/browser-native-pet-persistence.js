import {nativeStorageName} from '../shared/browser-storage-filename.js';
import {readPetHexFile} from './pet-hex-file.js';
import {browserHexPetKey} from './browser-hex-pets.js';
import {browserReturnedPetEntry} from './browser-native-pet-storage.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
// Drives native 4d9d20 yielded writes across the durable browser boundary.
// Files become visible to the native scanner only after the head transaction.
// File times are the native signed32-bit time_t, wrapped after 2038 like time().
export async function createBrowserNativePetPersistence({store,filesystem,now=Date.now,flushPortraitCoverage=null,migrateAppearance=null,importAppearance=null,petPaint=null}){
 const pathKey=path=>path.replaceAll('/','\\').toLowerCase();
 const heads=new Map(),pending=new Map();
 // Keep the native portrait and its coverage key byte-exact. Wait for the roster to repair
 // colliding IDs before assigning any appearance, including when a disabled pet is enabled.
 function mount(file){
  if(importAppearance){
   pending.delete(pathKey(file.path));
   const {bytes,appearance}=readPetHexFile(file.bytes);
   if(appearance){
    const {id,ordinal,stat}=file;
    pending.set(pathKey(file.path),{appearance,id,ordinal,stat});
    file={...file,bytes};
   }
  }
  filesystem.mountFile(file);
 }
 function applyAppearances(registry){
  if(!pending.size)return;
  const rows=registry.descriptorRows(),count=registry.descriptors.field4;
  for(let i=0;i<count&&pending.size;i++){
   const {field2:name,field320:guid}=rows[i];
   const path=adopted+String.fromCharCode(...name.subarray(0,name.indexOf(0))).toLowerCase()+'.pet';
   const source=pending.get(path);
   if(!source||registry.infoRows()[i].fieldc.flag5bbb2)continue;
   importAppearance(browserHexPetKey(guid.subarray(0,16)),source.appearance,source);
   pending.delete(path);
  }
 }
 // The filesystem owns its mounted bytes. A later save needs only the ID and original creation time.
 function remember(key,file){heads.set(key,{id:file.id,ctime:file.stat.ctime});}
 const filesToMount=()=>store.mountFiles?store.mountFiles():store.loadFiles();
 const files=await filesToMount();
 migrateAppearance?.(files);
 // A returned or runaway copy can share an adopted pet's identity.
 if(petPaint?.size)for(const file of files)if((file.directory??'Adopted Petz')==='Adopted Petz')petPaint.mount(file.bytes);
 for(const file of files){const directory=file.path.slice(0,file.path.lastIndexOf('\\'));if(typeof filesystem.directoryExists==='function'&&!filesystem.directoryExists(directory)&&!filesystem.createDirectory(directory))throw Error('Native pet restore requires its saved directory.');mount(file);remember(pathKey(file.path),file);}
 const ansi=value=>{if(typeof value==='string')return value.split('\0')[0];if(!(value instanceof Uint8Array)||value.indexOf(0)<0)throw Error('Native file operation requires terminated ANSI paths.');return String.fromCharCode(...value.subarray(0,value.indexOf(0)));};
 function* moveNativePetFileTask(source,target){return yield {kind:'file-move',source:filesystem.normalizePath(ansi(source)),target:filesystem.normalizePath(ansi(target))};}
 function* deleteNativePetFileTask(path){return yield {kind:'file-delete',path:filesystem.normalizePath(ansi(path))};}
 function* copyNativePetFileTask(source,target,failIfExists){return yield {kind:'file-copy',source:filesystem.normalizePath(ansi(source)),target:filesystem.normalizePath(ansi(target)),failIfExists:failIfExists|0};}
 function* writeNativePetFileTask(path,bytes){return yield {kind:'file-write',path:filesystem.normalizePath(ansi(path)),bytes:bytes.slice()};}
 const fileFailure=error=>{filesystem.setLastError(Number.isInteger(error?.win32Error)?error.win32Error:error?.name==='QuotaExceededError'?112:5);return 0;};
 // A different tab may have occupied several suffixes since this world's
 // filesystem snapshot. Publish only that committed destination directory so
 // the native fopen collision loop can advance; never replace the source/CAS.
 async function reconcileMoveCollision(source,target){
  const directory=pathKey(target.slice(0,target.lastIndexOf('\\'))),sourceKey=pathKey(source);
  for(const file of await filesToMount()){const key=pathKey(file.path);if(key===sourceKey||pathKey(file.path.slice(0,file.path.lastIndexOf('\\')))!==directory)continue;mount(file);remember(key,file);}
 }
 // Import From's CopyFileA and Petz II output (native-import-any-petz.js) place a
 // Petz 3 (0xacb0002) or Petz II (0x4d3) file in Adopted Petz for the rescan
 // (41c510) that follows in the same task. The durable store keeps only Petz 5
 // files, so these bytes stay in this session's namespace; the rescan's SaveAll
 // commits the converted pet under the same name. An existing file is
 // ERROR_FILE_EXISTS (0x50) when the copy may not replace it.
 const adopted='c:\\petz\\adopted petz\\',adoptedName=path=>{if(typeof path!=='string')return null;const key=pathKey(path);return key.startsWith(adopted)&&!key.slice(adopted.length).includes('\\')?path.slice(adopted.length):null;};
 // Only a durable roster entry has a first import time. A visitor's temporary file has none.
 function getBrowserAdoptedPetTime(path){
  const name=ansi(path);
  return adoptedName(name)===null?0:heads.get(pathKey(name))?.ctime??0;
 }
 function placeNew(path,bytes,failIfExists){
  if(failIfExists&&filesystem.fileExists(path)){filesystem.setLastError(0x50);return 0;}
  const seconds=nativeUnixTime(now());filesystem.mountFile({path,bytes,stat:{ctime:seconds,mtime:seconds}});petPaint?.mount(bytes);return 1;
 }
 async function save(iterator,{resolveRetry,resolveMessageBox,resolveDialog,resolvePicture,resolveSaveFile,resolveFileCopy,resolveOpenFile,resolveEditorPlaysceneDelete,resolveAssets}={}){
  let step=iterator.next(),writeError=null;
  while(!step.done){const intent=step.value;
   if(intent.kind==='write'){
    const name=intent.name+'.pet';if(intent.relativePath!=='\\Adopted Petz\\'+name)throw Error('Native save requires its original adopted-pet filename.');
    const target=nativeStorageName('C:\\Petz'+intent.relativePath),key=pathKey(target);
    const source=intent.renameFrom===undefined?null:filesystem.normalizePath(ansi(intent.renameFrom));
    const previousKey=source===null?key:pathKey(source),prior=heads.get(previousKey);
    const seconds=nativeUnixTime(now()),stat={ctime:prior?.ctime??seconds,mtime:seconds};let committed;
    try{
     // A page or another tab may read the DIB as soon as this head is visible.
     if(flushPortraitCoverage)await flushPortraitCoverage();
     if(source===null)committed=await store.commit({name,bytes:intent.bytes,stat,expectedId:prior?.id??null});
     else{
      if(!filesystem.fileExists(source))throw Error('Profile Rename source is missing.');
      if(filesystem.directoryExists(target)||(previousKey!==key&&filesystem.fileExists(target)))throw Error('Profile Rename destination already exists.');
      committed=await store.rename({source,target,bytes:intent.bytes,stat,expectedId:prior?.id??null});
     }
     writeError=null;
    }
    catch(error){writeError=error;step=iterator.next(false);continue;}
    const file={path:committed.path,bytes:intent.bytes,stat:committed.stat};
    if(source!==null)heads.delete(previousKey);
    remember(key,committed);
    petPaint?.committed(intent.bytes);
    if(source===null)filesystem.mountFile(file);else filesystem.replacePetFile(source,file);
    step=iterator.next(true);
   }else if(intent.kind==='file-move'){
    if(typeof store.move!=='function')throw Error('Native file move requires durable storage.');
    const source=filesystem.normalizePath(intent.source),target=filesystem.normalizePath(intent.target),error=filesystem.fileMoveError(source,target);if(error){filesystem.setLastError(error);step=iterator.next(0);continue;}
    const prior=heads.get(pathKey(source));let committed;
    try{committed=await store.move({source,target,expectedId:prior?.id??null});}catch(error){if(error?.win32Error===183)try{await reconcileMoveCollision(source,target);}catch(reloadError){error=reloadError;}step=iterator.next(fileFailure(error));continue;}
    const queued=pending.get(pathKey(source));
    if(queued){pending.delete(pathKey(source));pending.set(pathKey(target),queued);}
    heads.delete(pathKey(source));remember(pathKey(target),committed);if(!filesystem.moveFile(source,target,committed.stat))throw Error('Committed native move lost its exclusive filesystem ownership.');
    if(petPaint?.size&&adoptedName(target)!==null)petPaint.mount(filesystem.fileBytes(target));
    step=iterator.next(1);
   }else if(intent.kind==='file-delete'){
    if(typeof store.remove!=='function')throw Error('Native file delete requires durable storage.');
    const path=filesystem.normalizePath(intent.path);if(!filesystem.fileExists(path)){filesystem.setLastError(2);step=iterator.next(0);continue;}
    const prior=heads.get(pathKey(path));let removed;
    try{removed=await store.remove({path,expectedId:prior?.id??null});}catch(error){step=iterator.next(fileFailure(error));continue;}
    if(!removed){filesystem.setLastError(2);step=iterator.next(0);continue;}pending.delete(pathKey(path));heads.delete(pathKey(path));if(!filesystem.removeFile(path))throw Error('Committed native deletion lost its exclusive filesystem ownership.');step=iterator.next(1);
   }else if(intent.kind==='editor-playscene-delete'){
    if(typeof resolveEditorPlaysceneDelete!=='function')throw Error('Editor deletion requires its durable storage owner.');
    step=iterator.next(await resolveEditorPlaysceneDelete(intent));
   }else if(intent.kind==='retry-dialog'){
    if(typeof resolveRetry!=='function')throw Error('Native failed save requires its retry-dialog owner.');
    step=iterator.next(await resolveRetry(intent,writeError));
   }else if(intent.kind==='message-box'){
    if(typeof resolveMessageBox!=='function')throw Error('Native message box requires its dialog owner.');
    step=iterator.next(await resolveMessageBox(intent));
   }else if(intent.kind==='open-picture'){
    if(typeof resolvePicture!=='function')throw Error('Native picture selection requires its picker owner.');
    step=iterator.next(await resolvePicture(intent));
   }else if(intent.kind==='open-file'){ //GetOpenFileNameA (Import From): the chosen file's browser path, or null
    if(typeof resolveOpenFile!=='function')throw Error('Native file selection requires its picker owner.');
    step=iterator.next(await resolveOpenFile(intent));
   }else if(intent.kind==='file-copy'&&adoptedName(intent.target)!==null){
    const bytes=filesystem.fileBytes(intent.source);if(!bytes){filesystem.setLastError(2);step=iterator.next(0);continue;}
    step=iterator.next(placeNew(intent.target,bytes,intent.failIfExists));
   }else if(intent.kind==='file-write'){
    if(adoptedName(intent.path)===null){filesystem.setLastError(5);step=iterator.next(0);continue;}
    step=iterator.next(placeNew(intent.path,intent.bytes,0));
   }else if(intent.kind==='save-file'||intent.kind==='file-copy'){ //GetSaveFileNameA and CopyFileA (Petz Profile Copy)
    const resolve=intent.kind==='save-file'?resolveSaveFile:resolveFileCopy;if(typeof resolve!=='function')throw Error('Native file copy requires its page owner.');
    step=iterator.next(await resolve(intent));
   }else if(intent.kind==='dialog'){
    if(typeof resolveDialog!=='function')throw Error('Native modal dialog requires its dialog owner.');
    step=iterator.next(await resolveDialog(intent));
   }else if(intent.kind==='assets'){
    // Load on demand (native-asset-store.js): a room's files, awaited with the native stack suspended.
    if(typeof resolveAssets!=='function')throw Error('Native asset wait requires its asset store.');
    step=iterator.next(await resolveAssets(intent));
   }else throw Error('Unknown native save intent.');
  }
  return step.value;
 }
 // Publish a new File Manager import to the live filesystem only after the
 // durable transaction succeeds. Its next native save must match this head.
 async function importPet(name,bytes){
  const seconds=nativeUnixTime(now());
  const file=await store.commit({name,bytes,expectedId:null,stat:{ctime:seconds,mtime:seconds}});
  remember(pathKey(nativeStorageName(file.path)),file);
  petPaint?.mount(bytes);
  mount({...file,bytes});
 }
 // Keep the restored copy separate from the roster, including when an
 // adopted pet has the same filename. A different tab may have filled the slot.
 async function restoreReturned(name,bytes){
  const seconds=nativeUnixTime(now()),file=await browserReturnedPetEntry(name,bytes.slice(),{ctime:seconds,mtime:seconds});
  const folder=file.path.slice(0,file.path.lastIndexOf('\\'));
  if(filesystem.fileExists(file.path)||filesystem.directoryExists(file.path))return false;
  if(!filesystem.directoryExists(folder)&&!filesystem.createDirectory(folder))throw Error('Native pet restore requires its saved directory.');
  if((await store.restoreFiles([file])).imported!==1)return false;
  remember(pathKey(file.path),file);
  mount(file);
  return true;
 }
 return{save,importPet,applyAppearances,restoreReturned,hostServices:{getBrowserAdoptedPetTime,nativePetRenameAtomic:typeof store.rename==='function',moveNativePetFileTask,deleteNativePetFileTask,copyNativePetFileTask,writeNativePetFileTask}};
}
