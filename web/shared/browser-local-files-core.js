// Local Files (port addition), the part no game owns: what both games' Local Files say of a file a player adds,
// whatever its kind. A game has its own table of folders and kinds over this (Petz 5: petz/browser-local-files-types.js;
// Oddballz: oddballz/local-files-types.js) and keeps its files in the shared store (browser-local-files-store-core.js).
// Nothing here runs a file: each check reads headers and sizes within the file's own length.
// - LocalFileError: a refusal with a stable code; a game's window has a sentence for each (localFiles.refused.<code>).
// - The bounds of one file, of a store and of a song (LOCAL_FILE_LIMITS, localFileLimits for a deployment's own).
// - The name a file keeps (localFileNameWith: the kind's ending is the game's).
// - A player's song: cleanLocalWave copies the samples of a RIFF/WAVE file of plain PCM into a new file with a 44-byte
//   header (fmt, then data, nothing else), so no game ever reads the player's own chunk sizes; checkLocalWaveHead judges
//   such a stored file by its first bytes and its size.
// - The list of content a player switched off (localFilesOffOf, localFileOffKey).
const MiB=1024*1024;
export const LOCAL_FILE_LIMITS=Object.freeze({fileBytes:32*MiB,totalBytes:1024*MiB,files:1000,nameLength:100,musicSeconds:600,musicDecodedBytes:64*MiB});
// The total and the number of files are the deployment's (PETZ_LOCAL_FILES_MAX_MB, 16 to 4,096 MiB, and
// PETZ_LOCAL_FILES_MAX_FILES, 16 to 10,000: the page's configuration has them as localFilesMaxMb and localFilesMaxFiles),
// otherwise those above: the bounds with them, for the store, the window and Restore.
const within=(n,most)=>Number.isInteger(n)&&n>=16&&n<=most;
const desktopFileLimits=Object.freeze({...LOCAL_FILE_LIMITS,totalBytes:Infinity,files:Infinity});
export const localFileLimits=configuration=>{
 if(configuration?.desktopStorage===true||globalThis.__REFRAMED_DESKTOP__===true)return desktopFileLimits;
 const mb=configuration?.localFilesMaxMb,files=configuration?.localFilesMaxFiles;return Object.freeze({...LOCAL_FILE_LIMITS,...(within(mb,4096)?{totalBytes:mb*MiB}:{}),...(within(files,10000)?{files}:{})});};
// Stable codes: the window has a sentence for each (localFiles.refused.<code>); detail fills its {detail}.
export class LocalFileError extends Error{constructor(code,detail=''){super('Local file: '+code+(detail?' ('+detail+')':''));this.name='LocalFileError';this.code=code;this.detail=String(detail);}}
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength),ascii=(b,at,text)=>b.length>=at+text.length&&[...text].every((c,i)=>b[at+i]===c.charCodeAt(0));
// What any file given to a game must be before its kind is looked at: bytes, some, and no more than one file may have.
export function checkLocalFileBytes(bytes){
 if(!(bytes instanceof Uint8Array))reject('unreadable');
 if(bytes.length>LOCAL_FILE_LIMITS.fileBytes)reject('too-large',String(LOCAL_FILE_LIMITS.fileBytes/MiB));
 if(!bytes.length)reject('empty');
}
// Content the player switched off: a list of "folder\name" in lower case. localFilesOffOf() reads a stored or passed
// list: only plain names of folders that can be switched (switchable(folder id)) survive, at most 2,048.
export const localFileOffKey=(folder,name)=>folder+'\\'+String(name).toLowerCase();
export function localFilesOffOf(value,switchable){
 const out=new Set();if(!Array.isArray(value))return out;
 for(const item of value.slice(0,2048)){if(typeof item!=='string'||item.length>200)continue;const cut=item.indexOf('\\'),folder=item.slice(0,cut),name=item.slice(cut+1);if(cut<1||!switchable(folder)||!name||name!==name.toLowerCase()||/[\\\/:*?"<>|\x00-\x1f]/.test(name))continue;out.add(folder+'\\'+name);}
 return out;
}
// The name a file keeps in its folder: the given name without any path, with its kind's ending. It must be a name
// an ANSI path can hold unchanged (printable ASCII and Latin-1), short enough for a 256-byte row, and not one the game
// keeps for itself (reserved: a pattern its base must not match).
export function localFileNameWith(name,ending,{reserved=null}={}){
 if(!ending||typeof name!=='string')reject('name','');
 const last=name.slice(Math.max(name.lastIndexOf('/'),name.lastIndexOf('\\'))+1);
 const dot=last.lastIndexOf('.');
 const base=last.toLowerCase().endsWith(ending.toLowerCase())?last.slice(0,last.length-ending.length):dot>=0?last.slice(0,dot):last;
 if(!base||base.length>LOCAL_FILE_LIMITS.nameLength)reject('name',base?'length':'empty');
 if(base.trim()!==base||base.endsWith('.')||/[\\/:*?"<>|]/.test(base)||[...base].some(c=>{const n=c.charCodeAt(0);return c.length!==1||n<0x20||n>0x7e&&n<0xa0||n>0xff;}))reject('name','characters');
 if(reserved?.test(base))reject('name','reserved');
 return base+ending;
}
const FORMATS=Object.freeze({2:'ADPCM',3:'float',6:'A-law',7:'mu-law',17:'IMA ADPCM',49:'GSM',80:'MPEG',85:'MP3'});
// A RIFF/WAVE file; a file that is compressed music by its first bytes or its name's ending ('MP3', 'Ogg'), else null.
export const localWaveFile=bytes=>ascii(bytes,0,'RIFF')&&ascii(bytes,8,'WAVE');
export const localCompressedMusic=(bytes,ending)=>ascii(bytes,0,'ID3')||ending==='.mp3'||ending==='.ogg'||ascii(bytes,0,'OggS')?(ending==='.ogg'||ascii(bytes,0,'OggS')?'Ogg':'MP3'):null;
// A song as a game keeps it: 8-bit or 16-bit plain PCM, one or two channels, 8,000 to 48,000 samples a second, at most
// ten minutes and 64 MiB once unpacked for a mixer, in a new file with the 44-byte header.
// The walk is bounded by the file's length and a chunk count; a RIFF size is never trusted. A data chunk that claims
// more than the file holds gives what the file holds; a last incomplete sample frame is dropped.
export function cleanLocalWave(bytes,decode=null){
 const d=view(bytes);let at=12,format=null,data=null,chunks=0;
 while(at+8<=bytes.length){
  if(++chunks>64)reject('wave-damaged','chunks');
  const tag=d.getUint32(at,true),size=d.getUint32(at+4,true),start=at+8;
  if(tag===0x20746d66){
   if(format||size<16||start+size>bytes.length)reject('wave-damaged','format');
   format={start,size,tag:d.getUint16(start,true),channels:d.getUint16(start+2,true),rate:d.getUint32(start+4,true),bits:d.getUint16(start+14,true)};
   // WAVE_FORMAT_EXTENSIBLE carrying plain PCM: the sub-format's first word is the real tag.
   if(format.tag===0xfffe&&size>=40)format.tag=d.getUint16(start+24,true);
  }else if(tag===0x61746164){if(data)reject('wave-damaged','data');data={start,length:Math.min(size,bytes.length-start)};}
  at=start+size+(size&1);
 }
 if(!format||!data)reject('wave-damaged',format?'data':'format');
 if(decode&&(format.tag===2||format.tag===17)){
  bytes=decode(bytes.subarray(format.start,format.start+format.size),bytes.subarray(data.start,data.start+data.length));
  data={start:0,length:bytes.length};
  format.tag=1;format.bits=16;
 }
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
// A stored song judged by its first bytes and its size alone, exactly as cleanLocalWave judges the whole file it
// wrote: a 44-byte header and its samples, and samples may be any bytes (head: the file's first LOCAL_FILE_HEAD_BYTES
// bytes, or all of a shorter one).
export const LOCAL_FILE_HEAD_BYTES=64;
export function checkLocalWaveHead(head,size){
 if(head.length<44)reject('stored','head');
 const d=view(head),channels=d.getUint16(22,true),rate=d.getUint32(24,true),bits=d.getUint16(34,true),align=channels*bits/8,length=size-44;
 if(!(ascii(head,0,'RIFF')&&d.getUint32(4,true)===size-8&&ascii(head,8,'WAVE')&&ascii(head,12,'fmt ')&&d.getUint32(16,true)===16&&d.getUint16(20,true)===1&&(channels===1||channels===2)&&(bits===8||bits===16)&&rate>=8000&&rate<=48000&&d.getUint32(28,true)===rate*align&&d.getUint16(32,true)===align&&ascii(head,36,'data')&&d.getUint32(40,true)===length&&length>0&&length%align===0))reject('stored','head');
 const frames=length/align;if(frames>rate*LOCAL_FILE_LIMITS.musicSeconds||frames*channels*4>LOCAL_FILE_LIMITS.musicDecodedBytes)reject('stored','head');
}
