// The Picture Gallery's data (port addition, File > Picture Gallery..., browser-picture-gallery-panel.js): the pictures
// a player keeps in this browser, the frame and Wanted Poster pictures (browser-picture-storage.js) and the photos and
// postcards (browser-native-photo-storage.js). No picture is stored or cached here: a thumbnail is the small JPEG XL
// picture each package carries (thumb, browser-picture-keep.js), decoded in the codec worker when it is shown; a
// download is the file rebuilt in the moment (in the old form, a BMP, or as it was saved); a picture put into a frame
// reaches the game as its BMP, as a picked file does.
// - items(): every stored picture, newest first, from the stores' catalogs (records without their packages):
//   {kind: 'frame' | 'photo', key, id, name, time, size, width, height, format ('bmp', 'png', 'gif' or 'jxl': the stored
//   file's; a 'jxl' photo is its own JPEG XL file, no package), alpha (a photo taken with the Petz Photo dialog's
//   Transparent box: its PNG or JPEG XL file has transparent pixels, and so has its
//   thumbnail), room (the room a photo was taken in, when it was recorded), label (the name the player gave it in the
//   gallery), favorite, thumb, packed, damaged}.
// - browserPictureGalleryView(items, {show, search, sort}): what a window shows of them. show: 'all', 'photos',
//   'frames', 'favorites' or 'room:<name>'; search: words that must all be in the shown name; sort: 'newest',
//   'oldest', 'name', 'bytes' (largest file first) or 'pixels'.
// - annotate(item, {label, favorite}): the gallery's name (browserPictureGalleryLabel; null takes it away) and star,
//   kept on the picture's row only while it is still the picture shown.
// - remove(item): delete through the stores when the game is closed, preserving the favorite refusal.
// - name(item, taken, format): its download name: its gallery name when it has one; else a photo's stem
//   (petz3), a frame picture
//   picture-<the first 12 hex digits of its SHA-256>.bmp, with more digits when two would meet (taken: the names
//   given so far, lower case). Only the requested extension is appended ('bmp' unless given).
//   Duplicate names get a numeric suffix, including older photos numbered separately by format.
// - bmp(item): its BMP. download(item, format): {bytes, type, extension, flat, instead}, the picture as a file of one
//   of BROWSER_PICTURE_GALLERY_FORMATS. 'jxl' (the first, the form the pictures are kept in): the lossless JPEG XL
//   picture of its package as stored, a bare codestream with its alpha, no codec run; a picture kept as bands of rows
//   (over 1,048,576 pixels) or not packed yet has no single codestream and is given as PNG (instead). 'png', 'bmp',
//   'gif': a photo saved in that format is its own file; else the BMP, or the photo writers' PNG or GIF of it
//   (browser-photo-encoding.js). BMP and GIF have no transparency here: a Transparent photo is then on its fill
//   (flat: the colour under its clear pixels, the game's palette colour 245, white), as the same photo taken without
//   the box. A JPEG XL photo is its file for 'jxl'; for the others it is decoded in the codec worker for the moment
//   (a Transparent one's PNG keeps its transparency). zip(items, {format}): one STORE ZIP of them, Photos/ and Frame
//   Pictures/, read one at a time.
// - pixels(item): a PNG or JPEG XL photo's own pixels with their alpha, {width, height, rgba}, for showing it.
// - watch(listener): the listener is called each time an action (file, bmp, pixels, download, zip, annotate) finds
//   that a listed picture is no longer the stored one, changed or deleted in another tab, so that a window can read
//   its list again; answers a function that stops it.
// - frameReferences(storage): the frame pictures the stored game settings name (each picture frame's and the Wanted
//   Poster's PictFile option), for a gallery opened without a running game.
import {browserPngImageData,browserPngToBmp} from './browser-picture-png.js';
import {unzlibSync} from '../vendor/fflate.js';
import {encodePhotoPng,encodePhotoRgbaPng,encodePhotoGif} from './browser-photo-encoding.js';
import {readBrowserPictureJxlPackage} from './browser-picture-jxl.js';
import {createBackupArchiveWriter,crc32,backupArchiveFilename} from './browser-file-backup.js';
import {createBrowserI18n} from './browser-i18n.js';
export const BROWSER_PICTURE_GALLERY_ROOT='C:\\Petz\\Pictures\\';
export const BROWSER_PICTURE_GALLERY_SORTS=Object.freeze(['newest','oldest','name','bytes','pixels']),BROWSER_PICTURE_GALLERY_FORMATS=Object.freeze(['jxl','png','bmp','gif']);
const FORMAT=name=>String(name).split('.').at(-1).toLowerCase();
// The 24-bit bottom-up BMP the game writes for a photo, from RGBA samples (a GIF photo decoded by the browser).
export function browserPictureGalleryBmp(width,height,rgba){
 const stride=(width*3+3)&~3,out=new Uint8Array(54+stride*height),d=new DataView(out.buffer);
 d.setUint16(0,0x4d42,true);d.setUint32(2,out.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0,o=54+(height-1-y)*stride,s=y*width*4;x<width;x++,o+=3,s+=4){out[o]=rgba[s+2];out[o+1]=rgba[s+1];out[o+2]=rgba[s];}
 return out;
}
// The pixels of a PNG the photo writer made (browser-photo-encoding.js: 8-bit RGB, or RGBA for a Transparent photo;
// every row after a filter byte 0), which the photo store has checked: {width, height, rgba}.
export function browserPictureGalleryPngPixels(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),width=v.getUint32(16),height=v.getUint32(20),channels=bytes[25]===6?4:3,parts=[];let total=0;
 for(let at=8;at+12<=bytes.length;){const size=v.getUint32(at);if(bytes[at+4]===0x49&&bytes[at+5]===0x44&&bytes[at+6]===0x41&&bytes[at+7]===0x54){parts.push(bytes.subarray(at+8,at+8+size));total+=size;}at+=size+12;}
 const packed=browserPngImageData(parts,total);
 const line=width*channels+1,raw=unzlibSync(packed,{out:new Uint8Array(height*line)}),rgba=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0,s=y*line+1,d=y*width*4;x<width;x++,s+=channels,d+=4){rgba[d]=raw[s];rgba[d+1]=raw[s+1];rgba[d+2]=raw[s+2];rgba[d+3]=channels===4?raw[s+3]:255;}
 return{width,height,rgba};
}
// A name a player types for a picture, as it is kept: one line of at most 80 characters, or null for none.
export function browserPictureGalleryLabel(text){const label=String(text??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,80).trim();return label||null;}
// Keep format out of display names and export stems, including old labels such
// as "Tabby.png" or "Tabby.png.jxl". The actual stored name/format is untouched.
const pictureStem=name=>String(name).replace(/(?:\.(?:bmp|png|gif|jxl))+$/i,'');
export function browserPictureGalleryTitle(item,fallback=''){
 const label=item.label,stem=pictureStem(label??item.name??fallback)||fallback;
 const pets=!label&&item.kind==='photo'&&item.petNames?browserPictureGalleryLabel(item.petNames):null;
 return pets?pets+' - '+stem:stem;
}
export function browserPictureGalleryName(item,taken=new Set(),extension='bmp'){
 let name;
 if(item.label||item.kind==='photo'){const stem=pictureStem(browserPictureGalleryTitle(item).replace(/[\\/:*?"<>|]/g,'_').replace(/[. ]+$/,''))||'picture';name=stem+'.'+extension;}
 else{for(let n=12;n<=64;n++){name='picture-'+item.id.slice(0,n)+'.'+extension;if(!taken.has(name.toLowerCase()))break;}}
 for(let i=2;taken.has(name.toLowerCase());i++)name=name.replace(/(?: \(\d+\))?(\.[^.]+)$/,` (${i})$1`);
 taken.add(name.toLowerCase());return name;
}
// Newest first; a tie by kind, then key.
const newest=(a,b)=>b.time-a.time||(a.kind===b.kind?(a.key<b.key?-1:a.key>b.key?1:0):a.kind<b.kind?-1:1);
let galleryNameCollator;
export function browserPictureGalleryView(items,{show='all',search='',sort='newest',fallback=''}={}){
 const words=String(search).trim().toLowerCase().split(/\s+/).filter(Boolean);
 const names=sort==='name'?new Map():null;
 const shown=item=>show==='photos'?item.kind==='photo':show==='frames'?item.kind==='frame':show==='favorites'?item.favorite===true:show.startsWith('room:')?item.room===show.slice(5):true;
 const matches=items.filter(item=>{
  if(!shown(item))return false;
  if(!words.length&&!names)return true;
  const title=browserPictureGalleryTitle(item,fallback).toLowerCase();
  if(!words.every(word=>title.includes(word)))return false;
  names?.set(item,title);
  return true;
 });
 if(names){
  galleryNameCollator??=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  return matches.sort((a,b)=>galleryNameCollator.compare(names.get(a),names.get(b))||newest(a,b));
 }
 const order={oldest:(a,b)=>a.time-b.time||newest(a,b),bytes:(a,b)=>b.size-a.size||newest(a,b),pixels:(a,b)=>(b.width??0)*(b.height??0)-(a.width??0)*(a.height??0)||newest(a,b)}[sort]??newest;
 return matches.sort(order);
}
// The rooms photos were taken in, and how many pictures each Show choice has.
export function browserPictureGalleryRoomCounts(items){
 const counts=new Map();
 for(const {room} of items)if(typeof room==='string'&&room)counts.set(room,(counts.get(room)??0)+1);
 return [...counts.keys()].sort().map(room=>[room,counts.get(room)]);
}
export const browserPictureGalleryRooms=items=>browserPictureGalleryRoomCounts(items).map(([room])=>room);
export const browserPictureGalleryCounts=items=>({all:items.length,photos:items.filter(i=>i.kind==='photo').length,frames:items.filter(i=>i.kind==='frame').length,favorites:items.filter(i=>i.favorite===true).length});
// Refresh favorite flags before confirmation; storage checks again inside its
// deletion transaction, so a favorite added in another tab remains protected.
export function browserPictureGalleryDeletion(items,latest=items){
 const favorites=new Set(latest.filter(i=>i.favorite).map(i=>i.kind+':'+i.key+':'+i.id));
 const allowed=items.filter(i=>!i.favorite&&!favorites.has(i.kind+':'+i.key+':'+i.id));
 return{items:allowed,protected:items.length-allowed.length};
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
// stores: {pictures, photos} with catalog(), read(), annotate(), remove(); keeper: browser-picture-keep.js's; decodeGif(bytes):
// {width, height, rgba} of a GIF (the page's image decoder). i18n: the page catalog, in whose words a picture that is
// gone, a GIF photo without a decoder and a picture that cannot be read are refused (pictureGallery.gone,
// gifUnavailable, unreadable); without it, the English catalog's.
export function createBrowserPictureGallery({stores,keeper,decodeGif=null,i18n=createBrowserI18n()}){
 async function items(){
  const [frames,shots]=await Promise.all([stores.pictures.catalog(),stores.photos.catalog()]);
  return[...frames.map(row=>({kind:'frame',key:row.id,format:'bmp',alpha:false,room:null,...row})),...shots.map(row=>({kind:'photo',format:FORMAT(row.name),...row}))].sort(newest);
 }
 const watchers=new Set(),watch=listener=>{watchers.add(listener);return()=>watchers.delete(listener);};
 const gone=item=>{for(const listener of [...watchers])listener(item);return Object.assign(Error(i18n.t('pictureGallery.gone')),{code:'gone'});};
 // The stored picture an item names, or null: a frame picture by its content ID; a photo by its name only while that
 // name still holds the content listed (a deleted photo's number is free, and the game's next photo takes it).
 async function stored(item,options){const found=item.kind==='frame'?await stores.pictures.read(item.id,options):await stores.photos.read(item.key,options);return found&&(item.kind==='frame'||found.id===item.id)?found:null;}
 // The file as stored, rebuilt (a package unpacked in the codec worker).
 async function file(item){const found=await stored(item);if(!found)throw gone(item);return found.bytes;}
 async function bmp(item){
  const bytes=await file(item),format=item.kind==='photo'?FORMAT(item.name):'bmp';
  if(format==='png'){if(bytes[25]!==6)return browserPngToBmp(bytes);const {width,height,rgba}=browserPictureGalleryPngPixels(bytes);return browserPictureGalleryBmp(width,height,rgba);} //a Transparent photo: on its fill
  if(format==='gif'){if(!decodeGif)throw Error(i18n.t('pictureGallery.gifUnavailable'));const {width,height,rgba}=await decodeGif(bytes);return browserPictureGalleryBmp(width,height,rgba);}
  if(format==='jxl'){const {width,height,rgba}=await decoded(bytes);return browserPictureGalleryBmp(width,height,rgba);} //decoded in the codec worker; a Transparent photo on its fill
  return bytes;
 }
 // A JPEG XL photo's pixels, decoded in the codec worker (a damaged file: no pixels).
 async function decoded(bytes){const picture=await keeper.pixels(bytes);if(!picture)throw Error(i18n.t('pictureGallery.unreadable'));return picture;}
 const pixels=async item=>{const bytes=await file(item);return item.kind==='photo'&&FORMAT(item.name)==='jxl'?decoded(bytes):browserPictureGalleryPngPixels(bytes);};
 async function download(item,format='jxl'){
  const own=item.kind==='photo'?FORMAT(item.name):'bmp',made=(bytes,extension,flat=false)=>({bytes,type:'image/'+extension,extension,flat,instead:false});
  if(own==='jxl'&&format==='png'&&item.alpha===true){
   const {width,height,rgba}=await pixels(item);
   if(ArrayBuffer.isView(rgba)&&!Object.hasOwn(rgba,'buffer')&&
      (Object.getPrototypeOf(rgba)===Uint8Array.prototype||Object.getPrototypeOf(rgba)===Uint8ClampedArray.prototype)&&rgba.buffer instanceof ArrayBuffer)
    return made(encodePhotoRgbaPng(width,height,rgba),'png');
   // A delegated or shared pixel source can change between reads. Preserve
   // the original mask-first and bottom-up colour sampling for these sources.
   const clear=new Uint8Array(width*height);for(let p=0;p<clear.length;p++)clear[p]=rgba[p*4+3]===0?1:0;
   return made(encodePhotoPng(browserPictureGalleryBmp(width,height,rgba).subarray(14),{width,height,clear}),'png');
  }
  if(format==='jxl'&&own!=='jxl'){
   const found=await stored(item,{packed:true});if(!found)throw gone(item);const parts=found.jxl?readBrowserPictureJxlPackage(found.jxl):null;
   return parts&&parts.recipe?.streams===undefined?made(parts.jxl.slice(),'jxl'):{...await download(item,'png'),instead:true};
  }
  if(format===own)return made(await file(item),own);
  const picture=await bmp(item),flat=item.alpha===true&&format!=='png';
  return format==='bmp'?made(picture,'bmp',flat):format==='gif'?made(encodePhotoGif(picture.subarray(14)),'gif',flat):made(encodePhotoPng(picture.subarray(14)),'png');
 }
 async function annotate(item,{label,favorite}={}){
  const change={...(label!==undefined?{label:browserPictureGalleryLabel(label)}:{}),...(favorite!==undefined?{favorite:favorite===true}:{})};
  if(!(item.kind==='frame'?await stores.pictures.annotate({id:item.id,...change}):await stores.photos.annotate({key:item.key,expectedId:item.id,...change})))throw gone(item);
 }
 async function remove(item){
  try{
   const ok=item.kind==='frame'?await stores.pictures.remove(item.id):await stores.photos.remove({key:item.key,expectedId:item.id});
   return{ok,code:'gone'};
  }catch(error){if(error?.code==='favorite')return{ok:false,code:'favorite'};throw error;}
 }
 // Every item's file in one ZIP (STORE members, as the player backup's), one picture read at a time; progress(done,
 // all). A picture that cannot be read is left out and named in skipped; instead counts those given as PNG for JPEG XL.
 async function zip(list,{progress=()=>{},signal=null,format='jxl'}={}){
  const writer=createBackupArchiveWriter(),taken=new Set(),skipped=[];let done=0,instead=0;
  for(const item of list){signal?.throwIfAborted();let made;try{made=await download(item,format);}catch{skipped.push(item);progress(++done,list.length);continue;}if(made.instead)instead++;
   writer.add((item.kind==='photo'?'Photos/':'Frame Pictures/')+browserPictureGalleryName(item,taken,made.extension),{bytes:made.bytes,size:made.bytes.length,crc:crc32(made.bytes)});progress(++done,list.length);}
  return{file:new File(list.length>skipped.length?writer.finish():[],backupArchiveFilename('petz-pictures'),{type:'application/zip'}),skipped,count:list.length-skipped.length,instead};
 }
 // A thumbnail's pixels: the stored one, or for a package without one (a browser that has not packed it yet) one made
 // from the package in the codec worker, kept nowhere; null for a picture still in its old form (the panel then asks
 // the page's own decoder). A JPEG XL photo without one: its own pixels.
 async function thumbnail(item){
  if(item.thumb)return keeper.pixels(item.thumb);
  if(item.kind==='photo'&&item.format==='jxl')return decoded(await file(item)); //a JPEG XL photo stored without one: the picture itself
  if(!item.packed)return null;
  const found=await stored(item,{packed:true}),small=found?.jxl?await keeper.thumb(found.jxl,{background:false}):null;
  return small?keeper.pixels(small):null;
 }
 return{items,file,bmp,pixels,download,annotate,remove,zip,thumbnail,watch,name:browserPictureGalleryName};
}
