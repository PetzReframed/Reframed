// The Picture Gallery's data (port addition, File > Picture Gallery..., browser-picture-gallery-panel.js): the pictures
// a player keeps in this browser, the frame and Wanted Poster pictures (browser-picture-storage.js) and the photos and
// postcards (browser-native-photo-storage.js). Nothing here is stored or cached: a thumbnail is the small JPEG XL
// picture each package carries (thumb, browser-picture-keep.js), decoded in the codec worker when it is shown; a
// download is the file in the old form, rebuilt in the moment (a BMP, or a PNG or GIF photo made into the BMP the game
// writes for a photo); a picture put into a frame reaches the game as its BMP, as a picked file does.
// - items(): every stored picture, newest first, from the stores' catalogs (records without their packages):
//   {kind: 'frame' | 'photo', key, id, name, time, size, width, height, thumb, packed, damaged}.
// - name(item, taken): its download name: a BMP photo its own (petz3.bmp), a PNG or GIF photo petz3-png.bmp /
//   petz3-gif.bmp (each format numbers its photos), a frame picture picture-<the first 12 hex digits of its SHA-256>.bmp,
//   with more digits when two would meet (taken: the names given so far, lower case).
// - bmp(item): its BMP; zip(items): one STORE ZIP of their BMPs, Photos/ and Frame Pictures/, read one at a time.
// - frameReferences(storage): the frame pictures the stored game settings name (each picture frame's and the Wanted
//   Poster's PictFile option), for a gallery opened without a running game.
import {browserPngToBmp} from './browser-picture-png.js';
import {createBackupArchiveWriter,crc32,backupArchiveFilename} from './browser-file-backup.js';
export const BROWSER_PICTURE_GALLERY_ROOT='C:\\Petz\\Pictures\\';
const FORMAT=name=>String(name).split('.').at(-1).toLowerCase();
// The 24-bit bottom-up BMP the game writes for a photo, from RGBA samples (a GIF photo decoded by the browser).
export function browserPictureGalleryBmp(width,height,rgba){
 const stride=(width*3+3)&~3,out=new Uint8Array(54+stride*height),d=new DataView(out.buffer);
 d.setUint16(0,0x4d42,true);d.setUint32(2,out.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0,o=54+(height-1-y)*stride,s=y*width*4;x<width;x++,o+=3,s+=4){out[o]=rgba[s+2];out[o+1]=rgba[s+1];out[o+2]=rgba[s];}
 return out;
}
export function browserPictureGalleryName(item,taken=new Set()){
 let name;
 if(item.kind==='photo'){const stem=item.name.replace(/\.[^.]*$/,''),format=FORMAT(item.name);name=format==='bmp'?item.name:stem+'-'+format+'.bmp';}
 else{for(let n=12;n<=64;n++){name='picture-'+item.id.slice(0,n)+'.bmp';if(!taken.has(name.toLowerCase()))break;}}
 for(let i=2;taken.has(name.toLowerCase());i++)name=name.replace(/(?: \(\d+\))?\.bmp$/i,` (${i}).bmp`);
 taken.add(name.toLowerCase());return name;
}
// The frame pictures a stored game's settings name: each `<toy name> <id>'s PictFile` value of the game's registry key
// (browser-option-platform.js records, the world checkpoint's entries first: browser-option-checkpoint.js), as
// {key, id}. Read from a Storage (localStorage) when no game runs.
export function browserPictureFrameReferences(storage,namespace='petz-native.application.v1'){
 const KEY=namespace+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',out=[];let text=null;
 try{const checkpoint=JSON.parse(storage?.getItem(namespace+':world-checkpoint.v1')??'null'),entry=Array.isArray(checkpoint?.entries)?checkpoint.entries.find(row=>Array.isArray(row)&&row[0]===KEY):undefined;text=entry?entry[1]:storage?.getItem(KEY)??null;}catch{return out;}
 let record;try{record=JSON.parse(text??'null');}catch{return out;}if(!Array.isArray(record?.values))return out;
 for(const value of record.values){if(typeof value?.name!=='string'||!/'S PICTFILE$/i.test(value.name)||!Array.isArray(value.bytes))continue;
  const end=value.bytes.indexOf(0),path=String.fromCharCode(...value.bytes.slice(0,end<0?value.bytes.length:end)),found=/^C:\\Petz\\Pictures\\([0-9a-f]{64})\.bmp$/i.exec(path);
  if(found)out.push({key:value.name,id:found[1].toLowerCase()});}
 return out;
}
// stores: {pictures, photos} with catalog(), read(); keeper: browser-picture-keep.js's; decodeGif(bytes): {width,
// height, rgba} of a GIF (the page's image decoder).
export function createBrowserPictureGallery({stores,keeper,decodeGif=null}){
 async function items(){
  const [frames,shots]=await Promise.all([stores.pictures.catalog(),stores.photos.catalog()]);
  return[...frames.map(row=>({kind:'frame',key:row.id,...row})),...shots.map(row=>({kind:'photo',...row}))].sort((a,b)=>b.time-a.time||(a.kind===b.kind?(a.key<b.key?-1:a.key>b.key?1:0):a.kind<b.kind?-1:1)); //newest first, a tie by kind then key
 }
 // The file as stored, rebuilt (a package unpacked in the codec worker).
 async function file(item){const found=item.kind==='frame'?await stores.pictures.read(item.id):await stores.photos.read(item.key);if(!found)throw Object.assign(Error('That picture was changed or deleted in another tab.'),{code:'gone'});return found.bytes;}
 async function bmp(item){
  const bytes=await file(item),format=item.kind==='photo'?FORMAT(item.name):'bmp';
  if(format==='png')return browserPngToBmp(bytes);
  if(format==='gif'){if(!decodeGif)throw Error('GIF photos cannot be converted here.');const {width,height,rgba}=await decodeGif(bytes);return browserPictureGalleryBmp(width,height,rgba);}
  return bytes;
 }
 // Every item's BMP in one ZIP (STORE members, as the player backup's), one picture read at a time; progress(done, all).
 // A picture that cannot be read is left out and named in skipped.
 async function zip(list,{progress=()=>{},signal=null}={}){
  const writer=createBackupArchiveWriter(),taken=new Set(),skipped=[];let done=0;
  for(const item of list){signal?.throwIfAborted();let bytes;try{bytes=await bmp(item);}catch{skipped.push(item);progress(++done,list.length);continue;}
   writer.add((item.kind==='photo'?'Photos/':'Frame Pictures/')+browserPictureGalleryName(item,taken),{bytes,size:bytes.length,crc:crc32(bytes)});progress(++done,list.length);}
  return{file:new File(list.length>skipped.length?writer.finish():[],backupArchiveFilename('petz-pictures'),{type:'application/zip'}),skipped,count:list.length-skipped.length};
 }
 // A thumbnail's pixels: the stored one, or for a package without one (a browser that has not packed it yet) one made
 // from the package in the codec worker, kept nowhere; null for a picture still in its old form (the panel then asks
 // the page's own decoder).
 async function thumbnail(item){
  if(item.thumb)return keeper.pixels(item.thumb);
  if(!item.packed)return null;
  const found=item.kind==='frame'?await stores.pictures.read(item.id,{packed:true}):await stores.photos.read(item.key,{packed:true}),small=found?.jxl?await keeper.thumb(found.jxl,{background:false}):null;
  return small?keeper.pixels(small):null;
 }
 return{items,file,bmp,zip,thumbnail,name:browserPictureGalleryName};
}
