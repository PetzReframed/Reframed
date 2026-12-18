import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace} from '../src/editor-workspace.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {readSavedPetSections} from '../../web/petz/browser-export-target.js';
import {portraitDraft,portraitPixels} from '../src/editor-portrait.js';
import {assetHash} from '../src/editor-install.js';

function fixture(){
 const workspace=createWorkspace({templates:{},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}});
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 return {workspace,call};
}

test('a selected game changes the MCP contract and the exported bytes without rewriting the pet',async()=>{
 const {workspace,call}=fixture(),bytes=visitor(),name=readLocalSavedPet(bytes).name+'.pet';
 const {assetId}=workspace.importPet(name,bytes);
 assert.equal((await call('editor_target')).target,'reframed');
 for(const target of ['petz4','petz5','reframed']){
  workspace.setTarget(target);
  const selected=await call('editor_target');
  assert.equal(selected.target,target);
  const tools=workspace.tools.map(row=>row.name);
  assert.equal(tools.includes('import_breed_template'),target==='petz4');
  const modules=workspace.tools.find(t=>t.name==='edit_asset').inputSchema;
  assert.equal(modules.properties.kind.enum.includes('toy'),target!=='petz4');
  assert.equal(!!modules.properties.templateId,target!=='petz4');
  assert.equal(tools.includes('create_skin'),target!=='petz4');
  assert.equal(tools.includes('create_playscene'),target!=='petz4');
  assert.equal(new Set(tools).size,tools.length);
  assert.ok(workspace.tools.length<=128);
  assert.ok(JSON.stringify(workspace.tools).length<1024*1024);
  const output=await workspace.exportFile(assetId);
  assert.equal(readSavedPetSections(output.bytes).version,target==='petz4'?0x0acb0002:0x0acb0003);
  const checked=await call('validate_asset',{assetId});
  const reply=await call('export_asset',{assetId});
  assert.equal(reply.sha256,checked.sha256);
  assert.equal(checked.sha256,await assetHash(output.bytes));
  assert.equal(reply.name,name);
  const copy=await call('import_asset',{kind:'pet',data:reply.data});
  assert.equal((await call('validate_asset',{assetId:copy.assetId})).sha256,checked.sha256);
  assert.deepEqual(workspace.get(assetId).bytes,bytes);
 }
 assert.throws(()=>workspace.setTarget('other'),/Choose a game/);
});

test('unsupported Petz 4 assets fail before staging or export',async()=>{
 const {workspace,call}=fixture();
 const bytes=visitor('Desert Lynx'),name=readLocalSavedPet(bytes).name+'.pet';
 const {assetId}=workspace.importPet(name,bytes);
 workspace.setTarget('petz4');
 assert.throws(()=>workspace.importPet(name,bytes),/breed/);
 await assert.rejects(call('export_asset',{assetId}),/breed/);
 await assert.rejects(call('create_skin',{name:'Colors'}),/Unknown tool/);
 await assert.rejects(call('edit_asset',{kind:'cat'}),/assetId|template/);
 assert.equal(workspace.list().length,1);
});

test('ordered uploads and chunked downloads isolate staged bytes and enforce session limits',async()=>{
 const {workspace,call}=fixture(),bytes=visitor();
 const part=(from,to)=>Buffer.from(bytes.subarray(from,to)).toString('base64');
 const {uploadId}=await call('upload_chunk',{size:bytes.length,data:part(0,1234)});
 await assert.rejects(call('import_asset',{kind:'pet',uploadId}),/complete/);
 await assert.rejects(call('upload_chunk',{uploadId,offset:1,data:part(0,1)}),/offset/);
 assert.ok((await call('upload_chunk',{uploadId,offset:1234,data:part(1234)})).complete);
 const {assetId}=await call('import_asset',{kind:'pet',uploadId});
 const one=await call('export_asset',{assetId,length:128});
 const two=await call('export_asset',{assetId,offset:one.nextOffset});
 assert.equal(two.nextOffset,null);
 assert.equal(one.data,part(0,128));
 assert.equal(two.data,part(128));
 const zip=await call('export_bundle',{assetIds:[assetId]});
 assert.equal(Buffer.from(zip.data,'base64').readUInt32LE(),0x04034b50);
 await assert.rejects(call('export_bundle',{assetIds:[assetId,assetId]}),/distinct/);
 await assert.rejects(call('export_asset',{assetId,offset:bytes.length}),/outside/);
 await assert.rejects(call('upload_chunk',{size:16*1024*1024+1,data:'AAAA'}),/range/);
 await assert.rejects(call('import_asset',{kind:'toy',data:part(0,30)}),/Unsupported/);
 await assert.rejects(call('import_asset',{kind:'pet',data:'AAAA'}));
 workspace.clearUploads();
 await assert.rejects(call('import_asset',{kind:'pet',uploadId}),/complete/);
 assert.deepEqual(workspace.get(assetId).bytes,bytes);
});

test('a saved portrait round trips both corners and the transparent key with the pet payload unchanged',()=>{
 const asset={kind:'pet',bytes:visitor()},before=asset.bytes.slice();
 const rgba=new Uint8ClampedArray(108*80*4);
 rgba.set([10,23,204,255],0);
 rgba.set([255,200,54,255],rgba.length-4);
 const draft=portraitDraft(asset,rgba);
 const picture=portraitPixels(draft);
 assert.deepEqual(picture.rgba.slice(0,4),rgba.slice(0,4));
 assert.deepEqual(picture.rgba.slice(-4),rgba.slice(-4));
 assert.equal(picture.rgba[7],0);
 assert.deepEqual(asset.bytes,before);
 assert.deepEqual(readLocalSavedPet(draft.bytes),readLocalSavedPet(before));
 assert.deepEqual(draft.bytes.subarray(0,-rgba.length*3/4),before.subarray(0,-rgba.length*3/4));
});
