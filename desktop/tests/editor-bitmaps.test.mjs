import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createWorkspace} from '../src/editor-workspace.js';
import {browserPngToBmp,browserPngToRgba} from '../../web/shared/browser-picture-png.js';
import {createAssetTools,renderAsset} from '../src/editor-assets.js';
import {replaceBreedPicture} from '../src/editor-bitmaps.js';
import {readPaletteFile} from '../../web/shared/browser-palette-file.js';
import {indexedBitmap,previewTextureSources} from '../../web/petz/editor/preview-model.js';
import {copyNativeTextureSpan,withNativeTransparentPalette} from '../../web/petz/native-palette-spans.js';

function editor(uploads={}){
 const drafts=new Map(),game=new Uint8Array(1024);
 for(let i=0;i<256;i++)game[i*4]=i;
 const {call}=createAssetTools({
  palette:async()=>game,get:id=>drafts.get(id),upload:id=>uploads[id],
  stage(asset){const assetId='draft-'+drafts.size;drafts.set(assetId,asset);return {assetId};}
 });
 return {drafts,call,game};
}
const raw=values=>Buffer.from(values).toString('base64');

function png(width,height,scanlines,table){
 function chunk(type,data=[]){
  const bytes=Buffer.alloc(12+data.length);
  bytes.writeUInt32BE(data.length,0);bytes.write(type,4);bytes.set(data,8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4,-4)),bytes.length-4);
  return bytes;
 }
 const header=Buffer.alloc(13);
 header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=table?3:6;
 const parts=[Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header)];
 if(table)parts.push(chunk('PLTE',table.colors),chunk('tRNS',table.alpha));
 return new Uint8Array(Buffer.concat([...parts,chunk('IDAT',deflateSync(Buffer.from(scanlines))),chunk('IEND')]));
}

test('a PNG upload keeps its original alpha and top-down texture rows, while photo BMPs stay white-backed',async()=>{
 const top=[99,98,27,0,0,0,77,255],bottom=[0,0,61,255,0,0,12,255];
 const tile=png(2,2,[0,...top,0,...bottom]),{call}=editor({tile});
 assert.deepEqual([...browserPngToRgba(tile).rgba],[...top,...bottom]);
 assert.deepEqual([...browserPngToBmp(tile).subarray(54)],[61,0,0,12,0,0,0,0,255,255,255,77,0,0,0,0]);
 const made=await call('create_texture',{name:'Lace',uploadId:'tile'});
 assert.equal(made.transparentIndex,253);
 const result=await call('inspect_texture',{assetId:made.assetId});
 assert.deepEqual([result.width,result.height,result.pixels],[2,2,raw([253,77,61,12])]);
});

test('a PNG upload updates a dog breed draft without changing its name or linking the upload',async t=>{
 const root=process.env.PETZ_GAME_DIR;
 if(!root){t.skip('Set PETZ_GAME_DIR to an original Petz 5 installation.');return;}
 const name='Poodle.dog',templateId='template',kind='dog';
 const source=new Uint8Array(readFileSync(join(root,'Resource','Dogz',name)));
 const templates={templates:()=>[{name,id:templateId}],template:()=>source};
 const workspace=createWorkspace({templates,application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}});
 workspace.setTarget('petz5');
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 const tile=png(2,1,[0,200,10,0,255,20,10,200,0]);
 const {uploadId}=await call('upload_chunk',{size:tile.length,data:raw(tile)});
 const input={kind,templateId},original=await call('inspect_asset',input);
 for(const breedPicture of [{},{uploadId,petAssetId:'draft-1'},{uploadId,stage:'adult'},{uploadId,unknown:true}]){
  await assert.rejects(call('edit_asset',{...input,breedPicture}));
 }
 assert.equal(workspace.list().length,0);
 const draft=await call('edit_asset',{...input,breedPicture:{uploadId}});
 await call('discard_upload',{uploadId});
 const {assetId}=draft;
 assert.equal(draft.breedDisplayName,original.breedDisplayName);
 assert.equal(draft.breedId,original.breedId);
 assert.deepEqual((await call('validate_asset',{assetId})).dependencies,[]);
 const {width,height,rgba}=renderAsset(workspace.get(assetId));
 const alpha=(x,y)=>rgba[(y*width+x)*4+3];
 assert.deepEqual([width,height,alpha(10,0),alpha(10,44),alpha(90,44)],[105,89,0,255,0]);
 const {bytes}=await workspace.exportFile(assetId);
 assert.deepEqual(bytes,workspace.get(assetId).bytes);
 assert.equal(draft.name,name);
});

test('a breed render replaces only bottom-up picture indices and keeps the shared palette and padding',async()=>{
 const {call,drafts}=editor();
 const {assetId}=await call('create_texture',{name:'Portrait',rows:['xxx','xxx'],colors:{x:15}});
 const {bytes}=drafts.get(assetId);
 new DataView(bytes.buffer).setUint32(46,255,true);
 bytes[1081]=29;bytes[1085]=37;
 const expected=bytes.slice();
 expected.set([42,253,254],1078);
 expected.set([253,81,252],1082);
 const rgba=new Uint8ClampedArray([0,0,3,127, 0,0,81,128, 0,0,253,255, 0,0,42,255, 0,0,50,0, 0,0,255,255]);
 replaceBreedPicture(bytes,{width:3,height:2,rgba});
 assert.deepEqual(bytes,expected);
});

test('a breed PNG fits the existing picture with centred transparent margins and nearest samples',async()=>{
 const {call,drafts}=editor();
 const {assetId}=await call('create_texture',{name:'Portrait',rows:Array(4).fill('xxxx'),colors:{x:15}});
 const {bytes}=drafts.get(assetId);
 replaceBreedPicture(bytes,browserPngToRgba(png(2,1,[0,0,0,12,255,0,0,72,255])));
 const blank=[253,253,253,253],row=[12,12,72,72];
 assert.deepEqual([...indexedBitmap(bytes).indices],[...blank,...row,...row,...blank]);
 const tall=png(1,8,Array.from({length:8},(_,i)=>[0,0,0,20+i,255]).flat());
 replaceBreedPicture(bytes,browserPngToRgba(tall));
 assert.deepEqual([...indexedBitmap(bytes).indices],[21,23,25,27].flatMap(i=>[253,i,253,253]));
});

test('invalid breed pixels and palettes are rejected before the picture changes',async()=>{
 const {call,drafts}=editor();
 const {assetId}=await call('create_texture',{name:'Portrait',rows:['x'],colors:{x:15}});
 const {bytes}=drafts.get(assetId),original=bytes.slice();
 for(const width of [0,1.5,257])assert.throws(()=>replaceBreedPicture(bytes,{width,height:1,rgba:new Uint8Array(width*4)}),/RGBA/);
 assert.throws(()=>replaceBreedPicture(bytes,{width:1,height:1,rgba:new Uint8Array(3)}),/RGBA/);
 assert.deepEqual(bytes,original);
 new DataView(bytes.buffer).setUint32(46,253,true);
 assert.throws(()=>replaceBreedPicture(bytes,{width:1,height:1,rgba:new Uint8Array(4)}),/253/);
 assert.equal(bytes[1078],15);
});

test('a palette PNG patch requires an explicit threshold and matches unblended colors to the chosen palette',async()=>{
 const tile=png(2,1,[0,0,1],{colors:[0,0,22,238,119,68],alpha:[127,128]});
 const {call}=editor({tile});
 const {assetId:paletteId}=await call('create_palette',{name:'Copper',changes:[{index:61,color:'#ee7744'}]});
 const {assetId}=await call('create_texture',{name:'Tile',rows:['xxx','xxx'],colors:{x:46}});
 const patch={assetId,x:1,y:1,uploadId:'tile',paletteId};
 await assert.rejects(call('edit_texture',patch),/alphaThreshold/);
 const updated=await call('edit_texture',{...patch,alphaThreshold:128});
 assert.equal(updated.transparentIndex,253);
 const data=await call('inspect_texture',{assetId:updated.assetId});
 assert.equal(data.pixels,raw([46,46,46,46,253,61]));
 assert.equal((await call('inspect_texture',{assetId})).pixels,raw([46,46,46,46,46,46]));
 await assert.rejects(call('edit_texture',{...patch,alphaThreshold:128,x:2}),/bounds/);
});

test('PNG uploads reject oversized headers, corruption, mixed sources and invalid thresholds',async()=>{
 const {call,drafts}=editor({wide:png(257,1,[]),tall:png(1,257,[]),tile:png(1,1,[0,0,0,12,255]),bad:new Uint8Array(20)});
 const create=input=>call('create_texture',{name:'Tile',uploadId:'tile',...input});
 for(const uploadId of ['wide','tall'])await assert.rejects(create({uploadId}),/dimensions/);
 await assert.rejects(create({uploadId:'bad'}),/corrupt/);
 for(const input of [{width:1},{colors:{}},{rows:['x']},{pixels:'AAAA'},{alphaThreshold:0},{alphaThreshold:256},{alphaThreshold:12.5}]){
  await assert.rejects(create(input));
 }
 assert.equal(drafts.size,0);
});

test('a palette can be inspected, shaded in ramps and edited again without changing the first draft',async()=>{
 const {drafts,call}=editor();
 const original=await call('inspect_palette',{});
 assert.equal(original.colors[20],'#000014');
 const {assetId:paletteId}=await call('create_palette',{name:'Marine',ramps:[
  {start:20,end:22,from:'#002244',to:'#446688'}
 ],changes:[{index:225,color:'#f1a56a'}]});
 const first=await call('inspect_palette',{paletteId});
 assert.deepEqual(first.colors.slice(20,23),['#002244','#224466','#446688']);
 assert.equal(first.colors[225],'#f1a56a');
 const second=await call('create_palette',{name:'Deep',paletteId,changes:[{index:22,color:'#040506'}]});
 const next=await call('inspect_palette',{paletteId:second.assetId});
 assert.equal(next.colors.length,256);
 assert.equal(next.colors[22],'#040506');
 assert.equal(next.colors[225],first.colors[225]);
 assert.deepEqual(await call('inspect_palette',{paletteId}),first);
 assert.deepEqual(await call('inspect_palette',{}),original);
 await assert.rejects(call('create_palette',{name:'Overlap',ramps:[{start:1,end:8,from:'#000000',to:'#eeeeee'}],
  changes:[{index:8,color:'#ffffff'}]}),/once/);
 assert.equal(drafts.size,2);
});

test('a symbolic texture keeps the transparency key through the BMP, preview and native coat renderer',async()=>{
 const {call,game,drafts}=editor();
 const made=await call('create_texture',{name:'Lace',colors:{x:176},transparent:'.',rows:['.x.','x.x']});
 assert.equal(made.transparentIndex,253);
 const asset=drafts.get(made.assetId);
 assert.deepEqual([...renderAsset(asset).rgba.slice(0,12)],[0,0,0,0,0,0,176,255,0,0,0,0]);
 const {colors}=await call('inspect_palette',{});
 const [source]=previewTextureSources([[0,15]],[{name:'LACE',mode:0}],new Map([['LACE',[asset.bytes]]]),colors).values();
 assert.deepEqual([...source.indices],[253,176,253,176,253,176]);
 const pixels=new Uint8Array(9).fill(99);
 withNativeTransparentPalette(game,()=>copyNativeTextureSpan(pixels,game,0,source.indices,0,3,false,0));
 assert.deepEqual([...pixels],[99,99,99,176,0,0,99,99,99]);
 const {width,height,pixels:data,colorTable,format}=await call('inspect_texture',{assetId:made.assetId});
 assert.equal(data,raw(source.indices));
 const copy=await call('create_texture',{name:'Twin',width,height,pixels:data,format,colorTable});
 assert.deepEqual(drafts.get(copy.assetId).bytes,asset.bytes);
});

test('raw RGBA matches the selected palette but keeps game indices for the texture decoder',async()=>{
 const {call,drafts}=editor();
 const {assetId:paletteId}=await call('create_palette',{name:'Copper',changes:[{index:61,color:'#ee7744'}]});
 const {assetId}=await call('create_texture',{name:'Spots',width:2,height:1,format:'rgba',paletteId,
  pixels:raw([238,119,68,255,238,119,68,0])});
 const info=await call('inspect_texture',{assetId});
 assert.equal(info.pixels,raw([61,253]));
 assert.equal(info.colorTable[61],'#00003d');
 const palette=readPaletteFile(drafts.get(paletteId).bytes);
 assert.deepEqual([...renderAsset(drafts.get(assetId),{palette}).rgba],[238,119,68,255,0,0,0,0]);
});

test('patches preserve the remaining rows, colors, name and previous copy',async()=>{
 const {call,drafts}=editor();
 const {assetId}=await call('create_texture',{name:'Spots',colors:{x:'#865412',y:'#805040'},rows:['xyx','xxx']});
 const first=drafts.get(assetId),original=first.bytes.slice();
 const patch=await call('edit_texture',{assetId,x:1,y:1,colors:{x:'#ff00ee',s:'transparent'},rows:['xs']});
 assert.equal(patch.name,first.name);
 assert.equal(patch.transparentIndex,253);
 const updated=drafts.get(patch.assetId);
 assert.deepEqual([...renderAsset(updated).rgba.slice(0,16)],[...renderAsset(first).rgba.slice(0,16)]);
 assert.deepEqual([...renderAsset(updated).rgba.slice(16)],[255,0,238,255,0,0,0,0]);
 const fixed=await call('edit_texture',{assetId:patch.assetId,name:'Plain',x:2,y:1,
  width:1,height:1,format:'indexAlpha',pixels:raw([55,255])});
 assert.equal(fixed.name,'Plain.bmp');
 assert.equal(fixed.transparentIndex,undefined);
 assert.deepEqual([...renderAsset(drafts.get(fixed.assetId)).rgba.slice(-4)],[0,0,55,255]);
 assert.deepEqual(first.bytes,original);
 await assert.rejects(call('edit_texture',{assetId,x:2,y:1,colors:{x:1},rows:['xx']}),/bounds/);
 assert.equal(drafts.size,3);
});

test('malformed grids, ambiguous colors, partial alpha and incomplete pixel streams never stage a draft',async()=>{
 const {call,drafts}=editor();
 for(const input of [
  {rows:['.'],transparent:'.',colors:{'.':4}},{rows:['a'],colors:{a:256}},
  {rows:['x'.repeat(257)],colors:{x:0}},{rows:['a'],colors:{a:45},pixels:raw([4])},
  {width:1,height:1,pixels:raw([7,124]),format:'indexAlpha'},
  {width:1,height:1,pixels:raw([1,2,3,127]),format:'rgba'},
  {width:1,height:1,pixels:raw([1,2,3]),format:'indices'},
  {width:1,height:1,pixels:'@@==',format:'indices'},
  {width:1,height:1,pixels:raw([253,255]),format:'indexAlpha'}
 ])await assert.rejects(call('create_texture',{name:'Invalid',...input}));
 assert.equal(drafts.size,0);
});
