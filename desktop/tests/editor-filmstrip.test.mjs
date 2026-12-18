import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectFilmstrip,editFilmstrip,renderFilmstrip,validateFilmstripEdit} from '../src/editor-filmstrip.js';

const header=512+176,pixels=header+12+4*40;
const palette=new Uint8Array(1024);
palette.set([75,50,25,0],4);
const encode=values=>Buffer.from(values).toString('base64');

// A synthetic PE with named FLH and FLM types, a shared terminal frame,
// one independent image and a blank frame. Padding matches active indices.
function fixture(kind='toy'){
 const bytes=new Uint8Array(1024),view=new DataView(bytes.buffer);
 const w=(i,n)=>view.setUint16(i,n,true),u=(i,n)=>view.setUint32(i,n,true);
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,2);w(84,120);w(88,0x10b);
 u(180,3);u(200,0x1000);u(204,512);
 bytes.set(Buffer.from('.rsrc'),208);
 u(216,512);u(220,0x1000);u(224,512);u(228,512);
 bytes.set(Buffer.from('.text'),248);
 u(256,192);u(260,0x2000);u(264,192);u(268,320);u(284,0x20000000);
 w(524,2);
 for(const [i,type] of ['FLH','FLM'].entries()){
  const sub=32+i*48,leaf=128+i*16,name=160+i*8;
  u(528+i*8,0x80000000+name);u(532+i*8,0x80000000+sub);
  w(512+name,3);bytes.set(Buffer.from(type,'utf16le'),514+name);
  w(526+sub,1);u(528+sub,1);u(532+sub,0x80000000+sub+24);
  w(550+sub,1);u(552+sub,1033);u(556+sub,leaf);
  u(512+leaf,0x1000+(i?pixels:header)-512);u(516+leaf,i?12:pixels-header);
 }
 u(header,101);w(header+4,4);w(header+6,3);w(header+8,2);
 const record=(i,x,y,width,height,name,flags,offset)=>{
  const at=header+12+40*i;
  w(at,x);w(at+2,y);w(at+4,x+width);w(at+6,y+height);
  bytes.set(Buffer.from(name),at+16);u(at+32,flags);u(at+36,offset);
 };
 record(0,-1,-2,3,2,'Play',0,0);
 record(1,0,1,3,2,'',4,0);
 record(2,0,0,1,1,'Roll',0,8);
 record(3,0,0,0,0,'',4,12);
 bytes.set([3,4,253,3,1,2,3,250,1,1,2,3],pixels);
 return {kind,petz4:true,name:kind==='toy'?'Item.toy':'Item.clo',bytes};
}

test('filmstrip inspection preserves blank frames and exposes top-down indices and shared pixels',()=>{
 const asset=fixture();
 assert.deepEqual(inspectFilmstrip(asset,{}).resources,[{resource:'1',maxWidth:3,maxHeight:2,frames:4}]);
 const page=inspectFilmstrip(asset,{resource:'1',start:1});
 assert.equal(page.total,4);
 assert.deepEqual(page.frames[0],{frame:1,x:0,y:1,width:3,height:2,name:'',flags:4,sharedFrames:[0]});
 assert.equal(page.frames[2].width,0);
 const info=inspectFilmstrip(asset,{resource:'1',frame:0},palette);
 assert.equal(info.pixels,encode([1,2,3,3,4,253]));
 assert.equal(info.paletteBGRA,encode(palette));
 assert.equal(info.transparentIndex,253);
 const preview=renderFilmstrip(asset,{frame:0},palette);
 assert.deepEqual([preview.width,preview.height,preview.frames],[3,2,4]);
 assert.deepEqual([...preview.rgba.slice(0,4)],[25,50,75,255]);
 assert.deepEqual([...preview.rgba.slice(-4)],[0,0,0,0]);
 assert.throws(()=>renderFilmstrip(asset,{resource:'1',frame:3},palette),/nonempty/);
});

test('whole-strip color maps apply once per shared block and leave row padding unchanged',()=>{
 const source=fixture('clothes'),original=source.bytes.slice();
 const bytes=editFilmstrip(source,{resource:'1',colors:[{from:1,to:3},{from:3,to:253},{from:253,to:5}]});
 validateFilmstripEdit(source,{...source,bytes});
 assert.deepEqual([...bytes.slice(pixels,pixels+12)],[253,4,5,3,3,2,253,250,3,1,2,3]);
 assert.deepEqual(source.bytes,original);
 const single=editFilmstrip(source,{resource:'1',frame:0,colors:[{from:1,to:0}]});
 assert.equal(single[pixels+4],0);
 assert.equal(single[pixels+8],1);
});

test('one indexed clothing frame updates its aliases and rejects changes outside active pixels',()=>{
 const source=fixture('clothes'),data=encode([6,5,4,3,2,1]);
 const bytes=editFilmstrip(source,{resource:'1',frame:1,pixels:data});
 const revised={...source,bytes};
 validateFilmstripEdit(source,revised);
 assert.equal(inspectFilmstrip(revised,{resource:'1',frame:0},palette).pixels,data);
 assert.deepEqual([...bytes.slice(pixels,pixels+12)],[3,2,1,3,6,5,4,250,1,1,2,3]);
 for(const at of [0,320,528,header+12,pixels+3,pixels+10,1023]){
  const invalid=bytes.slice();
  invalid[at]^=1;
  assert.throws(()=>validateFilmstripEdit(source,{...revised,bytes:invalid}),/Only active/);
 }
 assert.throws(()=>validateFilmstripEdit(source,source),/No filmstrip pixels/);
});

test('filmstrips reject ambiguous edits, invalid ranges and inconsistent shared geometry',()=>{
 const source=fixture();
 for(const args of [{},{frame:4,colors:[{from:1,to:2}]},{frame:3,pixels:'AQ=='},{pixels:'AQ=='},
  {frame:2,pixels:'AQID'},{frame:2,pixels:'AQ==',colors:[{from:1,to:2}]},
  {colors:[{from:3,to:5},{from:3,to:6}]},{colors:[{from:0,to:256}]}])
  assert.throws(()=>editFilmstrip(source,{resource:'1',...args}));
 for(const [at,value] of [[247,32],[656,0x20],[660,13],[header,102],[header+4,3],[header+6,2],
  [header+10,1],[header+28,1],[header+56,2],[header+128,4],[header+128,12]]){
  const bad=fixture();
  bad.bytes[at]=value;
  assert.throws(()=>inspectFilmstrip(bad,{}),'offset '+at);
 }
});
