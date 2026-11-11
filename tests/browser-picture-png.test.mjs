import test from 'node:test';import assert from 'node:assert/strict';
import {zlibSync} from '../web/vendor/fflate.js';
import {browserPngToBmp,browserPictureKind,BROWSER_PICTURE_PNG_MAX_BYTES} from '../web/browser-picture-png.js';
import {encodePhotoPng} from '../web/browser-photo-encoding.js';
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data=[]){data=Uint8Array.from(data);const out=new Uint8Array(data.length+12),v=new DataView(out.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);out.set(data,8);let crc=0xffffffff;for(let i=4;i<out.length-4;i++)crc=crcTable[(crc^out[i])&255]^(crc>>>8);v.setUint32(out.length-4,(crc^0xffffffff)>>>0);return out;}
const ihdr=(w,h,depth,color,interlace=0)=>{const b=new Uint8Array(13),v=new DataView(b.buffer);v.setUint32(0,w);v.setUint32(4,h);b[8]=depth;b[9]=color;b[12]=interlace;return chunk('IHDR',b);};
const png=(...chunks)=>{const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),...chunks],out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
// rows: raw scanlines without filter bytes; filters: one filter type per row, applied here.
function filtered(rows,bpp,filters){const out=[];rows.forEach((r,y)=>{const f=filters[y%filters.length],prev=y?rows[y-1]:new Uint8Array(r.length);out.push(f);for(let i=0;i<r.length;i++){const a=i>=bpp?r[i-bpp]:0,b=prev[i],c=i>=bpp?prev[i-bpp]:0,q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c),pred=[0,a,b,(a+b)>>1,pa<=pb&&pa<=pc?a:pb<=pc?b:c][f];out.push((r[i]-pred)&255);}});return Uint8Array.from(out);}
const image=(w,h,depth,color,rows,bpp,filters=[0],extra=[])=>png(ihdr(w,h,depth,color),...extra,chunk('IDAT',zlibSync(filtered(rows.map(r=>Uint8Array.from(r)),bpp,filters))),chunk('IEND'));
const pixels=bmp=>{const v=new DataView(bmp.buffer,bmp.byteOffset),w=v.getInt32(18,true),h=v.getInt32(22,true),stride=(w*3+3)&~3,rows=[];for(let y=h-1;y>=0;y--){const row=[];for(let x=0;x<w;x++){const p=54+y*stride+x*3;row.push([bmp[p+2],bmp[p+1],bmp[p]]);}rows.push(row);}return rows;};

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
test('broken, hostile, oversized, interlaced and animated PNGs are refused with a reason',()=>{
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
 reason(png(ihdr(2,2,8,2,1),chunk('IEND')),'interlaced');
 reason(png(ihdr(1,1,8,2),chunk('acTL',[0,0,0,2,0,0,0,0]),chunk('IDAT',zlibSync(Uint8Array.of(0,0,0,0))),chunk('IEND')),'animated');
 const huge=new Uint8Array(BROWSER_PICTURE_PNG_MAX_BYTES+1);huge.set(good.subarray(0,8));reason(huge,'size');
 assert.equal(browserPngToBmp(image(2048,2048,8,0,[new Uint8Array(2048)].concat(Array(2047).fill(new Uint8Array(2048))),1)).length,54+6144*2048,'the largest accepted picture');
 assert.equal(browserPictureKind(good),'png');assert.equal(browserPictureKind(Uint8Array.of(0x47,0x49,0x46,0x38)),null);
});
test('the pickers convert only a PNG named .png and refuse a mismatched name with their own messages',async()=>{
 const {browserPictureFromPng}=await import('../web/browser-picture-picker.js'),{createBrowserI18n}=await import('../web/browser-i18n.js'),i18n=createBrowserI18n(),good=image(1,1,8,2,[[1,2,3]],3),bmp=browserPngToBmp(good);
 assert.deepEqual(browserPictureFromPng(good,'photo.PNG',i18n),bmp);assert.equal(browserPictureFromPng(bmp,'photo.bmp',i18n),null,'a BMP is left to the BMP path');assert.equal(browserPictureFromPng(Uint8Array.of(1,2,3),'notes.bmp',i18n),null);
 const message=(bytes,name,key)=>assert.throws(()=>browserPictureFromPng(bytes,name,i18n),{message:i18n.t(key)});
 message(good,'photo.bmp','picturePicker.unreadable');message(bmp,'photo.png','picturePicker.unreadable');message(new TextEncoder().encode('hello'),'photo.png','picturePicker.unreadable');message(good.subarray(0,40),'cut.png','picturePicker.unreadable');
 message(png(ihdr(5000,1,8,2),chunk('IEND')),'big.png','picturePicker.dimensionsLimit');message(png(ihdr(2,2,8,2,1),chunk('IEND')),'lace.png','picturePicker.interlaced');message(png(ihdr(1,1,8,2),chunk('acTL',[0,0,0,2,0,0,0,0]),chunk('IEND')),'anim.png','picturePicker.animated');
 for(const key of ['picturePicker.unreadable','picturePicker.interlaced','picturePicker.animated','filePicker.pictures'])assert.notEqual(i18n.t(key),key,key);
});
