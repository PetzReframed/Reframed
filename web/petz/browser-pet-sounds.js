import {LOCAL_FILE_LIMITS,LocalFileError,checkLocalWaveHead,cleanLocalWave,localFileNameWith,localWaveFile} from '../shared/browser-local-files-core.js';
import {createBrowserAcmPlatform} from './browser-acm-platform.js';
import {browserHexActorKey,browserHexPetState} from './browser-hex-pets.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeCorrectedSoundName} from './native-sound-names.js';
import {nativePigBunnySoundRow} from './native-pig-bunny-sounds.js';
import {
 compileReframedVoiceToPzsound,
 compileVoiceClipsToRetailEntries,
 compileVoiceClipsToRetailZip,
 isReframedVoiceBytes,
 readReframedVoiceFolder,
 serializeReframedVoice,
} from './reframed-voice-format.js';
export {
 compileReframedVoiceToPzsound,
 compileVoiceClipsToRetailEntries,
 compileVoiceClipsToRetailZip,
 isReframedVoiceBytes,
 serializeReframedVoice,
} from './reframed-voice-format.js';

// The mixer retains up to 80 decoded buffers. Bound each recording as well as the
// collection already in memory when the game's synchronous sound requests begin.
export const BROWSER_PET_SOUND_LIMITS=Object.freeze({clipBytes:16*1024*1024,packBytes:LOCAL_FILE_LIMITS.fileBytes,totalBytes:128*1024*1024,clips:1024,files:128});
const limits=BROWSER_PET_SOUND_LIMITS;
function clipName(name,seen){
 const file=localFileNameWith(name,'.wav');
 if(file.toLowerCase()!==name.toLowerCase())throw new LocalFileError('name');
 if(seen.has(file.toLowerCase()))throw new LocalFileError('exists',file);
 seen.add(file.toLowerCase());
 return file;
}
// Breed recordings can use either of the two original mono ADPCM formats.
// Feed them through the same converter as WaveFile, keeping the pack PCM-only.
function decodeRecording(format,data){
 const acm=createBrowserAcmPlatform({bytes:value=>value}).hostServices;
 const pcm=new Uint8Array(20),view=new DataView(pcm.buffer),handle={},size={};
 view.setUint16(0,1,true);view.setUint16(2,1,true);view.setUint32(4,22050,true);view.setUint16(14,16,true);
 try{
  acm.acmStreamOpen(handle,0,format,pcm,0,0,0,0);
  const stream=handle.field0;
  if(acm.acmStreamSize(stream,data.length,size,0))throw new LocalFileError('wave-damaged');
  if(size.field0+44>limits.clipBytes)throw new LocalFileError('sound-size');
  const output=new Uint8Array(size.field0);
  const header={field0:84,fieldc:data,field10:data.length,field1c:output,field20:output.length};
  acm.acmStreamPrepareHeader(stream,header,0);
  acm.acmStreamConvert(stream,header,0);
  acm.acmStreamUnprepareHeader(stream,header,0);acm.acmStreamClose(stream,0);
  return output.subarray(0,header.field24);
 }catch(error){
  if(error instanceof LocalFileError)throw error;
  throw new LocalFileError('wave-damaged');
 }
}
// PZS1, a little-endian clip count, then the length of each Latin-1 filename
// (one byte), its PCM file size (four bytes), the filename and the cleaned WAV.
// PZS2 adds a length-prefixed list before the clips. Its first two lines
// identify the set and list file, followed by the native action list.
const magic=0x31535a50,listed=0x32535a50,listLimit=512*1024,prefixLimit=80+1+87+1;
// Hexed pets can name the same voice under Resource\Dogz or ptzfiles\dog
// (and similarly for cats). Keep the species in the key, even for equal set names.
function soundPath(value){
 return value.replaceAll('/','\\').replace(/^\\?/,'\\').toLowerCase()
  .replace(/^\\resource\\(cat|dog)z(?=\\|$)/,'\\ptzfiles\\$1');
}
function soundList(data){
 const first=data.indexOf(10),second=data.indexOf(10,first+1);
 const part=value=>/^[\x20-\x7e]+$/.test(value)&&!/[\\/:*?"<>|]|[. ]$/.test(value);
 if(first<1||second<=first+1||second>=prefixLimit)throw new LocalFileError('sound-list-name');
 const decoder=new TextDecoder();
 const folder=decoder.decode(data.subarray(0,first)),name=decoder.decode(data.subarray(first+1,second));
 if(folder.length>80||!part(folder)||name.length>87||!part(name)||!/snd\.txt$/i.test(name))throw new LocalFileError('sound-list-name');
 // Only canonicalize the playback copy. The preview and backup keep the source.
 const body=data.subarray(second+1);
 if(body.length>listLimit)throw new LocalFileError('sound-list-size');
 const [header,...rows]=decoder.decode(body).replace(/\r\n?/g,'\n').trimEnd().replace(/\0$/,'').trimEnd().split('\n',limits.clips+2);
 const source=header.trim().match(/^Sounds root path\s*=\s*(.+)$/i)?.[1];
 const match=source&&soundPath(source).match(/^\\(ptzfiles\\(?:cat|dog))(?:\\([^\\]+))?\\?$/);
 if(!match||(match[2]&&!part(match[2])))throw new LocalFileError('sound-list-root');
 const root=match[1];
 if(!rows.length||rows.length>limits.clips)throw new LocalFileError('sound-list-count');
 for(let i=0;i<rows.length;i++){
  const row=rows[i].trim().replaceAll('/','\\').replace(/^\.\\/,'');
  if(row.length>180||!/\.wav$/i.test(row)||!row.split('\\').every(part))throw new LocalFileError('sound-list',i+2);
  rows[i]=row;
 }
 return {name,body,rows,path:soundPath(root+'\\'+folder+'\\'+name),bytes:new TextEncoder().encode('Sounds root path='+root+'\n'+rows.join('\n')+'\n\0')};
}
export async function prepareBrowserPetSoundFolder(name,files){
 if(!name||/[\\/]/.test(name))throw new LocalFileError('name');
 name=localFileNameWith(name.replace(/\.pzsound$/i,'')+'.pzsound','.pzsound',{reserved:/^mod_/i});
 const seen=new Set(),clips=[];
 const folder=name.slice(0,-8);
 let size=8,list;
 for(const file of files){
  try{
   if(/snd\.txt$/i.test(file.name)){
    if(list)throw new LocalFileError('sound-list-duplicate');
    if(file.size>listLimit)throw new LocalFileError('sound-list-size');
    const prefix=new TextEncoder().encode(folder+'\n'+file.name+'\n');
    const body=new Uint8Array(await file.arrayBuffer());
    if(body.length>listLimit)throw new LocalFileError('sound-list-size');
    list=new Uint8Array(prefix.length+body.length);list.set(prefix);list.set(body,prefix.length);
    soundList(list);
    size+=4+list.length;
    if(size>limits.packBytes)throw new LocalFileError('too-large',String(limits.packBytes/1048576));
    continue;
   }
   if(clips.length>=limits.clips)throw new LocalFileError('folder-count',limits.clips);
   const name=clipName(file.name,seen);
   if(file.size>limits.clipBytes)throw new LocalFileError('sound-size',name);
   const input=new Uint8Array(await file.arrayBuffer());
   if(input.length>limits.clipBytes)throw new LocalFileError('sound-size',name);
   if(!localWaveFile(input))throw new LocalFileError('wave-damaged',name);
   const {bytes}=cleanLocalWave(input,decodeRecording);
   if(bytes.length>limits.clipBytes)throw new LocalFileError('sound-size',name);
   size+=5+name.length+bytes.length;
   if(size>limits.packBytes)throw new LocalFileError('too-large',String(limits.packBytes/1048576));
   clips.push({name,bytes});
  }catch(error){
   if(!(error instanceof LocalFileError))error=new LocalFileError('unreadable');
   error.member=file.name;
   throw error;
  }
 }
 if(!clips.length)throw new LocalFileError('empty');
 const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
 view.setUint32(0,list?listed:magic,true);view.setUint32(4,clips.length,true);
 let at=8;
 if(list){view.setUint32(at,list.length,true);bytes.set(list,at+4);at+=4+list.length;}
 for(const clip of clips){
  bytes[at++]=clip.name.length;view.setUint32(at,clip.bytes.length,true);at+=4;
  for(const c of clip.name)bytes[at++]=c.charCodeAt(0);
  bytes.set(clip.bytes,at);at+=clip.bytes.length;
 }
 return {folder:'sounds',kind:'sound',name,bytes,info:{clips:clips.length},converted:false};
}
export function readBrowserPetSoundFolder(bytes){
 if(isReframedVoiceBytes(bytes))return readReframedVoiceFolder(bytes,{decodeAdpcm:decodeRecording});
 const invalid=()=>{throw new LocalFileError('wave-damaged');};
 if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>limits.packBytes)invalid();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),count=view.getUint32(4,true);
 const version=view.getUint32(0,true);
 if((version!==magic&&version!==listed)||!count||count>limits.clips)invalid();
 const clips=[],seen=new Set();
 let at=8;
 if(version===listed){
  if(bytes.length<12)invalid();
  const size=view.getUint32(at,true);at+=4;
  if(size>listLimit+prefixLimit||at+size>bytes.length)invalid();
  clips.list=soundList(bytes.subarray(at,at+size));at+=size;
 }
 for(let i=0;i<count;i++){
  if(at+5>bytes.length)invalid();
  const length=bytes[at++],size=view.getUint32(at,true);at+=4;
  if(size>limits.clipBytes||at+length+size>bytes.length)invalid();
  const name=clipName(String.fromCharCode(...bytes.subarray(at,at+length)),seen);at+=length;
  const data=bytes.subarray(at,at+size);at+=size;
  checkLocalWaveHead(data,size);
  clips.push({name,bytes:data});
 }
 if(at!==bytes.length)invalid();
 return clips;
}

export function decompilePzsoundToReframed(pzsoundBytes,options={}){
 const clips=readBrowserPetSoundFolder(pzsoundBytes);
 return serializeReframedVoice({clips,list:clips.list,...options});
}

export const BROWSER_PET_SOUND_KEY='petz-port.pet-sounds';
const breedPath=/^(?:Catz\/[^\\/:*?"<>|\x00-\x1f]{1,100}\.cat|Dogz\/[^\\/:*?"<>|\x00-\x1f]{1,100}\.dog)$/i;
// The same action has different filenames across breeds. The line after the
// sound-list header is event zero. Keep a single description of shared clips.
export function browserOriginalPetSounds(resources){
 const shared=new Map(),all=new Map(),banks=new Map(),originals=[];
 for(const {container,clips} of resources){
  const names=new Map();
  for(const {name,size,read,sha256} of clips){
   const key=name.toLowerCase(),clip={info:{name,size},read,name:{value:'\\ptzfiles\\cat\\custom\\'+sha256+'.wav'}};
   names.set(key,clip);
   if(!all.has(key))all.set(key,clip);
  }
  shared.set(container,names);
 }
 for(const {container,list,listName} of resources){
  if(!breedPath.test(container))continue;
  const [species,breed]=container.split('/'),id='game:'+container;
  const own=shared.get(container),files=new Map(own),lines=list.split(/\r?\n/).slice(1);
  const events=lines.map((_,index)=>{
   const redirect=nativePigBunnySoundRow(breed,index);
   const path=redirect?.file?redirect.file+'.wav':lines[redirect?.row??index];
   if(!path)return null;
   const key=nativeCorrectedSoundName('\\'+path).split('\\').pop().toLowerCase();
   const clip=own.get(key)??shared.get(species+' 5 Snd.dll')?.get(key)??shared.get('Petz 5 Snd.dll')?.get(key)??all.get(key);
   if(clip)files.set(key,clip);
   return clip;
  });
  if(!files.size)continue;
  const file=listName&&list?{name:listName+'.txt',size:list.length}:null;
  banks.set(id,{listName,list,get:(_,row)=>events[row],preview(name){
   if(file&&name===file.name)return list.split('\0',1)[0];
   const clip=files.get(name.toLowerCase());
   if(!clip)throw new LocalFileError('missing',name);
   return cleanLocalWave(clip.read(),decodeRecording).bytes;
  }});
  originals.push({id,list:file,clips:[...files.values()].map(clip=>clip.info).sort((a,b)=>a.name.localeCompare(b.name,'en'))});
 }
 originals.sort((a,b)=>a.id.localeCompare(b.id,'en'));
 return {banks,originals};
}
export function checkBrowserPetSoundSettings(value){
 if(value?.version!==1)throw new LocalFileError('stored');
 function assignments(map,pattern){
  if(!map||typeof map!=='object'||Array.isArray(map))throw new LocalFileError('stored');
  const checked={};
  for(const [key,name] of Object.entries(map)){
   const builtin=typeof name==='string'&&name.startsWith('game:')&&breedPath.test(name.slice(5));
   if(!pattern.test(key)||!builtin&&localFileNameWith(name,'.pzsound',{reserved:/^mod_/i})!==name)throw new LocalFileError('name');
   checked[key]=name;
  }
  return checked;
 }
 return {pets:assignments(value.pets,/^(?!0{32}$)[a-f0-9]{32}$/),breeds:assignments(value.breeds,breedPath)};
}

// Import supplies cleanLocalWave's PCM bytes and their verified SHA-256. The cache
// compares filenames across all pets, so a replacement needs its own name even
// when two folders contain the same basename. Keep the Pets volume routing.
export function createBrowserPetSounds({folders=[],stock=[],pets={},breeds={}}={}){
 const banks=new Map(stock),lists=new Map();
 let total=0;
 for(const {id,clips} of folders){
  if(!id||banks.has(id))throw TypeError('Missing or duplicate pet sound folder.');
  const bank=new Map();
  for(const clip of clips){
   const {name,sha256}=clip;
   const lazy=Boolean(clip.packedBytes)&&typeof clip.read==='function'&&Number.isSafeInteger(clip.size);
   const clipSize=lazy?clip.size:clip.bytes?.length;
   if(!lazy&&!(clip.bytes instanceof Uint8Array))throw TypeError('Missing pet sound bytes.');
   total+=clipSize;
   if(clipSize>limits.clipBytes||total>limits.totalBytes||bank.size>=limits.clips)throw RangeError('Pet sound folder exceeds the clip or collection limit.');
   if(!lazy)checkLocalWaveHead(clip.bytes,clip.bytes.length);
   const key=localFileNameWith(name,'.wav').toLowerCase();
   if(key!==name.toLowerCase()||bank.has(key)||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw TypeError('Invalid or duplicate pet sound.');
   if(lazy){
    let cached=null;
    const read=()=>cached??=clip.read();
    bank.set(key,{read,get bytes(){return read();},name:{value:'\\ptzfiles\\cat\\custom\\'+sha256+'.wav'}});
   }else{
    bank.set(key,{bytes:clip.bytes.slice(),name:{value:'\\ptzfiles\\cat\\custom\\'+sha256+'.wav'}});
   }
  }
  if(clips.list){
   // Assigned pets can request the same action under a different breed's
   // filename. Resolve list rows once and leave missing clips to fallback.
   const events=clips.list.rows.map(path=>bank.get(path.slice(path.lastIndexOf('\\')+1).toLowerCase()));
   banks.set(id,{get:(file,row)=>row===undefined?bank.get(file):events[row]});
   lists.set(clips.list.path,{bank,events,bytes:clips.list.bytes});
  }else if(bank.size){
   banks.set(id,bank);
   // Older imports kept the WAVs but lost the action list. Without it
   // native startup disables the voice before it ever requests a clip.
   const code=id.toLowerCase().match(/^(\w\w)\.pzsound$/)?.[1];
   if(!code)continue;
   for(const {listName,list} of stock.values()){
    if(listName?.toLowerCase()!==code+'snd')continue;
    const root=list.match(/^Sounds root path=(ptzfiles\\(?:cat|dog))\r?\n/i)?.[1];
    if(!root)continue;
    const path=('\\'+root+'\\'+code+'\\'+listName+'.txt').toLowerCase();
    if(!lists.has(path))lists.set(path,{bank,bytes:new TextEncoder().encode(list.split('\0',1)[0].replace(/\r\n/g,'\n')+'\0')});
   }
  }
 }
 if(!banks.size)return undefined;
 const byBreed=new Map();
 function assign(value){
  pets=value.pets;
  byBreed.clear();
  for(const [path,id] of Object.entries(value.breeds))byBreed.set(path.toLowerCase(),banks.get(id));
 }
 assign({pets,breeds});
 function lookup(name){
  if(!lists.size||!name)return;
  if(name instanceof Uint8Array)name=String.fromCharCode(...name.subarray(0,260));
  return lists.get(soundPath(String(name).split('\0',1)[0]));
 }
 function resolve(actor,path,row){
  // Shared playback can come from a room object with no pet fields.
  const state=browserHexPetState(actor);
  if(!state)return null;
  const key=browserHexActorKey(actor),table=state.field0;
  const breed=isNativeBreedVtable(table)?table.module.container:null;
  const pack=lists.size?lookup(state.field4b64?.field1414?.field3240):null;
  if(!key&&!breed&&!pack)return null;
  const filename=path.split('\0',1)[0],file=filename.slice(filename.lastIndexOf('\\')+1).toLowerCase();
  return (key&&banks.get(pets[key])?.get(file,row))??byBreed.get(breed?.toLowerCase())?.get(file,row)??(file?pack?.bank.get(file):pack?.events?.[row])??null;
 }
 return {resolve,assign,list:lists.size?name=>lookup(name)?.bytes:undefined};
}
