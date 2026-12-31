// Back Up and Restore (port additions), the parts no game owns. Each game makes one ZIP of what its player would lose
// with the browser's data, in the bounded container of browser-file-backup.js, with backup.json first: the list of
// every member, whose "format" is the game's mark (Petz 5: petz/browser-player-backup.js; Oddballz:
// oddballz/backup.js; the prepared Babyz pages: babyz/backup.mjs). The window that offers the two actions is
// browser-player-transfer-panel.js. Here:
// - openGameBackupArchive: the archive opened under a game's member rule, and another game's backup told apart by
//   its mark, so each game refuses the other's with a sentence saying where it belongs;
// - createBackupSettingsStore and the settings member: a game's localStorage keys as one set ([key, value] pairs in
//   key order), replaced as one set, with the previous keys put back when a write fails;
// - localFileBackupEntries: a backup's Local Files list checked against its members (the shared store's
//   restoreFiles takes what it answers: browser-local-files-store-core.js), with the game's folders injected.
// A check that refuses the archive is a refusal of the catalog (browser-refusal.js: restore.check.*), which the page
// and the Back Up and Restore window say in their words.
// This module asks no browser for its storage: it works on what it is given.
import {openBackupArchive} from './browser-file-backup.js';
import {LOCAL_FILE_HEAD_BYTES} from './browser-local-files-core.js';
import {localFileKey,localFileIdValid,localFileDigest,localFileTimes} from './browser-local-files-store-core.js';
import {createBrowserI18n} from './browser-i18n.js';
import {BrowserRefusal} from './browser-refusal.js';
export const GAME_BACKUP_LIST='backup.json';
export const GAME_BACKUP_FORMATS=Object.freeze({petz:'petz-player-backup',oddballz:'oddballz-player-backup',babyz:'babyz-player-backup'});
export const backupExactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
export const backupDigest=localFileDigest;
// Any member name: only to read the mark of an archive this game's rule refused.
const ANY_MEMBER=/^[^\x00]+$/;
// Opens a backup under the game's member rule (browser-file-backup.js openBackupArchive: {manifest, members}).
// foreign(mark): the sentence for an archive whose backup.json carries that mark (its "format"; undefined when it has
// none), or null when the mark says nothing to this game. An archive the rule refuses is read once more for its mark
// alone, so another game's backup is refused in words instead of as an unexpected ZIP path; any other refusal is the
// container's own, unchanged.
export async function openGameBackupArchive(file,pattern,foreign){
 let opened;
 try{opened=await openBackupArchive(file,GAME_BACKUP_LIST,pattern);}
 catch(error){
  let said=null;
  try{said=foreign((await openBackupArchive(file,GAME_BACKUP_LIST,ANY_MEMBER)).manifest?.format);}catch{}
  throw typeof said==='string'&&said?Error(said):error;
 }
 const said=foreign(opened.manifest?.format);
 if(typeof said==='string'&&said)throw Error(said);
 return opened;
}
// A game's settings keys of a Storage (localStorage) as one set. accepts(key): whether the key is this game's.
export function createBackupSettingsStore(storage,accepts){
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'||typeof storage?.key!=='function')throw TypeError('Settings backup requires Storage.');
 const loadEntries=()=>{const keys=[];for(let i=0;i<storage.length;i++){const key=storage.key(i);if(accepts(key))keys.push(key);}return keys.sort().map(key=>[key,storage.getItem(key)]);};
 // Storage leaves a refused key intact. Never clear the previous set first, since the same key
 // can also refuse a rollback. Replace in place and remove obsolete keys after all writes succeed.
 function restoreEntries(entries){
  const previous=new Map(loadEntries()),next=new Map(entries),changed=[];
  try{
   for(const [key,value]of next){
    if(previous.get(key)===value)continue;
    storage.setItem(key,value);
    changed.push(key);
   }
   for(const key of previous.keys()){
    if(next.has(key))continue;
    storage.removeItem(key);
    changed.push(key);
   }
  }catch(error){
   for(const key of changed.reverse()){
    if(previous.has(key))storage.setItem(key,previous.get(key));
    else storage.removeItem(key);
   }
   throw error;
  }
  return{keys:next.size};
 }
 return{loadEntries,restoreEntries,close(){}};
}
// The settings member's bytes: {format, version: 1, entries}.
export const backupSettingsBytes=(format,entries)=>new TextEncoder().encode(JSON.stringify({format,version:1,entries}));
// A settings member checked against its backup.json row ({id, size, keys}): its bytes (with their SHA-256, id), the
// list's format and every pair. Answers the pairs.
export function readBackupSettingsMember(row,bytes,id,{format,accepts}){
 if(!backupExactKeys(row,['id','size','keys'])||!bytes||row.id!==id||row.size!==bytes.length||!Number.isSafeInteger(row.keys)||row.keys<1)throw new BrowserRefusal('restore.check.settings.entry');
 let record;try{record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new BrowserRefusal('restore.check.settings.unreadable');}
 if(!backupExactKeys(record,['format','version','entries'])||record.format!==format||record.version!==1||!Array.isArray(record.entries)||record.entries.length!==row.keys)throw new BrowserRefusal('restore.check.settings.list');
 const seen=new Set();
 for(const pair of record.entries){if(!Array.isArray(pair)||pair.length!==2||!accepts(pair[0])||typeof pair[1]!=='string'||seen.has(pair[0]))throw new BrowserRefusal('restore.check.settings.key');seen.add(pair[0]);}
 return record.entries;
}
// A backup's Local Files list ({id, path, size, ctime, mtime} each) checked against its members before anything is
// written. read(member): {blob, crc} for a stored member (a slice of the backup, checked a piece at a time: its size,
// CRC-32, content ID and header), {bytes} for one that had to be read whole, null for none. place(path): where the
// game keeps that path, {folder, name, member}, or null. check(folder, name, bytes) and checkHead(folder, name, head,
// size): the game's checks of a stored file (they throw). limits: the store's ({files, totalBytes}); a list beyond them
// is refused in the page's words (i18n: restore.reason.localFileCount and localFileSize; without it, the English
// catalog's). Answers the entries the store's restoreFiles takes: {key, folder, name, id, size, blob, stat, member}.
export async function localFileBackupEntries(list,read,{limits,place,check,checkHead,i18n=createBrowserI18n()}){
 const malformed=()=>new BrowserRefusal('restore.check.localFiles.entries');
 if(!Array.isArray(list))throw malformed();
 if(list.length>limits.files)throw Error(i18n.t('restore.reason.localFileCount',{count:list.length,limit:limits.files}));
 const listed=list.reduce((n,e)=>n+(Number.isSafeInteger(e?.size)&&e.size>0?e.size:0),0),over=()=>Error(i18n.t('restore.reason.localFileSize',{size:(listed/1048576).toFixed(1),limit:limits.totalBytes/1048576}));
 if(listed>limits.totalBytes)throw over();
 const entries=[],keys=new Set();let total=0;
 for(const entry of list){
  if(!backupExactKeys(entry,['id','path','size','ctime','mtime'])||!localFileIdValid(entry.id)||typeof entry.path!=='string'||!Number.isSafeInteger(entry.size)||entry.size<1)throw malformed();
  const at=place(entry.path);if(!at)throw new BrowserRefusal('restore.check.localFiles.path');
  const key=localFileKey(at.folder,at.name);if(keys.has(key))throw new BrowserRefusal('restore.check.localFiles.names');keys.add(key);
  const found=await read(at.member);if(!found)throw new BrowserRefusal('restore.check.members');
  const bytes=found.bytes??null,size=bytes?bytes.length:found.blob.size;if(size!==entry.size)throw new BrowserRefusal('restore.check.localFiles.size');
  if(bytes){if(await localFileDigest(bytes)!==entry.id)throw new BrowserRefusal('restore.check.localFiles.checksum');}
  else{const {crc32Update,createSha256,readBlobInPieces}=await import('./browser-file-backup.js'),sha=createSha256();let crc=0;await readBlobInPieces(found.blob,piece=>{sha.update(piece);crc=crc32Update(crc,piece);});if(crc!==found.crc)throw new BrowserRefusal('restore.check.zipCrc');if(sha.hex()!==entry.id)throw new BrowserRefusal('restore.check.localFiles.checksum');}
  try{if(bytes)check(at.folder,at.name,bytes);else try{checkHead(at.folder,at.name,new Uint8Array(await found.blob.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),size);}catch{check(at.folder,at.name,new Uint8Array(await found.blob.arrayBuffer()));}}
  catch(error){throw new BrowserRefusal('restore.check.localFiles.unusable',{name:at.name,code:error?.code??'unreadable'});}
  if((total+=size)>limits.totalBytes)throw over();
  let stat;try{stat=localFileTimes(entry);}catch{throw new BrowserRefusal('restore.check.localFiles.times');}
  entries.push({key,folder:at.folder,name:at.name,id:entry.id,size,blob:found.blob??new Blob([bytes]),stat,member:at.member});
 }
 return entries;
}
