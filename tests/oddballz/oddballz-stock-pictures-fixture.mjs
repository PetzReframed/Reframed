import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {BROWSER_PICTURE_JXL_FORMAT,browserPictureJxlUnpack,loadBrowserPictureJxl} from '../../web/shared/browser-picture-jxl.js';
import {oddballzSheetFrames,readOddballzFilmstrip,readOddballzFrameTable} from '../../web/oddballz/art.js';

const tree=new URL('../../resources/oddballz/',import.meta.url);
const read=path=>readFileSync(new URL(path,tree));
const json=path=>JSON.parse(read(path).toString('utf8'));

export async function openStockOddballzPictures(){
 await loadBrowserPictureJxl();
 const index=json('index.json'),modules=new Map();
 const files=new Map(index.files.map(row=>[row.install,row]));
 function decode(row,path){
  const {palette,...recipe}=row.picture;
  recipe.format=BROWSER_PICTURE_JXL_FORMAT;
  if(palette)recipe.head+=index.pictures.palettes[palette];
  return browserPictureJxlUnpack({recipe,jxl:read(path)},{trusted:true});
 }
 return{
  texturePaths:[...files.keys()].filter(path=>/^art\/textures\/[A-Z0-9_]{1,8}\.bmp$/i.test(path)).sort(),
  bitmap(path){
   const row=files.get(path);
   assert.ok(row?.picture,'missing packaged bitmap '+path);
   return decode(row,row.tree);
  },
  moduleBitmap(folder,stem){
   if(!modules.has(folder))modules.set(folder,json(folder+'/module.json').entries);
   const type=typeof stem==='number'?2:'BMP';
   const row=modules.get(folder).find(entry=>entry.type===type&&entry.name===stem);
   assert.ok(row?.picture,'missing module bitmap '+folder+'/'+stem);
   const bytes=decode(row,folder+'/'+row.file);
   assert.equal(createHash('sha256').update(type===2?bytes.subarray(14):bytes).digest('hex'),row.sha256);
   return bytes;
  },
  filmstrip(folder,name){
   if(!modules.has(folder))modules.set(folder,json(folder+'/module.json').entries);
   const row=modules.get(folder).find(entry=>entry.type==='FLM'&&entry.name===name);
   assert.ok(row?.picture,'missing packaged filmstrip '+folder+'/'+name);
   const header=read(folder+'/'+row.note.frames),sheet=decode(row,folder+'/'+row.file);
   const pixels=oddballzSheetFrames(readOddballzFrameTable(header),sheet);
   assert.equal(createHash('sha256').update(pixels).digest('hex'),row.sha256,name+' filmstrip pixels');
   return readOddballzFilmstrip(header,pixels);
  }
 };
}
