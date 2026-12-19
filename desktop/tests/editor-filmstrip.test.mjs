import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectFilmstrip,editFilmstrip,renderFilmstrip,validateFilmstripEdit,replayFilmstrips,remapFilmstrips} from '../src/editor-filmstrip.js';
import {filmstripSprite,scan} from '../../web/petz/browser-item-sprites.js';
import {createWorkspace} from '../src/editor-workspace.js';
import {changedResources} from '../src/editor-assets.js';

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

test('Open File can preview custom Petz 4 filmstrips without trusting the module',async()=>{
 let picture;
 const workspace=createWorkspace({templates:{palette:()=>palette},application:()=>null,
  pen:{place(_,image){picture=image;},clear(){}},trial:{stop(){}},change(){}});
 workspace.setTarget('petz4');
 for(const kind of ['toy','clothes']){
  const {name,bytes}=fixture(kind);
  const {assetId}=await workspace.openFile(name,bytes);
  assert.equal(workspace.get(assetId).previewOnly,true);
  if(kind==='toy'){
   assert.equal(workspace.get(assetId).liveTrial,false);
   await assert.rejects(workspace.invoke('pen_run',{assetId}),/still preview/);
  }
  await workspace.place({assetId});
  assert.deepEqual(picture,renderFilmstrip(fixture(kind),{},palette));
  assert.throws(()=>workspace.snapshot(assetId),/preview only/);
  await assert.rejects(workspace.exportFile(assetId),/preview only/);
  await assert.rejects(workspace.invoke('edit_filmstrip',{assetId,resource:'1',colors:[{from:1,to:3}]}),/preview only/);
  await assert.rejects(workspace.invoke('request_install',{assetId}),/export only/);
  workspace.drop(assetId);
 }
 await assert.rejects(workspace.openFile('Broken.toy',new Uint8Array(1024)));
 assert.equal(workspace.list().length,0);
});

test('a discarded custom filmstrip returns to the workspace as a read-only preview',async()=>{
 let saved;
 const workspace=createWorkspace({templates:{},pen:{clear(){}},change(){},recycle:async(_,copy)=>{saved=copy;}});
 for(const kind of ['toy','clothes']){
  workspace.setTarget('petz4');
  const {name,bytes}=fixture(kind);
  const {assetId}=await workspace.openFile(name,bytes);
  workspace.setTarget('reframed');
  await workspace.drop(assetId);
  const id=await workspace.recover(saved);
  assert.equal(workspace.get(id).previewOnly,true);
  assert.deepEqual(workspace.get(id).bytes,bytes);
  assert.throws(()=>workspace.snapshot(id),/preview only/);
  await assert.rejects(workspace.exportFile(id),/preview only/);
 }
});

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

test('installed films rebuild indexed SPR groups, including duplicate terminal art and blank frames',()=>{
 for(const kind of ['toy','clothes']){
  const source=fixture(kind);
  delete source.petz4;
  const bytes=editFilmstrip(source,{resource:'1',frame:1,colors:[{from:3,to:9}]});
  const draft={...source,bytes};
  assert.equal(inspectFilmstrip(draft,{resource:'1',frame:0},palette).pixels,encode([1,2,9,9,4,253]));
  const [row]=changedResources(draft,source.bytes);
  assert.deepEqual([row.type,row.name,row.language],['SPR','1','1033']);
  // Independent layout of this two-group sprite, matching legacy_filmstrip_sprite.
  const {bytes:spr}=row,view=new DataView(spr.buffer,spr.byteOffset,spr.byteLength);
  const u=i=>view.getUint32(i,true),s=i=>view.getInt16(i,true);
  assert.deepEqual([u(0),u(4),u(8),spr.length],[2,0,90,174]);
  assert.deepEqual([...spr.slice(12,18)],[4,80,108,97,121,0]);
  assert.deepEqual([u(18),u(22),s(26),s(28),s(34),s(36),u(38),u(42),u(46)],[8,2,-1,-2,2,3,0,0,1]);
  assert.deepEqual([s(50),s(52),u(62),u(66),u(70),u(74)],[0,1,12,6,1,24]);
  const frame=[12,0,0,0,3,1,2,9,2,9,4,129];
  assert.deepEqual([...spr.slice(78,102)],[...frame,...frame]);
  assert.deepEqual([...spr.slice(102,108)],[4,82,111,108,108,0]);
  assert.deepEqual([u(108),u(112),u(152),u(156),u(160),u(164)],[8,2,6,1,5,6]);
  assert.deepEqual([...spr.slice(168)],[6,0,0,0,1,1]);
  assert.equal(source.bytes[pixels],3);
 }
});

test('installed filmstrip replay permits active pixels only and requires a matching runtime sprite size',()=>{
 const source=fixture();
 delete source.petz4;
 assert.deepEqual(replayFilmstrips(source,source.bytes.slice()),[]);
 const bytes=editFilmstrip(source,{resource:'1',colors:[{from:3,to:9}]});
 for(const at of [0,320,528,header+12,pixels+3,pixels+10,1023]){
  const invalid=bytes.slice();
  invalid[at]^=1;
  assert.throws(()=>changedResources({...source,bytes:invalid},source.bytes),'offset '+at);
 }
 const resized=editFilmstrip(source,{resource:'1',colors:[{from:2,to:253}]});
 assert.throws(()=>changedResources({...source,bytes:resized},source.bytes),/compressed sprite size/);
 for(const [at,value] of [[header+44,8],[header+68,65],[header+164,0]]){
  const invalid=source.bytes.slice();
  invalid[at]=value;
  const candidate=invalid.slice();
  candidate[pixels]=9;
  assert.throws(()=>replayFilmstrips({...source,bytes:candidate},invalid),'offset '+at);
 }
});

test('a full 128-pixel literal run has zero length bits and ends before transparency',()=>{
 const source=fixture(),view=new DataView(source.bytes.buffer);
 delete source.petz4;
 view.setUint32(644,52,true);
 view.setUint32(660,132,true);
 view.setUint16(header+4,1,true);
 view.setUint16(header+6,129,true);
 view.setInt16(header+16,128,true);
 view.setInt16(header+18,-1,true);
 view.setUint32(header+44,4,true);
 source.bytes.fill(3,pixels,pixels+128);
 source.bytes[pixels+128]=253;
 const bytes=editFilmstrip(source,{resource:'1',colors:[{from:3,to:4}]});
 const [row]=replayFilmstrips({...source,bytes},source.bytes.slice());
 assert.deepEqual([...row.bytes.slice(50)],[134,0,0,0,0,...Array(128).fill(4),129]);
});

test('generic palette swaps change shared filmstrip art once and leave transparency and padding alone',()=>{
 const asset=fixture('clothes');
 delete asset.petz4;
 const original=asset.bytes.slice();
 remapFilmstrips(asset,new Map([[1,3],[3,9],[253,5]]));
 assert.deepEqual([...asset.bytes.slice(pixels,pixels+12)],[9,4,253,3,3,2,9,250,3,1,2,3]);
 const [row]=changedResources(asset,original);
 assert.equal(row.type,'SPR');
 assert.throws(()=>remapFilmstrips(asset,new Map([[9,253]])),/visible filmstrip color/);
});

test('File Manager converts legacy transparency edits while preserving shared and blank frames',()=>{
 const source=fixture();
 const bytes=editFilmstrip(source,{resource:'1',colors:[{from:3,to:9}]});
 const [{bytes:stock}]=replayFilmstrips({...source,bytes},source.bytes.slice());
 const flh=bytes.slice(header,pixels),flm=bytes.slice(pixels,pixels+12);
 assert.deepEqual(filmstripSprite(stock,flh,flm),stock);
 flm[1]=253;
 const sprite=filmstripSprite(stock,flh,flm);
 assert.equal(sprite.length,stock.length-2);
 const [play,roll]=scan(sprite,()=>true,true);
 assert.deepEqual([...play.frames[0].data],[1,255,2,255,9,255,9,255,0,0,0,0]);
 assert.deepEqual(play.frames[1].data,play.frames[0].data);
 assert.equal(roll.frames.length,2);
 assert.equal(roll.frames[1].record[20],5);
 const renamed=flh.slice();
 renamed[28]=88;
 assert.throws(()=>filmstripSprite(stock,renamed,flm));
 assert.throws(()=>filmstripSprite(stock,flh,flm.slice(1)),/exceeds/);
 assert.throws(()=>filmstripSprite(stock,flh,new Uint8Array(12).fill(253)),/visible/);
});
