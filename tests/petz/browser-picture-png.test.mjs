import test from 'node:test';import assert from 'node:assert/strict';
import {zlibSync} from '../../web/vendor/fflate.js';
import {browserPngToBmp,browserPictureKind,BROWSER_PICTURE_PNG_MAX_BYTES} from '../../web/shared/browser-picture-png.js';
import {encodePhotoPng} from '../../web/shared/browser-photo-encoding.js';
import {browserPictureGalleryPngPixels} from '../../web/shared/browser-picture-gallery.js';
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data=[]){data=Uint8Array.from(data);const out=new Uint8Array(data.length+12),v=new DataView(out.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);out.set(data,8);let crc=0xffffffff;for(let i=4;i<out.length-4;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8);v.setUint32(out.length-4,(crc^0xffffffff)>>>0);return out;}
const ihdr=(w,h,depth,color,interlace=0)=>{const b=new Uint8Array(13),v=new DataView(b.buffer);v.setUint32(0,w);v.setUint32(4,h);b[8]=depth;b[9]=color;b[12]=interlace;return chunk('IHDR',b);};
const png=(...chunks)=>{const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),...chunks],out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
// rows: raw scanlines without filter bytes; filters: one filter type per row, applied here.
function filtered(rows,bpp,filters){const out=[];rows.forEach((r,y)=>{const f=filters[y%filters.length],prev=y?rows[y-1]:new Uint8Array(r.length);out.push(f);for(let i=0;i<r.length;i++){const a=i>=bpp?r[i-bpp]:0,b=prev[i],c=i>=bpp?prev[i-bpp]:0,q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c),pred=[0,a,b,(a+b)>>1,pa<=pb&&pa<=pc?a:pb<=pc?b:c][f];out.push((r[i]-pred)&255);}});return Uint8Array.from(out);}
const image=(w,h,depth,color,rows,bpp,filters=[0],extra=[])=>png(ihdr(w,h,depth,color),...extra,chunk('IDAT',zlibSync(filtered(rows.map(r=>Uint8Array.from(r)),bpp,filters))),chunk('IEND'));
const pixels=bmp=>{const v=new DataView(bmp.buffer,bmp.byteOffset),w=v.getInt32(18,true),h=v.getInt32(22,true),stride=(w*3+3)&~3,rows=[];for(let y=h-1;y>=0;y--){const row=[];for(let x=0;x<w;x++){const p=54+y*stride+x*3;row.push([bmp[p+2],bmp[p+1],bmp[p]]);}rows.push(row);}return rows;};

test('the gallery and picture picker borrow one private IDAT and copy split or shared chunks',()=>{
 const w=3,h=2,rgba=Uint8Array.of(0,1,2,0,10,20,30,128,9,8,7,255,31,42,53,255,64,75,86,128,255,254,253,0);
 const stream=zlibSync(filtered([rgba.subarray(0,12),rgba.subarray(12)],4,[0]));
 const expectedBmp=[[ [255,255,255],[132,137,142],[9,8,7] ],[ [31,42,53],[159,165,170],[255,255,255] ]];
 for(const kind of ['single','split','shared','delegated']){
  const chunks=kind==='split'?[stream.subarray(0,7),stream.subarray(7)]:[stream];
  const file=png(ihdr(w,h,8,6),...chunks.map(p=>chunk('IDAT',p)),chunk('IEND'));
  const buffer=kind==='shared'?new SharedArrayBuffer(file.length+8):new ArrayBuffer(file.length+8);
  const input=new Uint8Array(buffer,4,file.length);input.set(file);
  if(kind==='delegated')Object.defineProperty(input,'subarray',{value(start,end){
   const part=Uint8Array.prototype.subarray.call(this,start,end);
   if(start===41)Object.defineProperty(part,'subarray',{value(){throw Error('delegated IDAT view reached inflater');}});
   return part;
  }});
  const original=Uint8Array.prototype.set;let copied=0,bmp,shown;
  try{
   Uint8Array.prototype.set=function(source,offset){if(source.buffer===buffer&&this.length===stream.length)copied+=source.length;return original.call(this,source,offset);};
   bmp=browserPngToBmp(input);shown=browserPictureGalleryPngPixels(input);
  }finally{Uint8Array.prototype.set=original;}
  assert.deepEqual(input,file);input.fill(0);
  assert.deepEqual(pixels(bmp),expectedBmp);assert.deepEqual(shown,{width:w,height:h,rgba});
  assert.equal(copied,kind==='single'?0:2*stream.length,kind);
 }
});

test('a 3 by 2 RGB PNG becomes the exact 24-bit bottom-up BMP the game writes for a photo',()=>{
 const bmp=browserPngToBmp(image(3,2,8,2,[[1,2,3,4,5,6,7,8,9],[10,11,12,13,14,15,16,17,18]],3,[0,1]));
 assert.deepEqual([...bmp],[0x42,0x4d,78,0,0,0,0,0,0,0,54,0,0,0, 40,0,0,0,3,0,0,0,2,0,0,0,1,0,24,0,0,0,0,0,24,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
  12,11,10,15,14,13,18,17,16,0,0,0, 3,2,1,6,5,4,9,8,7,0,0,0]);
 assert.equal(browserPictureKind(bmp),'bmp');
});
test('every filter type and bit depth decodes to the same pixels',()=>{
 const rgb=Array.from({length:5},(_,y)=>Array.from({length:21},(_,i)=>(y*53+i*29+(i%3)*71)&255)),want=rgb.map(r=>Array.from({length:7},(_,x)=>r.slice(x*3,x*3+3)));
 for(const filters of [[0],[1],[2],[3],[4],[4,3,2,1,0]])assert.deepEqual(pixels(browserPngToBmp(image(7,5,8,2,rgb,3,filters))),want,String(filters));
 const wide=rgb.map(r=>r.flatMap(v=>[v,255-v]));assert.deepEqual(pixels(browserPngToBmp(image(7,5,16,2,wide,6,[4,1]))),want,'16-bit keeps the high byte');
 assert.deepEqual(pixels(browserPngToBmp(image(8,1,1,0,[[0b10110000]],1))),[[1,0,1,1,0,0,0,0].map(b=>[b*255,b*255,b*255])]);
 assert.deepEqual(pixels(browserPngToBmp(image(3,1,2,0,[[0b00011011]],1))),[[[0,0,0],[85,85,85],[170,170,170]]]);
 const plte=chunk('PLTE',[10,20,30,40,50,60,70,80,90]);assert.deepEqual(pixels(browserPngToBmp(image(3,1,4,3,[[0x01,0x20]],1,[0],[plte]))),[[[10,20,30],[40,50,60],[70,80,90]]]);
});
test('transparency is composited on white: round((c * a + 255 * (255 - a)) / 255)',()=>{
 assert.deepEqual(pixels(browserPngToBmp(image(3,1,8,6,[[255,0,0,0, 0,0,255,128, 9,8,7,255]],4))),[[[255,255,255],[127,127,255],[9,8,7]]]);
 assert.deepEqual(pixels(browserPngToBmp(image(2,1,8,4,[[0,0, 100,51]],2))),[[[255,255,255],[224,224,224]]]);
 const plte=chunk('PLTE',[1,2,3,4,5,6]),trns=chunk('tRNS',[0]);assert.deepEqual(pixels(browserPngToBmp(image(2,1,8,3,[[0,1]],1,[0],[plte,trns]))),[[[255,255,255],[4,5,6]]],'palette alpha; entries past tRNS are opaque');
 assert.deepEqual(pixels(browserPngToBmp(image(2,1,8,2,[[5,6,7,8,9,10]],3,[0],[chunk('tRNS',[0,5,0,6,0,7])]))),[[[255,255,255],[8,9,10]]],'RGB colour key');
 assert.deepEqual(pixels(browserPngToBmp(image(2,1,8,0,[[3,4]],1,[0],[chunk('tRNS',[0,4])]))),[[[3,3,3],[255,255,255]]],'grey colour key');
});
test('a photo the game saved as PNG converts back to the BMP pixels it would have saved',()=>{
 const w=5,h=3,stride=16,dib=new Uint8Array(40+stride*h),v=new DataView(dib.buffer);v.setUint32(0,40,true);v.setInt32(4,w,true);v.setInt32(8,h,true);v.setUint16(12,1,true);v.setUint16(14,24,true);v.setUint32(20,stride*h,true);
 for(let y=0;y<h;y++)for(let x=0;x<w*3;x++)dib[40+y*stride+x]=(x*37+y*91)&255;
 const bmp=browserPngToBmp(encodePhotoPng(dib));assert.deepEqual([...bmp.subarray(54)],[...dib.subarray(40)]);assert.deepEqual([...bmp.subarray(14,54)],[...dib.subarray(0,40)]);
});
test('broken, hostile, oversized and animated PNGs are refused with a reason',()=>{
 const good=image(2,2,8,2,[[1,2,3,4,5,6],[7,8,9,10,11,12]],3),reason=(bytes,want)=>assert.throws(()=>browserPngToBmp(bytes),e=>e.reason===want,want);
 reason(Uint8Array.of(1,2,3),'corrupt');reason(new TextEncoder().encode('not a picture at all'),'corrupt');reason(Uint8Array.of(0x42,0x4d,0,0),'corrupt');
 for(const n of [8,20,33,good.length-12,good.length-1])reason(good.subarray(0,n),'corrupt');
 const flipped=good.slice();flipped[40]^=1;reason(flipped,'corrupt');
 reason(png(ihdr(2,2,8,2),chunk('IDAT',zlibSync(new Uint8Array(13))),chunk('IEND')),'corrupt');
 reason(png(ihdr(2,2,8,2),chunk('IDAT',zlibSync(new Uint8Array(15))),chunk('IEND')),'corrupt');
 reason(png(ihdr(2,2,8,2),chunk('IDAT',Uint8Array.of(1,2,3,4)),chunk('IEND')),'corrupt');
 reason(png(ihdr(1,1,8,2),chunk('IDAT',zlibSync(Uint8Array.of(9,0,0,0))),chunk('IEND')),'corrupt');
 reason(png(ihdr(1,1,8,3),chunk('IDAT',zlibSync(Uint8Array.of(0,0))),chunk('IEND')),'corrupt');
 reason(png(ihdr(1,1,8,2),chunk('ZZZZ',[1]),chunk('IDAT',zlibSync(Uint8Array.of(0,0,0,0))),chunk('IEND')),'corrupt');
 reason(png(ihdr(1,1,3,2),chunk('IEND')),'corrupt');reason(png(ihdr(0,1,8,2),chunk('IEND')),'corrupt');
 reason(png(ihdr(4097,1,8,2),chunk('IEND')),'dimensions');reason(png(ihdr(2049,2049,8,2),chunk('IEND')),'dimensions');reason(png(ihdr(0x7fffffff,0x7fffffff,8,2),chunk('IEND')),'dimensions');
 reason(png(ihdr(2,2,8,2,2),chunk('IDAT',zlibSync(new Uint8Array(14))),chunk('IEND')),'corrupt'); //interlace methods are 0 and 1 (Adam7)
 reason(png(ihdr(1,1,8,2),chunk('acTL',[0,0,0,2,0,0,0,0]),chunk('IDAT',zlibSync(Uint8Array.of(0,0,0,0))),chunk('IEND')),'animated');
 const huge=new Uint8Array(BROWSER_PICTURE_PNG_MAX_BYTES+1);huge.set(good.subarray(0,8));reason(huge,'size');
 assert.equal(browserPngToBmp(image(2048,2048,8,0,[new Uint8Array(2048)].concat(Array(2047).fill(new Uint8Array(2048))),1)).length,54+6144*2048,'the largest accepted picture');
 assert.equal(browserPictureKind(good),'png');assert.equal(browserPictureKind(Uint8Array.of(0x47,0x49,0x46,0x38)),null);
});
test('the pickers convert only a PNG named .png and refuse a mismatched name with their own messages',async()=>{
 const {browserPictureFromPng}=await import('../../web/petz/browser-picture-picker.js'),{createBrowserI18n}=await import('../../web/shared/browser-i18n.js'),i18n=createBrowserI18n(),good=image(1,1,8,2,[[1,2,3]],3),bmp=browserPngToBmp(good);
 assert.deepEqual(browserPictureFromPng(good,'photo.PNG',i18n),bmp);assert.equal(browserPictureFromPng(bmp,'photo.bmp',i18n),null,'a BMP is left to the BMP path');assert.equal(browserPictureFromPng(Uint8Array.of(1,2,3),'notes.bmp',i18n),null);
 const message=(bytes,name,key)=>assert.throws(()=>browserPictureFromPng(bytes,name,i18n),{message:i18n.t(key)});
 message(good,'photo.bmp','picturePicker.unreadable');message(bmp,'photo.png','picturePicker.unreadable');message(new TextEncoder().encode('hello'),'photo.png','picturePicker.unreadable');message(good.subarray(0,40),'cut.png','picturePicker.unreadable');
 message(png(ihdr(5000,1,8,2),chunk('IEND')),'big.png','picturePicker.dimensionsLimit');message(png(ihdr(2,2,8,2,1),chunk('IEND')),'lace.png','picturePicker.unreadable');message(png(ihdr(1,1,8,2),chunk('acTL',[0,0,0,2,0,0,0,0]),chunk('IEND')),'anim.png','picturePicker.animated');
 for(const key of ['picturePicker.unreadable','picturePicker.animated','filePicker.pictures'])assert.notEqual(i18n.t(key),key,key);
});

// Interlaced (Adam7) pictures, made here: pass p of the PNG specification's seven holds the pixels at columns
// x0, x0+dx, ... of rows y0, y0+dy, ..., as an image of its own with its own filtering; a pass without pixels has no
// bytes. An image is px[y][x], one array of samples (each below 2**depth) per pixel.
const ADAM7=[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]],CHANNELS={0:1,2:3,3:1,4:2,6:4},KINDS=[[0,1],[0,2],[0,4],[0,8],[0,16],[2,8],[2,16],[3,1],[3,2],[3,4],[3,8],[4,8],[4,16],[6,8],[6,16]];
const packRow=(row,depth)=>{const samples=row.flat();if(depth===16)return Uint8Array.from(samples.flatMap(v=>[v>>8,v&255]));if(depth===8)return Uint8Array.from(samples);const out=new Uint8Array(Math.ceil(samples.length*depth/8));samples.forEach((v,i)=>{out[(i*depth)>>3]|=v<<(8-depth-((i*depth)&7));});return out;};
const step=(depth,color)=>Math.max(1,CHANNELS[color]*depth/8);
const plainData=(px,depth,color,filters)=>filtered(px.map(row=>packRow(row,depth)),step(depth,color),filters);
function passes(px){const w=px[0].length,h=px.length,out=[];for(const [x0,y0,dx,dy]of ADAM7){const rows=[];for(let y=y0;y<h;y+=dy){const row=[];for(let x=x0;x<w;x+=dx)row.push(px[y][x]);if(row.length)rows.push(row);}out.push(rows);}return out;}
function adam7Data(px,depth,color,filters){const parts=passes(px).map((rows,p)=>rows.length?filtered(rows.map(row=>packRow(row,depth)),step(depth,color),filters.map((_,i)=>filters[(i+p)%filters.length])):new Uint8Array()),out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;}
const file=(px,depth,color,interlace,data,extra=[])=>png(ihdr(px[0].length,px.length,depth,color,interlace),...extra,chunk('IDAT',zlibSync(data)),chunk('IEND'));
const plainPng=(px,depth,color,filters=[0],extra=[])=>file(px,depth,color,0,plainData(px,depth,color,filters),extra),adam7Png=(px,depth,color,filters=[0],extra=[])=>file(px,depth,color,1,adam7Data(px,depth,color,filters),extra);
// A repeatable picture: every sample from a small generator, so each size and kind has its own pixels.
function picture(w,h,depth,color,seed=1){let state=(seed*2654435761+w*97+h*89+depth*7+color)>>>0;const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>(32-depth);};return Array.from({length:h},()=>Array.from({length:w},()=>Array.from({length:CHANNELS[color]},next)));}
// The chunks a kind needs or may have: a full palette, and transparency (palette alpha, or a colour key taken from the picture).
function extras(px,depth,color,transparent){const out=[];if(color===3)out.push(chunk('PLTE',Array.from({length:3<<depth},(_,i)=>(i*37+11)&255)));if(!transparent)return out;
 if(color===3)out.push(chunk('tRNS',Array.from({length:Math.min(4,1<<depth)},(_,i)=>i*60)));else if(color===0||color===2)out.push(chunk('tRNS',px[0][0].flatMap(v=>[v>>8,v&255])));return out;}
const same=(a,b,what)=>{assert.equal(a.length,b.length,what);for(let i=0;i<a.length;i++)if(a[i]!==b[i])assert.fail(what+': byte '+i+' is '+a[i]+', not '+b[i]);};

test('an interlaced PNG becomes the same BMP, byte for byte, as the same picture not interlaced: every colour type and bit depth, widths and heights 1 to 9',()=>{
 let compared=0;
 for(const [color,depth]of KINDS)for(let w=1;w<=9;w++)for(let h=1;h<=9;h++){
  const px=picture(w,h,depth,color),extra=extras(px,depth,color,(w+h)%2===0),what=`colour ${color}, ${depth} bits, ${w} x ${h}`;
  same(browserPngToBmp(adam7Png(px,depth,color,[0,1,2,3,4],extra)),browserPngToBmp(plainPng(px,depth,color,[0],extra)),what);compared++;
 }
 assert.equal(compared,15*81);
 // Against the pixels themselves, not only the other path: 8-bit RGB is the BMP's own samples.
 for(const [w,h]of [[1,1],[2,1],[1,2],[3,3],[5,4],[8,8],[9,9],[33,17],[64,64],[100,3],[3,100]]){const px=picture(w,h,8,2,7);assert.deepEqual(pixels(browserPngToBmp(adam7Png(px,8,2,[4,3,2,1,0]))),px,w+' x '+h);}
 // Larger pictures, where every pass has many rows and columns, in the kinds whose samples are packed or wide.
 for(const [color,depth]of [[0,1],[3,2],[0,4],[2,16],[4,8],[6,16]]){const px=picture(131,67,depth,color,3),extra=extras(px,depth,color,true);same(browserPngToBmp(adam7Png(px,depth,color,[1,4,2,3,0],extra)),browserPngToBmp(plainPng(px,depth,color,[2,0,4],extra)),`colour ${color}, ${depth} bits, 131 x 67`);}
 // The image data may be cut into several IDAT chunks anywhere.
 const px=picture(9,9,8,6),data=zlibSync(adam7Data(px,8,6,[4])),cut=png(ihdr(9,9,8,6,1),chunk('IDAT',data.subarray(0,5)),chunk('IDAT',data.subarray(5,6)),chunk('IDAT',data.subarray(6)),chunk('IEND'));
 same(browserPngToBmp(cut),browserPngToBmp(plainPng(px,8,6)),'three IDAT chunks');
});
test('a 5 by 5 interlaced picture written out by hand, pass by pass, decodes to its pixels',()=>{
 // 8-bit grey, the pixel at column x of row y being 10*y+x; each scanline of each pass after its filter byte (None).
 const data=[0,0, 0,4, 0,40,44, 0,2, 0,42, 0,20,22,24, 0,1,3, 0,21,23, 0,41,43, 0,10,11,12,13,14, 0,30,31,32,33,34];
 const bmp=browserPngToBmp(png(ihdr(5,5,8,0,1),chunk('IDAT',zlibSync(Uint8Array.from(data))),chunk('IEND')));
 assert.deepEqual(pixels(bmp),Array.from({length:5},(_,y)=>Array.from({length:5},(_,x)=>[10*y+x,10*y+x,10*y+x])));
 // The same with pass 7 filtered Up against its own previous row (30..34 minus 10..14), not against row 2 of the picture.
 const up=data.slice(0,-6).concat([2,20,20,20,20,20]);assert.deepEqual([...browserPngToBmp(png(ihdr(5,5,8,0,1),chunk('IDAT',zlibSync(Uint8Array.from(up))),chunk('IEND')))],[...bmp]);
});
test('the passes of the generated pictures are the specification\'s: which pixels, how many bytes, and none for an empty pass',()=>{
 // Figure 4.1 of the PNG specification: the pass of each pixel of an 8 by 8 block.
 const figure=[[1,6,4,6,2,6,4,6],[7,7,7,7,7,7,7,7],[5,6,5,6,5,6,5,6],[7,7,7,7,7,7,7,7],[3,6,4,6,3,6,4,6],[7,7,7,7,7,7,7,7],[5,6,5,6,5,6,5,6],[7,7,7,7,7,7,7,7]];
 const found=Array.from({length:8},()=>Array(8).fill(0));passes(Array.from({length:8},(_,y)=>Array.from({length:8},(_,x)=>[y,x]))).forEach((rows,p)=>{for(const row of rows)for(const [y,x]of row){assert.equal(found[y][x],0);found[y][x]=p+1;}});assert.deepEqual(found,figure);
 assert.deepEqual(passes(picture(1,1,8,0)).map(r=>r.length),[1,0,0,0,0,0,0]);assert.deepEqual(passes(picture(9,9,8,0)).map(r=>[r[0].length,r.length]),[[2,2],[1,2],[3,1],[2,3],[5,2],[4,5],[9,4]]);
 assert.equal(adam7Data(picture(1,1,8,2),8,2,[0]).length,4);assert.equal(adam7Data(picture(3,3,8,2),8,2,[0]).length,33);assert.equal(adam7Data(picture(9,9,1,0),1,0,[0]).length,2*2+2*2+1*2+3*2+2*2+5*2+4*3);
});
test('malformed interlaced pictures are refused: wrong lengths, a bad filter or palette entry in any pass, oversized claims',()=>{
 const reason=(bytes,want,what)=>assert.throws(()=>browserPngToBmp(bytes),e=>e.reason===want,what??want),px=picture(9,9,8,2),good=adam7Data(px,8,2,[0,1,2,3,4]),as=(data,w=9,h=9,depth=8,color=2,extra=[])=>png(ihdr(w,h,depth,color,1),...extra,chunk('IDAT',zlibSync(data)),chunk('IEND'));
 same(browserPngToBmp(as(good)),browserPngToBmp(plainPng(px,8,2)),'the picture the cases below damage');
 // One byte less or more than the seven passes take, nothing at all, and the same picture's non-interlaced data.
 reason(as(good.subarray(0,good.length-1)),'corrupt','short');reason(as(Uint8Array.from([...good,0])),'corrupt','long');reason(as(new Uint8Array(0)),'corrupt','empty');reason(png(ihdr(9,9,8,2,1),chunk('IEND')),'corrupt','no image data');
 assert.notEqual(plainData(px,8,2,[0]).length,good.length);reason(as(plainData(px,8,2,[0])),'corrupt','not interlaced data');
 for(const n of [8,20,33,40])reason(as(good).subarray(0,as(good).length-n),'corrupt','cut file');
 // A filter type that does not exist, in the first row of each pass in turn.
 let at=0;passes(px).forEach((rows,p)=>{const bad=good.slice();bad[at]=5;reason(as(bad),'corrupt','filter in pass '+(p+1));at+=rows.length*(rows[0].length*3+1);});assert.equal(at,good.length);
 // A palette index past the palette, in the last pass only.
 const indexed=picture(9,9,8,3).map(row=>row.map(()=>[1])),plte=chunk('PLTE',[1,2,3,4,5,6]);same(browserPngToBmp(as(adam7Data(indexed,8,3,[0]),9,9,8,3,[plte])),browserPngToBmp(plainPng(indexed,8,3,[0],[plte])),'in the palette');
 indexed[1][8]=[2];reason(as(adam7Data(indexed,8,3,[0]),9,9,8,3,[plte]),'corrupt','palette index');
 // Data that inflates far past the picture is refused at the first byte too many, interlaced or not, instead of
 // being inflated to its end (which took seconds for this much, and minutes for what a 16 MB file can claim).
 const bomb=chunk('IDAT',zlibSync(new Uint8Array(128*1024*1024)));
 for(const interlace of [1,0]){const began=performance.now();reason(png(ihdr(2,2,8,2,interlace),bomb,chunk('IEND')),'corrupt','128 MiB of data for four pixels');assert.ok(performance.now()-began<500,'refused without inflating it all');}
 // The bounds of the non-interlaced path, before any image data is read.
 reason(png(ihdr(4097,1,8,2,1),chunk('IEND')),'dimensions');reason(png(ihdr(2049,2049,8,2,1),chunk('IEND')),'dimensions');reason(png(ihdr(0x7fffffff,0x7fffffff,16,6,1),chunk('IEND')),'dimensions');reason(png(ihdr(0,9,8,2,1),chunk('IEND')),'corrupt');
 reason(png(ihdr(9,9,8,2,1),chunk('acTL',[0,0,0,2,0,0,0,0]),chunk('IDAT',zlibSync(good)),chunk('IEND')),'animated');
});
test('the largest interlaced pictures decode within the same bounds',()=>{
 // 2048 by 2048 at one bit and 4096 by 1024 at 64 bits a pixel: all samples zero, so black, and opaque black on white is black.
 const size=(w,h,bits)=>ADAM7.reduce((n,[x0,y0,dx,dy])=>{const pw=Math.ceil((w-x0)/dx),ph=Math.ceil((h-y0)/dy);return pw>0&&ph>0?n+ph*(Math.ceil(pw*bits/8)+1):n;},0);
 const small=browserPngToBmp(png(ihdr(2048,2048,1,0,1),chunk('IDAT',zlibSync(new Uint8Array(size(2048,2048,1)))),chunk('IEND')));assert.equal(small.length,54+6144*2048);assert.ok(small.subarray(54).every(v=>v===0));
 const wide=new Uint8Array(size(4096,1024,64)),mark=browserPngToBmp(png(ihdr(4096,1024,16,6,1),chunk('IDAT',zlibSync(wide)),chunk('IEND')));assert.equal(mark.length,54+12288*1024);assert.ok(mark.subarray(54).every(v=>v===255),'alpha 0 everywhere: white');
});
test('the pickers and Local Files take an interlaced PNG as they take the same picture not interlaced',async()=>{
 const {browserPictureFromPng}=await import('../../web/petz/browser-picture-picker.js'),{createBrowserI18n}=await import('../../web/shared/browser-i18n.js'),{identifyLocalFile}=await import('../../web/petz/browser-local-files-types.js'),i18n=createBrowserI18n();
 const px=picture(32,24,8,2,5),laced=adam7Png(px,8,2,[4,1]),flat=plainPng(px,8,2);same(browserPictureFromPng(laced,'photo.png',i18n),browserPictureFromPng(flat,'photo.png',i18n),'picker');
 // A Case skin is an 800 by 600 picture (File > Local Files converts a PNG through the same reader).
 const skin=picture(800,600,8,2,9),a=identifyLocalFile('Lace.png',adam7Png(skin,8,2,[1])),b=identifyLocalFile('Lace.png',plainPng(skin,8,2,[1]));
 assert.deepEqual([a.kind,a.name,a.converted,a.info],[b.kind,b.name,true,b.info]);assert.equal(a.kind,'skin');same(a.bytes,b.bytes,'skin');
});
