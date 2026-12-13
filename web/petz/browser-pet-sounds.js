import {LocalFileError,checkLocalWaveHead,cleanLocalWave,localFileNameWith,localWaveFile} from '../shared/browser-local-files-core.js';
import {browserHexActorKey} from './browser-hex-pets.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';

// The mixer retains up to 80 decoded buffers. Bound each recording as well as the
// collection already in memory when the game's synchronous sound requests begin.
export const BROWSER_PET_SOUND_LIMITS=Object.freeze({clipBytes:256*1024,totalBytes:16*1024*1024,clips:1024,files:16});
const limits=BROWSER_PET_SOUND_LIMITS;
function clipName(name,seen){
 const file=localFileNameWith(name,'.wav');
 if(file.toLowerCase()!==name.toLowerCase())throw new LocalFileError('name');
 if(seen.has(file.toLowerCase()))throw new LocalFileError('exists',file);
 seen.add(file.toLowerCase());
 return file;
}
// PZS1, a little-endian clip count, then the length of each Latin-1 filename
// (one byte), its PCM file size (four bytes), the filename and the cleaned WAV.
const magic=0x31535a50;
export async function prepareBrowserPetSoundFolder(name,files){
 if(!name||/[\\/]/.test(name))throw new LocalFileError('name');
 name=localFileNameWith(name.replace(/\.pzsound$/i,'')+'.pzsound','.pzsound',{reserved:/^mod_/i});
 const seen=new Set(),clips=[];
 let size=8;
 for(const file of files){
  if(clips.length>=limits.clips)throw new LocalFileError('folder-count',limits.clips);
  const name=clipName(file.name,seen);
  if(file.size>limits.clipBytes)throw new LocalFileError('sound-size',name);
  const input=new Uint8Array(await file.arrayBuffer());
  if(input.length>limits.clipBytes)throw new LocalFileError('sound-size',name);
  if(!localWaveFile(input))throw new LocalFileError('wave-damaged',name);
  const {bytes}=cleanLocalWave(input);
  size+=5+name.length+bytes.length;
  if(size>limits.totalBytes)throw new LocalFileError('folder-quota',limits.totalBytes/1048576);
  clips.push({name,bytes});
 }
 if(!clips.length)throw new LocalFileError('empty');
 const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
 view.setUint32(0,magic,true);view.setUint32(4,clips.length,true);
 let at=8;
 for(const clip of clips){
  bytes[at++]=clip.name.length;view.setUint32(at,clip.bytes.length,true);at+=4;
  for(const c of clip.name)bytes[at++]=c.charCodeAt(0);
  bytes.set(clip.bytes,at);at+=clip.bytes.length;
 }
 return {folder:'sounds',kind:'sound',name,bytes,info:{clips:clips.length},converted:false};
}
export function readBrowserPetSoundFolder(bytes){
 const invalid=()=>{throw new LocalFileError('wave-damaged');};
 if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>limits.totalBytes)invalid();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),count=view.getUint32(4,true);
 if(view.getUint32(0,true)!==magic||!count||count>limits.clips)invalid();
 const clips=[],seen=new Set();
 let at=8;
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

export const BROWSER_PET_SOUND_KEY='petz-port.pet-sounds';
export function checkBrowserPetSoundSettings(value){
 if(value?.version!==1)throw new LocalFileError('stored');
 function assignments(map,pattern){
  if(!map||typeof map!=='object'||Array.isArray(map))throw new LocalFileError('stored');
  const checked={};
  for(const [key,name] of Object.entries(map)){
   if(!pattern.test(key)||localFileNameWith(name,'.pzsound',{reserved:/^mod_/i})!==name)throw new LocalFileError('name');
   checked[key]=name;
  }
  return checked;
 }
 return {pets:assignments(value.pets,/^(?!0{32}$)[a-f0-9]{32}$/),breeds:assignments(value.breeds,/^(?:Catz\/[^\\/:*?"<>|\x00-\x1f]{1,100}\.cat|Dogz\/[^\\/:*?"<>|\x00-\x1f]{1,100}\.dog)$/i)};
}

// Import supplies cleanLocalWave's PCM bytes and their verified SHA-256. The cache
// compares filenames across all pets, so a replacement needs its own name even
// when two folders contain the same basename. Keep the Pets volume routing.
export function createBrowserPetSounds({folders=[],pets={},breeds={}}={}){
 const banks=new Map();
 let total=0,count=0;
 for(const {id,clips} of folders){
  if(!id||banks.has(id))throw TypeError('Missing or duplicate pet sound folder.');
  const bank=new Map();
  for(const {name,bytes,sha256} of clips){
   if(!(bytes instanceof Uint8Array))throw TypeError('Missing pet sound bytes.');
   total+=bytes.length;
   count++;
   if(bytes.length>limits.clipBytes||total>limits.totalBytes||bank.size>=limits.clips)throw RangeError('Pet sound folder exceeds the clip or collection limit.');
   checkLocalWaveHead(bytes,bytes.length);
   const key=localFileNameWith(name,'.wav').toLowerCase();
   if(key!==name.toLowerCase()||bank.has(key)||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw TypeError('Invalid or duplicate pet sound.');
   bank.set(key,{bytes:bytes.slice(),name:{value:'\\ptzfiles\\cat\\custom\\'+sha256+'.wav'}});
  }
  banks.set(id,bank);
 }
 if(!count)return undefined;
 const byBreed=new Map();
 function assign(value){
  pets=value.pets;
  byBreed.clear();
  for(const [path,id] of Object.entries(value.breeds))byBreed.set(path.toLowerCase(),banks.get(id));
 }
 assign({pets,breeds});
 function resolve(actor,path){
  const state=actor?.execution;
  if(!state||state.flag3e14||state.flag1c8)return null;
  const key=browserHexActorKey(actor),table=state.field0;
  const breed=isNativeBreedVtable(table)?table.module.container:null;
  if(!key&&!breed)return null;
  const filename=path.split('\0',1)[0],file=filename.slice(filename.lastIndexOf('\\')+1).toLowerCase();
  return (key&&banks.get(pets[key])?.get(file))??byBreed.get(breed?.toLowerCase())?.get(file)??null;
 }
 return {resolve,assign};
}
