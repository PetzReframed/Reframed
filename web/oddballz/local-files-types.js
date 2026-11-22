// Local Files in Oddballz (port addition; owner, 2026-11-21: a player's files use the same system as Petz 5's): this
// game's table of folders and kinds over the shared core (../shared/browser-local-files-core.js), as
// petz/browser-local-files-types.js is Petz 5's. The store that keeps the files is the shared one
// (../shared/browser-local-files-store-core.js), opened for this game by local-files-runtime.js.
// - Songs: a player's own tunes for the Pop Box. The original shell lists Songs\*.wav (pop-box-tunes.js); here the
//   folder is the store's, and the box gets its files from it when a playpen starts.
// Two rules, on purpose:
// - A song that is ADDED (identifyOddballzLocalFile) is taken as Petz 5 takes one, with the same refusals: a RIFF/WAVE
//   file of plain PCM, 8-bit or 16-bit, one or two channels, 8,000 to 48,000 samples a second, at most ten minutes, 64
//   MiB once unpacked and 32 MiB as a file. The game never keeps the player's own file: the samples are copied into a
//   new file with the 44-byte header (fmt, then data, nothing else), which is also exactly what the box's mixer reads
//   (sound-wave.js: a sample's bytes begin at file offset 0x2c). Its name is the given name with ".wav", a name the
//   core's rule takes and the box's list can hold (a 64-byte path row: pop-box-tunes.js).
// - A song that is STORED (checkOddballzLocalFile: the store's check of every write and every read, and of a backup)
//   only has to be what the box could always play: a name the box's list holds and a PCM file its reader takes
//   (sound-wave.js readOddballzWaveFormat). A song a player added before this store existed was kept as the file as
//   given (storage.js, the old row), with the looser checks of that time: it is moved here byte for byte, never
//   rewritten and never refused by the rule for new songs. Every song the first rule makes passes the second.
// A new kind needs a row in ODDBALLZ_LOCAL_FILE_KINDS (its folder and ending), a folder that accepts it, and its two
// checks here; the store and the runtime read this table.
import {LOCAL_FILE_HEAD_BYTES,LocalFileError,checkLocalFileBytes,localFileNameWith,localWaveFile,localCompressedMusic,cleanLocalWave} from '../shared/browser-local-files-core.js';
import {readOddballzWaveFormat} from './sound-wave.js';
import {popBoxCapacity,popBoxImportBytes,popBoxSongPath} from './pop-box-tunes.js';
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
// The folders, in the window's order (File > Local Files...: local-files-page.js). accepts: the kind a folder takes.
// path: where the game has its files (a song is '\songs\<name>' in the box's list). switch: its rows have a check box
// (a song's is the Pop Box's tick). external: what is added goes into the game's own storage and the store keeps no
// file of it (an egg profile is read into its egg's saved rows: egg-profile-page.js), as Petz 5's pets.
// Eggs (a fan-made egg's .esp, stage B3) is the row to come: a third folder here whose files the store keeps, with its
// kind in ODDBALLZ_LOCAL_FILE_KINDS and its two checks below; the window and the store need nothing else for it.
export const ODDBALLZ_LOCAL_FILE_FOLDERS=Object.freeze([
 {id:'songs',path:'\\songs',accepts:'music',switch:true},
 {id:'profiles',accepts:'profile',external:true},
].map(Object.freeze));
export const ODDBALLZ_LOCAL_FILE_KINDS=Object.freeze({
 music:Object.freeze({folder:'songs',extension:'.wav'}),
});
export const oddballzLocalFileFolder=id=>ODDBALLZ_LOCAL_FILE_FOLDERS.find(folder=>folder.id===id)??null;
const SONGS=oddballzLocalFileFolder('songs');
// A song's name in the box's list, and back: '\songs\<name>' is the store's file <name> of the songs folder; null for
// a path that is not one.
export const oddballzSongPath=name=>SONGS.path+'\\'+name;
export const oddballzSongName=path=>typeof path==='string'&&path.startsWith(SONGS.path+'\\')&&!path.slice(SONGS.path.length+1).includes('\\')?path.slice(SONGS.path.length+1):null;
// Whether the box's list can hold a song of that file name (pop-box-tunes.js: the 64-byte path row, Latin-1).
const listed=name=>{try{popBoxSongPath(name);return true;}catch{return false;}};
const same=(a,b)=>a===b||a.length===b.length&&a.every((value,index)=>value===b[index]);
// What the bytes are, for a file a player adds. Answers {kind, folder, name, bytes, info, converted}: bytes are what
// is stored (the rewritten WAVE file) and converted says whether they differ from the file as given.
export function identifyOddballzLocalFile(name,bytes){
 checkLocalFileBytes(bytes);
 if(!localWaveFile(bytes)){
  const music=localCompressedMusic(bytes,(String(name).match(/\.[^.\\/]+$/)?.[0]??'').toLowerCase());
  if(music)reject('wave-compressed',music);
  reject('unknown');
 }
 const made=cleanLocalWave(bytes),fileName=localFileNameWith(name,ODDBALLZ_LOCAL_FILE_KINDS.music.extension);
 popBoxSongPath(fileName); //a name the box's list cannot hold: the box's own refusal, in its words
 return{kind:'music',folder:SONGS.id,name:fileName,bytes:made.bytes,info:made.info,converted:!same(made.bytes,bytes)};
}
const kept=folder=>{const place=oddballzLocalFileFolder(folder);return Boolean(place?.accepts)&&!place.external;}; //a folder whose files the store holds
// A stored file: the folder must be one the store holds, the name one the box's list holds, and the bytes a PCM file
// the box's reader takes. Anything else is refused.
export function checkOddballzLocalFile(folder,name,bytes){
 if(!kept(folder))reject('folder',String(folder));
 if(!(bytes instanceof Uint8Array)||!bytes.length)reject('stored','bytes');
 if(typeof name!=='string'||!listed(name))reject('stored','name');
 const format=readOddballzWaveFormat(bytes);if(!format)reject('stored','kind');
 return{kind:'music',folder,name,bytes,info:{channels:format.channels,rate:format.rate,bits:format.bits,seconds:format.frames/format.rate},converted:false};
}
// A stored song by its first bytes and its size: its name, and that it begins as a RIFF/WAVE file. This is less than
// checkOddballzLocalFile decides (a stored song's chunks may be anywhere in the file), so the store reads a song whole
// wherever it can (oddballzLocalFileKinds: whole).
export function checkOddballzLocalFileHead(folder,name,head,size){
 if(!kept(folder))reject('folder',String(folder));
 if(!(head instanceof Uint8Array)||!Number.isSafeInteger(size)||size<1||head.length<Math.min(size,LOCAL_FILE_HEAD_BYTES))reject('stored','size');
 if(typeof name!=='string'||!listed(name))reject('stored','name');
 if(!localWaveFile(head))reject('stored','head');
}
// The table as the store asks it (browser-local-files-store-core.js kinds). stockSongs: how many tunes of its own the
// served box has; with it the songs folder has the box's bounds (pop-box-tunes.js: 31 songs with those, 64 MiB of the
// player's together), checked by the store inside the transaction that adds a song, so two pages cannot pass them
// together. Without it (the move of the songs a player already has) the folder has none.
export const oddballzLocalFileKinds=({stockSongs=null}={})=>Object.freeze({kept,check:checkOddballzLocalFile,checkStored:checkOddballzLocalFile,checkHead:checkOddballzLocalFileHead,
 pictured:()=>false,sounded:folder=>oddballzLocalFileFolder(folder)?.accepts==='music',whole:()=>true,
 folderLimits:folder=>Number.isInteger(stockSongs)&&folder===SONGS.id?{files:Math.max(0,popBoxCapacity-stockSongs),totalBytes:popBoxImportBytes}:null});
// The sentence for a refusal (Petz 5's own, content/ui-en.json localFiles.refused.<code>); a code without a sentence
// reads as "could not be stored".
const REFUSALS=new Set(['too-large','empty','unreadable','wave-damaged','wave-compressed','wave-channels','wave-bits','wave-rate','wave-empty','wave-long','wave-large','exists','missing','store-count','store-quota','store-count-over','store-over','browser-quota','store']);
export function oddballzLocalFileRefusal(error,t){
 const code=typeof error?.code==='string'?error.code:'other',detail=String(error?.detail??'').slice(0,80);
 if(code==='name')return t('localFiles.refused.name.'+(['empty','length','characters'].includes(detail)?detail:'characters'));
 return t('localFiles.refused.'+(REFUSALS.has(code)?code:'other'),{detail});
}
