import {createGamePhotoGallery} from '../shared/browser-game-photo-gallery.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
import {browserPictureJxlLayout} from '../shared/browser-picture-jxl.js';
import {encodePhotoRgbPng} from '../shared/browser-photo-encoding.js';
import {ODDBALLZ_GALLERY_DATABASE,listOddballzAutoPhotos,readOddballzAutoPhoto} from './storage.js';

// Old Playpen captures used a bottom-up, 256-color DIB.
function archivePng(bytes){
 const {width,height,bits,topDown,stride,palette,colours,pixels}=browserPictureJxlLayout(bytes);
 if(bits!==8)throw Error('Unsupported archived Oddballz photo.');
 const rgb=new Uint8Array(width*height*3);
 for(let y=0,p=0;y<height;y++){
  const row=pixels+(topDown?y:height-1-y)*stride;
  for(let x=0;x<width;x++,p+=3){
   const index=bytes[row+x];if(index>=colours)throw Error('Invalid Oddballz photo palette index.');
   const color=palette+index*4;rgb[p]=bytes[color+2];rgb[p+1]=bytes[color+1];rgb[p+2]=bytes[color];
  }
 }
 return encodePhotoRgbPng({width,height,rgb});
}

// The Playpen has photos only: the gallery both games keep such photos in (../shared/browser-game-photo-gallery.js), in
// Oddballz's own database, numbered oddz<n>.jxl and taken in the Playpen.
export function createOddballzPhotoGallery({indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper(),now=Date.now,
 BroadcastChannel=globalThis.BroadcastChannel,onArchiveError=error=>console.warn(error)}={}){
 // Only the first listing opens the old album. Process one original at a time;
 // the receipt survives edits and deletion, and committing it with the new
 // photo prevents duplicate imports from two tabs. Originals stay intact.
 async function importArchive(use){
  let names;
  try{names=await listOddballzAutoPhotos({indexedDB});}
  catch(error){onArchiveError(error);return false;}
  let complete=true;
  for(const name of names){
   try{
    const blob=await readOddballzAutoPhoto(name,{indexedDB});if(!blob)continue;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const source=name+'/'+Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
    await use(async store=>{
     if(await store.hasImported(source))return;
     const result=await store.commitNumbered({prefix:'oddz',preferred:Number(name.slice(4,-4)),limit:32767,
      source,bytes:archivePng(bytes),stat:{ctime:0,mtime:0},room:'Playpen'});
     if(!result)throw Error('The photo album is full.');
    });
   }catch(error){complete=false;onArchiveError(new Error('Could not import '+name+'. The archived original is still available.',{cause:error}));}
  }
  return complete;
 }
 return createGamePhotoGallery({name:ODDBALLZ_GALLERY_DATABASE,prefix:'oddz',limit:258,room:'Playpen',archiveImports:true,
  prepare:importArchive,indexedDB,keeper,now,BroadcastChannel});
}
