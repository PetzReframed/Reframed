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
// - A palette is an uncompressed 8-bit Windows bitmap with 256 colours (native-pet-palettes.js readPetPaletteFile):
//   a breed that names it is drawn with its colours. It goes to C:\Petz\Resource\palettes. An 8-bit bitmap is
//   never a Case skin (those are 24-bit), so the two cannot be confused.
//   Breed and palette files are prepared: the breed loader takes them from the store as a game starts
//   (native-custom-breeds.js) and puts the breeds it accepts in their folders; the start-up mount leaves them alone.
//   Their two modules are fetched only when such a file is added, stored or checked (loadLocalBreedTools).
// - Toys, clothes, pig and bunny breeds and the game's own playscenes are listed but cannot be added: the port has
//   no loader for a module whose bytes are not one of the game's own (see LOCAL_FILE_FOLDERS). They are refused with
//   a reason, as is anything else. The room hosts are listed too, and no file is a host.
// A new kind needs a row in KINDS (its folder, ending and check) and a folder that accepts it; the store, the
// start-up mount, the window and the backup read this table.
import {MOD_SKIN_BYTES} from './browser-mod-content-types.js';
import {browserPngToBmp} from '../shared/browser-picture-png.js';
import {readEditorPlayscene,editorPlaysceneFileName,EditorPlaysceneError} from './browser-playscene-file.js';
import {PETZ_SPECIES} from './species.js';
const MiB=1024*1024;
export const LOCAL_FILE_LIMITS=Object.freeze({fileBytes:32*MiB,totalBytes:1024*MiB,files:1000,nameLength:100,musicSeconds:600,musicDecodedBytes:64*MiB});
// The total and the number of files are the deployment's (PETZ_LOCAL_FILES_MAX_MB, 16 to 4,096 MiB, and
// PETZ_LOCAL_FILES_MAX_FILES, 16 to 10,000: the page's configuration has them as localFilesMaxMb and localFilesMaxFiles),
// otherwise those above: the bounds with them, for the store, the window and Restore.
const within=(n,most)=>Number.isInteger(n)&&n>=16&&n<=most;
export const localFileLimits=configuration=>{const mb=configuration?.localFilesMaxMb,files=configuration?.localFilesMaxFiles;return Object.freeze({...LOCAL_FILE_LIMITS,...(within(mb,4096)?{totalBytes:mb*MiB}:{}),...(within(files,10000)?{files}:{})});};
// Stable codes: the window has a sentence for each (localFiles.refused.<code>); detail fills its {detail}.
export class LocalFileError extends Error{constructor(code,detail=''){super('Local file: '+code+(detail?' ('+detail+')':''));this.name='LocalFileError';this.code=code;this.detail=String(detail);}}
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
// The folders of the window, in its order. accepts: the kind a folder takes. live: a file can enter a running game
// (nothing but the Select Skinz picker reads the folder); otherwise the folder is read when the game starts.
// unsupported: why nothing can be added (localFiles.unsupported.<reason>). external: the files are not this store's.
// prepared: the store's files of the folder are handed to the breed loader at a start and never mounted from here.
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
 {id:'petz',path:'C:\\Petz\\Adopted Petz',accepts:'pet',external:true,pets:true},
 {id:'skinz',path:'C:\\Petz\\Skinz',backup:'Skinz',accepts:'skin',live:true},
 {id:'songz',path:'C:\\Petz\\Resource\\Songz',backup:'Resource\\Songz',accepts:'music',live:false,switch:true},
 // The species' folders (species.js): an engine's own takes breed files, one with a single breed of its own has its box.
 ...PETZ_SPECIES.map(s=>s.breed?{id:s.key,path:'C:\\Petz\\Resource\\'+s.folder,unsupported:'breed-'+s.animal,pigsBunnies:s.breed+s.extension}
  :{id:s.key,path:'C:\\Petz\\Resource\\'+s.folder,backup:'Resource\\'+s.folder,accepts:s.animal,live:false,prepared:true,offer:true}),
 {id:'palettes',path:'C:\\Petz\\Resource\\palettes',backup:'Resource\\palettes',accepts:'palette',live:false,prepared:true,switch:true},
 {id:'toyz',path:'C:\\Petz\\Resource\\Toyz',unsupported:'toy',offer:true},
 {id:'clothes',path:'C:\\Petz\\Resource\\Clothes',unsupported:'clothes',offer:true},
 {id:'area',path:'C:\\Petz\\Resource\\Area',accepts:'playscene',external:true,offer:true},
 {id:'hostz',path:'C:\\Petz\\Resource\\Area',unsupported:'host',offer:true,hosts:true},
].map(Object.freeze));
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
export const localFileOffKey=(folder,name)=>folder+'\\'+String(name).toLowerCase();
export function localFilesOff(value){
 const out=new Set();if(!Array.isArray(value))return out;
 for(const item of value.slice(0,2048)){if(typeof item!=='string'||item.length>200)continue;const cut=item.indexOf('\\'),folder=localFileFolder(item.slice(0,cut)),name=item.slice(cut+1);if(cut<1||(folder?.switch!==true&&folder?.offer!==true)||!name||name!==name.toLowerCase()||/[\\\/:*?"<>|\x00-\x1f]/.test(name))continue;out.add(folder.id+'\\'+name);}
 return out;
}
const KEPT=Object.freeze({songz:Object.freeze({'tyenchbx_jingle.wav':'toy-tune','tyenchbx_jingle2.wav':'toy-tune','tyhbox_tune.wav':'toy-tune'}),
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
const FORMATS=Object.freeze({2:'ADPCM',3:'float',6:'A-law',7:'mu-law',17:'IMA ADPCM',49:'GSM',80:'MPEG',85:'MP3'});
// The walk is bounded by the file's length and a chunk count; a RIFF size is never trusted. A data chunk that claims
// more than the file holds gives what the file holds; a last incomplete sample frame is dropped.
function wave(bytes){
 const d=view(bytes);let at=12,format=null,data=null,chunks=0;
 while(at+8<=bytes.length){
  if(++chunks>64)reject('wave-damaged','chunks');
  const tag=d.getUint32(at,true),size=d.getUint32(at+4,true),start=at+8;
  if(tag===0x20746d66){
   if(format||size<16||start+size>bytes.length)reject('wave-damaged','format');
   format={tag:d.getUint16(start,true),channels:d.getUint16(start+2,true),rate:d.getUint32(start+4,true),bits:d.getUint16(start+14,true)};
   // WAVE_FORMAT_EXTENSIBLE carrying plain PCM: the sub-format's first word is the real tag.
   if(format.tag===0xfffe&&size>=40)format.tag=d.getUint16(start+24,true);
  }else if(tag===0x61746164){if(data)reject('wave-damaged','data');data={start,length:Math.min(size,bytes.length-start)};}
  at=start+size+(size&1);
 }
 if(!format||!data)reject('wave-damaged',format?'data':'format');
 if(format.tag!==1)reject('wave-compressed',FORMATS[format.tag]??'format '+format.tag);
 if(format.channels!==1&&format.channels!==2)reject('wave-channels',String(format.channels));
 if(format.bits!==8&&format.bits!==16)reject('wave-bits',String(format.bits));
 if(format.rate<8000||format.rate>48000)reject('wave-rate',String(format.rate));
 const align=format.channels*format.bits/8,frames=Math.floor(data.length/align),length=frames*align;
 if(!frames)reject('wave-empty');
 if(frames>format.rate*LOCAL_FILE_LIMITS.musicSeconds)reject('wave-long',String(Math.ceil(frames/format.rate/60)));
 // The mixer plays a sound from 32-bit samples of every channel, held whole in memory (browser-audio-platform.js).
 if(frames*format.channels*4>LOCAL_FILE_LIMITS.musicDecodedBytes)reject('wave-large',String(Math.ceil(frames*format.channels*4/MiB)));
 const out=new Uint8Array(44+length),o=view(out);
 o.setUint32(0,0x46464952,true);o.setUint32(4,36+length,true);o.setUint32(8,0x45564157,true);o.setUint32(12,0x20746d66,true);o.setUint32(16,16,true);
 o.setUint16(20,1,true);o.setUint16(22,format.channels,true);o.setUint32(24,format.rate,true);o.setUint32(28,format.rate*align,true);o.setUint16(32,align,true);o.setUint16(34,format.bits,true);
 o.setUint32(36,0x61746164,true);o.setUint32(40,length,true);out.set(bytes.subarray(data.start,data.start+length),44);
 return{bytes:out,info:{channels:format.channels,rate:format.rate,bits:format.bits,seconds:frames/format.rate}};
}
// The whole file through the strict reader. The window has a sentence for the picture, icon and sound refusals; any
// other reason is a damaged file. detail keeps the reader's reason and part.
function playscene(bytes){
 let scene;try{scene=readEditorPlayscene(bytes);}catch(error){const reason=error instanceof EditorPlaysceneError?error.reason:'unreadable';reject(reason==='picture'||reason==='icon'?'playscene-picture':reason==='sound'||reason==='sound-missing'?'playscene-sound':'playscene-damaged',reason+(error?.detail?': '+error.detail:''));}
 return{bytes,info:{objects:scene.objects,pictures:scene.pictures,sounds:scene.sounds.length}};
}
export const LOCAL_FILE_KINDS=Object.freeze({
 skin:Object.freeze({folder:'skinz',extension:'.bmp'}),
 music:Object.freeze({folder:'songz',extension:'.wav'}),
 playscene:Object.freeze({folder:'area',extension:'.env'}),
 ...Object.fromEntries(PETZ_SPECIES.filter(s=>!s.breed).map(s=>[s.animal,Object.freeze({folder:s.key,extension:s.extension})])), //cat, dog
 palette:Object.freeze({folder:'palettes',extension:'.bmp'}),
});
// The breed loader's inspection and the palette reader, fetched when first needed and kept. A check that needs them
// before they are here is refused with breed-tools: every caller that may meet a breed or palette file awaits
// loadLocalBreedTools() first (the window before it identifies such a file, the store before it checks one).
let breedTools=null;
export async function loadLocalBreedTools(){
 if(breedTools===null){const [breed,palette]=await Promise.all([import('./custom-breed-file.js'),import('./native-pet-palettes.js')]);breedTools=Object.freeze({inspect:breed.inspectCustomBreedFile,clash:breed.customBreedClash,BreedError:breed.CustomBreedError,paletteName:palette.petPaletteName,readPalette:palette.readPetPaletteFile,PaletteError:palette.PetPaletteError});}
 return breedTools;
}
const paletteBitmap=bytes=>ascii(bytes,0,'BM')&&bytes.length>=30&&view(bytes).getUint32(14,true)===40&&view(bytes).getUint16(28,true)===8;
// Whether a file given to the window, or a stored file of this folder, is one the breed tools decide about.
export const localFileNeedsBreedTools=(name,bytes)=>bytes instanceof Uint8Array&&(paletteBitmap(bytes)||ascii(bytes,0,'MZ')&&/\.(cat|dog)$/i.test(String(name)));
export const localFolderNeedsBreedTools=folder=>localFileFolder(folder)?.prepared===true;
const tools=()=>breedTools??reject('breed-tools');
const passed=(error,owner)=>{if(error instanceof owner.BreedError||error instanceof owner.PaletteError)reject('breed:'+error.code,error.detail);throw error;};
// A breed module. exact: the name must already be the breed's own (a stored file, a rename); otherwise a file whose
// only fault is its name is taken under the breed's own name.
function breed(name,ending,bytes,exact){
 const owner=tools(),kind=ending==='.cat'?'cat':'dog';let fileName=localFileName(name,kind),description,renamed=false;
 try{description=owner.inspect(fileName,bytes);}
 catch(error){
  if(exact||!(error instanceof owner.BreedError)||error.code!=='name-mismatch')passed(error,owner);
  try{fileName=localFileName(error.detail+ending,kind);description=owner.inspect(fileName,bytes);renamed=true;}catch(again){passed(again,owner);}
 }
 return{kind,name:fileName,bytes,info:description,renamed};
}
function palette(name,bytes){
 const owner=tools(),fileName=localFileName(name,'palette');
 try{const paletteName=owner.paletteName(fileName);owner.readPalette(bytes);return{kind:'palette',name:fileName,bytes,info:{palette:paletteName}};}catch(error){passed(error,owner);}
}
// The name a file keeps in its folder: the given name without any path, with its kind's ending. It must be a name
// the game's ANSI paths can hold unchanged (printable ASCII and Latin-1), short enough for the Music Box's 256-byte
// rows, and not one the Mods runtime uses (mod_<digest>).
export function localFileName(name,kind){
 const ending=LOCAL_FILE_KINDS[kind]?.extension;if(!ending||typeof name!=='string')reject('name','');
 const last=name.slice(Math.max(name.lastIndexOf('/'),name.lastIndexOf('\\'))+1),dot=last.lastIndexOf('.'),base=dot>=0?last.slice(0,dot):last;
 if(!base||base.length>LOCAL_FILE_LIMITS.nameLength)reject('name',base?'length':'empty');
 if(base.trim()!==base||base.endsWith('.')||/[\\/:*?"<>|]/.test(base)||[...base].some(c=>{const n=c.charCodeAt(0);return c.length!==1||n<0x20||n>0x7e&&n<0xa0||n>0xff;}))reject('name','characters');
 if(/^mod_/i.test(base))reject('name','reserved');
 // A playscene's file name is its name in the game, with rules of its own (browser-playscene-file.js).
 if(kind==='playscene')try{editorPlaysceneFileName(base+ending);}catch(error){reject('name',error?.detail==='length'?'playscene-length':'playscene');}
 return base+ending;
}
// A program module by its name's ending: its kind and the folder it belongs in (the refusal names both).
const MODULES=Object.freeze({...Object.fromEntries(PETZ_SPECIES.filter(s=>s.breed).map(s=>[s.extension,['breed',s.key]])),'.toy':['toy','toyz'],'.clo':['clothes','clothes'],'.env':['playscene','area']});
// What the bytes are. Answers {kind, folder, name, bytes, info, converted}: bytes are what is stored (the file as
// given, or the BMP made from a PNG, or the rewritten WAVE file) and converted says whether they differ from it.
export function identifyLocalFile(name,bytes,{exact=false}={}){
 if(!(bytes instanceof Uint8Array))reject('unreadable');
 if(bytes.length>LOCAL_FILE_LIMITS.fileBytes)reject('too-large',String(LOCAL_FILE_LIMITS.fileBytes/MiB));
 if(!bytes.length)reject('empty');
 const ending=(String(name).match(/\.[^.\\/]+$/)?.[0]??'').toLowerCase(),d=view(bytes);
 let kind,result;
 if(paletteBitmap(bytes)){result=palette(name,bytes);kind=result.kind;}
 else if(ascii(bytes,0,'BM')){kind='skin';result=skin(bytes);}
 else if(ascii(bytes,0,'\x89PNG\r\n\x1a\n')){kind='skin';result=png(bytes);}
 else if(ascii(bytes,0,'RIFF')&&ascii(bytes,8,'WAVE')){kind='music';result=wave(bytes);}
 else if(ascii(bytes,0,'MZ')){if(ending==='.cat'||ending==='.dog'){result=breed(name,ending,bytes,exact);kind=result.kind;}else{if(MODULES[ending])reject(MODULES[ending][0]+'-unsupported',MODULES[ending][1]);reject('program');}}
 else if(d.byteLength>=8&&d.getUint32(0,true)===0x05000000&&ascii(bytes,8,EDITOR_PLAYSCENE)){kind='playscene';result=playscene(bytes);}
 else if(bytes.length>=0x330&&d.getUint32(0x318,true)===0x0acb0003)reject('pet');
 else if(ascii(bytes,0,'PK\x03\x04')||ascii(bytes,0,'PK\x05\x06'))reject(ending==='.petzmod'?'mod-pack':'archive');
 else if(ascii(bytes,0,'ID3')||ending==='.mp3'||ending==='.ogg'||ascii(bytes,0,'OggS'))reject('wave-compressed',ending==='.ogg'||ascii(bytes,0,'OggS')?'Ogg':'MP3');
 else reject('unknown');
 return{kind,folder:LOCAL_FILE_KINDS[kind].folder,name:result.name??localFileName(name,kind),bytes:result.bytes,info:result.info,converted:!same(result.bytes,bytes),...(result.renamed?{renamed:true}:{})};
}
// A stored file (the store, the start-up mount, a backup): the folder must take its kind and the bytes must already
// be exactly what identifyLocalFile stores under exactly that name. Anything else is refused, as is a folder whose
// files are kept elsewhere (external).
export function checkLocalFile(folder,name,bytes){
 const place=localFileFolder(folder);if(!place?.accepts||place.external)reject('folder',String(folder));
 const found=identifyLocalFile(name,bytes,{exact:true});
 if(found.kind!==place.accepts||found.name!==name)reject('stored',found.kind!==place.accepts?'kind':'name');
 if(found.converted)reject('stored','bytes');
 return found;
}
// A stored skin or song judged by its first bytes and its size alone, exactly as checkLocalFile judges the whole file:
// a stored skin is a 54-byte header and its pixels, a stored song a 44-byte header and its samples, and pixels and
// samples may be any bytes. A start that reads a file only when the game opens it checks each so (head: the file's
// first LOCAL_FILE_HEAD_BYTES bytes, or all of a shorter one).
export const LOCAL_FILE_HEAD_BYTES=64;
export function checkLocalFileHead(folder,name,head,size){
 const place=localFileFolder(folder),kind=place?.accepts;if((kind!=='skin'&&kind!=='music')||place.external)reject('folder',String(folder));
 if(!(head instanceof Uint8Array)||!Number.isSafeInteger(size)||size<1||size>LOCAL_FILE_LIMITS.fileBytes||head.length<Math.min(size,LOCAL_FILE_HEAD_BYTES))reject('stored','size');
 if(localFileName(name,kind)!==name)reject('stored','name');
 const d=view(head),whole=n=>head.length>=n;
 if(kind==='skin'){if(!(whole(54)&&ascii(head,0,'BM')&&d.getUint32(14,true)===40&&d.getUint16(28,true)===24&&d.getInt32(18,true)===800&&Math.abs(d.getInt32(22,true))===600&&d.getUint32(10,true)===54&&d.getUint16(26,true)===1&&d.getUint32(30,true)===0&&size>=MOD_SKIN_BYTES&&size<=LOCAL_SKIN_MAX_BYTES))reject('stored','head');return;}
 if(!whole(44))reject('stored','head');
 const channels=d.getUint16(22,true),rate=d.getUint32(24,true),bits=d.getUint16(34,true),align=channels*bits/8,length=size-44;
 if(!(ascii(head,0,'RIFF')&&d.getUint32(4,true)===size-8&&ascii(head,8,'WAVE')&&ascii(head,12,'fmt ')&&d.getUint32(16,true)===16&&d.getUint16(20,true)===1&&(channels===1||channels===2)&&(bits===8||bits===16)&&rate>=8000&&rate<=48000&&d.getUint32(28,true)===rate*align&&d.getUint16(32,true)===align&&ascii(head,36,'data')&&d.getUint32(40,true)===length&&length>0&&length%align===0))reject('stored','head');
 const frames=length/align;if(frames>rate*LOCAL_FILE_LIMITS.musicSeconds||frames*channels*4>LOCAL_FILE_LIMITS.musicDecodedBytes)reject('stored','head');
}
// A stored file's bytes checked as checkLocalFile checks them, but a skin or a song by its header and size (the same
// verdict, without rewriting the file into a copy); one that fails is checked whole, so that its refusal names why.
export function checkStoredLocalFile(folder,name,bytes){
 const place=localFileFolder(folder);
 if((place?.accepts==='skin'||place?.accepts==='music')&&!place.external&&bytes instanceof Uint8Array)try{checkLocalFileHead(folder,name,bytes.subarray(0,LOCAL_FILE_HEAD_BYTES),bytes.length);return;}catch{}
 return checkLocalFile(folder,name,bytes);
}
