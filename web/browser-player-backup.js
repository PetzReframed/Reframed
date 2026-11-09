import {encodeBackupArchive,decodeBackupArchive,backupArchiveFilename} from './browser-file-backup.js';
import {browserNativePetBackupEntries} from './browser-native-pet-storage.js';
import {browserPlaysceneBackupEntries} from './browser-native-playscene-storage.js';
import {browserPhotoBackupEntries} from './browser-native-photo-storage.js';
import {browserUploadBackupEntries,browserUploadBackupPath} from './browser-native-upload-storage.js';
import {createBrowserOptionCheckpoint} from './browser-option-checkpoint.js';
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
// this browser's localStorage keys (file-storage.md). With a settings store the backup carries all of them as
// Settings/storage.json, [key, value] pairs in key order, and backup.json names that member by SHA-256, size
// and key count; a backup without the section (made before it existed) still restores. Files are only added
// by Restore, but these keys are replaced as one set: a room checkpoint cannot be merged key by key.
export const BROWSER_PLAYER_BACKUP_FORMAT='petz-player-backup',BROWSER_PLAYER_BACKUP_VERSION=1,BROWSER_PLAYER_BACKUP_LIST='backup.json';
export const BROWSER_SETTINGS_BACKUP_MEMBER='Settings/storage.json',BROWSER_SETTINGS_BACKUP_FORMAT='petz-browser-settings';
const MEMBER=/^(?:backup\.json|Pets\/(?:[^/\\\x00-\x1f]+\/)?[^/\\\x00-\x1f]+|Playscenes\/[^/\\\x00-\x1f]+|Photos\/[^/\\\x00-\x1f]+|Uploads\/[^/\\\x00-\x1f]+|Playscene Editor\/[^/\\\x00-\x1f]+|Settings\/storage\.json)$/;
const petMember=(directory,name)=>'Pets/'+(directory==='Adopted Petz'?'':directory+'/')+name,sceneMember=name=>'Playscenes/'+name,photoMember=name=>'Photos/'+name,uploadMember=(folder,name)=>folder+'/'+name;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
const entry=(path,file)=>({id:file.id,path,size:file.bytes.length,ctime:file.stat.ctime,mtime:file.stat.mtime});
// The native registry, option files, room checkpoint and neglect timing; then every port setting.
const SETTINGS_NAMESPACE='petz-native.application.v1';
export const browserSettingsBackupKey=key=>typeof key==='string'&&(key.startsWith(SETTINGS_NAMESPACE+':')||key.startsWith(SETTINGS_NAMESPACE+'-files:')||key.startsWith('petz-port.'));
export function createBrowserSettingsBackupStore(storage){
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'||typeof storage?.key!=='function')throw TypeError('Settings backup requires Storage.');
 const loadEntries=()=>{const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(browserSettingsBackupKey(key))keys.push(key);}return keys.sort().map(key=>[key,storage.getItem(key)]);};
 const replace=entries=>{for(const [key]of loadEntries())storage.removeItem(key);for(const [key,value]of entries)storage.setItem(key,value);};
 // A failed write (quota) puts the previous keys back before it is reported.
 function restoreEntries(entries){const previous=loadEntries();try{replace(entries);}catch(error){replace(previous);throw error;}return{keys:entries.length};}
 return{loadEntries,restoreEntries,close(){}};
}
function settingsBackupEntries(row,bytes,id){
 if(!exactKeys(row,['id','size','keys'])||!bytes||row.id!==id||row.size!==bytes.length||!Number.isSafeInteger(row.keys)||row.keys<1)throw Error('Settings backup has a missing or malformed entry.');
 let record;try{record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('Settings backup is not readable.');}
 if(!exactKeys(record,['format','version','entries'])||record.format!==BROWSER_SETTINGS_BACKUP_FORMAT||record.version!==1||!Array.isArray(record.entries)||record.entries.length!==row.keys)throw Error('Settings backup is not a supported settings list.');
 const values=new Map();
 for(const pair of record.entries){if(!Array.isArray(pair)||pair.length!==2||!browserSettingsBackupKey(pair[0])||typeof pair[1]!=='string'||values.has(pair[0]))throw Error('Settings backup has a malformed, foreign or duplicate key.');values.set(pair[0],pair[1]);}
 // The game refuses to start on a room checkpoint it cannot read, so check it with the game's own reader.
 try{createBrowserOptionCheckpoint({storage:{getItem:key=>values.get(key)??null,setItem(){},removeItem(){}},namespace:SETTINGS_NAMESPACE});}catch{throw Error('Settings backup holds an unreadable room checkpoint.');}
 return record.entries;
}
export async function exportBrowserPlayerBackup({pets,playscenes,photos,uploads=null,settings=null,maxBytes=null,maxFiles=4096,signal=null}){
 if(maxBytes!==null&&(!Number.isSafeInteger(maxBytes)||maxBytes<=0))throw Error('Saved game attachment requires a positive byte limit.');
 if(!Number.isSafeInteger(maxFiles)||maxFiles<1||maxFiles>4096)throw Error('Saved game attachment requires a valid file count limit.');
 signal?.throwIfAborted();
 let remaining=maxBytes??Infinity,count=0;
 const budget=maxBytes===null&&maxFiles===4096?null:{count(){signal?.throwIfAborted();if(++count>maxFiles)throw Error('The saved game ZIP exceeds the file count limit.');},reserve(bytes){signal?.throwIfAborted();if(!Number.isSafeInteger(bytes)||bytes<0||bytes>remaining)throw Error('The saved game ZIP exceeds the attachment size limit.');remaining-=bytes;}};
 const [petFiles,sceneFiles,photoFiles,uploadFiles]=budget?[await pets.loadFiles({budget}),await playscenes.loadFiles({budget}),await photos.loadFiles({budget}),uploads?await uploads.loadFiles({budget}):null]:await Promise.all([pets.loadFiles(),playscenes.loadFiles(),photos.loadFiles(),uploads?uploads.loadFiles():null]),members={};
 // Stored names are unique within a folder (as Windows compares them), so two
 // members cannot share a name; if they ever did, the backup stops.
 const add=(member,bytes)=>{if(Object.hasOwn(members,member))throw Error('Player backup has two files named '+member+'.');members[member]=bytes;};
 for(const f of petFiles)add(petMember(f.directory,f.name),f.bytes);
 for(const f of sceneFiles)add(sceneMember(f.name),f.bytes);
 for(const f of photoFiles)add(photoMember(f.name),f.bytes);
 for(const f of uploadFiles??[])add(uploadMember(f.folder,f.name),f.bytes);
 const settingEntries=settings?settings.loadEntries():[],settingBytes=settingEntries.length?new TextEncoder().encode(JSON.stringify({format:BROWSER_SETTINGS_BACKUP_FORMAT,version:1,entries:settingEntries})):null;
 if(settingBytes){budget?.count();budget?.reserve(settingBytes.length);add(BROWSER_SETTINGS_BACKUP_MEMBER,settingBytes);}
 const manifest={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:petFiles.map(f=>entry(f.directory+'\\'+f.name,f)),playscenes:sceneFiles.map(f=>entry('Resource\\Area\\'+f.name,f)),photos:photoFiles.map(f=>entry('PetzPix\\'+f.name,f)),...(uploadFiles?{uploads:uploadFiles.map(f=>entry(browserUploadBackupPath(f.folder,f.name),f))}:{}),...(settingBytes?{settings:{id:await digest(settingBytes),size:settingBytes.length,keys:settingEntries.length}}:{})};
 signal?.throwIfAborted();
 const zip=encodeBackupArchive(BROWSER_PLAYER_BACKUP_LIST,manifest,members,{maxBytes});
 return{file:new File([zip],backupArchiveFilename('petz-player-backup'),{type:'application/zip',lastModified:0}),pets:petFiles.length,playscenes:sceneFiles.length,photos:photoFiles.length,...(uploadFiles?{uploads:uploadFiles.length}:{}),...(settingBytes?{settings:settingEntries.length}:{})};
}
// Restore checks the whole archive, every section and every file's bytes before
// it writes; every member must be the file its backup.json entry names. Each
// store then adds the names it does not hold yet: pets, then playscenes, then
// photos; a stored pet, playscene or photo with the same name is kept. A settings
// section then replaces this browser's settings keys, if confirmSettings (asked once the
// archive is checked, before the game closes) agrees; otherwise they are left as they are.
export async function restoreBrowserPlayerBackup({pets,playscenes,photos,uploads=null,settings=null,confirmSettings=async()=>true,file,beforeRestore=async()=>true}){
 const {manifest,members}=await decodeBackupArchive(file,BROWSER_PLAYER_BACKUP_LIST,MEMBER);
 const withUploads=Object.hasOwn(manifest??{},'uploads'),withSettings=Object.hasOwn(manifest??{},'settings');if(!exactKeys(manifest,['format','version','pets','playscenes','photos',...(withUploads?['uploads']:[]),...(withSettings?['settings']:[])])||manifest.format!==BROWSER_PLAYER_BACKUP_FORMAT||manifest.version!==BROWSER_PLAYER_BACKUP_VERSION)throw Error('This file is not a supported player backup.');
 const ids=new Map(),files=new Map();
 for(const [member,bytes] of members){const id=await digest(bytes);ids.set(member,id);files.set(id,bytes);}
 const petEntries=await browserNativePetBackupEntries(manifest.pets,files),sceneEntries=await browserPlaysceneBackupEntries(manifest.playscenes,files),photoEntries=await browserPhotoBackupEntries(manifest.photos,files),uploadEntries=withUploads?await browserUploadBackupEntries(manifest.uploads,files):[];
 if(uploadEntries.length&&!uploads)throw Error('This backup has uploaded files, which need the uploads store.');
 const settingEntries=withSettings?settingsBackupEntries(manifest.settings,members.get(BROWSER_SETTINGS_BACKUP_MEMBER),ids.get(BROWSER_SETTINGS_BACKUP_MEMBER)):null;
 if(withSettings&&!settings)throw Error('This backup has game settings, which need the settings store.');
 const listed=[...petEntries.map(e=>[petMember(e.directory,e.name),e.id]),...sceneEntries.map(e=>[sceneMember(e.name),e.id]),...photoEntries.map(e=>[photoMember(e.name),e.id]),...uploadEntries.map(e=>[uploadMember(e.folder,e.name),e.id]),...(withSettings?[[BROWSER_SETTINGS_BACKUP_MEMBER,manifest.settings.id]]:[])];
 if(listed.length!==members.size||listed.some(([member,id])=>ids.get(member)!==id))throw Error('Player backup files do not match its backup.json list.');
 // File > Restore closes the running Application only after all validation.
 // A cancelled native close leaves every store untouched.
 const replaceSettings=withSettings&&await confirmSettings()===true;
 if(!await beforeRestore())return null;
 const restoredPets=await pets.restoreFiles(petEntries),restoredScenes=await playscenes.restoreFiles(sceneEntries);
 const restoredPhotos=await photos.restoreFiles(photoEntries);
 return{pets:restoredPets,playscenes:restoredScenes,photos:restoredPhotos,...(uploads?{uploads:await uploads.restoreFiles(uploadEntries)}:{}),...(replaceSettings?{settings:settings.restoreEntries(settingEntries)}:{})};
}
