import test from 'node:test';
import assert from 'node:assert/strict';
import {oddballzColourKey} from '../../web/oddballz/art.js';
import {createOddballzSurface} from '../../web/oddballz/playpen.js';

function fixture(){
 const calls=[],canvas={width:0,height:0,getContext:()=>ctx};
 const ctx={measureText(text){calls.push(['measure',text,this.font]);return {fontBoundingBoxAscent:9,fontBoundingBoxDescent:3};},
  fillRect(){},fillText(...args){calls.push(['text',...args,this.font,this.textAlign]);},
  getImageData(){calls.push(['read']);const data=new Uint8ClampedArray(canvas.width*canvas.height*4);
   for(let i=0;i<data.length;i+=4){data[i]=i/4*16;data[i+3]=255;}return {data};}};
 const rgb=new Uint8Array(768),lookup=new Uint8Array(4096);
 rgb.set([10,20,30],11*3);rgb.set([210,220,230],12*3);
 lookup[oddballzColourKey(180,180,180)]=3;lookup[oddballzColourKey(153,180,209)]=4;lookup[0]=5;
 for(let i=1;i<8;i++)lookup[oddballzColourKey(i*16,0,0)]=5+i;
 return {doc:{createElement(type){assert.equal(type,'canvas');return canvas;}},scene:{rgb,colours:{lookup}},calls};
}

test('TextTips canvas maps the native three system color slots and measures the signed font',async()=>{
 const {createOddballzTextCanvas}=await import('../../web/oddballz/text-tips-canvas.js');
 const f=fixture(),host=createOddballzTextCanvas(f.doc,f.scene);
 assert.deepEqual([0,1,8].map(id=>host.systemColorIndex(id)),[3,4,5]);
 assert.equal(host.measureTextHeight('foo',-19,'Times New Roman'),12);
 assert.deepEqual(f.calls,[['measure','foo','19px "Times New Roman"']]);
});

test('egg tray number draws transparent clipped ink and reuses the last digit mask',async()=>{
 const {createOddballzTextCanvas}=await import('../../web/oddballz/text-tips-canvas.js');
 const f=fixture(),canvas=f.doc.createElement('canvas'),ctx=canvas.getContext('2d');
 const glyphs=[];let reads=0;
 ctx.measureText=()=>({}); // Some browsers omit font bounding box metrics.
 ctx.fillRect=()=>assert.fail('the index behind a digit must remain visible');
 ctx.fillText=function(text,x,y){glyphs.push([text,x,y,this.textAlign,this.textBaseline,this.font]);};
 ctx.getImageData=()=>{
  reads++;assert.deepEqual([canvas.width,canvas.height],[40,40]);
  const data=new Uint8ClampedArray(40*40*4);
  for(const p of [0,1,41,1599])data[p*4+3]=255;
  return {data};
 };
 const host=createOddballzTextCanvas(f.doc,f.scene),surface=createOddballzSurface(4,3);
 surface.pixels.fill(18);
 host.drawEggTrayNumber(surface,2,-1,0);host.drawEggTrayNumber(surface,2,2,1);
 assert.deepEqual([...surface.pixels],[244,18,18,18,244,18,244,244,18,18,18,244]);
 assert.equal(reads,1);
 assert.deepEqual(glyphs[0].slice(0,5),['2',0,0,'left','top']);
 assert.equal(glyphs[0][5],'10px "MS Sans Serif", "Microsoft Sans Serif", Arial, sans-serif');
 host.drawEggTrayNumber(surface,3,5,0);assert.equal(reads,1,'offscreen labels need no raster');
 ctx.measureText=()=>({fontBoundingBoxAscent:8,fontBoundingBoxDescent:2});
 host.drawEggTrayNumber(surface,3,0,0);assert.equal(reads,2);
 assert.deepEqual(glyphs[1].slice(0,5),['3',0,8,'left','alphabetic']);
});

test('TextTips canvas clips indexed glyph rows and reuses the CP1252 raster across stage draws',async()=>{
 const {createOddballzTextCanvas}=await import('../../web/oddballz/text-tips-canvas.js');
 const f=fixture(),host=createOddballzTextCanvas(f.doc,f.scene),surface=createOddballzSurface(5,4);
 const style={height:-12,face:'MS Sans Serif',foreground:11,background:12,align:'center'};
 const bytes=Uint8Array.of(128,87),rect={left:-2,top:1,right:2,bottom:3};
 surface.pixels.fill(96);host.drawText(surface,bytes,rect,style);
 assert.deepEqual([...surface.pixels.slice(5,15)],[7,8,96,96,96,11,12,96,96,96]);
 const text=f.calls.filter(c=>c[0]==='text');assert.equal(text.length,1);
 assert.deepEqual(text[0].slice(0,3),['text','€W',2]);assert.equal(text[0].at(-1),'center');
 host.drawText(surface,bytes.slice(),{left:2,top:2,right:6,bottom:4},style);
 assert.deepEqual([...surface.pixels.slice(12,15)],[5,6,7]);
 assert.equal(f.calls.filter(c=>c[0]==='read').length,1);
 bytes[1]=88;host.drawText(surface,bytes,rect,style);assert.equal(f.calls.filter(c=>c[0]==='read').length,2);
});
