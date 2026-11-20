import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BROWSER_PICTURE_JXL_FORMAT,loadBrowserPictureJxl,browserPictureJxlUnpack} from '../../web/shared/browser-picture-jxl.js';
// Every picture of the asset tree, rebuilt as the build rebuilds it (tools/petz/assets/pictures.py), with the game's own
// module and the vendored decoder: each .jxl a module.json row or an index.json "files" row records ("picture"), its
// recipe completed with the colour table index.json keeps for it. The bitmap must be the one the record names: the
// file row's size and SHA-256, a BMP resource's, or for an RT_BITMAP resource those of the packed DIB (the bitmap
// without its 14-byte file header); a filmstrip sheet is checked against its recipe alone. Without resources/petz/ (the
// asset-free CI checkout) it is skipped.
const ROOT=fileURLToPath(new URL('../..',import.meta.url)),ASSETS=path.join(ROOT,'resources','petz');
const present=existsSync(path.join(ASSETS,'index.json')),sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
test('every picture of the asset tree rebuilds the bitmap its record names',{skip:!present&&'resources/petz/ is not in this checkout'},async t=>{
 await loadBrowserPictureJxl();
 const index=JSON.parse(readFileSync(path.join(ASSETS,'index.json'),'utf8')),{format,palettes}=index.pictures,items=[];
 assert.equal(format,BROWSER_PICTURE_JXL_FORMAT);
 for(const module of index.modules)for(const row of JSON.parse(readFileSync(path.join(ASSETS,module.tree,'module.json'),'utf8')).entries)if(row.picture)items.push([`${module.tree}/${row.file}`,row.picture,row.type===2?14:row.type==='BMP'?0:null,row]);
 for(const row of index.files)if(row.picture)items.push([row.tree,row.picture,0,row]);
 const totals={pictures:0,bitmaps:0,jxl:0,byDepth:{}},seen=new Map();
 for(const [name,record,skip,row]of items){
  assert.match(name,/\.jxl$/,name);
  const {palette,...rest}=record,recipe={format,...rest};
  if(palette!==undefined){assert.equal(typeof palettes[palette],'string',name);recipe.head+=palettes[palette];}
  const jxl=new Uint8Array(readFileSync(path.join(ASSETS,name))),key=sha256(jxl)+JSON.stringify(recipe);
  let bitmap=seen.get(key);
  if(!bitmap){bitmap=browserPictureJxlUnpack({recipe,jxl},{trusted:true});seen.set(key,bitmap);
   await new Promise(resolve=>setImmediate(resolve));} //a codec instance is collected only after a turn of the event loop
  assert.equal(bitmap.length,record.size,name);
  if(skip!==null){assert.equal(bitmap.length-skip,row.size,name);assert.equal(sha256(bitmap.subarray(skip)),row.sha256,name);}
  const depth=totals.byDepth[record.bits]??={pictures:0,bitmaps:0,jxl:0};
  for(const part of[totals,depth]){part.pictures++;part.bitmaps+=bitmap.length;part.jxl+=jxl.length;}
 }
 t.diagnostic(JSON.stringify({...totals,different:seen.size,palettes:Object.keys(palettes).length}));
 assert.ok(totals.pictures>0);
});
