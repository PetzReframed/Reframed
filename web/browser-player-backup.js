import {encodeBackupArchive,decodeBackupArchive} from './browser-file-backup.js';
import {browserNativePetBackupEntries} from './browser-native-pet-storage.js';
import {browserPlaysceneBackupEntries} from './browser-native-playscene-storage.js';
// One player backup (port addition) of every stored pet and Editor playscene,
// in the file library's bounded ZIP container (browser-file-backup.js). The page
// loads this module only when its Back up or Restore control is used. Each pet
// is the member Pets/<name>.pet holding its exact stored bytes, so it can be
// copied straight into a Petz 5 Adopted Petz folder; a pet in another pet folder
// (runaway or quarantined) is Pets/<folder>/<name>.pet, and each playscene is
// Playscenes/<name>.env. backup.json lists every file by its path below C:\Petz,
// with the exact size, SHA-256 content ID and signed 32-bit file times.
export const BROWSER_PLAYER_BACKUP_FORMAT='petz-player-backup',BROWSER_PLAYER_BACKUP_VERSION=1,BROWSER_PLAYER_BACKUP_LIST='backup.json';
const MEMBER=/^(?:backup\.json|Pets\/(?:[^/\\\x00-\x1f]+\/)?[^/\\\x00-\x1f]+|Playscenes\/[^/\\\x00-\x1f]+)$/;
const petMember=(directory,name)=>'Pets/'+(directory==='Adopted Petz'?'':directory+'/')+name,sceneMember=name=>'Playscenes/'+name;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
const entry=(path,file)=>({id:file.id,path,size:file.bytes.length,ctime:file.stat.ctime,mtime:file.stat.mtime});
export async function exportBrowserPlayerBackup({pets,playscenes}){
 const [petFiles,sceneFiles]=await Promise.all([pets.loadFiles(),playscenes.loadFiles()]),members={};
 // Stored names are unique within a folder (as Windows compares them), so two
 // members cannot share a name; if they ever did, the backup stops.
 const add=(member,bytes)=>{if(Object.hasOwn(members,member))throw Error('Player backup has two files named '+member+'.');members[member]=bytes;};
 for(const f of petFiles)add(petMember(f.directory,f.name),f.bytes);
 for(const f of sceneFiles)add(sceneMember(f.name),f.bytes);
 const manifest={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:petFiles.map(f=>entry(f.directory+'\\'+f.name,f)),playscenes:sceneFiles.map(f=>entry('Resource\\Area\\'+f.name,f))};
 const zip=encodeBackupArchive(BROWSER_PLAYER_BACKUP_LIST,manifest,members);
 return{file:new File([zip],'petz-player-backup.zip',{type:'application/zip',lastModified:0}),pets:petFiles.length,playscenes:sceneFiles.length};
}
// Restore checks the whole archive, both sections and every file's bytes before
// it writes; every member must be the file its backup.json entry names. Each
// store then adds the names it does not hold yet, pets first; a stored pet or
// playscene with the same name is kept.
export async function restoreBrowserPlayerBackup({pets,playscenes,file}){
 const {manifest,members}=await decodeBackupArchive(file,BROWSER_PLAYER_BACKUP_LIST,MEMBER);
 if(!exactKeys(manifest,['format','version','pets','playscenes'])||manifest.format!==BROWSER_PLAYER_BACKUP_FORMAT||manifest.version!==BROWSER_PLAYER_BACKUP_VERSION)throw Error('This file is not a supported player backup.');
 const ids=new Map(),files=new Map();
 for(const [member,bytes] of members){const id=await digest(bytes);ids.set(member,id);files.set(id,bytes);}
 const petEntries=await browserNativePetBackupEntries(manifest.pets,files),sceneEntries=await browserPlaysceneBackupEntries(manifest.playscenes,files);
 const listed=[...petEntries.map(e=>[petMember(e.directory,e.name),e.id]),...sceneEntries.map(e=>[sceneMember(e.name),e.id])];
 if(listed.length!==members.size||listed.some(([member,id])=>ids.get(member)!==id))throw Error('Player backup files do not match its backup.json list.');
 return{pets:await pets.restoreFiles(petEntries),playscenes:await playscenes.restoreFiles(sceneEntries)};
}
