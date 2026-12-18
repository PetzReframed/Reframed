import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssetTools,renderAsset} from '../src/editor-assets.js';
import {readPaletteFile} from '../../web/shared/browser-palette-file.js';
import {previewTextureSources} from '../../web/petz/editor/preview-model.js';
import {copyNativeTextureSpan,withNativeTransparentPalette} from '../../web/petz/native-palette-spans.js';

function editor(){
 const drafts=new Map(),game=new Uint8Array(1024);
 for(let i=0;i<256;i++)game[i*4]=i;
 const {call}=createAssetTools({
  palette:async()=>game,get:id=>drafts.get(id),
  stage(asset){const assetId='draft-'+drafts.size;drafts.set(assetId,asset);return {assetId};}
 });
 return {drafts,call,game};
}
const raw=values=>Buffer.from(values).toString('base64');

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
