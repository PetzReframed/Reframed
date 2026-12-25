import {savedPetPortraitDib,encodePetPortraitMask,decodePetPortraitMask} from './browser-rehoming-pet-file.js';
import {readPetPortraitCoverage,writePetPortraitCoverage} from './browser-pet-portrait-store.js';
import {encodeBackupArchive,backupArchiveFilename,createBackupArchiveWriter} from '../shared/browser-file-backup.js';
import {GAME_BACKUP_FORMATS,backupExactKeys as exactKeys,openGameBackupArchive,createBackupSettingsStore,readBackupSettingsMember} from '../shared/browser-backup-core.js';
import {browserNativePetBackupEntries} from './browser-native-pet-storage.js';
import {browserPlaysceneBackupEntries} from './browser-native-playscene-storage.js';
import {browserPhotoBackupEntries} from '../shared/browser-native-photo-storage.js';
import {browserUploadBackupEntries,browserUploadBackupPath} from './browser-native-upload-storage.js';
import {playsceneLookupKeys} from './browser-playscene-file.js';
import {selectedSavedModSkin} from './browser-mod-saved-references.js';
import {createBrowserOptionCheckpoint} from './browser-option-checkpoint.js';
import {BROWSER_PET_SOUND_KEY,checkBrowserPetSoundSettings} from './browser-pet-sounds.js';
import {browserLocalFileBackupEntries,browserLocalFileBackupPath} from './browser-local-files-store.js';
import {browserPictureBackupEntries,browserPictureBackupPath,browserPictureBackupMember,browserPictureUploadMember,BROWSER_PICTURE_BACKUP_VERSION,BROWSER_PICTURE_BACKUP_UPLOADS_VERSION,framePictureBackupLimits} from './browser-picture-storage.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {BrowserRefusal} from '../shared/browser-refusal.js';
// One player backup (port addition) of every stored pet, Editor playscene and photo,
// in the file library's bounded ZIP container (browser-file-backup.js). The page
// loads this module only when its Back up or Restore control is used. Each pet
// is the member Pets/<name>.pet holding its exact stored bytes, so it can be
// copied straight into a Petz 5 Adopted Petz folder; a pet in another pet folder
// (runaway or quarantined) is Pets/<folder>/<name>.pet, each playscene is
// Playscenes/<name>.env, and each Petz Photo or postcard (PetzPix) is
// Photos/<name>.bmp. With the uploads store (port), each file the page picker put into C:\Uploads is
// Uploads/<name> and each .wav of the Editor's Add Sound Files panel is Playscene Editor/<name>; a backup
// without that section (made before it existed) still restores. backup.json lists every file by its path
// below C:\Petz (Uploads\<name> for C:\Uploads), with the exact size, SHA-256 content ID and signed 32-bit
// file times.
// Game options, room contents, the Case's toys (unlocks) and the port's own settings are not files: they are
// this browser's localStorage keys (petz/interface/file-storage.md). With a settings store the backup carries all of them as
// Settings/storage.json, [key, value] pairs in key order, and backup.json names that member by SHA-256, size
// and key count; a backup without the section (made before it existed) still restores. Files are only added
// by Restore, but these keys are replaced as one set: a room checkpoint cannot be merged key by key.
// With the local files store (port, File > Local Files...) and at least one file in it, each of the player's own
// skins is Local Files/Skinz/<name> and each song Local Files/Songz/<name>, listed in backup.json's localFiles
// section by its path below C:\Petz (Skinz\<name>, Resource\Songz\<name>). Restore checks each with the checks of
// an upload and that all of them fit the store before anything is written. A crash report's attachment passes no
// such store, so it never carries them.
// Local files may come to a gigabyte, so neither direction holds them all: Back Up reads and checks one file at a time
// and the ZIP is a File made of parts, each local file the Blob the store keeps it as (createBackupArchiveWriter);
// Restore reads the ZIP's directory, checks one member at a time, and stores each local file as a slice of the backup
// (openBackupArchive). A crash report's attachment, small and bounded, is still made in one piece.
// With the picture store (port, browser-picture-storage.js) and at least one picture in it, each picture a player put
// into a picture frame or the Wanted Poster is Frame Pictures/<SHA-256>.bmp, the BMP the game reads, listed in
// backup.json's framePictures section ({version, files}) by its path below C:\Petz (Pictures\<SHA-256>.bmp); the frame
// names that path in the game settings. They are read, checked and written one at a time, as the local files are; a
// backup without the section (made before it existed) still restores. A crash report's attachment passes no such store.
// A BMP file the player chose that the picture store keeps beside its picture (the file was not already the game's
// normalized BMP) is Frame Pictures/Uploads/<the picture's SHA-256>.bmp, with the bytes he chose, listed in the section's
// uploads; the section is then version 2. Every picture, photo, skin and upload in a backup is the old-format file:
// the stores unpack what they keep as JPEG XL (browser-picture-keep.js).
// A refusal that tells the player what to do is in the page's words (i18n, the page catalog: backup.reason.* for Back
// Up, restore.reason.* for Restore); without the page's i18n, in the English catalog's. A check of the archive, of its
// members or of what Back Up puts in it (here, in the shared core and in each store's backup entries) is a refusal of
// the catalog (../shared/browser-refusal.js: backup.check.*, restore.check.*, store.*), English as its message, which
// the page and the Back Up and Restore window say in their words.
export const BROWSER_PLAYER_BACKUP_FORMAT='petz-player-backup',BROWSER_PLAYER_BACKUP_VERSION=1,BROWSER_PLAYER_BACKUP_LIST='backup.json';
export const BROWSER_SETTINGS_BACKUP_MEMBER='Settings/storage.json',BROWSER_SETTINGS_BACKUP_FORMAT='petz-browser-settings';
const MOD_LOCK_MEMBER='Mods/lock.json';
// Oddballz and Babyz make backups of their own in the same container (../shared/browser-backup-core.js): Restore says
// whose it is (restore.reason.otherGame, restore.reason.babyzBackup).
const MEMBER=/^(?:backup\.json|Pets\/(?:[^/\\\x00-\x1f]+\/)?[^/\\\x00-\x1f]+|Playscenes\/[^/\\\x00-\x1f]+|Photos\/[^/\\\x00-\x1f]+|Uploads\/[^/\\\x00-\x1f]+|Playscene Editor\/[^/\\\x00-\x1f]+|Local Files\/[A-Za-z]+\/[^/\\\x00-\x1f]+|Frame Pictures\/(?:Uploads\/)?[0-9a-f]{64}\.bmp|Settings\/storage\.json|Mods\/lock\.json)$/;
const petMember=(directory,name)=>'Pets/'+(directory==='Adopted Petz'?'':directory+'/')+name,sceneMember=name=>'Playscenes/'+name,photoMember=name=>'Photos/'+name,uploadMember=(folder,name)=>folder+'/'+name,localMember=(folder,name)=>{const path=browserLocalFileBackupPath(folder,name).split('\\');return'Local Files/'+path.at(-2)+'/'+path.at(-1);};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const entry=(path,file)=>({id:file.id,path,size:file.bytes.length,ctime:file.stat.ctime,mtime:file.stat.mtime});
// The native registry, option files, room checkpoint and neglect timing; then every port setting.
const SETTINGS_NAMESPACE='petz-native.application.v1';
export const browserSettingsBackupKey=key=>typeof key==='string'&&(key.startsWith(SETTINGS_NAMESPACE+':')||key.startsWith(SETTINGS_NAMESPACE+'-files:')||key.startsWith('petz-port.'));
// The keys as one set, replaced as one set (../shared/browser-backup-core.js createBackupSettingsStore).
export const createBrowserSettingsBackupStore=storage=>createBackupSettingsStore(storage,browserSettingsBackupKey);
function settingsBackupEntries(row,bytes,id){
 const record={entries:readBackupSettingsMember(row,bytes,id,{format:BROWSER_SETTINGS_BACKUP_FORMAT,accepts:browserSettingsBackupKey})},values=new Map(record.entries);
 if(values.has(BROWSER_PET_SOUND_KEY))try{checkBrowserPetSoundSettings(JSON.parse(values.get(BROWSER_PET_SOUND_KEY)));}catch{throw new BrowserRefusal('restore.check.settings.key');}
 // The game refuses to start on a room checkpoint it cannot read, so check it with the game's own reader.
 try{createBrowserOptionCheckpoint({storage:{getItem:key=>values.get(key)??null,setItem(){},removeItem(){}},namespace:SETTINGS_NAMESPACE});}catch{throw new BrowserRefusal('restore.check.settings.checkpoint');}
 return record.entries;
}
// Only the effective retail Case option is relevant. The checkpoint may
// override (or explicitly remove) an older registry record in the same ZIP.
function selectedPackSkin(entries){
 const values=new Map(entries),stored={getItem:key=>values.get(key)??null,setItem(){},removeItem(){}};
 const effective=createBrowserOptionCheckpoint({storage:stored,namespace:SETTINGS_NAMESPACE}).storage;
 return selectedSavedModSkin(effective,SETTINGS_NAMESPACE);
}
export async function exportBrowserPlayerBackup({pets,playscenes,photos,uploads=null,settings=null,localFiles=null,framePictures=null,loadModLock=null,readPortraitCoverage=readPetPortraitCoverage,maxBytes=null,maxFiles=4096,signal=null,i18n=createBrowserI18n()}){
 if(maxBytes!==null&&(!Number.isSafeInteger(maxBytes)||maxBytes<=0))throw Error('Saved game attachment requires a positive byte limit.');
 if(!Number.isSafeInteger(maxFiles)||maxFiles<1||maxFiles>4096)throw Error('Saved game attachment requires a valid file count limit.');
 signal?.throwIfAborted();
 let remaining=maxBytes??Infinity,count=0;
 const budget=maxBytes===null&&maxFiles===4096?null:{count(){signal?.throwIfAborted();if(++count>maxFiles)throw Error('The saved game ZIP exceeds the file count limit.');},reserve(bytes){signal?.throwIfAborted();if(!Number.isSafeInteger(bytes)||bytes<0||bytes>remaining)throw Error('The saved game ZIP exceeds the attachment size limit.');remaining-=bytes;}};
 const [petFiles,sceneFiles,photoFiles,uploadFiles]=budget?[await pets.loadFiles({budget}),await playscenes.loadFiles({budget}),await photos.loadFiles({budget}),uploads?await uploads.loadFiles({budget}):null]:await Promise.all([pets.loadFiles(),playscenes.loadFiles(),photos.loadFiles(),uploads?uploads.loadFiles():null]),members=new Map();
 // Stored names are unique within a folder (as Windows compares them), so two
 // members cannot share a name; if they ever did, the backup stops.
 const add=(member,part)=>{if(members.has(member))throw new BrowserRefusal('backup.check.twoFiles',{member});members.set(member,part);};
 for(const f of petFiles)add(petMember(f.directory,f.name),{bytes:f.bytes});
 for(const f of sceneFiles)add(sceneMember(f.name),{bytes:f.bytes});
 for(const f of photoFiles)add(photoMember(f.name),{bytes:f.bytes});
 for(const f of uploadFiles??[])add(uploadMember(f.folder,f.name),{bytes:f.bytes});
 // The local files one at a time: each is read and checked a piece at a time (backupEntry; one that fails stops the
 // backup by name: nothing is left out silently), its CRC-32 taken, and the Blob the store keeps it as becomes its
 // member, so no file's bytes are held whole. A file deleted meanwhile is not in the backup.
 const local=[];
 for(const row of localFiles?await localFiles.list():[]){
  signal?.throwIfAborted();let file;try{file=await localFiles.backupEntry(row.key);}catch(error){throw Error(i18n.t(error?.code==='store'?'backup.reason.localFileUnreadable':'backup.reason.localFileDamaged',{name:row.name}));} //store: the browser's storage or the codec, not the file
  if(!file)continue;local.push({id:file.id,path:browserLocalFileBackupPath(file.folder,file.name),size:file.size,ctime:file.stat.ctime,mtime:file.stat.mtime});add(localMember(file.folder,file.name),{blob:file.blob,size:file.size,crc:file.crc});
 }
 // The frame pictures one at a time too (backupEntry: checked, with its CRC-32, as a Blob), newest first. The store has
 // no bound of its own and no way to delete, so the pictures beyond what a backup carries (the oldest) are counted in
 // framePicturesLeftOut for the page to say, rather than stopping every backup.
 const framed=[];let framedLeft=0;
 if(framePictures){
  for(const id of await framePictures.list()){signal?.throwIfAborted();let file;try{file=await framePictures.backupEntry(id);}catch{throw new BrowserRefusal('backup.check.framePicture');}if(file)framed.push(file);}
  framed.sort((a,b)=>b.time-a.time||(a.id<b.id?-1:1));const weight=f=>f.size+(f.upload?.size??0);const frameLimits=framePictureBackupLimits();let fit=0,total=0;while(fit<framed.length&&fit<frameLimits.files&&total+weight(framed[fit])<=frameLimits.totalBytes)total+=weight(framed[fit++]);
  framedLeft=framed.length-fit;framed.length=fit;for(const f of framed){add(browserPictureBackupMember(f.id),{blob:f.blob,size:f.size,crc:f.crc});if(f.upload)add(browserPictureUploadMember(f.id),{blob:f.upload.blob,size:f.upload.size,crc:f.upload.crc});}
 }
 const settingEntries=settings?settings.loadEntries():[],settingBytes=settingEntries.length?new TextEncoder().encode(JSON.stringify({format:BROWSER_SETTINGS_BACKUP_FORMAT,version:1,entries:settingEntries})):null;
 if(settingBytes){budget?.count();budget?.reserve(settingBytes.length);add(BROWSER_SETTINGS_BACKUP_MEMBER,{bytes:settingBytes});}
 // Crash attachments have a byte budget and never read the Mods store.
 let mods;
 if(maxBytes===null&&loadModLock){
  const lock=await loadModLock();
  if(lock!==undefined){
   const {encodeBrowserModBackupLock}=await import('./browser-mod-backup-lock.js');
   const bytes=encodeBrowserModBackupLock(lock);
   budget?.count();budget?.reserve(bytes.length);add(MOD_LOCK_MEMBER,{bytes});
   mods={version:1,id:await digest(bytes),size:bytes.length};
  }
 }
 const portraitMasks={};
 for(const [id,bytes] of new Map(petFiles.map(f=>[f.id,f.bytes]))){
  const dib=savedPetPortraitDib(bytes);if(!dib)continue;
  const mask=await readPortraitCoverage(dib).catch(()=>null);if(mask)portraitMasks[id]=encodePetPortraitMask(mask);
 }
 const manifest={...(Object.keys(portraitMasks).length?{portraitMasks}:{}),...(mods?{mods}:{}),format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:petFiles.map(f=>entry(f.directory+'\\'+f.name,f)),playscenes:sceneFiles.map(f=>entry('Resource\\Area\\'+f.name,f)),photos:photoFiles.map(f=>entry('PetzPix\\'+f.name,f)),...(uploadFiles?{uploads:uploadFiles.map(f=>entry(browserUploadBackupPath(f.folder,f.name),f))}:{}),...(local.length?{localFiles:local}:{}),...(framed.length?{framePictures:{version:framed.some(f=>f.upload)?BROWSER_PICTURE_BACKUP_UPLOADS_VERSION:BROWSER_PICTURE_BACKUP_VERSION,files:framed.map(f=>({id:f.id,path:browserPictureBackupPath(f.id),size:f.size,ctime:f.time,mtime:f.time})),...(framed.some(f=>f.upload)?{uploads:framed.filter(f=>f.upload).map(f=>({id:f.upload.id,name:f.upload.name,picture:f.id,size:f.upload.size}))}:{})}}:{}),...(settingBytes?{settings:{id:await digest(settingBytes),size:settingBytes.length,keys:settingEntries.length}}:{})};
 signal?.throwIfAborted();
 let parts;
 // A crash report's bounded attachment is made in one piece, under its byte limit; a backup the player keeps is a File
 // of parts, the manifest first, then the members in the order above.
 if(maxBytes!==null){const flat={};for(const [member,part]of members)flat[member]=part.bytes??new Uint8Array(await part.blob.arrayBuffer());parts=[encodeBackupArchive(BROWSER_PLAYER_BACKUP_LIST,manifest,flat,{maxBytes})];}
 else{const writer=createBackupArchiveWriter();writer.add(BROWSER_PLAYER_BACKUP_LIST,{bytes:new TextEncoder().encode(JSON.stringify(manifest))});for(const [member,part]of members)writer.add(member,part);parts=writer.finish();}
 return{file:new File(parts,backupArchiveFilename('petz-player-backup'),{type:'application/zip',lastModified:0}),pets:petFiles.length,playscenes:sceneFiles.length,photos:photoFiles.length,...(uploadFiles?{uploads:uploadFiles.length}:{}),...(local.length?{localFiles:local.length,localFileBytes:local.reduce((n,f)=>n+f.size,0)}:{}),...(framed.length?{framePictures:framed.length}:{}),...(framedLeft?{framePicturesLeftOut:framedLeft}:{}),...(settingBytes?{settings:settingEntries.length}:{}),...(mods?{modSelection:true}:{})};
}
// Restore checks the whole archive, every section and every file's bytes before
// it writes; every member must be the file its backup.json entry names. Each
// store then adds the names it does not hold yet: pets, then playscenes, then
// photos; a stored pet, playscene or photo with the same name is kept. A settings
// section then replaces this browser's settings keys, if confirmSettings (asked once the
// archive is checked, before the game closes) agrees; otherwise they are left as they are.
// Human backups may also carry Mods/lock.json. Its verified selection is prepared
// before native close and applied against that same store revision before files.
// A files-only restore preserves both the current selection and browser settings.
// One fault does not refuse the backup: a playscene whose content the game cannot use (the
// strict reader's refusal, browser-native-playscene-storage.js) is left out and everything else
// is restored. The result names each one in playscenes.skipped ({name, reason}), and
// confirmSettings is told of them ({skippedPlayscenes}) so the player can know before the game
// closes. A playscenes section that does not describe the archive refuses the backup, as any
// other section does.
// A frame pictures section is checked whole like the others (browserPictureBackupEntries); its pictures are added
// before the settings that name them, and a picture this browser already stores is kept as it is.
export async function restoreBrowserPlayerBackup({pets,playscenes,photos,uploads=null,settings=null,localFiles=null,framePictures=null,confirmSettings=async()=>true,hasPackSkin=async()=>false,confirmFilesOnly=async()=>false,prepareMods=null,writePortraitCoverage=writePetPortraitCoverage,activePackRooms=async()=>[],file,beforeRestore=async()=>true,i18n=createBrowserI18n()}){
 const {manifest,members}=await openGameBackupArchive(file,MEMBER,mark=>mark===GAME_BACKUP_FORMATS.oddballz?i18n.t('restore.reason.otherGame'):mark===GAME_BACKUP_FORMATS.babyz?i18n.t('restore.reason.babyzBackup'):null);
 const withMasks=Object.hasOwn(manifest??{},'portraitMasks'),withMods=Object.hasOwn(manifest??{},'mods');
 const withUploads=Object.hasOwn(manifest??{},'uploads'),withSettings=Object.hasOwn(manifest??{},'settings'),withLocal=Object.hasOwn(manifest??{},'localFiles'),withFramed=Object.hasOwn(manifest??{},'framePictures');if(!exactKeys(manifest,['format','version','pets','playscenes','photos',...(withMasks?['portraitMasks']:[]),...(withMods?['mods']:[]),...(withUploads?['uploads']:[]),...(withLocal?['localFiles']:[]),...(withFramed?['framePictures']:[]),...(withSettings?['settings']:[])])||manifest.format!==BROWSER_PLAYER_BACKUP_FORMAT||manifest.version!==BROWSER_PLAYER_BACKUP_VERSION)throw new BrowserRefusal('restore.check.notBackup');
 // Every member but a local file or a frame picture is small and is read now, by its content ID. Those are read and
 // checked one at a time below, and only their slices of the backup are kept.
 let modLock;
 if(withMods){
  const {decodeBrowserModBackupLock,MOD_BACKUP_LOCK_MAX_BYTES}=await import('./browser-mod-backup-lock.js');
  const meta=manifest.mods,member=members.get(MOD_LOCK_MEMBER);
  if(!exactKeys(meta,['version','id','size'])||meta.version!==1||!member||member.size!==meta.size||member.size>MOD_BACKUP_LOCK_MAX_BYTES)throw new BrowserRefusal('restore.check.mods.lock');
  const bytes=await member.read();
  if(await digest(bytes)!==meta.id)throw new BrowserRefusal('restore.check.mods.mismatch');
  modLock=decodeBrowserModBackupLock(bytes);
 }else if(members.has(MOD_LOCK_MEMBER))throw new BrowserRefusal('restore.check.mods.unlisted');
 const ids=new Map(),files=new Map(),bytesOf=new Map();
 if(withMods)ids.set(MOD_LOCK_MEMBER,manifest.mods.id);
 for(const [member,found] of members){if(member===MOD_LOCK_MEMBER||member.startsWith('Local Files/')||member.startsWith('Frame Pictures/'))continue;const bytes=await found.read(),id=await digest(bytes);ids.set(member,id);files.set(id,bytes);bytesOf.set(member,bytes);}
 const petEntries=await browserNativePetBackupEntries(manifest.pets,files),{entries:sceneEntries,skipped:sceneSkipped}=await browserPlaysceneBackupEntries(manifest.playscenes,files),photoEntries=await browserPhotoBackupEntries(manifest.photos,files),uploadEntries=withUploads?await browserUploadBackupEntries(manifest.uploads,files):[];
 const portraits=[];
 if(withMasks){
  const rows=manifest.portraitMasks,byId=new Map(petEntries.map(f=>[f.id,f]));
  if(!rows||typeof rows!=='object'||Array.isArray(rows))throw new BrowserRefusal('restore.check.portraits.list');
  for(const [id,text] of Object.entries(rows)){
   const pet=byId.get(id),dib=pet&&savedPetPortraitDib(pet.bytes);
   if(!dib)throw new BrowserRefusal('restore.check.portraits.picture');
   portraits.push([dib,decodePetPortraitMask(text)]);
  }
 }
 if(uploadEntries.length&&!uploads)throw Error('This backup has uploaded files, which need the uploads store.');
 // A stored member is handed over as its slice of the backup with its CRC-32, checked a piece at a time; a compressed
 // one (another ZIP tool's) is inflated whole.
 const localEntries=withLocal?await browserLocalFileBackupEntries(manifest.localFiles,async member=>{const found=members.get(member);if(!found)return null;const blob=found.blob();return blob?{blob,crc:found.crc}:{bytes:await found.read(),blob:null};},localFiles?.limits,i18n):[];
 if(localEntries.length&&!localFiles)throw Error('This backup has local files, which need the local files store.');
 for(const e of [...localEntries,...(localEntries.skipped??[])])ids.set(e.member,e.id); //each checked against its content ID as it was read
 const framedEntries=withFramed?await browserPictureBackupEntries(manifest.framePictures,member=>members.get(member)??null):[];
 if(withFramed&&!framePictures)throw Error('This backup has frame pictures, which need the picture store.');
 for(const e of framedEntries){ids.set(e.member,e.id);if(e.upload)ids.set(e.upload.member,e.upload.id);}
 const settingEntries=withSettings?settingsBackupEntries(manifest.settings,bytesOf.get(BROWSER_SETTINGS_BACKUP_MEMBER),ids.get(BROWSER_SETTINGS_BACKUP_MEMBER)):null;
 if(withSettings&&!settings)throw new BrowserRefusal('restore.check.settings.store');
 const listed=[...petEntries.map(e=>[petMember(e.directory,e.name),e.id]),...sceneEntries.map(e=>[sceneMember(e.name),e.id]),...sceneSkipped.map(e=>[sceneMember(e.name),e.id]),...photoEntries.map(e=>[photoMember(e.name),e.id]),...uploadEntries.map(e=>[uploadMember(e.folder,e.name),e.id]),...localEntries.map(e=>[e.member,e.id]),...(localEntries.skipped??[]).map(e=>[e.member,e.id]),...framedEntries.flatMap(e=>[[e.member,e.id],...(e.upload?[[e.upload.member,e.upload.id]]:[])]),...(withSettings?[[BROWSER_SETTINGS_BACKUP_MEMBER,manifest.settings.id]]:[]),...(withMods?[[MOD_LOCK_MEMBER,manifest.mods.id]]:[])];
 if(listed.length!==members.size||listed.some(([member,id])=>ids.get(member)!==id))throw new BrowserRefusal('restore.check.members');
 // File > Restore closes the running Application only after all validation.
 // A cancelled native close leaves every store untouched.
 // The local files must fit this browser's store beside the ones it holds: found out now, while nothing has changed.
 if(localEntries.length){try{await localFiles.fits(localEntries);}catch{throw Error(i18n.t('restore.reason.noRoom'));}}
 const skippedPlayscenes=sceneSkipped.map(({name,reason})=>({name,reason}));
 let replaceSettings=withSettings&&await confirmSettings({skippedPlayscenes})===true;
 const incomingLocalBreeds=localFiles?.incomingBreedInventory&&localEntries.some(entry=>entry.folder==='catz'||entry.folder==='dogz')
  ?()=>localFiles.incomingBreedInventory(localEntries):undefined;
 let selection;
 if(withMods){
  if(typeof prepareMods!=='function')throw Error('This backup needs mod selection preflight.');
  let incomingPaths;
  selection=await prepareMods(modLock,async()=>{
   if(!incomingPaths){
    const {readSavedPetBreedPaths}=await import('./browser-rehoming-pet-file.js');
    const paths=new Set();
    for(const pet of petEntries)for(const path of readSavedPetBreedPaths(pet.bytes))paths.add(path);
    incomingPaths=paths;
   }
   return incomingPaths;
  },incomingLocalBreeds);
  if(!selection)return null;
  if(selection.filesOnly)replaceSettings=false;
 }
 const skin=replaceSettings&&selectedPackSkin(settingEntries);
 if(skin&&!(selection?.skinPaths?selection.skinPaths.some(path=>path.toLowerCase()===skin.toLowerCase()):await hasPackSkin(skin))){
  if(!await confirmFilesOnly(skin))return null;
  replaceSettings=false;selection=null;
 }
 // The native directory scan takes each filename up to its first dot as the Area name.
 // Check incoming player files and a changed pack selection before native Close.
 const restoreRooms=selection&&!selection.filesOnly?selection.playscenePaths:undefined;
 async function checkRoomNames(packRooms,includeStored){
  if(!packRooms.length)return;
  const occupied=new Set(packRooms.flatMap(path=>playsceneLookupKeys(path.slice(path.lastIndexOf('\\')+1))));
  const names=sceneEntries.map(entry=>entry.name);
  if(includeStored)names.push(...await playscenes.listNames());
  const room=names.find(name=>playsceneLookupKeys(name).some(key=>occupied.has(key)));
  if(room)throw Object.assign(Error('A mod pack uses the playscene name '+room+'.'),{code:'mod-room-collision',room});
 }
 await checkRoomNames(restoreRooms??(sceneEntries.length?await activePackRooms():[]),Boolean(restoreRooms));
 const restoreSelection=Boolean(selection&&!selection.filesOnly);
 if(incomingLocalBreeds&&!restoreSelection)await localFiles.preflightBreedRestore(localEntries);
 if(!await beforeRestore())return null;
 if(restoreSelection)await selection.apply();
 else if(sceneEntries.length)await checkRoomNames(await activePackRooms(),false);
 // The owner lock rechecks the effective additions after Close. Fail before
 // restoring unrelated pets if another tab selected a conflicting provider.
 const earlyLocal=incomingLocalBreeds?await localFiles.restoreFiles(localEntries):null;
 // Native pet restoration also works in browsers which cannot persist the optional mask.
 for(const [dib,mask] of portraits)await writePortraitCoverage(dib,mask).catch(()=>{});
 const restoredPets=await pets.restoreFiles(petEntries),restoredScenes=await playscenes.restoreFiles(sceneEntries);
 const restoredPhotos=await photos.restoreFiles(photoEntries);
 return{...(restoreSelection?{modSelection:true}:{}),pets:restoredPets,playscenes:skippedPlayscenes.length?{...restoredScenes,skipped:skippedPlayscenes}:restoredScenes,photos:restoredPhotos,...(uploads?{uploads:await uploads.restoreFiles(uploadEntries)}:{}),...(localEntries.length||localEntries.skipped?.length?{localFiles:{...(localEntries.length?earlyLocal??await localFiles.restoreFiles(localEntries):{imported:0,duplicates:0,kept:0,total:0}),...(localEntries.skipped?.length?{skipped:localEntries.skipped.map(e=>e.name)}:{})}}:{}),...(withFramed?{framePictures:await framePictures.restoreFiles(framedEntries)}:{}),...(replaceSettings?{settings:settings.restoreEntries(settingEntries)}:{})};
}
// What File > Restore... tells the player (native-application-page.js), in the page's words. t and list are the
// page's i18n (browser-i18n.js). Names come from the backup: they are shortened and only ever shown as text.
export const BROWSER_RESTORE_NOTICE_KEY='petz-restore.notice',BROWSER_RESTORE_NOTICE_NAMES=5;
const shortName=name=>name.length>40?name.slice(0,39)+'…':name;
function skippedList(skipped,format,{t,list}){
 const shown=skipped.slice(0,BROWSER_RESTORE_NOTICE_NAMES).map(format);
 return list(skipped.length>shown.length?[...shown,t('restore.skipped.more',{count:skipped.length-shown.length})]:shown);
}
// "Garden (the file is damaged or cut short), Park (it has a sound the game cannot use) and 3 more".
function skippedNames(skipped,i18n){
 const {t}=i18n;
 return skippedList(skipped,s=>t('restore.skipped.item',{name:shortName(s.name.replace(/\.env$/i,'')),reason:t('restore.skipped.reason.'+(['damaged','picture','sound','size','name'].includes(s.reason)?s.reason:'damaged'))}),i18n);
}
// The settings question, with the playscenes that will be left out said first.
export function browserRestoreQuestion({skippedPlayscenes=[]}={},i18n){
 return(skippedPlayscenes.length?i18n.t('restore.skipped.confirm',{count:skippedPlayscenes.length,names:skippedNames(skippedPlayscenes,i18n)})+'\n\n':'')+i18n.t('restore.settingsConfirm');
}
// The startup hint can lag another tab's committed selection. Restore checks IndexedDB itself.
export async function readBrowserRestorePackRooms(modBoot,installedModService){
 if(!modBoot.enabled)return [];
 return (await installedModService()).activePlayscenePaths();
}

// Recovery choices are shared, but an immutable archive conflict needs a
// different remedy from a missing package or a still-referenced skin.
export async function prepareBrowserRestoreMods(lock,{installedModService,modBoot,view,t,requestModFile,incomingBreeds,incomingLocalBreeds}){
 let plan;
 if(modBoot.enabled){
  try{
   const service=await installedModService();
   let error='';
   for(;;){
    plan=await service.planBackupSelection(lock,{references:await modBoot.references(),...(incomingBreeds?{incomingBreeds}:{}),...(incomingLocalBreeds?{incomingLocalBreeds}:{})});
    if(plan.ready||!plan.canSupply||!requestModFile)break;
    const keys=plan.issues.filter(issue=>issue.code==='missing-pack').map(issue=>issue.key);
    // A file can supply a missing key, but cannot resolve another immutable
    // version, a saved reference or an incompatible engine in the same plan.
    if(!keys.length||keys.length!==plan.issues.length)break;
    const message=[error,browserRestoreModIssues(plan.issues,t),t('transfer.modFilesHint')].filter(Boolean).join('\n\n');
    const choice=await requestModFile({message,keys});
    if(!choice||choice.filesOnly)return choice;
    try{
     await service.supplyBackupPackage(lock,choice.key,choice.file,{expectedRevision:plan.revision});
     error='';
    }catch(reason){error=t('transfer.modFileFailed',{message:String(reason?.message??reason).slice(0,240)});}
   }
  }catch(reason){plan=null;view.console.error(reason);}
 }
 if(!plan?.ready){
  const packs=plan?browserRestoreModIssues(plan.issues,t):t(modBoot.enabled?'restore.modStoreUnavailable':'restore.modsDisabled');
  return view.confirm(t('restore.missingMods',{packs}))?{filesOnly:true}:null;
 }
 const disabling=!plan.keys.length&&plan.removed.length>0;
 if(plan.changed&&(plan.keys.length||disabling)){
  const prompt=disabling?t('restore.emptyMods',{packs:plan.removed.join('\n')}):t('restore.selectMods',{packs:plan.keys.join('\n')});
  if(!view.confirm(prompt))return null;
 }
 return {skinPaths:plan.changed||modBoot.canMountNextStart()?plan.skinPaths:[],playscenePaths:plan.playscenePaths??[],async apply(){
  // Native Close releases the installer connection used during preflight.
  const service=await installedModService();
  const restored=await service.applyBackupSelection(lock,{expectedRevision:plan.revision,references:await modBoot.references(),...(incomingBreeds?{incomingBreeds}:{}),...(incomingLocalBreeds?{incomingLocalBreeds}:{}),confirmEmpty:disabling});
  modBoot.setActive(restored.generation,restored.keys.length);
 }};
}

export function browserRestoreModIssues(issues,t){
 const missing=issues.filter(issue=>issue.code==='missing-pack'&&issue.key);
 const lines=[];
 if(missing.length)lines.push(t('restore.modIssue.missing',{count:missing.length}),...missing.map(issue=>issue.key));
 for(const {key,code} of issues){
  if(code==='missing-pack'&&key)continue;
  let reason='unknown';
  switch(code){
   case 'package-identity':reason='identity';break;
   case 'path-collision':reason='collision';break;
   case 'saved-breed-in-use':reason='savedBreed';break;
   case 'breed-inventory':reason='breedInventory';break;
   case 'in-use':case 'in-use-running':reason='inUse';break;
   case 'engine-mismatch':case 'unsupported-capability':case 'unsupported-type':reason='incompatible';break;
   case 'file-hash':case 'manifest-hash':case 'missing-file':case 'invalid-skin':case 'invalid-breed':case 'invalid-playscene':case 'invalid-preview':
   case 'stored-summary':case 'manifest-json':case 'manifest-schema':case 'declared-size':reason='damaged';break;
   case 'missing-dependency':case 'backup-dependencies':case 'dependency-cycle':case 'conflict':case 'version-conflict':reason='dependencies';break;
  }
  const message=t('restore.modIssue.'+reason);
  lines.push(key?t('restore.modIssue.item',{pack:key,reason:message}):message);
 }
 return lines.join('\n');
}
// The notice after a restore: what was added, what was already there, and what was left out.
export function browserRestoreNotice(result,i18n){
 const {t,list}=i18n,sections=[['pets','count.pet'],['playscenes','count.playscene'],['photos','count.photo'],['uploads','count.uploaded_file'],['localFiles','count.local_file'],['framePictures','count.frame_picture']].filter(([key],at)=>at<3||result[key]);
 const items=sections.map(([key,word])=>t(word,{count:result[key].imported})),kept=sections.reduce((n,[key])=>n+result[key].duplicates+result[key].kept,0);
 if(result.settings)items.push(t('backup.settings'));
 if(result.modSelection)items.push(t('backup.modSelection'));
 const notes=[],skippedScenes=result.playscenes?.skipped,skippedPhotos=result.photos?.skipped,skippedBreeds=result.localFiles?.skipped;
 if(skippedScenes?.length)notes.push(t('restore.skipped',{count:skippedScenes.length,names:skippedNames(skippedScenes,i18n)}));
 if(skippedPhotos?.length)notes.push(t('restore.skippedPhotos',{count:skippedPhotos.length,names:skippedList(skippedPhotos,shortName,i18n)}));
 if(skippedBreeds?.length)notes.push(t('restore.skippedBreeds',{count:skippedBreeds.length,names:list(skippedBreeds.slice(0,6))}));
 return t('restore.complete',{items:list(items),keptNote:kept?t('restore.kept',{count:kept}):'',next:notes.join(' ')}).replace(/ +$/,'').replace(/ {2,}/g,' ');
}
