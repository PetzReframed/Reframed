// Local Files (port addition; File > Local Files..., browser-local-files-panel.js): what a file the player adds
// is, whether the game can use it, and where it goes. A file is identified by its bytes; its name only supplies
// the name it keeps. Nothing here runs a file: each check reads headers and sizes within the file's own length.
// - A Case skin is the bitmap Case::LoadSkin's port accepts, by that loader's own guard (a pack's skin passes the
//   stricter Mods check, browser-mod-content-types.js):
//   an uncompressed bottom-up 800 by 600, 24-bit BMP. An 800 by 600 PNG is first turned into that BMP by the
//   converter of the picture pickers (browser-picture-png.js). It goes to C:\Petz\Skinz.
// - Music is a RIFF/WAVE file of plain PCM. The original's reader (WaveFile::Load, native-wave-file-loading.js)
//   trusts chunk sizes, so the game never sees the player's file: the samples are copied into a new file with the
//   44-byte header the game's own songs have (fmt, then data, nothing else). 8-bit or 16-bit, one or two channels,
//   8,000 to 48,000 samples a second, at most ten minutes and 64 MiB once unpacked for the mixer. It goes to C:\Petz\Resource\Songz, where the Music Box
//   lists *.wav; as in the original, a name that begins with "love" is one of its romance songs.
// - A playscene is one made in the Playscene Editor: a data file with the Editor's header, read whole by the strict
//   reader (browser-playscene-file.js). It goes to C:\Petz\Resource\Area and is in Go To > Custom Scenes at once. Its
//   folder is external: the files are the game's own playscene store (the Editor saves there too), which only the
//   running game changes (native-playscene-files.js), so they are not in the Local Files store or its backup section.
// - A breed is a .cat or .dog module made from one of the game's breeds (its looks, sounds and name changed; the
//   program unchanged): the breed loader's own inspection decides (custom-breed-file.js inspectCustomBreedFile) and
//   its refusal is passed on as breed:<its code>. The file keeps the breed's own name, which the game requires, so a
//   file given under another name is stored under the breed's. It goes to C:\Petz\Resource\Catz or Dogz.
// - A palette is an uncompressed 8-bit Windows bitmap with 256 colours (browser-palette-file.js readPaletteFile):
//   a breed that names it is drawn with its colours. It goes to C:\Petz\Resource\palettes. An 8-bit bitmap is
//   never a Case skin (those are 24-bit), so the two cannot be confused.
//   Breed and palette files are prepared: the breed loader takes them from the store as a game starts
//   (native-custom-breeds.js) and puts the breeds it accepts in their folders; the start-up mount leaves them alone.
//   Their two modules are fetched only when such a file is added, stored or checked (loadLocalBreedTools).
// - Toys and clothes contribute validated appearance data to the live catalog.
//   The matching built-in template still supplies their behavior.
// A new kind needs a row in KINDS (its folder, ending and check) and a folder that accepts it; the store, the
// start-up mount, the window and the backup read this table.
import {readBrowserPetSoundFolder} from './browser-pet-sounds.js';
import {MOD_SKIN_BYTES} from './browser-mod-content-types.js';
import {browserPngToBmp} from '../shared/browser-picture-png.js';
import {LOADING_SCREEN_FOLDER,checkLoadingScreenBmp,checkLoadingScreenBmpHead,normalizeLoadingScreenBmp} from '../shared/browser-loading-picture.js';
import {readEditorPlayscene,editorPlaysceneFileName,EditorPlaysceneError} from './browser-playscene-file.js';
import {compileReframedPlaysceneToEnv,isReframedPlaysceneBytes} from './reframed-playscene-format.js';
import {isReframedVoiceBytes} from './reframed-voice-format.js';
import {PETZ_SPECIES} from './species.js';
// The part no game owns (the bounds, the refusal, the name rule, a song's rewriting, the off list's reading) is the
// shared core's, which Oddballz's Local Files has too; this module adds Petz 5's folders and kinds and gives the
// core's names under its own, as before.
import {LOCAL_FILE_LIMITS,LocalFileError,LOCAL_FILE_HEAD_BYTES,checkLocalFileBytes,localFilesOffOf,localFileNameWith,localWaveFile,localCompressedMusic,cleanLocalWave,checkLocalWaveHead} from '../shared/browser-local-files-core.js';
export {LOCAL_FILE_LIMITS,localFileLimits,LocalFileError,LOCAL_FILE_HEAD_BYTES,localFileOffKey} from '../shared/browser-local-files-core.js';
const MiB=1024*1024;
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
// The folders of the window, in its order. accepts: the kind a folder takes. live: a file can enter a running game
// through sync(). Other categories have their own import or offer commands.
// unsupported: why nothing can be added (localFiles.unsupported.<reason>). external: the files are not this store's.
// prepared: the store's files of the folder are handed to the breed loader at startup and on changes.
// pigsBunnies: Pigz and Bunnyz, whose one row's box is the "adoptable pigs and bunnies" choice (the page's setting,
// read when the game starts; native-pigs-bunnies.js). With it on the game has Pigz\Pig.pig and Bunnyz\Bunny.bunny;
// with it off it keeps them as Dogz\Pig.dog and Catz\Bunny.cat, and the window shows them in these folders all the same.
// offer: the folder's check boxes switch off the game's OFFER of a file's content and never the file (the running
// game's side, native-content-switch.js): the file stays in its folder for every loader, and a box applies at once.
// pets: Petz, the player's pets (their saved files in Adopted Petz, the game's pet storage): external, so nothing of
// this store's; a pet file is identified and imported by browser-local-pet-files.js, never stored here.
// hosts: Hosts, the hosts that visit the game's rooms (native-room-hosts.js). A host is no file: its look is an LnZ
// resource of its room's playscene file, so the path is that folder's, the rows are the hosts (each under the name of
// its LnZ resource) and nothing can be added. Its boxes switch off the offer of a visit (offer).
export const LOCAL_FILE_FOLDERS=Object.freeze([
 {id:'petz',path:'C:\\Petz\\Adopted Petz',accepts:'pet',external:true,pets:true,switch:true},
 {id:'returned',parent:'petz',unsupported:'returned',path:'C:\\Petz\\Returned Petz',external:true,pets:true},
 {id:'runaway',parent:'petz',unsupported:'runaway',path:'C:\\Petz\\RunAway Petz',uploads:false,external:true,pets:true},
 {id:'skinz',path:'C:\\Petz\\Skinz',backup:'Skinz',accepts:'skin',live:true},
 {id:LOADING_SCREEN_FOLDER,path:'C:\\Petz\\Splash',backup:'Splash',accepts:'splash',browserOnly:true},
 {id:'songz',path:'C:\\Petz\\Resource\\Songz',backup:'Resource\\Songz',accepts:'music',live:true,switch:true},
 {id:'sounds',path:'C:\\Petz\\Resource\\Sounds',backup:'Resource\\Sounds',accepts:'sound',live:true},
 ...PETZ_SPECIES.map(s=>({id:s.key,parent:'breeds',path:'C:\\Petz\\Resource\\'+s.folder,backup:'Resource\\'+s.folder,
  accepts:s.animal,live:true,prepared:true,offer:true,...(s.breed?{pigsBunnies:s.breed+s.extension}:{})})),
 {id:'palettes',path:'C:\\Petz\\Resource\\palettes',backup:'Resource\\palettes',accepts:'palette',live:true,prepared:true,switch:true},
 {id:'textures',path:'C:\\Petz\\Resource\\Textures',backup:'Resource\\Textures',accepts:'texture',live:true,switch:true},
 {id:'toyz',path:'C:\\Petz\\Resource\\Toyz',backup:'Resource\\Toyz',accepts:'toy',item:true,offer:true,live:true},
 {id:'clothes',path:'C:\\Petz\\Resource\\Clothes',backup:'Resource\\Clothes',accepts:'clothes',item:true,offer:true,live:true},
 {id:'area',path:'C:\\Petz\\Resource\\Area',accepts:'playscene',external:true,offer:true},
 {id:'wallpapers',path:'C:\\Petz\\Resource\\Wallpaper',unsupported:'wallpapers',editorKind:'wallpaper',offer:true,fixed:true,uploads:false},
 {id:'hostz',path:'C:\\Petz\\Resource\\Area',unsupported:'host',offer:true,hosts:true},
].map(Object.freeze));
// An editor kind can have drafts even where the game only lists bundled files.
export const editorFileCategory=kind=>LOCAL_FILE_FOLDERS.find(folder=>(folder.accepts??folder.editorKind)===kind)?.id;
export function editorFileType(t,kind){
 const type=editorFileCategory(kind);
 return type?t('localFiles.type.'+type):kind;
}
export const localFileFolder=id=>LOCAL_FILE_FOLDERS.find(folder=>folder.id===id)??null;
// Content the player switched off (a folder with switch: its files, the game's own included, each have a check box in
// the window). The choice is a list of "folder\name" in lower case; a starting game leaves those files out of the
// folder, as if they were not there, and nothing is deleted. localFilesOff() reads a stored or passed list: only
// plain names of folders that can be switched survive, at most 2,048. localFileKept() names what cannot be switched
// off and why (localFiles.kept.<reason>): in Songz the tunes two of the game's toys ask for by name (the Enchanted
// Box, native-enchanted-box-initialization.js), which the original always has; of the playscenes the Adoption
// Center (where a pet is adopted), the Family Room (where every game begins) and the Nursery (never in Go To).
// A folder with offer is switched the other way: its files stay where they are and only the game's offer of their
// content goes (native-content-switch.js); the list and its rules are the same.
export function localFilesOff(value){
 const off=localFilesOffOf(value,id=>{const folder=localFileFolder(id);return folder?.switch===true||folder?.offer===true;});
 // The stock Pig and Bunny have dedicated adoption switches. Custom
 // breeds of either species use their own checkboxes.
 for(const f of LOCAL_FILE_FOLDERS)if(f.pigsBunnies)off.delete(f.id+'\\'+f.pigsBunnies.toLowerCase());
 return off;
}
const KEPT=Object.freeze({songz:Object.freeze({'tyenchbx_jingle.wav':'toy-tune','tyenchbx_jingle2.wav':'toy-tune','tyhbox_tune.wav':'toy-tune'}),
 wallpapers:Object.freeze({'logo.bmp':'needed'}),
 area:Object.freeze({'adoption center.env':'needed','family room.env':'needed','nursery.env':'needed'})});
export const localFileKept=(folder,name)=>KEPT[folder]?.[String(name).toLowerCase()]??null;
// A playscene saved in the Editor begins with 0x05000000 and this text (native-runtime-area-file-filter.js).
const EDITOR_PLAYSCENE='Playscene Editor (c) 2002 Ubi Soft Inc.';
const same=(a,b)=>a===b||a.length===b.length&&a.every((value,index)=>value===b[index]);
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength),ascii=(b,at,text)=>b.length>=at+text.length&&[...text].every((c,i)=>b[at+i]===c.charCodeAt(0));
// A Case skin exactly as Case::LoadSkin's port takes a file (the guard of native-case-skin-loading.js): the 54-byte
// header of an uncompressed 800 by 600, 24-bit BMP, its rows either way up, and at least its pixels. What follows the
// pixels is ignored there; here the file is bounded as the Select Skinz picker bounded one (16 MiB).
export const LOCAL_SKIN_MAX_BYTES=16*MiB;
function skin(bytes){
 const d=view(bytes),header=bytes.length>=54&&d.getUint16(0,true)===0x4d42&&d.getUint32(14,true)===40;
 if(header){const width=d.getInt32(18,true),height=d.getInt32(22,true),bits=d.getUint16(28,true);if(width!==800||Math.abs(height)!==600||bits!==24)reject('skin-size',`${Math.abs(width)} x ${Math.abs(height)}, ${bits}-bit`);}
 if(!header||bytes.length<MOD_SKIN_BYTES||d.getUint32(10,true)!==54||d.getUint16(26,true)!==1||d.getUint32(30,true)!==0)reject('skin-format',!header?'header':bytes.length<MOD_SKIN_BYTES?'size':'format');
 if(bytes.length>LOCAL_SKIN_MAX_BYTES)reject('too-large',String(LOCAL_SKIN_MAX_BYTES/MiB));
 return{bytes,info:{width:800,height:600}};
}
function png(bytes){
 let bmp;try{bmp=browserPngToBmp(bytes);}catch(error){reject('png-unreadable',error?.reason??'');}
 const d=view(bmp),width=d.getInt32(18,true),height=d.getInt32(22,true);
 if(width!==800||height!==600||bmp.length!==MOD_SKIN_BYTES)reject('skin-size',`${width} x ${height}`);
 return skin(bmp);
}
// A song's samples in a new file with the 44-byte header: the shared core's rewriting (cleanLocalWave).
const wave=cleanLocalWave;
// The whole file through the strict reader. The window has a sentence for the picture, icon and sound refusals; any
// other reason is a damaged file. detail keeps the reader's reason and part.
function playscene(bytes){
 let scene;
 try{
  scene=isReframedPlaysceneBytes(bytes)?compileReframedPlaysceneToEnv(bytes).scene:readEditorPlayscene(bytes);
 }catch(error){const reason=error instanceof EditorPlaysceneError?error.reason:'unreadable';reject(reason==='picture'||reason==='icon'?'playscene-picture':reason==='sound'||reason==='sound-missing'?'playscene-sound':'playscene-damaged',reason+(error?.detail?': '+error.detail:''));}
 return{bytes,info:{objects:scene.objects,pictures:scene.pictures,sounds:scene.sounds.length}};
}
export const LOCAL_FILE_KINDS=Object.freeze({
 skin:Object.freeze({folder:'skinz',extension:'.bmp'}),
 splash:Object.freeze({folder:LOADING_SCREEN_FOLDER,extension:'.bmp'}),
 sound:Object.freeze({folder:'sounds',extension:'.pzsound'}),
 music:Object.freeze({folder:'songz',extension:'.wav'}),
 playscene:Object.freeze({folder:'area',extension:'.env'}),
 toy:Object.freeze({folder:'toyz',extension:'.toy'}),
 clothes:Object.freeze({folder:'clothes',extension:'.clo'}),
 ...Object.fromEntries(PETZ_SPECIES.map(s=>[s.animal,Object.freeze({folder:s.key,extension:s.extension})])),
 palette:Object.freeze({folder:'palettes',extension:'.bmp'}),
 texture:Object.freeze({folder:'textures',extension:'.bmp'}),
});
// The breed loader's inspection and the palette reader, fetched when first needed and kept. A check that needs them
// before they are here is refused with breed-tools: every caller that may meet a breed or palette file awaits
// loadLocalBreedTools() first (the window before it identifies such a file, the store before it checks one).
let breedTools=null;
export async function loadLocalBreedTools(){
 if(breedTools===null){const [breed,palette,items]=await Promise.all([import('./custom-breed-file.js'),import('../shared/browser-palette-file.js'),import('./browser-item-file.js')]);breedTools=Object.freeze({items,inspect:breed.inspectCustomBreedFile,clash:breed.customBreedClash,BreedError:breed.CustomBreedError,isReframedBreed:breed.isReframedBreedBytes,paletteName:palette.paletteFileName,readPalette:palette.readPaletteFile,isPaletteJson:palette.isReframedPaletteJsonBytes,readActPalette:palette.readActPalette,writePaletteJson:palette.writeReframedPaletteJson,PaletteError:palette.PaletteFileError});}
 return breedTools;
}
const paletteBitmap=bytes=>ascii(bytes,0,'BM')&&bytes.length>=30&&view(bytes).getUint32(14,true)===40&&view(bytes).getUint16(28,true)===8;
const jsonTag=(bytes,tag)=>{if(bytes.length<24||bytes.length>4*MiB)return false;let at=bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf?3:0;while(at<bytes.length&&(bytes[at]===0x20||bytes[at]===0x09||bytes[at]===0x0a||bytes[at]===0x0d))at++;if(bytes[at]!==0x7b)return false;for(let i=at;i<=Math.min(bytes.length,at+256)-tag.length;i++)if(bytes[i]===tag.charCodeAt(0)&&ascii(bytes,i,tag))return true;return false;};
const zipFirstMember=(bytes,member)=>ascii(bytes,0,'PK\x03\x04')&&bytes.length>=30+member.length&&(bytes[26]|(bytes[27]<<8))===member.length&&ascii(bytes,30,member);
const paletteJsonCandidate=(name,bytes)=>bytes.length<=256*1024&&jsonTag(bytes,'reframed-palette-v1');
const paletteActCandidate=(name,bytes)=>/\.act$/i.test(String(name))&&(bytes.length===768||bytes.length===772);
const reframedItemCandidate=bytes=>jsonTag(bytes,'reframed-item-v1')||zipFirstMember(bytes,'item.json');
const reframedBreedCandidate=bytes=>jsonTag(bytes,'reframed-breed-v1')||zipFirstMember(bytes,'breed.json');
const reframedVoiceCandidate=bytes=>isReframedVoiceBytes(bytes);
const reframedPlaysceneCandidate=bytes=>isReframedPlaysceneBytes(bytes);
// Whether a file given to the window, or a stored file of this folder, is one the breed tools decide about.
export const localFileNeedsBreedTools=(name,bytes,folder)=>bytes instanceof Uint8Array&&(folder!=='textures'&&folder!==LOADING_SCREEN_FOLDER&&(paletteBitmap(bytes)||paletteJsonCandidate(name,bytes)||paletteActCandidate(name,bytes))||reframedItemCandidate(bytes)||reframedBreedCandidate(bytes)||ascii(bytes,0,'MZ')&&/\.(cat|dog|pig|bunny|horse|toyz?|clo)$/i.test(String(name)));
export const localFolderNeedsBreedTools=folder=>localFileFolder(folder)?.prepared===true||localFileFolder(folder)?.item===true;
const tools=()=>breedTools??reject('breed-tools');
const passed=(error,owner)=>{if(error instanceof owner.BreedError||error instanceof owner.PaletteError)reject('breed:'+error.code,error.detail);throw error;};
// A breed module. exact: the name must already be the breed's own (a stored file, a rename); otherwise a file whose
// only fault is its name is taken under the breed's own name.
function breed(name,ending,bytes,exact,verifiedId=null){
 const owner=tools(),kind=PETZ_SPECIES.find(s=>s.extension===ending).animal;let fileName=localFileName(name,kind),description,renamed=false;
 try{description=owner.inspect(fileName,bytes,verifiedId);}
 catch(error){
  if(exact||!(error instanceof owner.BreedError)||error.code!=='name-mismatch')passed(error,owner);
  try{fileName=localFileName(error.detail+ending,kind);description=owner.inspect(fileName,bytes,verifiedId);renamed=true;}catch(again){passed(again,owner);}
 }
 return{kind:description.animal,name:description.fileName,bytes,info:description,renamed:renamed||description.fileName!==fileName};
}
function breedModern(name,bytes,exact,verifiedId=null){
 const owner=tools(),leaf=String(name).replace(/^.*[\\/]/,'');
 let description,renamed=false;
 try{description=owner.inspect(name,bytes,verifiedId);}
 catch(error){
  if(exact||!(error instanceof owner.BreedError)||error.code!=='name-mismatch')passed(error,owner);
  try{
   const extMatch=/\.(cat|dog|pig|bunny|horse)(?:\.(?:json|zip))?$/i.exec(leaf);
   const retryName=error.detail+(extMatch?'.'+extMatch[1]:'.breed.json');
   description=owner.inspect(retryName,bytes,verifiedId);
   renamed=true;
  }catch(again){passed(again,owner);}
 }
 return{kind:description.animal,name:description.fileName,bytes,info:description,renamed:renamed||(!exact&&description.fileName!==leaf)};
}
function item(name,bytes,exact){
 const {inspectItemFile,ItemFileError}=tools().items,leaf=String(name).replace(/^.*[\\/]/,'');
 try{
  const info=inspectItemFile(name,bytes,exact);
  return{kind:info.kind,name:info.name,bytes,info,renamed:!exact&&info.name!==leaf};
 }catch(error){
  if(error instanceof ItemFileError)reject('item',error.message);
  throw error;
 }
}
function palette(name,bytes,exact=false){
 const owner=tools();
 if(!exact&&paletteActCandidate(name,bytes)){
  try{
   const base=String(name).replace(/^.*[\\/]/,'').replace(/\.act$/i,'');
   const fileName=localFileName(base+'.palette.json','palette');
   const paletteName=owner.paletteName(fileName);
   const table=owner.readActPalette(bytes);
   return{kind:'palette',name:fileName,bytes:owner.writePaletteJson(table,{name:paletteName}),info:{palette:paletteName}};
  }catch(error){passed(error,owner);}
 }
 const isJson=owner.isPaletteJson(bytes);
 const normalized=isJson&&!/\.palette\.json$/i.test(String(name))&&!exact
  ?String(name).replace(/\.json$/i,'')+'.palette.json'
  :name;
 const fileName=localFileName(normalized,'palette');
 if(isJson!==/\.palette\.json$/i.test(fileName))reject(exact?'stored':'breed:palette-format',exact?'kind':'');
 try{const paletteName=owner.paletteName(fileName);owner.readPalette(bytes);return{kind:'palette',name:fileName,bytes,info:{palette:paletteName},renamed:fileName!==String(name).replace(/^.*[\\/]/,'')};}catch(error){passed(error,owner);}
}
// The name a file keeps in its folder: the given name without any path, with its kind's ending. It must be a name
// the game's ANSI paths can hold unchanged (printable ASCII and Latin-1), short enough for the Music Box's 256-byte
// rows, and not one the Mods runtime uses (mod_<digest>).
export function localFileName(name,kind){
 const ext=kind==='palette'&&/\.palette\.json$/i.test(String(name))?'.palette.json':LOCAL_FILE_KINDS[kind]?.extension;
 const fileName=localFileNameWith(name,ext,{reserved:/^mod_/i});
 // A playscene's file name is its name in the game, with rules of its own (browser-playscene-file.js).
 if(kind==='playscene')try{editorPlaysceneFileName(fileName);}catch(error){reject('name',error?.detail==='length'?'playscene-length':'playscene');}
 return fileName;
}
// The texture codec reads pixels immediately after the header and optional 256-colour table.
// Check the same layout before a lazy worker mount as on import.
function textureHeader(head,size){
 if(head.length<54||!ascii(head,0,'BM'))reject('texture-format');
 const d=view(head),width=d.getInt32(18,true),height=d.getInt32(22,true),bits=d.getUint16(28,true);
 const start=bits===8?1078:54,colors=d.getUint32(46,true);
 if(d.getUint32(14,true)!==40||d.getUint16(26,true)!==1||d.getUint32(30,true)!==0||
    width<1||width>1024||height<1||height>1024||![8,24].includes(bits)||
    colors!==0&&!(bits===8&&colors===256)||d.getUint32(10,true)!==start||
    size!==start+Math.ceil(width*bits/32)*4*height)reject('texture-format');
 return {width,height,bits};
}
// Indexed BMPs can also be palettes. Route explicit texture folders even without
// a voice. Only infer loose textures for legacy ptzfiles or Resource voice packs.
export function preparePetFolders(rows){
 const key=(row,path=row.path)=>JSON.stringify([row.archive,path]).toLowerCase();
 const roots=new Set(),sets=new Set(),lists=new Map();
 for(const row of rows){
  const {file,path}=row;
  if(/\.bmp$/i.test(file.name)&&/^(?:resource\/)?textures(?:\/|$)/i.test(path.join('/')))row.folder??='textures';
  if(/\.(?:bmp|png|jxl)$/i.test(file.name)&&/^splash(?:\/|$)/i.test(path.join('/')))row.folder??=LOADING_SCREEN_FOLDER;
  if(/snd\.txt$/i.test(file.name))lists.set(key(row),path);
  if(/(?:\.wav|snd\.txt)$/i.test(file.name)&&/^(?:ptzfiles\/(?:cat|dog)|resource\/(?:cat|dog)z)$/i.test(path.slice(-3,-1).join('/'))){
   sets.add(key(row));
   roots.add(key(row,path.slice(0,-3)));
  }
 }
 if(sets.size||lists.size){
  const pets=new Set(rows.filter(row=>/\.pet(?:\.json)?$/i.test(row.file.name)).map(row=>key(row)));
  for(const row of rows){
   // Some lists use a Sounds subdirectory for extra recordings. Group it
   // with the containing list, leaving independent voice folders alone.
   if(/\.wav$/i.test(row.file.name)&&/^sounds$/i.test(row.path.at(-1))&&!lists.has(key(row))){
    const parent=lists.get(key(row,row.path.slice(0,-1)));
    if(parent)row.path=parent;
   }
   const here=key(row);
   if(sets.has(here)&&/(?:\.wav|snd\.txt)$/i.test(row.file.name))row.soundSet=row.path.at(-1);
   if(/\.bmp$/i.test(row.file.name)&&(sets.has(here)||roots.has(here)&&pets.has(here)))row.folder??='textures';
  }
 }
 // Load dependencies before the running game's legacy pet import.
 if(rows.some(row=>/\.pet(?:\.json)?$/i.test(row.file.name))){
  rows.sort((a,b)=>Number(/\.pet(?:\.json)?$/i.test(a.file.name))-Number(/\.pet(?:\.json)?$/i.test(b.file.name)));
 }
}

// Indexed BMPs can store only the colors they use. The native texture reader
// expects 256 entries. Pad only the color table and leave the indices intact.
function expandTextureTable(bytes){
 if(bytes.length<54||!paletteBitmap(bytes))return bytes;
 const d=view(bytes),colors=d.getUint32(46,true),start=d.getUint32(10,true);
 if(!colors||colors>=256||start!==54+4*colors||start>bytes.length)return bytes;
 const size=bytes.length+1078-start;
 if(size>LOCAL_FILE_LIMITS.fileBytes)reject('texture-format');
 const out=new Uint8Array(size),header=view(out);
 out.set(bytes.subarray(0,start));out.set(bytes.subarray(start),1078);
 header.setUint32(2,size,true);header.setUint32(10,1078,true);header.setUint32(46,256,true);
 const {width,height}=textureHeader(out,size),stride=Math.ceil(width/4)*4;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(out[1078+y*stride+x]>=colors)reject('texture-format');
 return out;
}
// What the bytes are. Answers {kind, folder, name, bytes, info, converted}: bytes are what is stored (the file as
// given, or the BMP made from a PNG, or the rewritten WAVE file) and converted says whether they differ from it.
export function identifyLocalFile(name,bytes,{exact=false,folder=null,verifiedId=null}={}){
 checkLocalFileBytes(bytes);
 const ending=(String(name).match(/\.[^.\\/]+$/)?.[0]??'').toLowerCase(),d=view(bytes);
 let kind,result;
 // An indexed texture is also a valid palette. Only an explicit destination distinguishes them.
 if(folder==='textures'&&(ending==='.bmp'||ascii(bytes,0,'BM'))){kind='texture';const data=exact?bytes:expandTextureTable(bytes);result={bytes:data,info:textureHeader(data,data.length)};}
 else if(folder===LOADING_SCREEN_FOLDER&&(ascii(bytes,0,'BM')||(!exact&&ascii(bytes,0,'\x89PNG\r\n\x1a\n')))){
  kind='splash';
  if(exact)result={bytes,info:checkLoadingScreenBmp(bytes)};
  else if(ascii(bytes,0,'BM')){const normalized=normalizeLoadingScreenBmp(bytes);result={bytes:normalized.bytes,info:{width:normalized.width,height:normalized.height}};}
  else{let bmp;try{bmp=browserPngToBmp(bytes);}catch(error){reject('png-unreadable',error?.reason??'');}result={bytes:bmp,info:checkLoadingScreenBmp(bmp)};}
 }
 else if(ending==='.pzsound'||reframedVoiceCandidate(bytes)){
  kind='sound';
  const leaf=String(name).replace(/^.*[\\/]/,'');
  const voiceName=!exact&&/\.(?:voice\.)?(?:zip|json)$/i.test(leaf)?localFileName(leaf.replace(/\.(?:voice\.)?(?:zip|json)$/i,'')+'.pzsound','sound'):localFileName(name,'sound');
  result={name:voiceName,bytes,info:{clips:readBrowserPetSoundFolder(bytes).length},renamed:!exact&&voiceName!==leaf};
 }
 else if(reframedPlaysceneCandidate(bytes)){
  kind='playscene';
  const leaf=String(name).replace(/^.*[\\/]/,'');
  const sceneName=!exact&&/\.(?:playscene\.)?(?:zip|json)$/i.test(leaf)?localFileName(leaf.replace(/\.(?:playscene\.)?(?:zip|json)$/i,'')+'.env','playscene'):localFileName(name,'playscene');
  const checked=playscene(bytes);
  result={name:sceneName,bytes:checked.bytes,info:checked.info,renamed:!exact&&sceneName!==leaf};
 }
 else if(reframedItemCandidate(bytes)){result=item(name,bytes,exact);kind=result.kind;}
 else if(reframedBreedCandidate(bytes)){result=breedModern(name,bytes,exact,verifiedId);kind=result.kind;}
 else if(paletteJsonCandidate(name,bytes)||(!exact&&paletteActCandidate(name,bytes))){result=palette(name,bytes,exact);kind=result.kind;}
 else if(paletteBitmap(bytes)){result=palette(name,bytes,exact);kind=result.kind;}
 else if(ascii(bytes,0,'BM')){kind='skin';result=skin(bytes);}
 else if(ascii(bytes,0,'\x89PNG\r\n\x1a\n')){kind='skin';result=png(bytes);}
 else if(localWaveFile(bytes)){kind='music';result=wave(bytes);}
 else if(ascii(bytes,0,'MZ')){
  if(PETZ_SPECIES.some(s=>s.extension===ending))result=breed(name,ending,bytes,exact,verifiedId);
  else if(!exact&&ending==='.toyz')result=item(name.slice(0,-1),bytes,false);
  else if(ending==='.toy'||ending==='.clo')result=item(name,bytes,exact);
  else if(ending==='.env')reject('playscene-unsupported','area');
  else reject('program');
  kind=result.kind;
 }
 else if(d.byteLength>=8&&d.getUint32(0,true)===0x05000000&&ascii(bytes,8,EDITOR_PLAYSCENE)){kind='playscene';result=playscene(bytes);}
 else if(bytes.length>=0x330&&d.getUint32(0x318,true)===0x0acb0003)reject('pet');
 else if(ascii(bytes,0,'PK\x03\x04')||ascii(bytes,0,'PK\x05\x06'))reject(ending==='.petzmod'?'mod-pack':'archive');
 else if(localCompressedMusic(bytes,ending))reject('wave-compressed',localCompressedMusic(bytes,ending));
 else reject('unknown');
 return{kind,folder:LOCAL_FILE_KINDS[kind].folder,name:result.name??localFileName(name,kind),bytes:result.bytes,info:result.info,converted:!same(result.bytes,bytes),...(result.renamed?{renamed:true}:{})};
}
// A stored file (the store, the start-up mount, a backup): the folder must take its kind and the bytes must already
// be exactly what identifyLocalFile stores under exactly that name. Anything else is refused, as is a folder whose
// files are kept elsewhere (external).
export function checkLocalFile(folder,name,bytes,verifiedId=null){
 const place=localFileFolder(folder);if(!place?.accepts||place.external)reject('folder',String(folder));
 const found=identifyLocalFile(name,bytes,{exact:true,folder,verifiedId});
 if(found.kind!==place.accepts||found.name!==name)reject('stored',found.kind!==place.accepts?'kind':'name');
 if(found.converted)reject('stored','bytes');
 return found;
}
// A stored skin or song judged by its first bytes and its size alone, exactly as checkLocalFile judges the whole file:
// a stored skin is a 54-byte header and its pixels, a stored song a 44-byte header and its samples, and pixels and
// samples may be any bytes. A start that reads a file only when the game opens it checks each so (head: the file's
// first LOCAL_FILE_HEAD_BYTES bytes, or all of a shorter one).
export function checkLocalFileHead(folder,name,head,size){
 const place=localFileFolder(folder),kind=place?.accepts;if(!['skin','splash','music','texture'].includes(kind)||place.external)reject('folder',String(folder));
 if(!(head instanceof Uint8Array)||!Number.isSafeInteger(size)||size<1||size>LOCAL_FILE_LIMITS.fileBytes||head.length<Math.min(size,LOCAL_FILE_HEAD_BYTES))reject('stored','size');
 if(localFileName(name,kind)!==name)reject('stored','name');
 if(kind==='texture'){textureHeader(head,size);return;}
 if(kind==='splash'){checkLoadingScreenBmpHead(head,size);return;}
 const d=view(head),whole=n=>head.length>=n;
 if(kind==='skin'){if(!(whole(54)&&ascii(head,0,'BM')&&d.getUint32(14,true)===40&&d.getUint16(28,true)===24&&d.getInt32(18,true)===800&&Math.abs(d.getInt32(22,true))===600&&d.getUint32(10,true)===54&&d.getUint16(26,true)===1&&d.getUint32(30,true)===0&&size>=MOD_SKIN_BYTES&&size<=LOCAL_SKIN_MAX_BYTES))reject('stored','head');return;}
 checkLocalWaveHead(head,size);
}
// A stored file's bytes checked as checkLocalFile checks them, but a skin or a song by its header and size (the same
// verdict, without rewriting the file into a copy); one that fails is checked whole, so that its refusal names why.
export function checkStoredLocalFile(folder,name,bytes,verifiedId=null){
 const place=localFileFolder(folder);
 if((place?.accepts==='skin'||place?.accepts==='splash'||place?.accepts==='music')&&!place.external&&bytes instanceof Uint8Array)try{checkLocalFileHead(folder,name,bytes.subarray(0,LOCAL_FILE_HEAD_BYTES),bytes.length);return;}catch{}
 return checkLocalFile(folder,name,bytes,verifiedId);
}
