// Mods (port addition, petz/interface/mods.md): the file types a resource pack may carry and their bounded validators.
// A type listed here has a validator; a content type also has a runtime adapter (browser-mod-runtime.js).
// Every other type of the manifest schema is unsupported: a pack that lists one is refused whole, with a
// stable code. Nothing here executes pack data; each check reads headers and sizes only.
import {validateModMusicPcm16} from './browser-mod-music-profile.js';
import {EDITOR_PLAYSCENE_LIMITS,EditorPlaysceneError,editorPlaysceneFileName,readEditorPlayscene} from './browser-playscene-file.js';
const MiB=1024*1024;
// Stable codes (shown to the player and written to the copyable report) with one English detail word at most.
export class ModPackError extends Error{constructor(code,detail=''){super('Mod pack: '+code+(detail?' ('+detail+')':''));this.name='ModPackError';this.code=code;this.detail=String(detail);}}
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
// A Case skin exactly as Case::LoadSkin's port accepts it (native-case-skin-loading.js): an uncompressed
// bottom-up 800 by 600, 24-bit BMP with the 54-byte header. A few bytes of trailing editor padding are allowed.
export const MOD_SKIN_BYTES=54+800*600*3;
function skin(b){
 if(b.length<MOD_SKIN_BYTES||b.length>MOD_SKIN_BYTES+1024)reject('invalid-skin','size');
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(d.getUint16(0,true)!==0x4d42||d.getUint32(10,true)!==54||d.getUint32(14,true)!==40)reject('invalid-skin','header');
 if(d.getInt32(18,true)!==800||d.getInt32(22,true)!==600)reject('invalid-skin','dimensions');
 if(d.getUint16(26,true)!==1||d.getUint16(28,true)!==24||d.getUint32(30,true)!==0)reject('invalid-skin','format');
 return{width:800,height:600};
}
function music(b){
 let pcm;try{pcm=validateModMusicPcm16(b);}catch(error){reject('invalid-music',error?.code??'wave');}
 return{decodedBytes:pcm.decodedBytes,durationSeconds:pcm.durationSeconds,channels:pcm.channels,sampleRate:pcm.sampleRate};
}
export function modPlaysceneFileName(label,target){
 try{return editorPlaysceneFileName(label+'.env');}
 catch(error){if(error instanceof EditorPlaysceneError)reject('target-namespace',target);throw error;}
}
function playscene(b){
 try{return {decodedBytes:readEditorPlayscene(b).decodedBytes};}
 catch(error){if(error instanceof EditorPlaysceneError)reject('invalid-playscene',error.reason);throw error;}
}
// A preview is a small PNG shown through an <img>: signature, IHDR first, bounded dimensions, a bounded walk
// of the chunk list ending in IEND. Animated PNG (acTL) is refused; the browser's decoder reads the pixels.
export const MOD_PREVIEW_LIMITS=Object.freeze({bytes:MiB,side:1024,chunks:1024});
function preview(b){
 const sig=[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a];
 if(b.length<57||b.length>MOD_PREVIEW_LIMITS.bytes||sig.some((v,i)=>b[i]!==v))reject('invalid-preview','signature');
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength),type=at=>String.fromCharCode(b[at],b[at+1],b[at+2],b[at+3]);
 if(d.getUint32(8)!==13||type(12)!=='IHDR')reject('invalid-preview','header');
 const width=d.getUint32(16),height=d.getUint32(20);
 if(width<1||height<1||width>MOD_PREVIEW_LIMITS.side||height>MOD_PREVIEW_LIMITS.side)reject('invalid-preview','dimensions');
 if(![1,2,4,8,16].includes(b[24])||![0,2,3,4,6].includes(b[25])||b[26]!==0||b[27]!==0||b[28]>1)reject('invalid-preview','format');
 let at=8,count=0,ended=false;
 while(at<b.length){
  if(ended||++count>MOD_PREVIEW_LIMITS.chunks||at+12>b.length)reject('invalid-preview','chunks');
  const size=d.getUint32(at),name=type(at+4);
  if(!/^[A-Za-z]{4}$/.test(name)||name==='acTL'||at+12+size>b.length)reject('invalid-preview','chunks');
  if(name==='IEND'){if(size!==0)reject('invalid-preview','chunks');ended=true;}
  at+=12+size;
 }
 if(!ended)reject('invalid-preview','chunks');
 return{width,height};
}
function notice(b){
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{reject('invalid-notice','text');}
 if(text.includes('\0'))reject('invalid-notice','text');
 return{};
}
// extensions: the only filename endings a file of the type may have. perPack: how many a pack may list.
export const MOD_FILE_TYPES=Object.freeze({
 playscenes:Object.freeze({content:true,extensions:Object.freeze(['.env']),maxBytes:EDITOR_PLAYSCENE_LIMITS.fileBytes,check:playscene}),
 music:Object.freeze({content:true,extensions:Object.freeze(['.wav']),maxBytes:64*MiB,perPack:8,check:music}),
 skins:Object.freeze({content:true,extensions:Object.freeze(['.bmp']),maxBytes:MOD_SKIN_BYTES+1024,perPack:16,check:skin}),
 preview:Object.freeze({content:false,extensions:Object.freeze(['.png']),maxBytes:MOD_PREVIEW_LIMITS.bytes,perPack:1,check:preview}),
 notice:Object.freeze({content:false,extensions:Object.freeze(['.txt','.md','.json']),maxBytes:256*1024,perPack:16,check:notice}),
});
export const MOD_SUPPORTED_ASSET_TYPES=Object.freeze(Object.keys(MOD_FILE_TYPES).filter(type=>MOD_FILE_TYPES[type].content).sort());
// Endings no pack file may have, whatever its declared type (the catalog tooling's list): nothing scriptable,
// executable or archived enters the store.
export const MOD_FORBIDDEN_EXTENSIONS=Object.freeze(['.js','.mjs','.cjs','.py','.exe','.dll','.wasm','.bat','.cmd','.ps1','.sh','.html','.htm','.css','.svg','.zip','.petzmod']);
