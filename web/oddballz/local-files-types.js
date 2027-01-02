// Local Files in Oddballz (port addition: a player's files use the same system as Petz 5's): this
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
// - Palettes (the folder's id is 'colours': Petz 5's folder has other words under 'palettes'): colour palettes for the
//   playpen. A palette is the file Petz 5's Palettes folder takes, read by the same reader
//   (../shared/browser-palette-file.js): an uncompressed 8-bit Windows bitmap with all 256 colours, under a plain name
//   that ends in .bmp. The original has one palette for everything it draws (art.js readOddballzPalette) and no file
//   of an egg names another, so a palette here is for the whole playpen: the ticked one's colours are the ones the
//   playpen is shown in (local-files-runtime.js), and the bytes are stored as given. A stored palette is checked as a
//   new one.
// - Skinz (the folder's id is 'shelf') and Toyz ('toys'): a player's pictures in place of the game's own for the Toy
//   Shelf and for the toys, as a file of Petz 5's that is named like one of the game's takes its place. The game draws
//   these from filmstrips (\art\flmstrps\Shlf.flm and the others: ODDBALLZ_PICTURE_STEMS); a picture here is one
//   filmstrip's sheet, the 8-bit bitmap the project keeps a filmstrip as (art.js oddballzSheetFrames), under the
//   filmstrip's name: SHLF.bmp replaces the shelf's. The name decides what a bitmap is: one named like a filmstrip is
//   its picture, any other is a palette. The checks here are of the file alone (an uncompressed 8-bit bitmap with all
//   256 colours and all its pixels); that it has the size of the game's own sheet is checked against the served
//   game's frame table where the picture is added and again where it is used (local-files-page.js,
//   local-files-runtime.js). The bytes are stored as given.
// A new kind needs a row in ODDBALLZ_LOCAL_FILE_KINDS (its folder and ending), a folder that accepts it, and its two
// checks here; the store and the runtime read this table.
import {LOCAL_FILE_HEAD_BYTES,LocalFileError,checkLocalFileBytes,localFileNameWith,localWaveFile,localCompressedMusic,cleanLocalWave} from '../shared/browser-local-files-core.js';
import {LOADING_SCREEN_FOLDER,checkLoadingScreenBmp,checkLoadingScreenBmpHead} from '../shared/browser-loading-picture.js';
import {PALETTE_FILE_LIMITS,PaletteFileError,isReframedPaletteJsonBytes,paletteFileName,readActPalette,readPaletteFile,writeReframedPaletteJson} from '../shared/browser-palette-file.js';
import {readOddballzWaveFormat} from './sound-wave.js';
import {popBoxCapacity,popBoxImportBytes,popBoxSongPath} from './pop-box-tunes.js';
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
// The folders, in the window's order (File > Local Files...: local-files-page.js). accepts: the kind a folder takes.
// path: where the game has its files (a song is '\songs\<name>' in the box's list). switch: its rows have a check box
// (a song's is the Pop Box's tick, a palette's says which one the playpen is shown in). external: what is added goes into the game's own storage and the store keeps no
// file of it (an egg profile is read into its egg's saved rows: egg-profile-page.js), as Petz 5's pets.
// Eggs (a fan-made egg's .esp, stage B3) is the row to come: another folder here whose files the store keeps, with its
// kind in ODDBALLZ_LOCAL_FILE_KINDS and its two checks below; the window and the store need nothing else for it.
export const ODDBALLZ_LOCAL_FILE_FOLDERS=Object.freeze([
 {id:'songs',path:'\\songs',accepts:'music',switch:true},
 {id:'profiles',accepts:'profile',external:true},
 {id:'colours',accepts:'palette',switch:true},
 {id:'coats',path:'\\art\\textures',accepts:'texture',switch:true},
 {id:'shelf',accepts:'shelf',switch:true},
 {id:'toys',accepts:'toy',switch:true},
 {id:LOADING_SCREEN_FOLDER,accepts:'splash',switch:true},
].map(Object.freeze));
export const ODDBALLZ_LOCAL_FILE_KINDS=Object.freeze({
 music:Object.freeze({folder:'songs',extension:'.wav'}),
 palette:Object.freeze({folder:'colours',extension:'.bmp'}),
 texture:Object.freeze({folder:'coats',extension:'.bmp'}),
 shelf:Object.freeze({folder:'shelf',extension:'.bmp'}),
 toy:Object.freeze({folder:'toys',extension:'.bmp'}),
 splash:Object.freeze({folder:LOADING_SCREEN_FOLDER,extension:'.bmp'}),
});
export const oddballzLocalFileFolder=id=>ODDBALLZ_LOCAL_FILE_FOLDERS.find(folder=>folder.id===id)??null;
const SONGS=oddballzLocalFileFolder('songs'),PALETTES=oddballzLocalFileFolder('colours'),TEXTURES=oddballzLocalFileFolder('coats');
export const ODDBALLZ_TEXTURE_BYTES=4*1024*1024,ODDBALLZ_TEXTURE_MAX_SIDE=1024;
// The filmstrips a player's picture can replace, by folder: the Toy Shelf's own two (the shelf with all its
// parts, and the funnel) and the toys' (physical-owner.js, raygun.js and quark.js ask for each by its path).
export const ODDBALLZ_PICTURE_STEMS=Object.freeze({shelf:Object.freeze(['SHLF','FUNL']),toys:Object.freeze(['BALL','DROP','FIRE','FOOD','JACK','MAGN','MOLE','QURK','RBUL','RGUN','VIEW','WIND'])});
export const ODDBALLZ_PICTURE_BYTES=8*1024*1024;
// What a picture of that file name replaces: {folder, kind, stem, name}, name being the name it is kept under
// (SHLF.bmp); null for a name that is no filmstrip's.
export function oddballzPictureTarget(name){
 const stem=/^([a-z0-9]{1,8})\.bmp$/i.exec(String(name).replace(/^.*[\\/]/,''))?.[1].toUpperCase();
 for(const [folder,stems] of Object.entries(ODDBALLZ_PICTURE_STEMS))if(stems.includes(stem))return{folder,kind:oddballzLocalFileFolder(folder).accepts,stem,name:stem+ODDBALLZ_LOCAL_FILE_KINDS.shelf.extension};
 return null;
}
// A picture by its header and its size: the 54-byte header of an uncompressed 8-bit bitmap, bottom-up, a colour table
// of 256 and all its pixels. Answers its width and height, or null.
function pictureSize(head,size){
 if(head.length<54||head[0]!==66||head[1]!==77)return null;
 const d=new DataView(head.buffer,head.byteOffset,head.byteLength),width=d.getInt32(18,true),height=d.getInt32(22,true),data=d.getUint32(10,true);
 if(d.getUint32(14,true)!==40||d.getUint16(26,true)!==1||d.getUint16(28,true)!==8||d.getUint32(30,true)!==0||d.getUint32(46,true)%256||width<1||height<1||data<54+1024||size<data+(width+3&~3)*height)return null;
 return{width,height};
}
function picture(target,bytes){
 if(bytes.length>ODDBALLZ_PICTURE_BYTES)reject('too-large',String(ODDBALLZ_PICTURE_BYTES/1024/1024));
 const size=pictureSize(bytes,bytes.length);if(!size)reject('picture-format');
 return{kind:target.kind,folder:target.folder,name:target.name,bytes,info:{stem:target.stem,...size},converted:false};
}
export function oddballzTextureFileName(name){
 const fileName=localFileNameWith(name,ODDBALLZ_LOCAL_FILE_KINDS.texture.extension);
 const stem=fileName.slice(0,-ODDBALLZ_LOCAL_FILE_KINDS.texture.extension.length);
 if(!stem||stem.length>64||!/^[\x20-\x7e]+$/.test(stem)||/[\\/:*?"<>|]/.test(stem)||/^ | $|\.$/.test(stem))reject('name','characters');
 return fileName;
}
function textureBitmapSize(head,size){
 if(head.length<54||head[0]!==66||head[1]!==77)return null;
 const d=new DataView(head.buffer,head.byteOffset,head.byteLength),dib=d.getUint32(14,true);
 if(dib<40||14+dib>size)return null;
 const width=d.getInt32(18,true),rawHeight=d.getInt32(22,true),height=Math.abs(rawHeight),planes=d.getUint16(26,true),bits=d.getUint16(28,true),comp=d.getUint32(30,true),data=d.getUint32(10,true);
 if(planes!==1||![1,4,8,16,24,32].includes(bits)||!(comp===0||comp===3&&(bits===16||bits===32)))return null;
 if(width<1||width>ODDBALLZ_TEXTURE_MAX_SIDE||height<1||height>ODDBALLZ_TEXTURE_MAX_SIDE)return null;
 const minData=14+dib+(comp===3&&dib===40?12:0);
 const stride=Math.floor((width*bits+31)/32)*4;
 if(data<minData||size<data+stride*height)return null;
 return{width,height};
}
function texture(name,bytes){
 const fileName=oddballzTextureFileName(name);
 if(bytes.length>ODDBALLZ_TEXTURE_BYTES)reject('too-large',String(ODDBALLZ_TEXTURE_BYTES/1024/1024));
 const size=textureBitmapSize(bytes,bytes.length);if(!size)reject('texture-format');
 const stem=fileName.slice(0,-ODDBALLZ_LOCAL_FILE_KINDS.texture.extension.length).toUpperCase();
 return{kind:'texture',folder:TEXTURES.id,name:fileName,bytes,info:{stem,...size},converted:false};
}
// The name a palette keeps: the given name with ".bmp", which must be a palette file's name (Petz 5's rule). The
// reader's refusals are passed on under their own codes (palette-...: Petz 5's sentences, customBreeds.refused.<code>).
const passed=error=>{if(error instanceof PaletteFileError)reject(error.code,error.detail);throw error;};
export function oddballzPaletteFileName(name){
 const ext=/\.palette\.json$/i.test(String(name))?'.palette.json':ODDBALLZ_LOCAL_FILE_KINDS.palette.extension;
 const fileName=localFileNameWith(name,ext);
 try{paletteFileName(fileName);}catch(error){passed(error);}
 return fileName;
}
// A palette: info.table is its colour table (1024 bytes: blue, green, red, 0 for each of the 256).
function palette(name,bytes,{converted=false}={}){
 const fileName=oddballzPaletteFileName(name);
 if(isReframedPaletteJsonBytes(bytes)!==/\.palette\.json$/i.test(fileName))reject('palette-format');
 try{return{kind:'palette',folder:PALETTES.id,name:fileName,bytes,info:{table:readPaletteFile(bytes)},converted};}catch(error){passed(error);}
}
// A song's name in the box's list, and back: '\songs\<name>' is the store's file <name> of the songs folder; null for
// a path that is not one.
export const oddballzSongPath=name=>SONGS.path+'\\'+name;
export const oddballzSongName=path=>typeof path==='string'&&path.startsWith(SONGS.path+'\\')&&!path.slice(SONGS.path.length+1).includes('\\')?path.slice(SONGS.path.length+1):null;
// Whether the box's list can hold a song of that file name (pop-box-tunes.js: the 64-byte path row, Latin-1).
const listed=name=>{try{popBoxSongPath(name);return true;}catch{return false;}};
const same=(a,b)=>a===b||a.length===b.length&&a.every((value,index)=>value===b[index]);
// What the bytes are, for a file a player adds. Answers {kind, folder, name, bytes, info, converted}: bytes are what
// is stored (the rewritten WAVE file) and converted says whether they differ from the file as given.
export function identifyOddballzLocalFile(name,bytes,{folder=null}={}){
 checkLocalFileBytes(bytes);
 if(folder===TEXTURES.id){
  if(bytes[0]!==66||bytes[1]!==77)reject('texture-format');
  const target=oddballzPictureTarget(name);
  return target?picture(target,bytes):texture(name,bytes);
 }
 if(bytes[0]===66&&bytes[1]===77){const target=oddballzPictureTarget(name);return target?picture(target,bytes):palette(name,bytes);} //"BM": a bitmap named like a filmstrip is its picture; any other is a palette or is refused as one
 if(isReframedPaletteJsonBytes(bytes)){
  const hasExt=/\.palette\.json$/i.test(String(name));
  const targetName=hasExt?name:String(name).replace(/\.json$/i,'')+'.palette.json';
  return palette(targetName,bytes,{converted:!hasExt});
 }
 if(/\.act$/i.test(String(name))&&(bytes.length===768||bytes.length===772)){
  try{
   const base=String(name).replace(/^.*[\\/]/,'').replace(/\.act$/i,'');
   const fileName=oddballzPaletteFileName(base+'.palette.json');
   const stem=paletteFileName(fileName);
   const jsonBytes=writeReframedPaletteJson(readActPalette(bytes),{name:stem});
   return palette(fileName,jsonBytes,{converted:true});
  }catch(error){passed(error);}
 }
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
 if(folder===PALETTES.id){
  let found;try{found=palette(name,bytes);}catch(error){reject('stored',error?.code==='name'||error?.code==='palette-name'?'name':'kind');}
  if(found.name!==name)reject('stored','name');
  return found;
 }
 if(folder===LOADING_SCREEN_FOLDER){
  let fileName=null;try{fileName=localFileNameWith(name,ODDBALLZ_LOCAL_FILE_KINDS.splash.extension);}catch{}
  if(fileName!==name)reject('stored','name');
  try{return{kind:'splash',folder,name,bytes,info:checkLoadingScreenBmp(bytes),converted:false};}catch{reject('stored','kind');}
 }
 if(folder===TEXTURES.id){
  let found;try{found=texture(name,bytes);}catch(error){reject('stored',error?.code==='name'?'name':'kind');}
  if(found.name!==name)reject('stored','name');
  return found;
 }
 if(Object.hasOwn(ODDBALLZ_PICTURE_STEMS,folder)){
  const target=oddballzPictureTarget(name);if(target?.folder!==folder||target.name!==name)reject('stored','name');
  try{return picture(target,bytes);}catch{reject('stored','kind');}
 }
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
 if(folder===PALETTES.id){
  // A stored palette by its header: either a Reframed .palette.json object or an 8-bit 256-colour bitmap.
  let named=null;try{named=oddballzPaletteFileName(name);}catch{}
  if(named!==name)reject('stored','name');
  if(/\.palette\.json$/i.test(name)){
   let at=head.length>=3&&head[0]===0xef&&head[1]===0xbb&&head[2]===0xbf?3:0;
   while(at<head.length&&(head[at]===0x20||head[at]===0x09||head[at]===0x0a||head[at]===0x0d))at++;
   if(at>=head.length||head[at]!==0x7b||size<2||size>PALETTE_FILE_LIMITS.jsonBytes)reject('stored','head');
   return;
  }
  const d=new DataView(head.buffer,head.byteOffset,head.byteLength);
  if(head.length<54||head[0]!==66||head[1]!==77||d.getUint32(14,true)!==40||d.getUint16(26,true)!==1||d.getUint16(28,true)!==8||d.getUint32(30,true)!==0||size<54+1024||size>PALETTE_FILE_LIMITS.fileBytes)reject('stored','head');
  return;
 }
 if(folder===LOADING_SCREEN_FOLDER){
  let fileName=null;try{fileName=localFileNameWith(name,ODDBALLZ_LOCAL_FILE_KINDS.splash.extension);}catch{}
  if(fileName!==name)reject('stored','name');
  try{checkLoadingScreenBmpHead(head,size);}catch{reject('stored','head');}
  return;
 }
 if(folder===TEXTURES.id){
  let named=null;try{named=oddballzTextureFileName(name);}catch{}
  if(named!==name)reject('stored','name');
  if(size>ODDBALLZ_TEXTURE_BYTES||!textureBitmapSize(head,size))reject('stored','head');
  return;
 }
 if(Object.hasOwn(ODDBALLZ_PICTURE_STEMS,folder)){
  const target=oddballzPictureTarget(name);if(target?.folder!==folder||target.name!==name)reject('stored','name');
  if(size>ODDBALLZ_PICTURE_BYTES||!pictureSize(head,size))reject('stored','head');
  return;
 }
 if(typeof name!=='string'||!listed(name))reject('stored','name');
 if(!localWaveFile(head))reject('stored','head');
}
// The table as the store asks it (browser-local-files-store-core.js kinds). stockSongs: how many tunes of its own the
// served box has; with it the songs folder has the box's bounds (pop-box-tunes.js: 31 songs with those, 64 MiB of the
// player's together), checked by the store inside the transaction that adds a song, so two pages cannot pass them
// together. Without it (the move of the songs a player already has) the folder has none.
export const oddballzLocalFileKinds=({stockSongs=null,totalSongBytes=popBoxImportBytes}={})=>Object.freeze({kept,check:checkOddballzLocalFile,checkStored:checkOddballzLocalFile,checkHead:checkOddballzLocalFileHead,
 pictured:(folder,name)=>['palette','texture','shelf','toy','splash'].includes(oddballzLocalFileFolder(folder)?.accepts)&&!/\.json$/i.test(String(name??'')),sounded:folder=>oddballzLocalFileFolder(folder)?.accepts==='music',whole:()=>true,
 folderLimits:folder=>Number.isInteger(stockSongs)&&folder===SONGS.id?{files:Math.max(0,popBoxCapacity-stockSongs),totalBytes:totalSongBytes}:null});
// The sentence for a refusal (Petz 5's own, content/ui-en.json localFiles.refused.<code>); a code without a sentence
// reads as "could not be stored".
const REFUSALS=new Set(['too-large','empty','unreadable','original-name','png-unreadable','splash-size','splash-format','wave-damaged','wave-compressed','wave-channels','wave-bits','wave-rate','wave-empty','wave-long','wave-large','exists','missing','store-count','store-quota','store-count-over','store-over','browser-quota','store']);
export function oddballzLocalFileRefusal(error,t){
 const code=typeof error?.code==='string'?error.code:'other',detail=String(error?.detail??'').slice(0,80);
 if(code==='name')return t('localFiles.refused.name.'+(['empty','length','characters'].includes(detail)?detail:'characters'));
 if(['palette-name','palette-file','palette-size','palette-format','palette-colours'].includes(code))return t('customBreeds.refused.'+code,{detail});
 return t('localFiles.refused.'+(REFUSALS.has(code)?code:'other'),{detail});
}
