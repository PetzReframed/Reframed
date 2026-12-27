import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectFilmstrip,editFilmstrip,editLegacyFilmstrips,packLegacyFilmstrip,renderFilmstrip,validateFilmstripEdit,replayFilmstrips,remapFilmstrips} from '../src/editor-filmstrip.js';
import {encodeSprite,filmstripSprite,scan} from '../../web/petz/browser-item-sprites.js';
import {createWorkspace} from '../src/editor-workspace.js';
import {changedResources,checkNewItemIdentity,renderAsset} from '../src/editor-assets.js';
import {inspectBreedLayoutForModule,replaceModuleResourceTree} from '../../web/petz/breed-file.js';
import {customBreedSha256,identityStrings,readItemModule} from '../../web/petz/custom-breed-file.js';
import {inspectItemFile,itemResources} from '../../web/petz/browser-item-file.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from '../../web/petz/native-item-code-evidence.js';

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

// Minimal non-executable PE module holding arbitrary named or numeric resources.
function itemPe(entries,sectionName='.rsrc'){
 const strings=[],numeric=[];
 for(const [type,name,data] of entries)(typeof type==='string'?strings:numeric).push([type,name,data]);
 const ordered=[...strings,...numeric];
 const bytes=new Uint8Array(4096),view=new DataView(bytes.buffer);
 const w=(i,n)=>view.setUint16(i,n,true),u=(i,n)=>view.setUint32(i,n,true);
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,2);w(84,120);w(88,0x10b);
 u(180,3);u(200,0x1000);u(204,3584);
 bytes.set(Buffer.from(sectionName),208);
 u(216,3584);u(220,0x1000);u(224,3584);u(228,512);
 bytes.set(Buffer.from('.text'),248);
 u(256,192);u(260,0x3000);u(264,192);u(268,320);u(284,0x20000000);
 w(524,strings.length);w(526,numeric.length);
 let cursor=16+ordered.length*8,label=1024,payload=1536;
 const named=text=>{
  const at=label;
  w(512+at,text.length);
  bytes.set(Buffer.from(text,'utf16le'),514+at);
  label+=2+text.length*2;
  return 0x80000000+at;
 };
 ordered.forEach(([type,name,data],i)=>{
  const sub=cursor,lang=sub+24,leaf=lang+24;
  cursor+=64;
  u(528+i*8,typeof type==='string'?named(type):type);
  u(532+i*8,0x80000000+sub);
  w(512+sub+(typeof name==='string'?12:14),1);
  u(512+sub+16,typeof name==='string'?named(name):name);
  u(512+sub+20,0x80000000+lang);
  w(512+lang+14,1);
  u(512+lang+16,1033);
  u(512+lang+20,leaf);
  u(512+leaf,0x1000+payload);
  u(512+leaf+4,data.length);
  bytes.set(data,512+payload);
  payload+=(data.length+3)&~3;
 });
 return bytes;
}

function indexedSprite(){
 const pixels=Uint8Array.of(1,0,0,0);
 const groups=[{name:'RestingA',frames:[{x:0,y:0,width:1,height:1,block:{at:0,stride:4}}]}];
 const out=new Uint8Array(encodeSprite(pixels,groups));
 encodeSprite(pixels,groups,out);
 return out;
}

function trueColorSprite(){
 const out=new Uint8Array(62),d=new DataView(out.buffer);
 d.setUint32(0,1,true);d.setUint32(4,0,true);
 out[8]=8;out.set(Buffer.from('RestingA'),9);out[17]=0;
 d.setUint32(18,32,true);d.setUint32(22,1,true);
 d.setUint16(34,1,true);d.setUint16(36,1,true);
 d.setUint32(46,2,true);d.setUint32(50,8,true);
 d.setUint32(54,8,true);out.set([1,75,50,25],58);
 return out;
}

function identityEntries(stem,key,id=61001,flags=3){
 const strings=Buffer.alloc(256);
 let at=18;
 const put=text=>{strings.writeUInt16LE(text.length,at);at+=2+strings.write(text,at+2,'utf16le');};
 put(stem);put(key);
 const record=Buffer.alloc(76);
 record.writeInt32LE(1,0);record.write('Sprite_'+key,4);record.writeInt32LE(id,68);record.writeInt32LE(flags,72);
 return [[6,63,strings.subarray(0,at+10)],[10,1003,record]];
}

test('Petz 5 SPR items and custom CLZ-only garments open for preview across all game targets',async()=>{
 const indexed=itemPe([['SPR','ITEM_A',indexedSprite()]]);
 const trueColor=itemPe([['SPR','ITEM_TC',trueColorSprite()]]);
 const garment=itemPe([
  ...identityEntries('Sample','Clot_Sample',30001,3),
  ['CLZ','CLOT_SAMPLE',Buffer.from('[Flat Clothing]\r\nPant\r\nend\r\n49 1 1 0 -1 1 0 -1\r\nend\r\nend\r\n')]
 ]);
 for(const target of ['petz4','reframed','petz5']){
  for(const [name,kind,bytes] of [
   ['Custom.toy','toy',indexed],['Custom.toyz','toy',indexed],
   ['Glow.toy','toy',trueColor],['Sample.clo','clothes',garment],['Sprite.clo','clothes',indexed]
  ]){
   let picture,saved;
   const workspace=createWorkspace({
    templates:{palette:()=>palette,templates:async()=>[]},application:()=>null,
    pen:{place(_,image){picture=image;},clear(){}},trial:{stop(){}},
    recycle:async(_,copy)=>{saved=copy;},change(){}
   });
   workspace.setTarget(target);
   const opened=await workspace.openFile(name,bytes);
   assert.equal(opened.kind,kind);
   assert.equal(opened.name,name.endsWith('.toyz')?name.slice(0,-1):name);
   const draft=workspace.get(opened.assetId);
   assert.equal(draft.previewOnly,true);
   assert.equal(draft.petz4,false);
   if(kind==='toy')assert.equal(draft.liveTrial,false);
   await workspace.place({assetId:opened.assetId});
   assert.ok(picture&&picture.width>0&&picture.height>0);
   assert.throws(()=>workspace.snapshot(opened.assetId),/preview only/);
   await assert.rejects(workspace.exportFile(opened.assetId),/preview only/);
   await assert.rejects(workspace.invoke('validate_asset',{assetId:opened.assetId}),/preview only/);
   await assert.rejects(workspace.invoke('request_install',{assetId:opened.assetId}),/preview only/);
   await assert.rejects(workspace.invoke('edit_asset',{kind,assetId:opened.assetId,colors:[{from:1,to:2}]}),/preview only|different game target/);
   await assert.rejects(workspace.invoke('edit_item_adjectives',{assetId:opened.assetId,adjectives:{color:5}}),/preview only/);
   if(target==='petz4')await assert.rejects(workspace.invoke('edit_filmstrip',{assetId:opened.assetId,resource:'1',colors:[{from:1,to:2}]}),/selected game|preview only/);
   else await assert.rejects(workspace.invoke('edit_toy_sprites',{kind,assetId:opened.assetId,frames:[{resource:'ITEM_A',sequence:'RestingA',frame:0,x:0,y:0,width:1,height:1,pixels:'Af8='}]}),/preview only/);
   const session=workspace.exportSession();
   await workspace.loadSession(session);
   assert.equal(workspace.get(opened.assetId).previewOnly,true);
   await workspace.drop(opened.assetId);
   const recovered=await workspace.recover(saved);
   assert.equal(workspace.get(recovered).previewOnly,true);
   assert.deepEqual(workspace.get(recovered).bytes,bytes);
  }
 }
});

test('repacked Petz 4 filmstrips in a non-.rsrc section with blank frame 0 open and render the first nonempty frame',async()=>{
 const base=fixture('toy');
 const flh=base.bytes.slice(header,pixels),flm=base.bytes.slice(pixels,pixels+12);
 // Swap frame 0 (nonempty) and frame 3 (blank) so frame 0 is blank.
 const a=flh.slice(12,52),b=flh.slice(12+120,12+160);
 flh.set(b,12);flh.set(a,12+120);
 const repacked=itemPe([['FLH',1,flh],['FLM',1,flm]],'.rsrc1');
 let picture;
 const workspace=createWorkspace({
  templates:{palette:()=>palette,templates:async()=>[]},application:()=>null,
  pen:{place(_,image){picture=image;},clear(){}},trial:{stop(){}},change(){}
 });
 workspace.setTarget('petz4');
 const {assetId}=await workspace.openFile('Repacked.toyz',repacked);
 const draft=workspace.get(assetId);
 assert.equal(draft.name,'Repacked.toy');
 assert.equal(draft.previewOnly,true);
 assert.equal(draft.petz4,true);
 await workspace.place({assetId});
 assert.deepEqual([picture.width,picture.height,picture.frame],[3,2,1]);
 assert.throws(()=>renderFilmstrip(draft,{resource:'1',frame:0},palette),/nonempty/);
 assert.deepEqual(renderAsset(draft,{palette}),picture);
 // import_asset also accepts .toyz and non-liveTrial custom toys for preview.
 const imported=JSON.parse((await workspace.invoke('import_asset',{kind:'toy',name:'Imported.toyz',data:Buffer.from(repacked).toString('base64')})).content[0].text);
 assert.equal(imported.name,'Imported.toy');
 assert.equal(imported.liveTrial,false);
 assert.equal(workspace.get(imported.assetId).previewOnly,true);
});

test('session reload, recovery and restore reject tampered preview metadata',async()=>{
 const bytes=itemPe([['SPR','ITEM_A',indexedSprite()]]);
 const workspace=createWorkspace({
  templates:{palette:()=>palette,templates:async()=>[]},application:()=>null,
  pen:{place(){},clear(){}},trial:{stop(){}},change(){}
 });
 workspace.setTarget('reframed');
 await workspace.openFile('Sample.toy',bytes);
 const session=workspace.exportSession();
 for(const tamper of [
  copy=>{copy.assets[0].previewOnly=false;},
  copy=>{copy.assets[0].petz4=true;},
  copy=>{copy.assets[0].templateId='Toyz/Tennis Ball.toy';},
  copy=>{copy.assets[0].name='../Other.toy';},
  copy=>{copy.assets[0].kind='cat';},
  copy=>{copy.assets[0].bytes[0]^=1;}
 ]){
  const broken=structuredClone(session);
  tamper(broken);
  await assert.rejects(workspace.loadSession(broken));
 }
 await assert.rejects(workspace.restore(structuredClone(session)),/empty editor|preview|template/i);
 workspace.drop('draft-1');
 await assert.rejects(workspace.restore(structuredClone(session)));
});

test('preview-only SPR and FLH/FLM drafts expose read-only sprite, filmstrip and asset inspection across targets',async()=>{
 const sprToy=itemPe([['SPR','FOSS_X1',indexedSprite()]]);
 const flmToy=fixture('toy').bytes;
 const clzGarment=itemPe([
  ...identityEntries('Sample','Clot_Sample',30001,3),
  ['CLZ','CLOT_SAMPLE',Buffer.from('[Flat Clothing]\r\nPant\r\nend\r\n49 1 1 0 -1 1 0 -1\r\nend\r\nend\r\n')]
 ]);
 for(const target of ['petz4','reframed','petz5']){
  const workspace=createWorkspace({
   templates:{palette:()=>palette,templates:async()=>[]},application:()=>null,
   pen:{place(){},clear(){}},trial:{stop(){}},change(){}
  });
  workspace.setTarget(target);
  const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
  const openedSpr=await workspace.openFile('GnomeFossil.toy',sprToy);
  assert.equal(workspace.get(openedSpr.assetId).previewOnly,true);
  const sprList=await call('inspect_toy_sprites',{assetId:openedSpr.assetId});
  assert.deepEqual(sprList.resources.map(r=>r.resource),['FOSS_X1']);
  const sprSeq=await call('inspect_toy_sprites',{assetId:openedSpr.assetId,resource:'FOSS_X1'});
  assert.equal(sprSeq.sequences[0].sequence,'RestingA');
  const sprFrame=await call('inspect_toy_sprites',{assetId:openedSpr.assetId,resource:'FOSS_X1',sequence:'RestingA',frame:0});
  assert.deepEqual([sprFrame.width,sprFrame.height,sprFrame.format],[1,1,'indexAlpha']);
  assert.deepEqual([...Buffer.from(sprFrame.pixels,'base64')],[1,255]);
  const sprAsset=await call('inspect_asset',{kind:'toy',assetId:openedSpr.assetId});
  assert.equal(sprAsset.sprites[0].resource,'FOSS_X1');

  const openedFlm=await workspace.openFile('LegacyCustom.toy',flmToy);
  assert.equal(workspace.get(openedFlm.assetId).previewOnly,true);
  const flmList=await call('inspect_filmstrip',{assetId:openedFlm.assetId});
  assert.deepEqual(flmList.resources,[{resource:'1',maxWidth:3,maxHeight:2,frames:4}]);
  const flmFrame=await call('inspect_filmstrip',{assetId:openedFlm.assetId,resource:'1',frame:0});
  assert.deepEqual([...Buffer.from(flmFrame.pixels,'base64')],[1,2,3,3,4,253]);

  const openedClz=await workspace.openFile('Sample.clo',clzGarment);
  const clzInfo=await call('inspect_asset',{kind:'clothes',assetId:openedClz.assetId});
  assert.equal(clzInfo.itemName,'Sample');
  assert.equal(clzInfo.definitions[0].resource,'CLOT_SAMPLE');

  await assert.rejects(call('edit_filmstrip',{assetId:openedFlm.assetId,resource:'1',colors:[{from:1,to:2}]}),/preview only|selected game/);
  await assert.rejects(call('validate_asset',{assetId:openedSpr.assetId}),/preview only/);
 }
});

test('standalone Petz 4 resource tree replacement resizes multi-strip frames, promotes closet flags and converts to Reframed SPR',t=>{
 const makeStrip=(groupName,w,h,fill)=>{
  const flh=new Uint8Array(12+40);
  const dv=new DataView(flh.buffer);
  dv.setUint32(0,101,true);dv.setUint16(4,1,true);dv.setUint16(6,w,true);dv.setUint16(8,h,true);
  dv.setInt16(12,10,true);dv.setInt16(14,20,true);dv.setInt16(16,10+w,true);dv.setInt16(18,20+h,true);
  flh.set(Buffer.from(groupName),28);dv.setUint32(44,4,true);
  return packLegacyFilmstrip(flh,[{x:10,y:20,width:w,height:h,topDown:new Uint8Array(w*h).fill(fill)}]);
 };
 const mainOrig=makeStrip('RestingA',6,2,12);
 const awayOrig=makeStrip('AwayA',4,2,15);
 // Build a canonical aligned PE32 DLL with .text and .rsrc and a spare section-header slot.
 const base=new Uint8Array(1536),dv=new DataView(base.buffer);
 const w=(i,n)=>dv.setUint16(i,n,true),u=(i,n)=>dv.setUint32(i,n,true);
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,2);w(84,224);w(86,0x2102);
 w(88,0x10b);u(96,512);u(120,4096);u(124,512);u(144,0x3000);u(148,512);u(180,16);
 u(200,0x2000);u(204,512);
 base.set(Buffer.from('.text'),312);
 u(320,512);u(324,0x1000);u(328,512);u(332,512);u(348,0x60000020);
 base.set(Buffer.from('.rsrc'),352);
 u(360,512);u(364,0x2000);u(368,512);u(372,1024);u(388,0x40000040);
 base.fill(0x90,512,1024);base[512]=0xc3;
 // Minimal valid empty root resource directory in .rsrc before building the full template resource tree.
 w(1024+14,1);u(1024+16,6);u(1024+20,0x80000018);
 w(1024+24+14,1);u(1024+24+16,63);u(1024+24+20,0x80000030);
 w(1024+48+14,1);u(1024+48+16,1033);u(1024+48+20,72);
 u(1024+72,0x2000+88);u(1024+76,32);

 const [[, , block63], [, , rec1003]] = identityEntries('Fossil','Foss_X1',10095,1);
 const origPe=replaceModuleResourceTree(base,[
  {kind:6,name:63,language:1033,bytes:new Uint8Array(block63)},
  {kind:10,name:1003,language:1033,bytes:new Uint8Array(rec1003)},
  {kind:'FLH',name:'FOSS_X1',language:1033,bytes:mainOrig.flh},
  {kind:'FLM',name:'FOSS_X1',language:1033,bytes:mainOrig.flm},
  {kind:'FLH',name:'FOSS_X1_AWAY',language:1033,bytes:awayOrig.flh},
  {kind:'FLM',name:'FOSS_X1_AWAY',language:1033,bytes:awayOrig.flm},
  {kind:'TXT',name:'BEVENT_FOSS_X1',language:1033,bytes:new Uint8Array(Buffer.from('banner\r\n'))},
  {kind:'TXT',name:'SOUNDS_FOSS_X1',language:1033,bytes:new Uint8Array(Buffer.from('sound\r\n'))},
  {kind:'WAV',name:'CLICK01',language:1033,bytes:new Uint8Array([1,2,3,4])}
 ]);
 const codeHash=customBreedSha256(origPe.subarray(512,1024));
 const existing=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Toyz/Fossil.toy');
 const synthetic={...existing,sha256:codeHash};
 NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
 t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));

 // Resize both main and AwayA strips to tall 3x7 gnome frames in one batch edit.
 const tallMain=new Uint8Array(21).fill(42);tallMain[0]=253;
 const tallAway=new Uint8Array(15).fill(77);
 const asset={kind:'toy',name:'Fossil.toy',petz4:true,bytes:origPe};
 const editedStrips=editLegacyFilmstrips(asset,origPe,'FOSS_X1','FOSS_X1',{
  frames:[
   {resource:'FOSS_X1',frame:0,x:-4,y:-18,width:3,height:7,pixels:encode(tallMain)},
   {resource:'FOSS_X1_AWAY',frame:0,x:2,y:4,width:3,height:5,pixels:encode(tallAway)}
  ]
 });
 const [[, , gnome63], [, , gnome1003]] = identityEntries('Gnome','Gnome_4123',4123,3);
 const rebuilt=replaceModuleResourceTree(origPe,[
  {kind:6,name:63,language:1033,bytes:new Uint8Array(gnome63)},
  {kind:10,name:1003,language:1033,bytes:new Uint8Array(gnome1003)},
  {kind:'FLH',name:'GNOME_4123',language:1033,bytes:editedStrips.get('FOSS_X1').flh},
  {kind:'FLM',name:'GNOME_4123',language:1033,bytes:editedStrips.get('FOSS_X1').flm},
  {kind:'FLH',name:'GNOME_4123_AWAY',language:1033,bytes:editedStrips.get('FOSS_X1_AWAY').flh},
  {kind:'FLM',name:'GNOME_4123_AWAY',language:1033,bytes:editedStrips.get('FOSS_X1_AWAY').flm},
  {kind:'TXT',name:'BEVENT_FOSS_X1',language:1033,bytes:new Uint8Array(Buffer.from('banner\r\n'))},
  {kind:'TXT',name:'BEVENT_GNOME_4123',language:1033,bytes:new Uint8Array(Buffer.from('banner\r\n'))},
  {kind:'TXT',name:'SOUNDS_FOSS_X1',language:1033,bytes:new Uint8Array(Buffer.from('sound\r\n'))},
  {kind:'TXT',name:'SOUNDS_GNOME_4123',language:1033,bytes:new Uint8Array(Buffer.from('sound\r\n'))},
  {kind:'WAV',name:'CLICK01',language:1033,bytes:new Uint8Array([1,2,3,4])}
 ]);
 inspectBreedLayoutForModule(rebuilt);
 const idInfo=checkNewItemIdentity({kind:'toy',name:'Gnome.toy',bytes:rebuilt},origPe);
 assert.deepEqual(idInfo,{itemName:'Gnome',itemId:4123});
 const parsed=readItemModule(rebuilt);
 const strings=identityStrings(rebuilt.subarray(parsed.resources.find(r=>r.type==='6'&&r.name==='63').offset,
  parsed.resources.find(r=>r.type==='6'&&r.name==='63').offset+parsed.resources.find(r=>r.type==='6'&&r.name==='63').size));
 assert.equal(strings.get(1002),'Gnome_4123');
 const itemInfo=inspectItemFile('Gnome.toy',rebuilt,true);
 assert.equal(itemInfo.petz4,true);
 assert.equal(itemInfo.replaces,null);
 assert.equal(itemInfo.id,4123);
 assert.equal(itemInfo.flags,3);
 assert.equal(itemInfo.templateId,'Toyz/Fossil.toy');
 const baseSpr=(flh,flm)=>{
  const groups=[{name:flh===mainOrig.flh?'RestingA':'AwayA',frames:[{x:10,y:20,width:flh===mainOrig.flh?6:4,height:2,block:{at:0,stride:flh===mainOrig.flh?8:4}}]}];
  const out=new Uint8Array(encodeSprite(flm,groups));encodeSprite(flm,groups,out);return out;
 };
 const converted=itemResources(itemInfo,rebuilt,[
  {type:'SPR',name:'FOSS_X1',language:'1033',bytes:baseSpr(mainOrig.flh,mainOrig.flm)},
  {type:'SPR',name:'FOSS_X1_AWAY',language:'1033',bytes:baseSpr(awayOrig.flh,awayOrig.flm)}
 ]);
 assert.deepEqual(converted.map(r=>r.name),['FOSS_X1','FOSS_X1_AWAY']);
 const [group]=scan(converted[0].bytes,()=>true,true);
 assert.deepEqual([group.frames[0].x,group.frames[0].y,group.frames[0].width,group.frames[0].height],[-4,-18,3,7]);
 assert.deepEqual([...group.frames[0].data.slice(0,4)],[0,0,42,255]);
});
