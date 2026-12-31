// Modern human- and machine-editable custom pet voice format (reframed-voice-v1).
// Supports flat bounded ZIP packages (.voice.zip) containing voice.json + clips/*.flac (lossless PZSF) or clips/*.wav,
// and pure UTF-8 JSON (.voice.json) for action-list remaps or inline base64 clips.
// At runtime, PZSF clips expose their verified recipe size and SHA-256 immediately and decode to PCM WAV lazily on
// first playback, avoiding multi-megabyte PCM unpacking and hashing at game startup.
import {isZipBytes,readReframedZip,writeReframedZip} from '../shared/reframed-package-zip.js';
import {createBackupArchiveWriter} from '../shared/browser-file-backup.js';
import {
 packBrowserSound,
 readBrowserSoundFlacPackage,
 unpackBrowserSound,
} from '../shared/browser-sound-flac.js';
import {
 LocalFileError,
 checkLocalWaveHead,
 cleanLocalWave,
 localFileNameWith,
 localWaveFile,
} from '../shared/browser-local-files-core.js';

export const REFRAMED_VOICE_FORMAT='reframed-voice-v1';
export const REFRAMED_VOICE_MANIFEST='voice.json';

const encoder=new TextEncoder();
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
const PZS1_MAGIC=0x31535a50,PZS2_MAGIC=0x32535a50;
const CLIP_BYTES_LIMIT=16*1024*1024,PACK_BYTES_LIMIT=64*1024*1024,CLIPS_LIMIT=1024,LIST_LIMIT=512*1024;
const isPzsf=b=>b instanceof Uint8Array&&b.length>=12&&b[0]===0x50&&b[1]===0x5a&&b[2]===0x53&&b[3]===0x46;

function asciiAt(bytes,at,text){
 if(bytes.length<at+text.length)return false;
 for(let i=0;i<text.length;i++)if(bytes[at+i]!==text.charCodeAt(i))return false;
 return true;
}

export function isReframedVoiceJsonBytes(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<24||bytes.length>PACK_BYTES_LIMIT)return false;
 let at=bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf?3:0;
 while(at<bytes.length&&(bytes[at]===0x20||bytes[at]===0x09||bytes[at]===0x0a||bytes[at]===0x0d))at++;
 if(bytes[at]!==0x7b)return false;
 const limit=Math.min(bytes.length,at+256)-REFRAMED_VOICE_FORMAT.length;
 for(let i=at;i<=limit;i++)if(bytes[i]===0x72&&asciiAt(bytes,i,REFRAMED_VOICE_FORMAT))return true;
 return false;
}

export function isReframedVoiceZipBytes(bytes){
 if(!isZipBytes(bytes)||bytes.length<30+REFRAMED_VOICE_MANIFEST.length||bytes.length>PACK_BYTES_LIMIT)return false;
 const nameLen=bytes[26]|(bytes[27]<<8);
 return nameLen===REFRAMED_VOICE_MANIFEST.length&&asciiAt(bytes,30,REFRAMED_VOICE_MANIFEST);
}

export function isReframedVoiceBytes(bytes){
 return isReframedVoiceJsonBytes(bytes)||isReframedVoiceZipBytes(bytes);
}

function soundPath(value){
 return value.replaceAll('/','\\').replace(/^\\?/,'\\').toLowerCase()
  .replace(/^\\resource\\(cat|dog)z(?=\\|$)/,'\\ptzfiles\\$1');
}

const validPart=value=>typeof value==='string'&&/^[\x20-\x7e]+$/.test(value)&&!/[\\/:*?"<>|]|[. ]$/.test(value);

function buildVoiceList(doc,fallbackFolder='Custom'){
 if(doc.actions===undefined&&doc.list===undefined)return undefined;
 const rawActions=Array.isArray(doc.actions)?doc.actions:Array.isArray(doc.list?.actions)?doc.list.actions:null;
 if(!Array.isArray(rawActions))throw new LocalFileError('sound-list');
 if(!rawActions.length||rawActions.length>CLIPS_LIMIT)throw new LocalFileError('sound-list-count');
 const folder=String(doc.name??doc.list?.folder??fallbackFolder).trim();
 if(!folder||folder.length>80||!validPart(folder))throw new LocalFileError('sound-list-name');
 const defaultListName=folder+'snd.txt';
 const listName=String(doc.listName??doc.list?.name??defaultListName).trim();
 if(!listName||listName.length>87||!validPart(listName)||!/snd\.txt$/i.test(listName))throw new LocalFileError('sound-list-name');
 const species=doc.species==='dog'?'dog':doc.species==='cat'?'cat':null;
 const rawRoot=typeof doc.rootPath==='string'?doc.rootPath:typeof doc.list?.rootPath==='string'?doc.list.rootPath:(species?'ptzfiles\\'+species:null);
 if(!rawRoot)throw new LocalFileError('sound-list-root');
 const match=soundPath(rawRoot).match(/^\\(ptzfiles\\(?:cat|dog))(?:\\([^\\]+))?\\?$/);
 if(!match||(match[2]&&!validPart(match[2])))throw new LocalFileError('sound-list-root');
 const root=match[1];
 const rows=[];
 for(let i=0;i<rawActions.length;i++){
  if(typeof rawActions[i]!=='string')throw new LocalFileError('sound-list',i+2);
  const row=rawActions[i].trim().replaceAll('/','\\').replace(/^\.\\/,'');
  if(row.length>180||!/\.wav$/i.test(row)||!row.split('\\').every(validPart))throw new LocalFileError('sound-list',i+2);
  rows.push(row);
 }
 const sourceHeader=typeof doc.sourceHeader==='string'?doc.sourceHeader:'Sounds root path='+rawRoot;
 const bodyText=[sourceHeader,...rows,''].join('\r\n');
 const body=encoder.encode(bodyText);
 if(body.length>LIST_LIMIT)throw new LocalFileError('sound-list-size');
 return {
  folder,
  name:listName,
  body,
  rows,
  path:soundPath(root+'\\'+folder+'\\'+listName),
  bytes:encoder.encode('Sounds root path='+root+'\n'+rows.join('\n')+'\n\0'),
 };
}

function decodeBase64(value){
 if(typeof value!=='string'||!value.length||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value)){
  throw new LocalFileError('wave-damaged');
 }
 const raw=atob(value),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out;
}

function encodeBase64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

function makeClipRecord(wavName,rawBytes,declaredMeta,decodeAdpcm=null){
 const checkedName=localFileNameWith(wavName,'.wav');
 if(checkedName.toLowerCase()!==wavName.toLowerCase())throw new LocalFileError('name');
 if(isPzsf(rawBytes)){
  let pkg;
  try{pkg=readBrowserSoundFlacPackage(rawBytes);}
  catch{throw new LocalFileError('wave-damaged',wavName);}
  const {recipe}=pkg;
  if(!recipe||!Number.isSafeInteger(recipe.size)||recipe.size<44||recipe.size>CLIP_BYTES_LIMIT||
     typeof recipe.sha256!=='string'||!/^[0-9a-f]{64}$/.test(recipe.sha256)){
   throw new LocalFileError('wave-damaged',wavName);
  }
  let cached=null;
  const read=()=>{
   if(!cached){
    let unpacked;
    try{unpacked=unpackBrowserSound(rawBytes);}
    catch{throw new LocalFileError('wave-damaged',wavName);}
    checkLocalWaveHead(unpacked,unpacked.length);
    cached=unpacked;
   }
   return cached;
  };
  return {
   name:checkedName,
   size:recipe.size,
   sha256:recipe.sha256,
   packedBytes:rawBytes,
   read,
   get bytes(){return read();},
  };
 }
 if(!(rawBytes instanceof Uint8Array)||rawBytes.length>CLIP_BYTES_LIMIT)throw new LocalFileError('sound-size',wavName);
 let wavBytes=rawBytes;
 try{
  checkLocalWaveHead(wavBytes,wavBytes.length);
 }catch{
  if(!localWaveFile(wavBytes))throw new LocalFileError('wave-damaged',wavName);
  wavBytes=cleanLocalWave(wavBytes,decodeAdpcm).bytes;
  if(wavBytes.length>CLIP_BYTES_LIMIT)throw new LocalFileError('sound-size',wavName);
 }
 const trustedSha=typeof declaredMeta?.sha256==='string'&&/^[0-9a-f]{64}$/.test(declaredMeta.sha256)&&declaredMeta.size===wavBytes.length
  ?declaredMeta.sha256
  :undefined;
 return {
  name:checkedName,
  size:wavBytes.length,
  ...(trustedSha?{sha256:trustedSha}:{}),
  bytes:wavBytes,
  read:()=>wavBytes.slice(),
 };
}

function makeLazyZipFlacClip(wavName,zipEntry,declaredMeta){
 const checkedName=localFileNameWith(wavName,'.wav');
 if(checkedName.toLowerCase()!==wavName.toLowerCase())throw new LocalFileError('name');
 const hasMeta=declaredMeta&&typeof declaredMeta==='object'&&
  Number.isSafeInteger(declaredMeta.size)&&declaredMeta.size>=44&&declaredMeta.size<=CLIP_BYTES_LIMIT&&
  typeof declaredMeta.sha256==='string'&&/^[0-9a-f]{64}$/.test(declaredMeta.sha256);
 if(!hasMeta)return makeClipRecord(wavName,zipEntry.bytes(),declaredMeta,null);
 let cached=null,packed=null;
 const getPacked=()=>{
  if(!packed){
   const raw=zipEntry.bytes();
   if(!isPzsf(raw))throw new LocalFileError('wave-damaged',wavName);
   packed=raw;
  }
  return packed;
 };
 const read=()=>{
  if(!cached){
   let unpacked;
   try{unpacked=unpackBrowserSound(getPacked());}
   catch{throw new LocalFileError('wave-damaged',wavName);}
   if(unpacked.length!==declaredMeta.size)throw new LocalFileError('wave-damaged',wavName);
   checkLocalWaveHead(unpacked,unpacked.length);
   cached=unpacked;
  }
  return cached;
 };
 return {
  name:checkedName,
  size:declaredMeta.size,
  sha256:declaredMeta.sha256,
  get packedBytes(){return getPacked();},
  read,
  get bytes(){return read();},
 };
}

export function readReframedVoiceFolder(bytes,{decodeAdpcm=null}={}){
 let doc,rawClips=[];
 if(isReframedVoiceJsonBytes(bytes)){
  try{doc=JSON.parse(utf8Decoder.decode(bytes));}
  catch{throw new LocalFileError('wave-damaged');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==REFRAMED_VOICE_FORMAT)throw new LocalFileError('wave-damaged');
  const clipsObj=doc.clips??{};
  if(typeof clipsObj!=='object'||Array.isArray(clipsObj))throw new LocalFileError('wave-damaged');
  for(const [clipName,entry] of Object.entries(clipsObj)){
   const b64=typeof entry==='string'?entry:entry?.flacBase64??entry?.base64;
   rawClips.push({wavName:clipName,bytes:decodeBase64(b64),meta:typeof entry==='object'?entry:null});
  }
 }else if(isReframedVoiceZipBytes(bytes)){
  let entries;
  try{
   entries=readReframedZip(bytes,{
    maxArchiveBytes:PACK_BYTES_LIMIT,
    maxTotalBytes:128*1024*1024,
    maxEntryBytes:CLIP_BYTES_LIMIT,
    maxEntries:CLIPS_LIMIT+4,
   });
  }catch{throw new LocalFileError('wave-damaged');}
  const manifest=entries.get(REFRAMED_VOICE_MANIFEST);
  if(!manifest)throw new LocalFileError('wave-damaged');
  try{doc=JSON.parse(utf8Decoder.decode(manifest));}
  catch{throw new LocalFileError('wave-damaged');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==REFRAMED_VOICE_FORMAT)throw new LocalFileError('wave-damaged');
  const metaMap=doc.clips&&typeof doc.clips==='object'&&!Array.isArray(doc.clips)?doc.clips:{};
  for(const [path,zipEntry] of entries.entries){
   if(path===REFRAMED_VOICE_MANIFEST)continue;
   const match=/^clips\/([^/]+)\.(flac|pzsf|wav)$/i.exec(path);
   if(!match)throw new LocalFileError('name',path);
   const wavName=match[1]+'.wav',ext=match[2].toLowerCase();
   const meta=metaMap[wavName]??metaMap[wavName.toLowerCase()]??null;
   if(ext==='flac'||ext==='pzsf'){
    rawClips.push({wavName,zipEntry,meta});
   }else{
    rawClips.push({wavName,bytes:zipEntry.bytes(),meta});
   }
  }
 }else{
  throw new LocalFileError('wave-damaged');
 }
 if(!rawClips.length||rawClips.length>CLIPS_LIMIT)throw new LocalFileError(rawClips.length?'folder-count':'empty');
 const seen=new Set(),clips=[];
 let total=0;
 for(const item of rawClips){
  const key=item.wavName.toLowerCase();
  if(seen.has(key))throw new LocalFileError('exists',item.wavName);
  seen.add(key);
  const clip=item.zipEntry
   ?makeLazyZipFlacClip(item.wavName,item.zipEntry,item.meta)
   :makeClipRecord(item.wavName,item.bytes,item.meta,decodeAdpcm);
  total+=clip.size;
  if(total>128*1024*1024)throw new LocalFileError('too-large');
  clips.push(clip);
 }
 const list=buildVoiceList(doc);
 if(list)clips.list=list;
 return clips;
}

export function serializeReframedVoice({
 clips,
 list=clips?.list??null,
 name='Custom',
 zip=true,
 packFlac=true,
}){
 if(!Array.isArray(clips)||!clips.length||clips.length>CLIPS_LIMIT)throw new LocalFileError('empty');
 const doc={format:REFRAMED_VOICE_FORMAT};
 if(list){
  const species=list.path?.startsWith('\\ptzfiles\\dog\\')?'dog':'cat';
  const folder=list.folder??(list.path?.split('\\')[3]||name);
  doc.species=species;
  doc.name=folder;
  doc.listName=list.name;
  doc.rootPath='ptzfiles\\'+species;
  doc.actions=[...list.rows];
 }else if(name){
  doc.name=name;
 }
 if(zip){
  const clipsMeta={},zipEntries=[];
  for(const clip of clips){
   const wavBytes=clip.bytes;
   checkLocalWaveHead(wavBytes,wavBytes.length);
   const stem=clip.name.slice(0,-4);
   let packed=clip.packedBytes??null;
   if(!packed&&packFlac){
    try{packed=packBrowserSound(wavBytes);}catch{packed=null;}
   }
   if(packed&&isPzsf(packed)&&packed.length<wavBytes.length){
    const {recipe}=readBrowserSoundFlacPackage(packed);
    clipsMeta[clip.name]={file:`clips/${stem}.flac`,size:recipe.size,sha256:recipe.sha256};
    zipEntries.push({path:`clips/${stem}.flac`,bytes:packed});
   }else{
    clipsMeta[clip.name]={file:`clips/${clip.name}`,size:wavBytes.length,...(clip.sha256?{sha256:clip.sha256}:{})};
    zipEntries.push({path:`clips/${clip.name}`,bytes:wavBytes});
   }
  }
  doc.clips=clipsMeta;
  const manifestBytes=encoder.encode(JSON.stringify(doc,null,2)+'\n');
  return writeReframedZip([{path:REFRAMED_VOICE_MANIFEST,bytes:manifestBytes},...zipEntries]);
 }
 const inline={};
 for(const clip of clips){
  const wavBytes=clip.bytes;
  checkLocalWaveHead(wavBytes,wavBytes.length);
  let packed=clip.packedBytes??null;
  if(!packed&&packFlac){
   try{packed=packBrowserSound(wavBytes);}catch{packed=null;}
  }
  if(packed&&isPzsf(packed)&&packed.length<wavBytes.length){
   const {recipe}=readBrowserSoundFlacPackage(packed);
   inline[clip.name]={size:recipe.size,sha256:recipe.sha256,flacBase64:encodeBase64(packed)};
  }else{
   inline[clip.name]={size:wavBytes.length,...(clip.sha256?{sha256:clip.sha256}:{}),base64:encodeBase64(wavBytes)};
  }
 }
 doc.clips=inline;
 return encoder.encode(JSON.stringify(doc,null,2)+'\n');
}

export function compileReframedVoiceToPzsound(reframedBytes){
 const clips=readReframedVoiceFolder(reframedBytes);
 const list=clips.list;
 let listBlock=null,size=8;
 if(list){
  const folder=list.folder??(list.path.split('\\')[3]||'Custom');
  const prefix=encoder.encode(folder+'\n'+list.name+'\n');
  listBlock=new Uint8Array(prefix.length+list.body.length);
  listBlock.set(prefix);
  listBlock.set(list.body,prefix.length);
  size+=4+listBlock.length;
 }
 const resolvedClips=clips.map(clip=>({name:clip.name,bytes:clip.bytes}));
 for(const clip of resolvedClips)size+=5+clip.name.length+clip.bytes.length;
 if(size>PACK_BYTES_LIMIT)throw new LocalFileError('too-large');
 const out=new Uint8Array(size),view=new DataView(out.buffer);
 view.setUint32(0,listBlock?PZS2_MAGIC:PZS1_MAGIC,true);
 view.setUint32(4,resolvedClips.length,true);
 let at=8;
 if(listBlock){
  view.setUint32(at,listBlock.length,true);
  out.set(listBlock,at+4);
  at+=4+listBlock.length;
 }
 for(const clip of resolvedClips){
  out[at++]=clip.name.length;
  view.setUint32(at,clip.bytes.length,true);
  at+=4;
  for(let i=0;i<clip.name.length;i++)out[at++]=clip.name.charCodeAt(i);
  out.set(clip.bytes,at);
  at+=clip.bytes.length;
 }
 return out;
}

export function compileVoiceClipsToRetailEntries(clips,packFileName){
 const list=clips.list;
 if(!list)throw Error('A retail Petz 4/5 voice export requires a sound list.');
 const directory=String(packFileName).replace(/\.(?:pzsound|voice\.zip|voice\.json|zip|json)$/i,'');
 const root='Resource/'+(list.path.startsWith('\\ptzfiles\\dog\\')?'Dogz':'Catz')+'/'+directory;
 const names=new Map(clips.map(clip=>[clip.name.toLowerCase(),clip.name]));
 const rows=list.rows.map(row=>{
  const found=names.get(row.split('\\').pop().toLowerCase());
  if(!found)throw Error('Missing recording for '+row+'.');
  return found;
 });
 const body=['Sounds root path='+root.replaceAll('/','\\'),...rows,''].join('\r\n');
 return [
  ...clips.map(clip=>({name:root+'/'+clip.name,bytes:clip.bytes})),
  {name:root+'/'+list.name,bytes:encoder.encode(body)},
 ];
}

export function compileVoiceClipsToRetailZip(clips,packFileName){
 const entries=compileVoiceClipsToRetailEntries(clips,packFileName);
 const writer=createBackupArchiveWriter();
 for(const {name,bytes} of entries)writer.add(name,{bytes});
 const chunks=writer.finish();
 const total=chunks.reduce((sum,part)=>sum+part.byteLength,0);
 const out=new Uint8Array(total);
 let at=0;
 for(const part of chunks){out.set(part instanceof Uint8Array?part:new Uint8Array(part),at);at+=part.byteLength;}
 const stem=String(packFileName).replace(/\.(?:pzsound|voice\.zip|voice\.json|zip|json)$/i,'');
 return {name:stem+'.zip',bytes:out};
}
