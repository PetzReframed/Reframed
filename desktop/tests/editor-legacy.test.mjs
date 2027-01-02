import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createWorkspace} from '../src/editor-workspace.js';
import {createAssetTools,changedResources} from '../src/editor-assets.js';
import {createSoundTools} from '../src/editor-sounds.js';
import {verifyLegacyTemplate} from '../src/editor-legacy.js';
import {NATIVE_PETZ4_BREED_CODE_EVIDENCE} from '../../web/petz/native-breed-code-evidence.js';
import {inspectItemFile} from '../../web/petz/browser-item-file.js';
import {readBreedModule} from '../../web/petz/custom-breed-file.js';

function editor(bytes,target='petz4'){
 const drafts=new Map();
 const {call}=createAssetTools({
  target,upload:id=>{assert.equal(id,'input');return bytes.slice();},
  get:id=>drafts.get(id),
  stage(asset){
   const assetId='draft-'+drafts.size;
   drafts.set(assetId,{...asset,assetId});
   return {assetId};
  }
 });
 return {call,drafts};
}

test('an upload cannot name itself as a trusted breed or use a different target',async()=>{
 const bytes=new Uint8Array(1024);
 bytes.set([77,90]);
 for(const target of ['petz4','petz5','reframed']){
  const {call,drafts}=editor(bytes,target);
  await assert.rejects(call('import_breed_template',{uploadId:'input'}),/Petz 4/);
  assert.equal(drafts.size,0);
 }
 const fake={kind:'cat',petz4:true,name:NATIVE_PETZ4_BREED_CODE_EVIDENCE[0].name,bytes};
 assert.throws(()=>verifyLegacyTemplate(fake),/verified/);
 const {call,drafts}=editor(bytes);
 drafts.set('forged',fake);
 await assert.rejects(call('inspect_asset',{kind:'cat',assetId:'forged'}),/verified/);
 await assert.rejects(call('edit_asset',{kind:'cat',templateId:'base'}),/import_breed_template/);
 const other=editor(bytes,'petz5');
 other.drafts.set('forged',fake);
 await assert.rejects(other.call('inspect_asset',{kind:'cat',assetId:'forged'}),/different game/);
});

test('the Petz 4 item catalog lists standalone-capable original names and rejects unrecognized programs',async()=>{
 const {call,drafts}=editor(new Uint8Array(1024));
 const names=new Set();
 for(const [kind,count] of [['toy',104],['clothes',133]]){
  const {templates}=await call('list_asset_templates',{kind});
  assert.equal(templates.length,count);
  for(const {name,templateId,importTool} of templates){
   assert.equal(importTool,'import_item_template');
   assert.ok(name.endsWith(kind==='toy'?'.toy':'.clo'));
   assert.equal(templateId,(kind==='toy'?'Toyz/':'Clothes/')+name);
   assert.ok(!names.has(name));
   names.add(name);
  }
 }
 assert.ok(names.has('Fossil.toy'));
 assert.ok(!names.has('Hermit Crab.toy'));
 assert.ok(!names.has('Candy Hearts.toy'));
 assert.ok(!names.has('Admiral Hat SouthHost.clo'));
 await assert.rejects(call('import_item_template',{uploadId:'input'}),/unmodified/);
 assert.equal(drafts.size,0);
});

test('Open File stages original Petz 4 modules with their verified kinds and export names',async t=>{
 const root=process.env.PETZ4_GAME_DIR;
 if(!root){t.skip('Set PETZ4_GAME_DIR to an original Petz 4 installation.');return;}
 const workspace=createWorkspace({templates:{},application:()=>null,trial:{stop(){}},change(){}});
 workspace.setTarget('petz4');
 for(const [dir,name,kind] of [['Toyz','Auto-Rolling Ball.toy','toy'],['Clothes','Mohawk.clo','clothes'],
  ['Dogz','Pig.dog','pig'],['Catz','Bunny.cat','bunny']]){
  const bytes=new Uint8Array(readFileSync(join(root,'Resource',dir,name)));
  const item=await workspace.openFile(name.toUpperCase(),bytes);
  assert.equal(item.kind,kind);
  assert.equal(item.name,name);
  if(kind==='pig'||kind==='bunny'){
   const folder=kind+'z';
   const [listed]=JSON.parse((await workspace.invoke('list_drafts',{folder})).content[0].text);
   assert.equal(listed.assetId,item.assetId);
   assert.equal(listed.folder,folder);
   assert.equal(listed.petz4,true);
  }
  assert.deepEqual((await workspace.exportFile(item.assetId)).bytes,bytes);
  await assert.rejects(workspace.invoke('request_install',{assetId:item.assetId}),/export only/);
 }
});

test('a verified original toy and garment stay exportable after a one-pixel filmstrip edit',async t=>{
 const root=process.env.PETZ4_GAME_DIR;
 if(!root){t.skip('Set PETZ4_GAME_DIR to an original Petz 4 installation.');return;}
 for(const [dir,name] of [['Toyz','Tennis Ball.toy'],['Clothes','Mohawk.clo']]){
  const bytes=new Uint8Array(readFileSync(join(root,'Resource',dir,name)));
  const palette=async()=>new Uint8Array(1024);
  const workspace=createWorkspace({templates:{palette},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}});
  workspace.setTarget('petz4');
  const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
  let uploadId;
  for(let offset=0;offset<bytes.length;offset+=100000){
   const data=Buffer.from(bytes.subarray(offset,offset+100000)).toString('base64');
   const result=await call('upload_chunk',{data,offset,...(offset?{uploadId}:{size:bytes.length})});
   uploadId=result.uploadId;
  }
  if(dir==='Toyz'){
   const preview=await call('import_asset',{kind:'toy',name,uploadId,adjectives:{color:5,material:9}});
   assert.deepEqual(preview.adjectives,{color:5,material:9});
   assert.equal(preview.liveTrial,true);
   const {assetId}=preview;
   const game=await call('inspect_item_adjectives',{assetId});
   assert.deepEqual(game.defaults.weight,{min:20,max:30});
   assert.equal(game.effective.color,5);
   const saved=workspace.snapshot(assetId);
   const reopened=createWorkspace({templates:{palette},pen:{clear(){}},trial:{stop(){}},change(){}});
   const id=await reopened.restore(saved);
   assert.equal(reopened.get(id).previewOnly,true);
   assert.deepEqual(reopened.get(id).adjectives,preview.adjectives);
   await assert.rejects(reopened.exportFile(id),/preview only/);
   saved.assets[0].templateId='Toyz/Soccer Ball.toy';
   await assert.rejects(createWorkspace({templates:{},change(){}}).restore(saved),/identity/);
   await assert.rejects(call('export_asset',{assetId}),/preview only/);
   await assert.rejects(call('export_bundle',{assetIds:[assetId]}),/preview only/);
   await assert.rejects(call('request_install',{assetId}),/export only/);
   await assert.rejects(call('edit_asset',{kind:'toy',assetId,colors:[{from:35,to:81}]}),/preview only/);
   await assert.rejects(call('pen_run',{assetId,toyId:assetId}),/one toy/);
   await call('discard_draft',{assetId});
  }
  const source=await call('import_item_template',{uploadId});
  assert.equal(source.name,name);
  const {assetId}=source;
  const {resources}=await call('inspect_filmstrip',{assetId});
  const {resource}=resources[0];
  const {frames}=await call('inspect_filmstrip',{assetId,resource});
  const {frame}=frames.find(row=>row.width&&row.height);
  const info=await call('inspect_filmstrip',{assetId,resource,frame});
  const pixels=Buffer.from(info.pixels,'base64');
  pixels[0]^=1;
  const edit=await call('edit_filmstrip',{assetId,resource,frame,pixels:pixels.toString('base64')});
  assert.notEqual(edit.name.toLowerCase(),name.toLowerCase());
  const traits=await call('edit_item_adjectives',{assetId:edit.assetId,adjectives:{color:5}});
  const file=await workspace.exportFile(traits.assetId);
  assert.deepEqual(file.lost,['itemAdjectives']);
  assert.equal((await call('inspect_item_adjectives',{assetId:traits.assetId})).effective.color,5);
  assert.equal(file.name,edit.name);
  const inspected=inspectItemFile(file.name,file.bytes,true);
  assert.equal(inspected.petz4,true);
  assert.equal(inspected.replaces,null);
  assert.equal(inspected.templateId,(dir==='Toyz'?'Toyz/':'Clothes/')+name);
  await assert.rejects(call('request_install',{assetId:edit.assetId}),/export only/);
  bytes[0]^=1;
  const other=editor(bytes);
  await assert.rejects(other.call('import_item_template',{uploadId:'input'}),/unmodified/);
 }
});

test('original Petz 4 breed templates retain every byte outside the selected definition',async t=>{
 const root=process.env.PETZ4_GAME_DIR;
 if(!root){t.skip('Set PETZ4_GAME_DIR to an original Petz 4 installation.');return;}
 const seen=new Set();
 for(const {name} of NATIVE_PETZ4_BREED_CODE_EVIDENCE){
  const cat=name.endsWith('.cat'),kind=name==='Pig.dog'?'pig':name==='Bunny.cat'?'bunny':cat?'cat':'dog';
  const bytes=new Uint8Array(readFileSync(join(root,'Resource',cat?'Catz':'Dogz',name)));
  const {call,drafts}=editor(bytes);
  const source=await call('import_breed_template',{uploadId:'input'});
  assert.equal(source.name,name);
  assert.equal(source.kind,kind);
  assert.equal(source.petz4,true);
  const {assetId}=source,original=drafts.get(assetId);
  verifyLegacyTemplate(original);
  const sounds=createSoundTools({target:'petz4',get:id=>drafts.get(id)});
  const layout=await sounds.call('inspect_voice_template',{kind,assetId});
  assert.equal(layout.species,cat?'cat':'dog');
  assert.ok(layout.actionCount>400,name);
  assert.equal(layout.actions[0].row,0);
  if(seen.has(kind))continue;
  seen.add(kind);
  const summary=await call('inspect_asset',{kind,assetId});
  const {resource,section}=summary.definitions.find(row=>row.section==='ballz info');
  const first=await call('inspect_asset',{kind,assetId,resource,section});
  const value=first.rows[0].color===2?3:2;
  const changes=[{resource,section,row:0,field:'color',value}];
  const result=await call('edit_asset',{kind,assetId,changes});
  const edited=drafts.get(result.assetId);
  verifyLegacyTemplate(edited);
  assert.throws(()=>changedResources(edited,bytes),/installed appearance/);
  const page=await call('inspect_asset',{kind,assetId:result.assetId,resource,section});
  assert.equal(page.rows[0].color,value);
  const row=readBreedModule(bytes).resources.find(r=>r.type==='LNZ'&&r.name===resource);
  assert.equal(edited.name,name);
  assert.equal(edited.bytes.length,bytes.length);
  assert.deepEqual(edited.bytes.subarray(0,row.offset),bytes.subarray(0,row.offset));
  assert.deepEqual(edited.bytes.subarray(row.offset+row.size),bytes.subarray(row.offset+row.size));
  assert.deepEqual(original.bytes,bytes);
  await assert.rejects(call('edit_asset',{kind,assetId,changes,breedName:'Renamed',breedId:22001}),/numeric/);
  await assert.rejects(call('edit_asset',{kind,assetId,changes,textures:[]}),/numeric/);
  assert.throws(()=>verifyLegacyTemplate({...edited,name:'Other.cat'}),/verified/);
  assert.throws(()=>verifyLegacyTemplate({...edited,kind:'toy'}),/verified/);
  edited.bytes[32]^=1;
  assert.throws(()=>verifyLegacyTemplate(edited),/verified/);
  bytes[32]^=1;
  await assert.rejects(call('import_breed_template',{uploadId:'input'}),/unmodified/);
 }
 assert.deepEqual([...seen].sort(),['bunny','cat','dog','pig']);
});

test('chunked Petz 4 upload, portrait edit and export stay scoped to the selected game',async t=>{
 const root=process.env.PETZ4_GAME_DIR;
 if(!root){t.skip('Set PETZ4_GAME_DIR to an original Petz 4 installation.');return;}
 const {name}=NATIVE_PETZ4_BREED_CODE_EVIDENCE.find(row=>row.name.endsWith('.cat'));
 const file=readFileSync(join(root,'Resource','Catz',name));
 const workspace=createWorkspace({templates:{},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}});
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 workspace.setTarget('petz4');
 const {limits}=await call('editor_target');
 let upload;
 for(let offset=0;offset<file.length;offset=upload.nextOffset){
  const data=file.subarray(offset,offset+limits.chunkBytes).toString('base64');
  upload=await call('upload_chunk',{data,offset,...(upload?{uploadId:upload.uploadId}:{size:file.length})});
 }
 assert.ok(upload.complete);
 const {kind,assetId}=await call('import_breed_template',{uploadId:upload.uploadId});
 await call('discard_upload',{uploadId:upload.uploadId});
 const info=await call('inspect_asset',{kind,assetId});
 const {resource}=info.breedPicture;
 const tile=await call('extract_bitmap',{kind,assetId,resource,name:'Portrait'});
 const {pixels,colorTable}=await call('inspect_texture',{assetId:tile.assetId});
 const first=Buffer.from(pixels,'base64')[0];
 const color=colorTable.find((value,index)=>index!==253&&value!==colorTable[first]);
 const patch=await call('edit_texture',{assetId:tile.assetId,rows:['x'],colors:{x:color}});
 const generic=await call('edit_asset',{kind,assetId,bitmaps:[{resource,textureId:patch.assetId}]});
 await assert.rejects(call('edit_asset',{kind,assetId,breedDisplayName:'Other'}),/Unexpected argument/);
 const edited=await call('edit_asset',{kind,assetId,breedPicture:{textureId:patch.assetId}});
 assert.deepEqual(workspace.get(edited.assetId).bytes,workspace.get(generic.assetId).bytes);
 const draft={assetId:edited.assetId};
 const checked=await call('validate_asset',draft);
 assert.equal(checked.name,name);
 assert.equal(checked.target,'petz4');
 await assert.rejects(call('request_install',draft),/export only/);
 const pieces=[];
 for(let offset=0;offset!==null;){
  const part=await call('export_asset',{...draft,offset});
  assert.equal(part.sha256,checked.sha256);
  assert.equal(part.name,name);
  pieces.push(Buffer.from(part.data,'base64'));
  offset=part.nextOffset;
 }
 const output=Buffer.concat(pieces);
 assert.equal(output.length,file.length);
 assert.equal(createHash('sha256').update(output).digest('hex'),checked.sha256);
 const row=readBreedModule(file).resources.find(item=>item.type==='BMP'&&item.name===resource);
 const changed=output.findIndex((value,i)=>file[i]!==value);
 assert.ok(changed>=row.offset&&changed<row.offset+row.size);
 assert.ok(output.subarray(changed+1).equals(file.subarray(changed+1)));
 assert.ok(file.equals(workspace.get(assetId).bytes));
 for(const target of ['petz5','reframed']){
  workspace.setTarget(target);
  await assert.rejects(call('export_asset',draft),/Petz 4/);
  await assert.rejects(call('export_bundle',{assetIds:[draft.assetId]}),/Petz 4/);
  await assert.rejects(call('inspect_asset',{...draft,kind}),/different game/);
 }
});
