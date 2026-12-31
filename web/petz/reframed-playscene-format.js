// Modern human- and machine-editable custom playscene format (reframed-playscene-v1).
// Losslessly decompiles any Playscene Editor .env (0x05000000 + "Playscene Editor (c) 2002 Ubi Soft Inc.")
// into either a pure UTF-8 JSON (.playscene.json) or a flat bounded ZIP (.playscene.zip) containing
// scene.json + icon/icon.dib + pictures/*.bmp + sounds/*.flac (lossless PZSF) | *.wav, and compiles back
// byte-for-byte into the exact binary .env stream for Petz 5 gameplay, Playscene Editor opening, and export.
import {isZipBytes,readReframedZip,writeReframedZip} from '../shared/reframed-package-zip.js';
import {packBrowserSound,unpackBrowserSound} from '../shared/browser-sound-flac.js';
import {
 EDITOR_PLAYSCENE_LIMITS,
 EDITOR_PLAYSCENE_SIGNATURE,
 EDITOR_PLAYSCENE_SOUND_FOLDER,
 EditorPlaysceneError,
 readEditorPlayscene,
} from './browser-playscene-file.js';

export const REFRAMED_PLAYSCENE_FORMAT='reframed-playscene-v1';
export const REFRAMED_PLAYSCENE_MANIFEST='scene.json';
const isPzsf=b=>b instanceof Uint8Array&&b.length>=12&&b[0]===0x50&&b[1]===0x5a&&b[2]===0x53&&b[3]===0x46;

// Exact 48-byte prefix UserAreaFindFiles::Accept (4bb290) reads at startup before listing Go To > Custom Scenes.
export const EDITOR_PLAYSCENE_MOUNT_HEAD=(()=>{
 const out=new Uint8Array(8+EDITOR_PLAYSCENE_SIGNATURE.length),d=new DataView(out.buffer);
 d.setUint32(0,0x05000000,true);
 d.setInt32(4,EDITOR_PLAYSCENE_SIGNATURE.length,true);
 for(let i=0;i<EDITOR_PLAYSCENE_SIGNATURE.length;i++)out[8+i]=EDITOR_PLAYSCENE_SIGNATURE.charCodeAt(i);
 return out;
})();

const encoder=new TextEncoder();
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
const L=EDITOR_PLAYSCENE_LIMITS;
const reject=(reason,detail='')=>{throw new EditorPlaysceneError(reason,detail);};

function asciiAt(bytes,at,text){
 if(bytes.length<at+text.length)return false;
 for(let i=0;i<text.length;i++)if(bytes[at+i]!==text.charCodeAt(i))return false;
 return true;
}

export function isReframedPlaysceneJsonBytes(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<28||bytes.length>L.fileBytes)return false;
 let at=bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf?3:0;
 while(at<bytes.length&&(bytes[at]===0x20||bytes[at]===0x09||bytes[at]===0x0a||bytes[at]===0x0d))at++;
 if(bytes[at]!==0x7b)return false;
 const limit=Math.min(bytes.length,at+256)-REFRAMED_PLAYSCENE_FORMAT.length;
 for(let i=at;i<=limit;i++)if(bytes[i]===0x72&&asciiAt(bytes,i,REFRAMED_PLAYSCENE_FORMAT))return true;
 return false;
}

export function isReframedPlaysceneZipBytes(bytes){
 if(!isZipBytes(bytes)||bytes.length<30+REFRAMED_PLAYSCENE_MANIFEST.length||bytes.length>L.fileBytes)return false;
 const nameLen=bytes[26]|(bytes[27]<<8);
 return nameLen===REFRAMED_PLAYSCENE_MANIFEST.length&&asciiAt(bytes,30,REFRAMED_PLAYSCENE_MANIFEST);
}

export function isReframedPlaysceneBytes(bytes){
 return isReframedPlaysceneJsonBytes(bytes)||isReframedPlaysceneZipBytes(bytes);
}

function encodeBase64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

function decodeBase64(value,reason='picture'){
 if(typeof value!=='string'||!value.length||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))reject(reason,'base64');
 const raw=atob(value),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out;
}

function latinString(bytes){
 let s='';
 for(let i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);
 return s;
}

function latinBytes(text,what='text'){
 if(typeof text!=='string')reject('text',what);
 const out=new Uint8Array(text.length);
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i);
  if(code>255)reject('text',what);
  out[i]=code;
 }
 return out;
}

// Parse a validated binary .env into structured JS objects + raw media byte slices.
export function parseBinaryPlayscene(bytes){
 const summary=readEditorPlayscene(bytes);
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let at=4;
 const u8=()=>bytes[at++];
 const flag=()=>u8()===1;
 const i32=()=>{const v=d.getInt32(at,true);at+=4;return v;};
 const text=()=>{const n=i32(),part=bytes.subarray(at,at+n);at+=n;return latinString(part);};
 const strings=()=>{const n=i32(),out=[];for(let i=0;i<n;i++)out.push(text());return out;};
 const memory=()=>{at+=4;const n=i32(),part=bytes.subarray(at,at+n);at+=n;return part;};
 const outline=()=>{
  const n=i32(),points=[];
  for(let i=0;i<n;i++)points.push([i32(),i32()]);
  const selected=flag();
  return selected?{points,selected:true}:{points};
 };
 const surface=()=>({
  footprint:i32(),
  hole:i32(),
  rollable:flag(),
  growable:flag(),
  bounciness:i32(),
  sounds:strings(),
 });
 text(); // signature
 const headerByte=flag();
 const headerText=text();
 const author=text();
 const hasIcon=flag();
 const iconBytes=hasIcon?memory():null;
 const description=text();
 const name=text();
 const id=i32();
 const saved=flag();
 const iconFile=text();
 const backdropFile=text();
 const floor=surface();
 const hangable=flag();
 const gazeable=flag();
 const backdropMode=i32();
 const horizon=outline();
 const list=fn=>{const n=i32(),out=[];for(let i=0;i<n;i++)out.push(fn(i));return out;};
 const ledges=list(()=>outline());
 const mouseholes=list(()=>outline());
 const areasBelow=list(()=>({surface:surface(),outline:outline()}));
 const areasAbove=list(()=>({hangable:flag(),gazeable:flag(),outline:outline()}));
 const interactions=list(()=>{
  const region=outline(),transparentColor=i32(),sounds=strings(),showMode=i32();
  if(!flag())return {outline:region,transparentColor,sounds,showMode,sprite:null};
  const rect=[i32(),i32(),i32(),i32()],frameRate=i32(),names=strings();
  const count=i32(),frames=[];
  for(let i=0;i<count;i++)frames.push({fileName:names[i],bytes:memory()});
  return {outline:region,transparentColor,sounds,showMode,sprite:{rect,frameRate,frames}};
 });
 const paths=list(()=>{
  const route=outline(),speed=i32(),pause=i32(),direction=i32(),names=strings();
  const frameRate=i32(),frameDirection=flag(),transparentColor=i32();
  const count=i32(),frames=[];
  for(let i=0;i<count;i++)frames.push({fileName:names[i],bytes:memory()});
  return {outline:route,speed,pause,direction,frameRate,frameDirection,transparentColor,frames};
 });
 const backgroundSounds=[strings(),strings(),strings(),strings()];
 const backgroundRates=[i32(),i32(),i32(),i32()];
 const hasBackdrop=flag();
 const backdropBytes=hasBackdrop?memory():null;
 const sounds=[];
 for(;;){
  const marker=text();
  if(marker==='done')break;
  const fullPath=text();
  const fileName=fullPath.slice(EDITOR_PLAYSCENE_SOUND_FOLDER.length);
  sounds.push({name:fileName,bytes:memory()});
 }
 return {
  summary,
  compiledSize:bytes.length,
  header:{
   headerByte,
   headerText,
   author,
   description,
   name,
   id,
   saved,
   iconFile,
   backdropFile,
  },
  floor,
  hangable,
  gazeable,
  backdropMode,
  horizon,
  ledges,
  mouseholes,
  areasBelow,
  areasAbove,
  interactions,
  paths,
  backgroundSounds,
  backgroundRates,
  iconBytes,
  backdropBytes,
  sounds,
 };
}

export function decompilePlaysceneToReframed(envBytes,{zip=null,packSounds=true}={}){
 const parsed=parseBinaryPlayscene(envBytes);
 const hasMedia=Boolean(
  parsed.iconBytes||
  parsed.backdropBytes||
  parsed.sounds.length||
  parsed.interactions.some(item=>item.sprite?.frames.length)||
  parsed.paths.some(item=>item.frames.length)
 );
 const useZip=zip===null?hasMedia:Boolean(zip);
 const zipEntries=[],inlineMedia={};
 const storeMedia=(zipPath,rawBytes,kind)=>{
  if(!useZip){
   if(kind==='sound'&&packSounds){
    let packed=null;try{packed=packBrowserSound(rawBytes);}catch{}
    if(packed&&isPzsf(packed)&&packed.length<rawBytes.length){
     inlineMedia[zipPath]={flacBase64:encodeBase64(packed)};
     return zipPath;
    }
   }
   inlineMedia[zipPath]=encodeBase64(rawBytes);
   return zipPath;
  }
  if(kind==='sound'&&packSounds){
   let packed=null;try{packed=packBrowserSound(rawBytes);}catch{}
   if(packed&&isPzsf(packed)&&packed.length<rawBytes.length){
    const flacPath=zipPath.replace(/\.wav$/i,'.flac');
    zipEntries.push({path:flacPath,bytes:packed});
    return flacPath;
   }
  }
  zipEntries.push({path:zipPath,bytes:rawBytes});
  return zipPath;
 };

 const iconRef=parsed.iconBytes?storeMedia('icon/icon.dib',parsed.iconBytes,'icon'):null;
 const backdropRef=parsed.backdropBytes?storeMedia('pictures/backdrop.bmp',parsed.backdropBytes,'picture'):null;
 const interactions=parsed.interactions.map((item,i)=>({
  outline:item.outline,
  transparentColor:item.transparentColor,
  sounds:item.sounds,
  showMode:item.showMode,
  sprite:item.sprite?{
   rect:item.sprite.rect,
   frameRate:item.sprite.frameRate,
   frames:item.sprite.frames.map((frame,j)=>({
    fileName:frame.fileName,
    media:storeMedia(`pictures/interaction-${i+1}-${j+1}.bmp`,frame.bytes,'picture'),
   })),
  }:null,
 }));
 const paths=parsed.paths.map((item,i)=>({
  outline:item.outline,
  speed:item.speed,
  pause:item.pause,
  direction:item.direction,
  frameRate:item.frameRate,
  frameDirection:item.frameDirection,
  transparentColor:item.transparentColor,
  frames:item.frames.map((frame,j)=>({
   fileName:frame.fileName,
   media:storeMedia(`pictures/path-${i+1}-${j+1}.bmp`,frame.bytes,'picture'),
  })),
 }));
 const sounds=parsed.sounds.map(sound=>{
  const safeLeaf=sound.name.replace(/[^A-Za-z0-9._ -]/g,'_');
  return {
   name:sound.name,
   media:storeMedia(`sounds/${safeLeaf}`,sound.bytes,'sound'),
  };
 });

 const doc={
  format:REFRAMED_PLAYSCENE_FORMAT,
  compiledSize:parsed.compiledSize,
  header:{
   ...parsed.header,
   ...(iconRef?{iconMedia:iconRef}:{}),
   ...(backdropRef?{backdropMedia:backdropRef}:{}),
  },
  floor:parsed.floor,
  hangable:parsed.hangable,
  gazeable:parsed.gazeable,
  backdropMode:parsed.backdropMode,
  horizon:parsed.horizon,
  ledges:parsed.ledges,
  mouseholes:parsed.mouseholes,
  areasBelow:parsed.areasBelow,
  areasAbove:parsed.areasAbove,
  interactions,
  paths,
  backgroundSounds:parsed.backgroundSounds,
  backgroundRates:parsed.backgroundRates,
  sounds,
  ...(!useZip&&Object.keys(inlineMedia).length?{media:inlineMedia}:{}),
 };
 const manifestBytes=encoder.encode(JSON.stringify(doc,null,2)+'\n');
 if(!useZip)return manifestBytes;
 return writeReframedZip([{path:REFRAMED_PLAYSCENE_MANIFEST,bytes:manifestBytes},...zipEntries]);
}

function resolvePlaysceneMedia(ref,mediaLookup,kind){
 if(typeof ref!=='string'||!ref)reject(kind,'missing media reference');
 const found=mediaLookup(ref);
 if(!found)reject(kind,ref);
 if(kind==='sound'&&isPzsf(found)){
  try{return unpackBrowserSound(found);}
  catch{reject('sound',ref);}
 }
 if(kind==='icon'&&found.length>=54&&found[0]===0x42&&found[1]===0x4d){
  // Strip 14-byte BMP file header if an icon was edited as a standard .bmp file.
  return found.subarray(14);
 }
 return found;
}

export function compileReframedPlaysceneToEnv(reframedBytes){
 let doc,mediaLookup;
 if(isReframedPlaysceneJsonBytes(reframedBytes)){
  try{doc=JSON.parse(utf8Decoder.decode(reframedBytes));}
  catch{reject('header','json');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==REFRAMED_PLAYSCENE_FORMAT)reject('header','format');
  const map=doc.media&&typeof doc.media==='object'&&!Array.isArray(doc.media)?doc.media:{};
  mediaLookup=ref=>{
   const entry=map[ref];
   if(!entry)return null;
   if(typeof entry==='string')return decodeBase64(entry);
   if(entry&&typeof entry==='object'){
    if(typeof entry.flacBase64==='string')return decodeBase64(entry.flacBase64,'sound');
    if(typeof entry.base64==='string')return decodeBase64(entry.base64);
   }
   return null;
  };
 }else if(isReframedPlaysceneZipBytes(reframedBytes)){
  let entries;
  try{
   entries=readReframedZip(reframedBytes,{
    maxArchiveBytes:L.fileBytes,
    maxTotalBytes:L.fileBytes*2,
    maxEntryBytes:L.pictureBytes,
    maxEntries:1024,
   });
  }catch{reject('header','zip');}
  const manifest=entries.get(REFRAMED_PLAYSCENE_MANIFEST);
  if(!manifest)reject('header','scene.json');
  try{doc=JSON.parse(utf8Decoder.decode(manifest));}
  catch{reject('header','scene.json');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==REFRAMED_PLAYSCENE_FORMAT)reject('header','format');
  mediaLookup=ref=>entries.get(ref)??null;
 }else{
  reject('header','magic');
 }

 const h=doc.header;
 if(!h||typeof h!=='object')reject('header','fields');
 const parts=[];
 let total=0;
 const push=b=>{parts.push(b);total+=b.length;if(total>L.fileBytes)reject('size',String(L.fileBytes/(1024*1024)));};
 const u8=v=>push(Uint8Array.of(v?1:0));
 const i32=v=>{
  if(!Number.isInteger(v))reject('value','integer');
  const b=new Uint8Array(4);
  new DataView(b.buffer).setInt32(0,v,true);
  push(b);
 };
 const text=(s,what='text')=>{const b=latinBytes(s,what);i32(b.length);push(b);};
 const strings=(arr,what='list')=>{
  if(!Array.isArray(arr))reject('count',what);
  i32(arr.length);
  for(const s of arr)text(s,what);
 };
 const memory=b=>{i32(0x15aa7);i32(b.length);push(b);};
 const outline=(o,what='outline')=>{
  const pts=Array.isArray(o)?o:o?.points;
  if(!Array.isArray(pts))reject('outline',what);
  i32(pts.length);
  for(const pt of pts){
   if(!Array.isArray(pt)||pt.length!==2)reject('outline',what);
   i32(pt[0]);i32(pt[1]);
  }
  u8(Boolean(!Array.isArray(o)&&o?.selected));
 };
 const surface=(s,what='surface')=>{
  if(!s||typeof s!=='object')reject('value',what);
  i32(s.footprint??0);
  i32(s.hole??0);
  u8(Boolean(s.rollable));
  u8(Boolean(s.growable));
  i32(s.bounciness??50);
  strings(s.sounds??[],what+' sounds');
 };

 push(Uint8Array.of(0,0,0,5));
 text(EDITOR_PLAYSCENE_SIGNATURE,'signature');
 u8(Boolean(h.headerByte));
 text(h.headerText??'','header text');
 text(h.author??'','author');
 const hasIcon=Boolean(h.iconMedia);
 u8(hasIcon);
 if(hasIcon)memory(resolvePlaysceneMedia(h.iconMedia,mediaLookup,'icon'));
 text(h.description??'','description');
 text(h.name??'','name');
 i32(h.id??0);
 u8(h.saved!==false);
 text(h.iconFile??'','icon file');
 text(h.backdropFile??'','backdrop file');
 surface(doc.floor??{},'scene');
 u8(Boolean(doc.hangable));
 u8(Boolean(doc.gazeable));
 i32(doc.backdropMode??0);
 outline(doc.horizon,'horizon');

 const writeList=(arr,what,fn)=>{
  if(!Array.isArray(arr))reject('count',what);
  i32(arr.length);
  for(let idx=0;idx<arr.length;idx++)fn(arr[idx],idx);
 };
 writeList(doc.ledges??[],'ledges',item=>outline(item,'ledge'));
 writeList(doc.mouseholes??[],'mouseholes',item=>outline(item,'mousehole'));
 writeList(doc.areasBelow??[],'below',item=>{surface(item?.surface,'area below');outline(item?.outline,'area below');});
 writeList(doc.areasAbove??[],'above',item=>{u8(Boolean(item?.hangable));u8(Boolean(item?.gazeable));outline(item?.outline,'area above');});
 writeList(doc.interactions??[],'interactions',item=>{
  outline(item?.outline,'interaction');
  i32(item?.transparentColor??-1);
  strings(item?.sounds??[],'interaction sounds');
  i32(item?.showMode??0);
  const sp=item?.sprite??null;
  u8(Boolean(sp));
  if(!sp)return;
  if(!Array.isArray(sp.rect)||sp.rect.length!==4||!Array.isArray(sp.frames))reject('value','interaction sprite');
  for(const v of sp.rect)i32(v);
  i32(sp.frameRate??50);
  strings(sp.frames.map(f=>f?.fileName),'interaction picture');
  i32(sp.frames.length);
  for(const f of sp.frames)memory(resolvePlaysceneMedia(f?.media,mediaLookup,'picture'));
 });
 writeList(doc.paths??[],'paths',item=>{
  outline(item?.outline,'path');
  i32(item?.speed??50);
  i32(item?.pause??0);
  i32(item?.direction??0);
  const frames=Array.isArray(item?.frames)?item.frames:[];
  strings(frames.map(f=>f?.fileName),'path picture');
  i32(item?.frameRate??50);
  u8(Boolean(item?.frameDirection));
  i32(item?.transparentColor??-1);
  i32(frames.length);
  for(const f of frames)memory(resolvePlaysceneMedia(f?.media,mediaLookup,'picture'));
 });
 const bgSounds=Array.isArray(doc.backgroundSounds)&&doc.backgroundSounds.length===4?doc.backgroundSounds:[[],[],[],[]];
 for(let i=0;i<4;i++)strings(bgSounds[i],'background sounds');
 const bgRates=Array.isArray(doc.backgroundRates)&&doc.backgroundRates.length===4?doc.backgroundRates:[0,0,0,0];
 for(let i=0;i<4;i++)i32(bgRates[i]);
 const hasBackdrop=Boolean(h.backdropMedia);
 u8(hasBackdrop);
 if(hasBackdrop)memory(resolvePlaysceneMedia(h.backdropMedia,mediaLookup,'picture'));
 for(const snd of doc.sounds??[]){
  if(!snd||typeof snd.name!=='string')reject('sound','name');
  text('more','sound marker');
  text(EDITOR_PLAYSCENE_SOUND_FOLDER+snd.name,'sound name');
  memory(resolvePlaysceneMedia(snd.media,mediaLookup,'sound'));
 }
 text('done','sound marker');

 const out=new Uint8Array(total);
 let at=0;
 for(const part of parts){out.set(part,at);at+=part.length;}
 // Run the canonical strict binary reader to guarantee every limit, outline, bitmap and wave invariant holds.
 const scene=readEditorPlayscene(out);
 return {bytes:out,scene};
}
