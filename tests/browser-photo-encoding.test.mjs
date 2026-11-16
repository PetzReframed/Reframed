import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
import {encodePhotoPng,encodePhotoGif,readPhotoDib,validateEncodedPhoto} from '../web/browser-photo-encoding.js';
import {createBrowserPhotoFormatSettings,BROWSER_PHOTO_FORMAT_KEY} from '../web/browser-photo-format-settings.js';
function dib(width,height,rgb,topDown=false){const stride=Math.ceil(width*3/4)*4,raw=new Uint8Array(40+stride*height),d=new DataView(raw.buffer);d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,topDown?-height:height,true);d.setUint16(12,1,true);d.setUint16(14,24,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=40+(topDown?y:height-1-y)*stride+x*3,q=(y*width+x)*3;raw.set([rgb[q+2],rgb[q+1],rgb[q]],p);}return raw;}
test('independent Windows image decoder preserves PNG and <=256-colour GIF pixels, orientation, odd stride and single image',{skip:process.platform!=='win32'&&'Requires Windows PowerShell and System.Drawing'},()=>{
 const folder=mkdtempSync(join(tmpdir(),'petz-camera-')),expect=new Map();try{
  for(const[n,w,h,colors,top]of[['one',1,1,1,false],['odd',7,5,5,false],['full',257,3,256,true],['truecolor',32,32,1024,false]]){
   const rgb=Uint8Array.from({length:w*h*3},(_,i)=>{const p=Math.floor(i/3)%colors,c=i%3;return colors>256?[((p%16)*17),((Math.floor(p/16)%16)*17),(Math.floor(p/256)*85)][c]:[(p*97)%256,(p*47)%256,(p*13)%256][c];}),raw=dib(w,h,rgb,top);
   for(const[ext,encode]of[['png',encodePhotoPng],['gif',encodePhotoGif]]){const bytes=encode(raw);validateEncodedPhoto(bytes,ext);assert.deepEqual(bytes,encode(raw),'deterministic');const name=n+'.'+ext;writeFileSync(join(folder,name),bytes);expect.set(name,{w,h,rgb,exact:ext==='png'||colors<=256});}
  }
  const run=spawnSync('powershell.exe',['-NoProfile','-File',fileURLToPath(new URL('./decode_browser_photo.ps1',import.meta.url)),'-Folder',folder],{encoding:'utf8',maxBuffer:1024*1024});assert.equal(run.status,0,run.error?.message??run.stderr);const rows=JSON.parse(run.stdout);assert.equal(rows.length,expect.size);
  for(const row of rows){const e=expect.get(row.name);assert.deepEqual([row.width,row.height],[e.w,e.h]);assert.equal(row.frames,1);if(e.exact)assert.deepEqual(row.pixels,[...e.rgb],row.name);else{const mse=row.pixels.reduce((sum,v,i)=>sum+(v-e.rgb[i])**2,0)/e.rgb.length;assert.ok(mse<500,`truecolour GIF mean square error ${mse}`);assert.ok(new Set(row.pixels.map((_,i)=>i%3?null:row.pixels.slice(i,i+3).join(',')).filter(Boolean)).size<=256);}}
 }finally{rmSync(folder,{recursive:true,force:true});}
});
// These encoder checks run on every platform; only the independent System.Drawing oracle above needs Windows.
test('PNG and GIF encoding preserves DIB orientation and is deterministic for odd strides, full palettes and truecolour',()=>{
 for(const[w,h,colors]of[[1,1,1],[7,5,5],[257,3,256],[32,32,1024]]){
  const rgb=Uint8Array.from({length:w*h*3},(_,i)=>{const p=Math.floor(i/3)%colors;return[(p%16)*17,(Math.floor(p/16)%16)*17,Math.floor(p/256)*85][i%3];});
  const bottom=dib(w,h,rgb),top=dib(w,h,rgb,true);assert.deepEqual(readPhotoDib(bottom).rgb,rgb);assert.deepEqual(readPhotoDib(top).rgb,rgb);
  for(const[format,encode]of[['png',encodePhotoPng],['gif',encodePhotoGif]]){const bytes=encode(bottom);validateEncodedPhoto(bytes,format);assert.deepEqual(bytes,encode(top),format+' orientation');assert.deepEqual(bytes,encode(bottom),format+' deterministic');}
 }
});
test('DIB validator rejects compressed, wrong-bit-depth, truncated and unbounded images before encoding',()=>{const raw=dib(2,2,new Uint8Array(12));for(const[offset,value]of[[0,108],[4,0],[8,0],[12,2],[14,8],[16,1],[32,1]]){const b=raw.slice(),d=new DataView(b.buffer);if(offset===12||offset===14)d.setUint16(offset,value,true);else d.setUint32(offset,value,true);assert.throws(()=>readPhotoDib(b));}assert.throws(()=>readPhotoDib(raw.subarray(0,45)));});
test('photo setting defaults JPEG XL, validates options and persists through the same service',()=>{const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},setting=createBrowserPhotoFormatSettings({storage}),seen=[];assert.equal(setting.format,'jxl');assert.equal(values.size,0);setting.subscribe(x=>seen.push(x));setting.set('bmp');assert.equal(createBrowserPhotoFormatSettings({storage}).format,'bmp');setting.set('png');assert.equal(values.get(BROWSER_PHOTO_FORMAT_KEY),'png');assert.deepEqual(seen,['bmp','png']);assert.throws(()=>setting.set('jpeg'));assert.equal(setting.format,'png');values.set(BROWSER_PHOTO_FORMAT_KEY,'garbage');assert.equal(createBrowserPhotoFormatSettings({storage}).format,'jxl');});

function crc(bytes){let n=0xffffffff;for(const x of bytes){n^=x;for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;}return(n^0xffffffff)>>>0;}
function fixChunk(bytes,offset){const v=new DataView(bytes.buffer),n=v.getUint32(offset);v.setUint32(offset+8+n,crc(bytes.subarray(offset+4,offset+8+n)));}
test('PNG storage validation rejects oversized expansion and invalid Adler even with valid chunk CRC',()=>{
 const png=encodePhotoPng(dib(32,32,new Uint8Array(3072))),small=png.slice(),v=new DataView(small.buffer);v.setUint32(16,1);v.setUint32(20,1);fixChunk(small,8);assert.throws(()=>validateEncodedPhoto(small,'png'),/Malformed/);
 const corrupt=png.slice(),view=new DataView(corrupt.buffer),idat=33,n=view.getUint32(idat);corrupt[idat+8+n-1]^=1;fixChunk(corrupt,idat);assert.throws(()=>validateEncodedPhoto(corrupt,'png'),/Malformed/);
 assert.throws(()=>validateEncodedPhoto(png,'gif'));assert.throws(()=>validateEncodedPhoto(png.subarray(0,png.length-1),'png'));
});
test('GIF storage validation rejects truncated data and dimensions inconsistent with decoded pixels',()=>{
 const gif=encodePhotoGif(dib(4,4,new Uint8Array(48)));validateEncodedPhoto(gif,'gif');const small=gif.slice(),v=new DataView(small.buffer),image=13+3*(2<<(small[10]&7));v.setUint16(6,1,true);v.setUint16(image+5,1,true);assert.throws(()=>validateEncodedPhoto(small,'gif'));assert.throws(()=>validateEncodedPhoto(gif.subarray(0,gif.length-2),'gif'));
});
test('a Transparent photo is an RGBA PNG: alpha 0 where the mask says nothing was drawn, the colours as in the opaque PNG; a mask of another size is refused',async()=>{
 const {unzlibSync}=await import('../web/vendor/fflate.js'),w=5,h=3,rgb=Uint8Array.from({length:w*h*3},(_,i)=>(i*37)&255),raw=dib(w,h,rgb),clear=Uint8Array.from({length:w*h},(_,i)=>Number(i%4===0));
 const png=encodePhotoPng(raw,{width:w,height:h,clear});validateEncodedPhoto(png,'png');assert.deepEqual([png[24],png[25]],[8,6]);
 const view=new DataView(png.buffer,png.byteOffset,png.length),size=view.getUint32(33),rows=unzlibSync(png.subarray(41,41+size));assert.equal(rows.length,h*(w*4+1));
 for(let y=0;y<h;y++){assert.equal(rows[y*(w*4+1)],0);for(let x=0;x<w;x++){const s=y*(w*4+1)+1+x*4,p=y*w+x;assert.deepEqual([...rows.subarray(s,s+4)],[rgb[p*3],rgb[p*3+1],rgb[p*3+2],clear[p]?0:255]);}}
 assert.equal(encodePhotoPng(raw)[25],2,'without a mask the PNG is RGB as before');assert.deepEqual(encodePhotoPng(raw,null),encodePhotoPng(raw));
 for(const mask of [{width:w+1,height:h,clear},{width:w,height:h,clear:clear.subarray(1)},{width:w,height:h,clear:[...clear]}])assert.throws(()=>encodePhotoPng(raw,mask),/mask does not match/);
 // Storage takes the RGBA form and still refuses what the writer does not make.
 const grey=png.slice();grey[25]=4;assert.throws(()=>validateEncodedPhoto(grey,'png'),/Malformed png/);const cut=png.slice(0,png.length-13);assert.throws(()=>validateEncodedPhoto(cut,'png'),/Malformed png/);
});
