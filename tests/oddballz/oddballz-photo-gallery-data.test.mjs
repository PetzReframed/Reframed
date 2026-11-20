import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedIndexedDB} from '../shared/shared-tab-idb-model.mjs';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {createOddballzPhotoGallery} from '../../web/oddballz/photo-gallery-data.js';
import {ODDBALLZ_GALLERY_DATABASE,ODDBALLZ_PHOTO_DATABASE,readOddballzAutoPhoto} from '../../web/oddballz/storage.js';
import {BROWSER_PHOTO_DATABASE} from '../../web/shared/browser-native-photo-storage.js';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {browserPictureGalleryBmp} from '../../web/shared/browser-picture-gallery.js';
import {encodePhotoPng} from '../../web/shared/browser-photo-encoding.js';
import {browserPictureJxlFile,loadBrowserPictureJxl} from '../../web/shared/browser-picture-jxl.js';

function storageOrigin(){
 const model=sharedIndexedDB(),legacy=idbModel(),keeper=createBrowserPictureKeeper({Worker:null,quiet:0});
 const db=id=>({open(name,version){
   if(name===ODDBALLZ_PHOTO_DATABASE)return legacy.indexedDB.open(name,version);
   assert.equal(name,ODDBALLZ_GALLERY_DATABASE);
   assert.notEqual(name,BROWSER_PHOTO_DATABASE);
   return model.indexedDB(id).open(name,version);
 }});
 const tab=(id,options={})=>createOddballzPhotoGallery({indexedDB:db(id),keeper,BroadcastChannel:null,...options});
 return{model,legacy,keeper,db,tab};
}

test('Oddballz saves numbered lossless JPEG XL photos in its own Petz gallery with thumbnails and guarded edits',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const {model,tab}=storageOrigin();
 const a=tab(1),b=tab(2);
 const red=Uint8Array.of(255,0,0,255,0,0,255,255),blue=Uint8Array.of(0,0,255,255,255,0,0,255);
 const capture=rgba=>encodePhotoPng(browserPictureGalleryBmp(2,1,rgba).subarray(14));
 const first=capture(red),second=capture(blue);
 const [one,two]=await Promise.all([a.save(first,{limit:2}),b.save(second,{limit:2})]);
 assert.deepEqual([one.name,two.name].sort(),['oddz0.jxl','oddz1.jxl']);
 assert.equal(await b.save(first,{limit:2}),null);
 const rows=model.rows('files');
 for(const row of rows){assert.ok(browserPictureJxlFile(row.bytes));assert.ok(browserPictureJxlFile(row.thumb));assert.equal(row.jxl,undefined);}
 const item=(await b.items()).find(item=>item.name===one.name);
 assert.deepEqual([item.kind,item.format,item.width,item.height,item.damaged],['photo','jxl',2,1,false]);
 assert.deepEqual([...(await b.pixels(item)).rgba],[...red]);assert.ok(await b.thumbnail(item));
 assert.deepEqual((await b.download(item)).bytes,one.file);
 await a.annotate(item,{label:'First hatch',favorite:true});
 const restored=(await tab(3).items()).find(photo=>photo.key===item.key);
 assert.deepEqual([restored.label,restored.favorite],['First hatch',true]);
 assert.deepEqual(await b.remove(item),{ok:false,code:'favorite'});
 await b.annotate(item,{favorite:false});assert.deepEqual(await b.remove(item),{ok:true});
 assert.equal((await b.save(second,{limit:2})).name,one.name);
 assert.deepEqual(await a.remove(item),{ok:false,code:'gone'});
 await assert.rejects(a.annotate(item,{favorite:true}),error=>error.code==='gone');
});

test('an unavailable legacy album leaves current JPEG XL photos visible and can be retried',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const {db,tab,legacy}=storageOrigin(),storage=db(1);
 let denied=true,attempts=0;
 const errors=[];
 const gallery=tab(1,{onArchiveError:e=>errors.push(e),indexedDB:{open(name,version){
  if(name===ODDBALLZ_PHOTO_DATABASE){
   attempts++;
   if(denied)throw new DOMException('Legacy database is unavailable','InvalidStateError');
  }
  return storage.open(name,version);
 }}});
 const png=encodePhotoPng(browserPictureGalleryBmp(1,1,Uint8Array.of(10,20,30,255)).subarray(14));
 const saved=await gallery.save(png),names=async()=>(await gallery.items()).map(item=>item.name);
 assert.equal(attempts,0);
 assert.deepEqual(await names(),[saved.name]);
 assert.equal(errors.length,1);
 denied=false;
 assert.deepEqual(await names(),[saved.name]);assert.deepEqual(await names(),[saved.name]);
 assert.equal(attempts,2,'a successful archive scan is shared for the rest of this visit');
 assert.deepEqual(legacy.trace,[['keys']]);
});

test('default Oddballz gallery limit admits oddz257.jxl and preserves existing shots when full',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const {model,tab}=storageOrigin(),gallery=tab(1);
 const png=encodePhotoPng(browserPictureGalleryBmp(1,1,Uint8Array.of(255,255,255,255)).subarray(14));
 assert.equal((await gallery.save(png)).name,'oddz0.jxl');
 const [original]=model.rows('files');
 for(let n=1;n<257;n++){
  const name='oddz'+n+'.jxl';
  model.put('files',{...original,ordinal:1000+n,key:name,name});
 }
 assert.equal((await gallery.save(png)).name,'oddz257.jxl');
 assert.equal(await gallery.save(png),null);
 assert.equal(model.rows('files').length,258);
 assert.deepEqual(model.rows('files').find(row=>row.key===original.key),original);
});

test('first Oddballz gallery listing imports an archived indexed photo once across tabs and retries a failed conversion',async()=>{
 await loadBrowserPictureJxl({encoder:true});
 const {db,legacy,model,keeper,tab}=storageOrigin(),options={indexedDB:db(1)};
 const bmp=new Uint8Array(14+40+1024+8),v=new DataView(bmp.buffer);
 v.setUint16(0,0x4d42,true);v.setUint32(2,bmp.length,true);v.setUint32(10,1078,true);
 v.setUint32(14,40,true);v.setInt32(18,1,true);v.setInt32(22,2,true);v.setUint16(26,1,true);v.setUint16(28,8,true);
 bmp.set([23,17,211,0,83,51,7,0],58);bmp[1078]=1;bmp[1082]=2;
 legacy.rows.set('oddz0.bmp',new Blob([bmp],{type:'image/bmp'}));
 const a=tab(1),png=encodePhotoPng(browserPictureGalleryBmp(1,1,Uint8Array.of(255,255,255,255)).subarray(14));
 assert.equal((await a.save(png)).name,'oddz0.jxl');
 assert.equal(model.rows('imports').length,0,'taking a photo leaves migration until the album opens');
 const errors=[],denied=tab(2,{keeper:{...keeper,photo:async()=>({reason:'codec failure'})},onArchiveError:e=>errors.push(e)});
 assert.equal((await denied.items()).length,1);assert.match(errors[0].message,/oddz0\.bmp/);
 assert.equal(model.rows('imports').length,0);
 const [first,other]=await Promise.all([a.items(),tab(3).items()]);
 assert.deepEqual(first.map(i=>i.name).sort(),['oddz0.jxl','oddz1.jxl']);assert.equal(other.length,2);
 const restored=first.find(i=>i.name==='oddz1.jxl');
 assert.deepEqual([...(await a.pixels(restored)).rgba],[7,51,83,255,211,17,23,255]);
 assert.equal(model.rows('imports').length,1);
 await a.annotate(restored,{label:'Old playpen',favorite:true});
 assert.deepEqual(await a.remove(restored),{ok:false,code:'favorite'});
 await a.annotate(restored,{favorite:false});assert.deepEqual(await a.remove(restored),{ok:true});
 assert.deepEqual((await tab(4).items()).map(i=>i.name),['oddz0.jxl']);
 assert.deepEqual(new Uint8Array(await (await readOddballzAutoPhoto('oddz0.bmp',options)).arrayBuffer()),bmp);
});
