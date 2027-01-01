// Local Files in Oddballz, the game's side (port addition: a player's files use the same system as
// Petz 5's, and inside the game only converted forms). A player's own Pop Box songs are kept in the Local Files store
// both games share (../shared/browser-local-files-store-core.js), in a database of this game's own
// (storage.js ODDBALLZ_LOCAL_FILES_DATABASE, "oddballz.local-files.v1"), with this game's table of kinds
// (local-files-types.js). A song is kept there as its sound package (PZSF, FLAC: ../shared/browser-sound-flac.js,
// through the shared keeper) where that is smaller than its WAV, else as its WAV; its record's content ID and size are
// the WAV's, and the WAV is rebuilt and checked against that ID whenever it is read.
// - A playpen that starts gets every stored song as the PCM WAV the box's sound code plays
//   (scene.customPopBoxWaves: '\songs\<name>' to bytes), in the order the songs were added. A song that fails its
//   checks (a damaged package, a record that is not one) is left out for the visit, said once
//   (oddballz.popBoxFilesUnavailable) and never deleted; the box never gets bytes that are not the stored song's.
// - Add Song (pop-box-tunes.js addSong, through scene.addPopBoxSong) stores a new song here and answers the file the
//   store keeps, which the box plays at once.
// - The songs a player added with an earlier build are in a row of the game's own database (storage.js takePopBoxImport).
//   A start still reads that row, after the store, for every name the store did not give: nothing depends on the move.
//   The move itself (migrateOddballzPopBoxSongs) runs in the background a while after a start, one song at a time: the
//   song is put in the store byte for byte under its own name, read back from there (which rebuilds a package and
//   verifies the SHA-256), compared with the SHA-256 of the old file, and only then taken out of the old row, in one
//   transaction of that database. A page that closes between two steps leaves the song in both places; the next
//   start finds the copy, verifies it again and takes the old one out. A song the store does not take, or whose old
//   file cannot be read, stays in the old row and keeps loading from it. Two pages may do this at once: the second
//   finds each copy made and each old song gone. Names do not change, so the box's ticks (the row 'pop-box/excluded',
//   which stays where it is: it is a setting, not a file) still match.
// - removeOddballzLocalSong deletes a stored song (the old row had no way to remove one). No window calls it yet.
// - Palettes (the folder 'colours', local-files-types.js): the one palette a player ticked is the colours the playpen
//   is shown in. Its file name is a preference of the page (ODDBALLZ_PALETTE_PREFERENCE: "oddballz.palette" among the
//   browser's settings, which a backup carries). A starting playpen with none ticked opens no store and has the game's
//   colours; with one it reads that file alone (loadOddballzTickedPalette). The colours are for the picture only
//   (art.js oddballzShownPalette): the game's palette, its look-up and every index it draws stay as they are.
//   It is read at a start only, as Petz 5's palettes are: a tick changed in the window is the
//   next start's, and the running playpen keeps its colours.
// - Skinz and Toyz (the folders 'shelf' and 'toys', local-files-types.js): a player's pictures in place of the game's
//   own filmstrips. The ticked ones' file names are a preference of the page (ODDBALLZ_PICTURES_PREFERENCE:
//   "oddballz.pictures", a list, which a backup carries). A starting game with none ticked opens no store and reads
//   the served bundle as it is; with some it reads those files (withOddballzPlayerPictures) and its bundle gives each
//   one's filmstrip, cut by the game's own frame table, where the game's would be. A picture that is no longer stored,
//   fails its checks or is not of the sheet's size is left out, said in the console, and the game's own is shown.
//   They are used from a start on, not at once: the toys copy and repaint their frames while they are out
//   (food-filmstrip.js), so a filmstrip changed under a running playpen would show both.
// Only storage.js touches browser storage in this game: the store works on the indexedDB the page hands this module.
import {openLocalFilesStoreCore,localFileKey,localFileDigest} from '../shared/browser-local-files-store-core.js';
import {localFileLimits,LocalFileError} from '../shared/browser-local-files-core.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
import {ODDBALLZ_LOCAL_FILES_DATABASE} from './storage.js';
import {identifyOddballzLocalFile,checkOddballzLocalFile,oddballzLocalFileKinds,oddballzSongPath,oddballzSongName,oddballzPictureTarget,oddballzTextureFileName,ODDBALLZ_TEXTURE_MAX_SIDE} from './local-files-types.js';
import {oddballzShownPalette,readOddballzPalette,oddballzColourLookup,readOddballzFrameTable,readOddballzFilmstrip,oddballzPlayerSheetFrames,oddballzSheetWithColours,oddballzSheetSize} from './art.js';
import {ODDBALLZ_TEXTURE,readOddballzTexture} from './texture.js';
import {ODDBALLZ_RAMPS} from './raster.js';
const SONGS='songs',PALETTES='colours',TEXTURES='coats',UNAVAILABLE='Saving songs is unavailable in this browser.';
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
const seconds=()=>Math.trunc(Date.now()/1000);
// The store, on the IndexedDB it is given. stockSongs: the served box's own tunes, for the songs folder's bounds
// (local-files-types.js oddballzLocalFileKinds); without it the folder has none. create: false makes no database in a
// browser that has none (the open is then refused: absentStore): a player without songs of their own gets no database.
export async function openOddballzLocalFilesStore({indexedDB,keeper=browserPictureKeeper(),limits=localFileLimits(),stockSongs=null,create=true}={}){
 const options={name:ODDBALLZ_LOCAL_FILES_DATABASE,indexedDB,limits,keeper,create,kinds:oddballzLocalFileKinds({stockSongs,totalSongBytes:Number.isFinite(limits.totalBytes)?undefined:Infinity})};
 if(globalThis.__REFRAMED_DESKTOP_RESOURCES__===true)return (await import('../shared/desktop-local-files.js')).createDesktopLocalFiles(options);
 return openLocalFilesStoreCore(options);
}
const storeError=(error,detail)=>error instanceof LocalFileError&&error.code==='store'&&error.detail===detail,absentStore=error=>storeError(error,'absent');
// The store's songs for the box: songs, each {filename, bytes} with its PCM WAV, in the order they were added (their
// records' creation times, then their names); damaged, the songs that failed their checks, {filename, code}.
export async function loadOddballzLocalSongs(store){
 const {files,damaged}=await store.loadFiles({folders:[SONGS]});
 files.sort((a,b)=>a.stat.ctime-b.stat.ctime||(a.key<b.key?-1:a.key>b.key?1:0));
 return{songs:files.map(file=>({filename:oddballzSongPath(file.name),bytes:file.bytes})),damaged:damaged.map(row=>({filename:oddballzSongPath(row.name),code:row.code}))};
}
// Stores a file a player adds as a song (local-files-types.js identifyOddballzLocalFile: the rule for new songs).
// open({stockSongs}) answers the store. Answers the song as it is kept: its name in the box's list and its bytes.
export async function addOddballzLocalSong(open,name,bytes,{stockSongs=null,time=seconds()}={}){
 const found=identifyOddballzLocalFile(name,bytes);let store=null;
 try{store=await open({stockSongs});const record=await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time}});return{filename:oddballzSongPath(record.name),bytes:found.bytes};}
 finally{try{store?.close();}catch{}}
}
// Deletes a stored song by its name in the box's list; 'missing' for one that is not stored.
export async function removeOddballzLocalSong(open,filename){
 const name=oddballzSongName(filename);if(name===null)reject('missing');let store=null;
 try{store=await open();return await store.remove(localFileKey(SONGS,name));}
 finally{try{store?.close();}catch{}}
}
// The ticked palette's file name, or null for none. storage: the page's preferences (storage.js
// oddballzPreferenceStorage), or none.
export const ODDBALLZ_PALETTE_PREFERENCE='palette';
export const oddballzTickedPalette=storage=>{const name=storage?.getItem(ODDBALLZ_PALETTE_PREFERENCE);return typeof name==='string'&&name?name:null;};
// A stored palette as the colours to show, 256 x (red, green, blue); null when no palette of that name is stored.
// It rejects for a file that fails its checks, and where the store cannot be opened.
export async function readOddballzLocalPalette(open,name){
 let store=null;
 try{store=await open({create:false});}catch(error){if(absentStore(error))return null;throw error;}
 try{const file=await store.read(localFileKey(PALETTES,name));return file?oddballzShownPalette(checkOddballzLocalFile(PALETTES,file.name,file.bytes).info.table):null;}
 finally{try{store.close();}catch{}}
}
// The ticked palette for a starting playpen: its colours, or null (none is ticked, the ticked one is no longer
// stored, or it cannot be read now: that is said in the console, the playpen has the game's colours and the tick stays).
export async function loadOddballzTickedPalette({open,storage}){
 const name=oddballzTickedPalette(storage);if(name===null)return null;
 try{return await readOddballzLocalPalette(open,name);}
 catch(error){if(!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not read the palette '+name+'. The playpen has the game\'s colours.',error);return null;}
}
// Stores a file a player adds as a palette (local-files-types.js identifyOddballzLocalFile); answers its record.
export async function addOddballzLocalPalette(open,name,bytes,{time=seconds()}={}){
 const found=identifyOddballzLocalFile(name,bytes);if(found.kind!=='palette')reject('unknown');let store=null;
 try{store=await open();return await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time}});}
 finally{try{store?.close();}catch{}}
}
// The ticked pictures' file names (SHLF.bmp, ...), in the order they were ticked; none for no preference.
export const ODDBALLZ_PICTURES_PREFERENCE='pictures';
export const oddballzTickedPictures=storage=>{const names=storage?.getItem(ODDBALLZ_PICTURES_PREFERENCE);return typeof names==='string'&&names?[...new Set(names.split(',').filter(name=>oddballzPictureTarget(name)?.name===name))]:[];};
// The game's own pictures a player's can replace, of the served bundle. has(stem): the bundle has that filmstrip (an
// older bundle lacks some). size(stem): its sheet's {width, height}, which a picture in its place must have.
// frames(stem, bytes, rgb, colours): a player's picture as its FLM bytes (art.js oddballzPlayerSheetFrames; it throws
// for one that cannot be). sheet(stem, rgb): its sheet with those colours as its colour table, the file a player
// starts from (Download on a game's row: local-files-page.js).
export function oddballzGamePictures(bundle){
 const item=stem=>'filmstrips/'+stem,files=bundle.manifest.files??{},table=async stem=>readOddballzFrameTable(await bundle.file(item(stem)+'.flh'));
 return{has:stem=>Boolean(files[item(stem)+'.flh']&&files[item(stem)+'.flm']),
  size:async stem=>oddballzSheetSize(await table(stem)),
  frames:async(stem,bytes,rgb,colours)=>oddballzPlayerSheetFrames(await table(stem),bytes,rgb,colours),
  sheet:async(stem,rgb)=>oddballzSheetWithColours(await bundle.file(item(stem)+'.flm'),rgb)};
}
// The bundle a starting game reads, with the ticked pictures: {bundle, applied}, applied being the file names in use.
// names: oddballzTickedPictures, not empty. bundle.filmstrip gives a player's filmstrip new each time, as the served
// bundle gives its own. With nothing to use the bundle is the served one itself.
export async function withOddballzPlayerPictures(bundle,{names,open}){
 const strips=new Map(),applied=[],game=oddballzGamePictures(bundle);let store=null,rgb=null,colours=null;
 try{
  store=await open({create:false});
  for(const name of names)try{
   const target=oddballzPictureTarget(name);if(!game.has(target.stem))continue;
   const file=await store.read(localFileKey(target.folder,name));if(!file)continue;
   checkOddballzLocalFile(target.folder,file.name,file.bytes);
   rgb??=readOddballzPalette(await bundle.file('palette'));colours??=oddballzColourLookup(rgb);
   const flh=await bundle.file('filmstrips/'+target.stem+'.flh'),flm=oddballzPlayerSheetFrames(readOddballzFrameTable(flh),file.bytes,rgb,colours);
   strips.set('filmstrips/'+target.stem,()=>readOddballzFilmstrip(flh,flm.slice()));applied.push(name);
  }catch(error){globalThis.console?.warn('Oddballz could not use the picture '+name+'. The game\'s own is shown.',error);}
 }catch(error){if(!absentStore(error)&&!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not read its pictures. The game\'s own are shown.',error);}
 finally{try{store?.close();}catch{}}
 return{bundle:strips.size?{...bundle,filmstrip:async name=>strips.get(name)?.()??bundle.filmstrip(name)}:bundle,applied};
}
// Stores a picture a player adds (found: local-files-types.js identifyOddballzLocalFile, of the kind shelf or toy),
// in the place of the one stored under its name; answers its record.
export async function putOddballzLocalPicture(open,found,{time=seconds()}={}){
 let store=null;
 try{store=await open();return await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time},replace:true});}
 finally{try{store?.close();}catch{}}
}
export const ODDBALLZ_TEXTURES_PREFERENCE='textures';
export const oddballzTickedTextures=storage=>{
 const names=storage?.getItem(ODDBALLZ_TEXTURES_PREFERENCE);
 if(typeof names!=='string'||!names)return[];
 const out=[],seen=new Set();
 for(const raw of names.split(',')){
  let clean=null;try{clean=oddballzTextureFileName(raw);}catch{}
  if(!clean||clean!==raw)continue;
  const upper=clean.toUpperCase();
  if(!seen.has(upper)){seen.add(upper);out.push(clean);}
 }
 return out;
};
function decodeBmpToRgba(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<54||bytes[0]!==0x42||bytes[1]!==0x4d)throw Error('Not a Windows BMP.');
 const dibSize=view.getUint32(14,true);
 if(dibSize<40||14+dibSize>bytes.length)throw Error('Unsupported BMP header.');
 const width=view.getInt32(18,true),rawH=view.getInt32(22,true),height=Math.abs(rawH),topDown=rawH<0;
 const planes=view.getUint16(26,true),bits=view.getUint16(28,true),comp=view.getUint32(30,true),dataOffset=view.getUint32(10,true);
 if(planes!==1||width<1||width>ODDBALLZ_TEXTURE_MAX_SIDE||height<1||height>ODDBALLZ_TEXTURE_MAX_SIDE)throw Error('Unsupported BMP dimensions.');
 const stride=Math.floor((width*bits+31)/32)*4;
 if(dataOffset+stride*height>bytes.length)throw Error('Truncated BMP pixel data.');
 const rgba=new Uint8Array(width*height*4);
 if(bits<=8&&comp===0){
  const used=view.getUint32(46,true)||(1<<bits);
  const palOffset=14+dibSize;
  if(palOffset+used*4>bytes.length)throw Error('Truncated BMP colour table.');
  for(let y=0;y<height;y++){
   const rowOff=dataOffset+(topDown?y:height-1-y)*stride;
   for(let x=0;x<width;x++){
    let idx=0;
    if(bits===8)idx=bytes[rowOff+x];
    else if(bits===4)idx=(bytes[rowOff+(x>>1)]>>(x&1?0:4))&15;
    else if(bits===1)idx=(bytes[rowOff+(x>>3)]>>(7-(x&7)))&1;
    else throw Error('Unsupported BMP bit depth.');
    const cOff=palOffset+Math.min(idx,used-1)*4,dst=(y*width+x)*4;
    rgba[dst]=bytes[cOff+2];rgba[dst+1]=bytes[cOff+1];rgba[dst+2]=bytes[cOff];rgba[dst+3]=255;
   }
  }
  return{width,height,rgba};
 }
 if(bits===24&&comp===0){
  for(let y=0;y<height;y++){
   const rowOff=dataOffset+(topDown?y:height-1-y)*stride;
   for(let x=0;x<width;x++){
    const src=rowOff+x*3,dst=(y*width+x)*4;
    rgba[dst]=bytes[src+2];rgba[dst+1]=bytes[src+1];rgba[dst+2]=bytes[src];rgba[dst+3]=255;
   }
  }
  return{width,height,rgba};
 }
 if((bits===16||bits===32)&&(comp===0||comp===3)){
  let rMask=bits===16?0x7c00:0x00ff0000,gMask=bits===16?0x03e0:0x0000ff00,bMask=bits===16?0x001f:0x000000ff;
  if(comp===3){
   const maskOff=dibSize>=52?14+40:14+dibSize;
   if(maskOff+12>bytes.length)throw Error('Truncated BMP bitfield masks.');
   rMask=view.getUint32(maskOff,true);gMask=view.getUint32(maskOff+4,true);bMask=view.getUint32(maskOff+8,true);
  }
  const channel=(val,mask)=>{
   if(!mask)return 0;
   let shift=0;while(((mask>>>shift)&1)===0&&shift<32)shift++;
   const max=(mask>>>shift)>>>0,raw=(val&mask)>>>shift;
   return max?Math.round(raw*255/max):0;
  };
  for(let y=0;y<height;y++){
   const rowOff=dataOffset+(topDown?y:height-1-y)*stride;
   for(let x=0;x<width;x++){
    const val=bits===16?view.getUint16(rowOff+x*2,true):view.getUint32(rowOff+x*4,true),dst=(y*width+x)*4;
    rgba[dst]=channel(val,rMask);rgba[dst+1]=channel(val,gMask);rgba[dst+2]=channel(val,bMask);rgba[dst+3]=255;
   }
  }
  return{width,height,rgba};
 }
 throw Error('Unsupported BMP format.');
}
export function decodeOddballzPlayerTexture(bmpBytes,rgb,colours){
 const {first,textureLast}=ODDBALLZ_RAMPS,{width,height}=ODDBALLZ_TEXTURE;
 try{
  const native=readOddballzTexture(bmpBytes,rgb,colours);
  let ok=true;for(let i=0;i<native.length;i++)if(native[i]<first||native[i]>textureLast){ok=false;break;}
  if(ok)return native;
 }catch{}
 // Direct 128x64 8-bit ramp-indexed BMP saved with a custom palette colour table.
 if(bmpBytes.length>=54+1024+width*height&&bmpBytes[0]===0x42&&bmpBytes[1]===0x4d){
  const view=new DataView(bmpBytes.buffer,bmpBytes.byteOffset,bmpBytes.byteLength);
  const w=view.getInt32(18,true),rawH=view.getInt32(22,true),h=Math.abs(rawH),topDown=rawH<0;
  if(view.getUint32(14,true)>=40&&view.getUint16(26,true)===1&&view.getUint16(28,true)===8&&view.getUint32(30,true)===0&&w===width&&h===height){
   const dataOff=view.getUint32(10,true);
   if(dataOff>=54&&dataOff+width*height<=bmpBytes.length){
    const raw=new Uint8Array(width*height);let inRamps=true;
    for(let y=0;y<height;y++){
     const srcRow=dataOff+(topDown?y:height-1-y)*width,dstRow=y*width;
     for(let x=0;x<width;x++){
      const v=bmpBytes[srcRow+x];
      if(v<first||v>textureLast){inRamps=false;break;}
      raw[dstRow+x]=v;
     }
     if(!inRamps)break;
    }
    if(inRamps)return raw;
   }
  }
 }
 const decoded=decodeBmpToRgba(bmpBytes),pixels=new Uint8Array(width*height);
 const lut=new Uint8Array(4096);
 for(let key=0;key<4096;key++){
  const r=((key>>8)&15)*17,g=((key>>4)&15)*17,b=(key&15)*17;
  let best=first,bestDist=Infinity;
  for(let i=first;i<=textureLast;i++){
   const dr=rgb[i*3]-r,dg=rgb[i*3+1]-g,db=rgb[i*3+2]-b,dist=dr*dr+dg*dg+db*db;
   if(dist<bestDist){bestDist=dist;best=i;if(dist===0)break;}
  }
  lut[key]=best;
 }
 const srcW=decoded.width,srcH=decoded.height,rgba=decoded.rgba;
 for(let y=0;y<height;y++){
  const sy=y%srcH,rowOff=y*width;
  for(let x=0;x<width;x++){
   const at=(sy*srcW+(x%srcW))*4;
   pixels[rowOff+x]=lut[((rgba[at]>>4)<<8)|((rgba[at+1]>>4)<<4)|(rgba[at+2]>>4)];
  }
 }
 return pixels;
}
export function oddballzGameTextures(bundle){
 const files=bundle.manifest?.files??{},stems=[];
 for(const key of Object.keys(files)){
  const match=/^textures\/([A-Z0-9_]+)\.bmp$/i.exec(key);
  if(match)stems.push(match[1].toUpperCase());
 }
 stems.sort();
 const stemSet=new Set(stems);
 return{
  stems,
  has:stem=>stemSet.has(String(stem??'').toUpperCase()),
  sheet:async stem=>bundle.file('textures/'+String(stem).toUpperCase()+'.bmp'),
 };
}
export async function withOddballzPlayerTextures(bundle,{names,open}){
 const decoded=new Map(),applied=[];let store=null,rgb=null,colours=null;
 try{
  store=await open({create:false});
  const {files}=await store.loadFiles({folders:[TEXTURES]});
  const byUpper=new Map(files.map(row=>[row.name.toUpperCase(),row]));
  for(const name of names)try{
   const file=byUpper.get(name.toUpperCase());if(!file)continue;
   const checked=checkOddballzLocalFile(TEXTURES,file.name,file.bytes);
   rgb??=readOddballzPalette(await bundle.file('palette'));colours??=oddballzColourLookup(rgb);
   const pixels=decodeOddballzPlayerTexture(file.bytes,rgb,colours);
   decoded.set(checked.info.stem,pixels);applied.push(file.name);
  }catch(error){globalThis.console?.warn('Oddballz could not use the texture '+name+'. The game\'s own is shown.',error);}
 }catch(error){if(!absentStore(error)&&!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not read its textures. The game\'s own are shown.',error);}
 finally{try{store?.close();}catch{}}
 return{bundle:decoded.size?{...bundle,playerTexture:stem=>decoded.get(String(stem??'').toUpperCase())??null}:bundle,applied};
}
export async function putOddballzLocalTexture(open,found,{time=seconds(),replace=true}={}){
 let store=null;
 try{store=await open();return await store.put({folder:TEXTURES,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time},replace});}
 finally{try{store?.close();}catch{}}
}
// Moves the songs of the old row into the store (see above). files: the old row's Map of '\songs\<name>' to Blob;
// take(filename, size): takes one out of the old row (storage.js takePopBoxImport). store: opened without the songs
// folder's bounds, so that no song a player already has is refused by them. A song keeps its place in the order: its
// record's time is its place before time. Answers {moved: [filename], left: [{filename, code}]}; it never rejects
// for a song.
export async function migrateOddballzPopBoxSongs({store,files,take,time=seconds()}){
 const moved=[],left=[],count=files.size;let place=0;
 for(const [filename,blob]of files){
  const at=time-count+place++;
  try{
   const name=oddballzSongName(filename);if(name===null)reject('stored','name');
   const bytes=new Uint8Array(await blob.arrayBuffer()),id=await localFileDigest(bytes),key=localFileKey(SONGS,name);
   // A copy made by an earlier run, or by another page, is not written again: it is verified like a new one.
   try{await store.put({folder:SONGS,name,bytes,stat:{mtime:at,ctime:at}});}catch(error){if(error?.code!=='exists')throw error;}
   const copy=await store.read(key);
   if(!copy||copy.id!==id||copy.size!==bytes.length)reject('exists',name);
   await take(filename,blob.size);
   moved.push(filename);
  }catch(error){left.push({filename:String(filename),code:typeof error?.code==='string'?error.code:String(error?.name??'unreadable')});}
 }
 return{moved,left};
}
// What the box says of a song that was not stored: its own sentences where it has them (pop-box-tunes.js), else the
// store's refusal, which the panel words (local-files-types.js oddballzLocalFileRefusal).
function boxRefusal(error){
 const code=error?.code;
 if(code==='exists')return Error('A song with this name already exists.');
 if(code==='folder-count')return Error('The Pop Box song list is full.');
 if(code==='folder-quota')return Error('The Pop Box can keep up to 64 MiB of imported songs.');
 if(code==='unknown')return Error('Choose an 8-bit or 16-bit mono or stereo PCM WAV.');
 if(storeError(error,'unavailable'))return Error(UNAVAILABLE);
 return error;
}
// Gives a starting playpen its player's songs and its way to add one.
// open({stockSongs, create}): the store (openOddballzLocalFilesStore on the page's IndexedDB).
// old: the old row, {files, take} (take absent: nothing is moved), or null.
// onFailure(key, error): the page's notice. stopped(): the playpen's storage was retired.
// later(work): runs the background move (default: the keeper's quiet delay after a start, as Petz 5's conversion).
// Answers {unreadable: [FILENAME, ...]}, the songs (upper case) that could not be read for this visit; null when the
// playpen was retired meanwhile.
export async function bindOddballzLocalSongs(scene,{open,old=null,onFailure=()=>{},stopped=()=>false,later=work=>browserPictureKeeper().later(work),time=seconds}){
 const waves=new Map(),loaded=new Set(),unreadable=[],failed=[];let failure=null,store=null,available=true;
 const give=(filename,bytes)=>{waves.set(filename,bytes);loaded.add(filename.toUpperCase());};
 const lost=(filename,error)=>{failure??=error;unreadable.push(filename.toUpperCase());};
 // A browser that has no database yet has no stored song, and none is made for the asking.
 try{store=await open({create:false});}
 catch(error){
  if(!absentStore(error)){
   available=false;
   // A browser without IndexedDB has no store and nothing in it: that is not worth a word.
   if(!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not open its Local Files store. Songs added before stay where they were.',error);
  }
 }
 if(store)try{
  const {songs,damaged}=await loadOddballzLocalSongs(store);
  for(const song of songs)give(song.filename,song.bytes);
  failed.push(...damaged);
 }catch(error){failure??=error;}
 finally{try{store.close();}catch{}}
 if(stopped())return null;
 // The old row, as before: every song the store did not give.
 for(const [filename,blob]of old?.files??[]){
  if(loaded.has(filename.toUpperCase()))continue;
  try{give(filename,new Uint8Array(await blob.arrayBuffer()));}
  catch(error){lost(filename,error);}
  if(stopped())return null;
 }
 // A stored song that failed its checks is lost for the visit, unless the old row still had it.
 for(const song of failed)if(!loaded.has(song.filename.toUpperCase()))lost(song.filename,new LocalFileError(song.code,song.filename));
 scene.customPopBoxWaves=waves;
 if(failure)onFailure('oddballz.popBoxFilesUnavailable',failure);
 scene.addPopBoxSong=async(filename,file,stockCount)=>{
  if(stopped()||!available)throw Error(UNAVAILABLE);
  const name=oddballzSongName(filename);if(name===null)reject('name','characters');
  const bytes=new Uint8Array(await file.arrayBuffer());
  try{return await addOddballzLocalSong(open,name,bytes,{stockSongs:stockCount,time:time()});}
  catch(error){throw boxRefusal(error);}
 };
 later(async()=>{
  if(stopped()||!available)return;
  const moving=Boolean(old?.take&&old.files?.size);let quiet=null;
  try{
   quiet=await open({create:moving});
   if(moving){
    const {left}=await migrateOddballzPopBoxSongs({store:quiet,files:old.files,take:old.take,time:time()});
    if(left.length)globalThis.console?.warn('Oddballz keeps '+left.length+' Pop Box song(s) in their old place: '+left.map(row=>row.filename+' ('+row.code+')').join(', '));
   }
   // A song stored while the codec could not run is still its WAV and was not tried: it is packed now.
   await quiet.convert();
  }catch(error){if(!absentStore(error))globalThis.console?.warn('Oddballz could not move its Pop Box songs now. They stay where they were.',error);}
  finally{try{quiet?.close();}catch{}}
 });
 return{unreadable};
}
