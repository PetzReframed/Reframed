import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {openOddballzPortraitPoses} from '../../web/oddballz/creature.js';
import {readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';

// Independent reader for the indexed BI_RGB BITMAPINFOHEADER written by
// 1008:0641. bfSize counts the complete HGLOBAL, including any allocator tail.
function readPortraitBitmap(bytes){
 assert.ok(bytes.length>=54&&bytes.toString('ascii',0,2)==='BM','expected a Windows BMP file');
 assert.equal(bytes.readUInt32LE(2),bytes.length,'BMP file size including allocation tail');
 assert.equal(bytes.readUInt32LE(6),0,'reserved BMP words');
 const offset=bytes.readUInt32LE(10);
 assert.equal(bytes.readUInt32LE(14),40,'expected BITMAPINFOHEADER');
 const width=bytes.readInt32LE(18),signedHeight=bytes.readInt32LE(22),height=Math.abs(signedHeight);
 assert.ok(width>0&&width<=1024&&height>0&&height<=1024,'portrait dimensions out of range');
 assert.equal(bytes.readUInt16LE(26),1,'BMP plane count');
 assert.equal(bytes.readUInt16LE(28),8,'expected indexed 8-bit BMP');
 assert.equal(bytes.readUInt32LE(30),0,'expected uncompressed BI_RGB');
 const stride=Math.ceil(width/4)*4,size=stride*height,entries=bytes.readUInt32LE(46)||256;
 assert.ok(entries<=256,'oversized palette');
 assert.equal(offset,54+entries*4,'native header and RGBQUAD palette offset');
 const imageSize=bytes.readUInt32LE(34);
 assert.ok(imageSize===0||imageSize===size,'inconsistent BMP image size');
 assert.ok(offset+size<=bytes.length,'incomplete BMP scanlines');
 const rgb=new Uint8Array(entries*3),pixels=new Uint8Array(width*height);
 for(let i=0;i<entries;i++){
  const p=54+i*4;
  rgb.set([bytes[p+2],bytes[p+1],bytes[p]],i*3);
 }
 for(let y=0;y<height;y++){
  const start=offset+(signedHeight>0?height-1-y:y)*stride;
  pixels.set(bytes.subarray(start,start+width),y*width);
 }
 assert.ok(pixels.every(index=>index<entries),'pixel outside the BMP palette');
 return {width,height,pixels,rgb};
}

function comparePortrait(native,rendered,rgb){
 assert.deepEqual([rendered.width,rendered.height],[native.width,native.height],'native portrait dimensions');
 assert.equal(rendered.pixels.length,native.pixels.length,'portrait pixel count');
 const used=new Set();
 for(let i=0;i<native.pixels.length;i++){
  const value=native.pixels[i];
  if(rendered.pixels[i]!==value)assert.fail(`palette index at (${i%native.width}, ${Math.floor(i/native.width)}) expected ${value}, rendered ${rendered.pixels[i]}`);
  used.add(value);
 }
 for(const index of used){
  const start=index*3;
  assert.deepEqual([...rgb.subarray(start,start+3)],[...native.rgb.subarray(start,start+3)],'RGB at used palette index '+index);
 }
}

function syntheticBitmap(topDown){
 const offset=54+4*4,bytes=Buffer.alloc(offset+8+3,0);
 bytes.write('BM');bytes.writeUInt32LE(bytes.length,2);bytes.writeUInt32LE(offset,10);
 bytes.writeUInt32LE(40,14);bytes.writeInt32LE(3,18);bytes.writeInt32LE(topDown?-2:2,22);
 bytes.writeUInt16LE(1,26);bytes.writeUInt16LE(8,28);bytes.writeUInt32LE(4,46);
 bytes.set([0,0,0,0,3,2,1,0,6,5,4,0,9,8,7,0],54);
 const first=[1,2,3,251],last=[3,1,2,252];
 bytes.set(topDown?first:last,offset);bytes.set(topDown?last:first,offset+4);
 bytes.fill(253,offset+8);
 return bytes;
}
test('original portrait BMP comparison checks dimensions, indices and visible palette independently of padding and allocated tail',()=>{
 const rgb=Uint8Array.from([0,0,0,1,2,3,4,5,6,7,8,9]);
 const image={width:3,height:2,pixels:Uint8Array.from([1,2,3,3,1,2])};
 for(const topDown of [false,true]){
  const native=readPortraitBitmap(syntheticBitmap(topDown));
  comparePortrait(native,image,rgb);
  assert.throws(()=>comparePortrait(native,{...image,width:4},rgb),/dimensions/);
  const wrong=image.pixels.slice();wrong[5]=3;
  assert.throws(()=>comparePortrait(native,{...image,pixels:wrong},rgb),/index at \(2, 1\)/);
  assert.throws(()=>comparePortrait(native,image,new Uint8Array(12)),/RGB at used palette index 1/);
 }
 const truncated=syntheticBitmap(false).subarray(0,-5);truncated.writeUInt32LE(truncated.length,2);
 assert.throws(()=>readPortraitBitmap(truncated),/incomplete BMP scanlines/);
});

const root=new URL('../../resources/oddballz/',import.meta.url),read=path=>readFileSync(new URL(path,root));
const breeds={WA:['WALRET','common/base'],JE:['JESTER','eggs/JESTER/odd']};
async function compareCache(dir,sample){
 const {code,stem,frame,width,height,buttonFace,eyelidAngle,lightsOn}=sample;
 assert.ok(Object.hasOwn(breeds,code),'choose WA or JE');
 assert.ok(typeof stem==='string'&&/^[a-z0-9_-]{1,8}$/i.test(stem),'supply the native cache filename stem');
 const dimension=n=>Number.isInteger(n)&&n>0&&n<=1024;
 assert.ok(dimension(width)&&(height===undefined||dimension(height)),'supply valid original dialog control dimensions');
 assert.ok(Number.isInteger(buttonFace)&&buttonFace>=0&&buttonFace<=0xffffff,'supply the original COLOR_BTNFACE COLORREF');
 assert.equal(typeof lightsOn,'boolean','supply the original playpen lighting state');
 const lower=join(dir,stem+'.num'),countPath=existsSync(lower)?lower:join(dir,stem+'.NUM');
 assert.ok(statSync(countPath).size<=8,'oversized cache count');
 const countText=readFileSync(countPath,'latin1');assert.match(countText,/^\d+$/);
 const count=Number(countText);
 assert.ok(Number.isInteger(frame)&&frame>=0&&frame<count&&count<=30,'frame outside native cache count');
 const path=join(dir,stem+'.'+frame);
 assert.ok(statSync(path).size<=2*1024*1024,'oversized portrait BMP');
 const native=readPortraitBitmap(readFileSync(path));
 const [egg,folder]=breeds[code],module='eggs/'+egg+'/odd';
 const base=readOddballzLnzModel(read('common/base/lnz/MASTER.lnz'));
 const model=readOddballzLnzModel(read(module+'/lnz/'+code+'.lnz'),base);
 assert.equal(model.whiskers.length,0,'a model with whiskers needs recorded CRT and whisker state');
 const rgb=readOddballzPalette(read('common/base/text/PAL.out')),colours=oddballzColourLookup(rgb);
 const art=await openStockOddballzPictures(),images=new Map(),entries=JSON.parse(read(module+'/module.json')).entries;
 const header=readOddballzBallzHeader(read(folder+'/animations/ODD.bhd'));
 const source={model,header,animations:i=>read(folder+'/animations/ODD'+i+'.bdt'),textures(slot){
  const name=model.textureList[slot].name.split('\\').pop().split('.')[0].toUpperCase();
  if(!images.has(name)){
   const bitmap=entries.some(row=>row.type==='BMP'&&row.name===name)?art.moduleBitmap(module,name):art.bitmap('art/textures/'+name+'.BMP');
   images.set(name,readOddballzTexture(bitmap,rgb,colours));
  }
  return images.get(name);
 }};
 const scene={creatures:new Map([[code,source]]),drawing:{tables:createOddballzSpanTables()}};
 const portrait=openOddballzPortraitPoses(scene,code);
 assert.equal(portrait.count,count,'native .num differs from the loaded stock egg');
 if(portrait.draw.eyelids.some(lid=>lid!==0))
  assert.ok(Number.isInteger(eyelidAngle)&&eyelidAngle>=-32768&&eyelidAngle<=32767,'supply the original prior eyelid angle for this pose series');
 // These two models have no whisker jitter. Ordinary outline fuzz uses its
 // own fixed span tables. Only a nonzero lid consults the shared prior angle.
 const sequence=portrait.indexedFrames({width,height:height??native.height,buttonFace,colours,randomState:0,eyelidAngle:eyelidAngle??0,lightsOn});
 let rendered;
 for(let i=0;i<=frame;i++)rendered=sequence.next().value;
 comparePortrait(native,rendered,rgb);
}

// Supply the real control width before DIB alignment and the original draw
// state. Do not infer those from the expected image or search for a fit.
const directory=process.env.ODDBALLZ_PORTRAIT_TEMP,samples=process.env.ODDBALLZ_PORTRAIT_SAMPLES;
test('supplied retail ART/TEMP portrait frames match stock Oddballz rendering',{skip:!directory&&!samples},async t=>{
 assert.ok(directory&&samples,'set both ODDBALLZ_PORTRAIT_TEMP and ODDBALLZ_PORTRAIT_SAMPLES');
 const list=JSON.parse(samples);assert.ok(Array.isArray(list)&&list.length>0&&list.length<=60,'supply 1–60 capture descriptions');
 for(const sample of list)await t.test(sample.code+' '+sample.stem+'.'+sample.frame,()=>compareCache(directory,sample));
});
