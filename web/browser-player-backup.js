import {encodeFileBackup,decodeFileBackup} from './browser-file-backup.js';
import {browserNativePetBackupEntries} from './browser-native-pet-storage.js';
import {browserPlaysceneBackupEntries} from './browser-native-playscene-storage.js';
// One player backup (port addition) of every stored pet and Editor playscene,
// in the file library's ZIP container (browser-file-backup.js). The page loads
// this module only when its Back up or Restore control is used. Each entry
// names its file by the path below C:\Petz, with the exact size, SHA-256
// content ID and signed 32-bit file times; equal contents share one member.
export const BROWSER_PLAYER_BACKUP_FORMAT='petz-player-backup',BROWSER_PLAYER_BACKUP_VERSION=1;
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
const entry=(path,file)=>({id:file.id,path,size:file.bytes.length,ctime:file.stat.ctime,mtime:file.stat.mtime});
export async function exportBrowserPlayerBackup({pets,playscenes}){
 const [petFiles,sceneFiles]=await Promise.all([pets.loadFiles(),playscenes.loadFiles()]),contents=new Map();
 for(const file of[...petFiles,...sceneFiles])contents.set(file.id,file.bytes);
 const manifest={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:petFiles.map(f=>entry(f.directory+'\\'+f.name,f)),playscenes:sceneFiles.map(f=>entry('Resource\\Area\\'+f.name,f))};
 const zip=encodeFileBackup(manifest,[...contents].map(([id,bytes])=>({id,bytes})));
 return{file:new File([zip],'petz-player-backup.zip',{type:'application/zip',lastModified:0}),pets:petFiles.length,playscenes:sceneFiles.length};
}
// Restore checks the whole archive, both sections and every file's bytes before
// it writes. Each store then adds the names it does not hold yet, pets first;
// a stored pet or playscene with the same name is kept.
export async function restoreBrowserPlayerBackup({pets,playscenes,file}){
 const {manifest,files}=await decodeFileBackup(file);
 if(!exactKeys(manifest,['format','version','pets','playscenes'])||manifest.format!==BROWSER_PLAYER_BACKUP_FORMAT||manifest.version!==BROWSER_PLAYER_BACKUP_VERSION)throw Error('This file is not a supported player backup.');
 const petEntries=await browserNativePetBackupEntries(manifest.pets,files),sceneEntries=await browserPlaysceneBackupEntries(manifest.playscenes,files);
 if(new Set([...petEntries,...sceneEntries].map(e=>e.id)).size!==files.size)throw Error('Player backup has extra file entries.');
 return{pets:await pets.restoreFiles(petEntries),playscenes:await playscenes.restoreFiles(sceneEntries)};
}
