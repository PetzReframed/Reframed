import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace} from '../src/editor-workspace.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {exportTargetFile,readSavedPetSections} from '../../web/petz/browser-export-target.js';
import {TEST_PETS} from '../../tests/petz/test-pets.js';
import {petOutput} from '../src/editor-target.js';
import {portraitDraft,portraitPixels} from '../src/editor-portrait.js';
import {inspectPetAppearance,replacePetLnz} from '../../web/petz/pet-save.js';
import {assetHash} from '../src/editor-install.js';

function fixture(){
 const workspace=createWorkspace({templates:{palette:async()=>new Uint8Array(1024)},application:()=>null,pen:{clear(){}},trial:{stop(){}},change(){}});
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
  const create=workspace.tools.find(t=>t.name==='pet_create').inputSchema;
  assert.equal('breedAssetId' in create.properties,target!=='petz4');
  assert.equal(create.required.includes('breed'),target==='petz4');
  const modules=workspace.tools.find(t=>t.name==='edit_asset').inputSchema;
  assert.ok(modules.properties.kind.enum.includes('toy'));
  assert.equal('itemName' in modules.properties,true);
  assert.equal('itemId' in modules.properties,true);
  assert.equal('breedDisplayName' in modules.properties,target!=='petz4');
  assert.ok(modules.properties.breedPicture.properties.petAssetId);
  assert.ok(tools.includes('edit_filmstrip'));
  const editFilm=workspace.tools.find(t=>t.name==='edit_filmstrip').inputSchema;
  assert.equal('itemName' in editFilm.properties,true);
  assert.equal('frames' in editFilm.properties,true);
  const editAdj=workspace.tools.find(t=>t.name==='edit_item_adjectives').inputSchema;
  assert.equal('itemName' in editAdj.properties,true);
  const strip=workspace.tools.find(t=>t.name==='inspect_filmstrip').inputSchema;
  assert.equal('templateId' in strip.properties,target!=='petz4');
  assert.equal(strip.required.includes('assetId'),target==='petz4');
  assert.ok(tools.includes('inspect_toy_sprites'));
  const inspectSpr=workspace.tools.find(t=>t.name==='inspect_toy_sprites').inputSchema;
  assert.equal('templateId' in inspectSpr.properties,target!=='petz4');
  assert.equal(inspectSpr.required.includes('assetId'),target==='petz4');
  assert.equal(tools.includes('edit_toy_sprites'),target!=='petz4');
  assert.equal(!!modules.properties.templateId,target!=='petz4');
  assert.equal(tools.includes('create_skin'),target!=='petz4');
  assert.equal(tools.includes('create_playscene'),target!=='petz4');
  assert.ok(tools.includes('pet_skeleton'));
  assert.ok(tools.includes('pen_sound'));
  assert.ok(tools.includes('pet_outfit'));
  assert.ok(tools.includes('pet_dress'));
  const dress=workspace.tools.find(t=>t.name==='pet_dress').inputSchema;
  assert.equal('clothesId' in dress.properties,target!=='petz4');
  assert.equal(dress.properties.slot.enum.includes('Pant_Long'),target!=='petz4');
  assert.equal('clearAll' in dress.properties,true);
  assert.equal('replace' in dress.properties,true);
  const voiceTpl=workspace.tools.find(t=>t.name==='inspect_voice_template').inputSchema;
  assert.equal('petAssetId' in voiceTpl.properties,true);
  assert.equal('templateId' in voiceTpl.properties,true);
  assert.equal('grouped' in voiceTpl.properties,true);
  assert.equal(selected.petDefaults.creationDateMode,'today');
  assert.match(selected.petDefaults.creationDate,/^\d{4}-\d{2}-\d{2}$/);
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

test('editor and File Manager export the same stock pig and bunny for each target',()=>{
 for(const [pet,definitionPath] of [[TEST_PETS.sow,'/resource/PIGZ/pig.PIG'],[TEST_PETS.doe,'\\Resource\\Bunnyz\\Bunny.bunny']]){
  const bytes=visitor(pet.breed,{pet,definitionPath}),before=bytes.slice();
  for(const target of ['reframed','petz5','petz4']){
   const file=exportTargetFile(target,'petz',{name:pet.name+'.pet',bytes});
   assert.deepEqual(petOutput(bytes,target).bytes,file.bytes);
  }
  assert.deepEqual(bytes,before);
 }
});

test('every target can create a palette and a transparent texture, link both ages and export both files',async()=>{
 for(const target of ['reframed','petz4','petz5']){
  const {workspace,call}=fixture();
  workspace.setTarget(target);
  const guide=(await call('editor_target')).hexOptions;
  assert.match(guide.palette,/create_palette/);
  assert.match(guide.texture,/create_texture/);
  assert.match(guide.compatibility,target==='reframed'?/Reframed/:target==='petz4'?/PetzA/:/Petz 5/);
  assert.equal(!!guide.stock,target!=='reframed');
  const pen=workspace.tools.find(tool=>tool.name==='pen_run');
  assert.equal(pen.inputSchema.properties.hexOptions.properties.texturedIrises.type,'boolean');
  const palette=await call('create_palette',{name:'Ocean',changes:[{index:143,color:'#00aabb'}]});
  const texture=await call('create_texture',{name:'Fin',paletteId:palette.assetId,colors:{a:'#00aabb'},rows:['a.','.a'],transparent:'.'});
  const bitmap=await call('inspect_texture',{assetId:texture.assetId});
  assert.deepEqual([...Buffer.from(bitmap.pixels,'base64')],[143,253,253,143]);
  const original=visitor(),{appearance}=inspectPetAppearance(original);
  const bytes=replacePetLnz(original,['adult','juvenile'].map(stage=>{
   const {offset,byteLength}=appearance[stage];
   const after=new TextEncoder().encode('[Species]\r\n1\r\n[Ballz Info]\r\n52 15 0 0 0 10 0 -1\r\n');
   return {stage,before:original.subarray(offset,offset+byteLength),after};
  }));
  let {assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
  for(const stage of ['adult','juvenile']){
   const {textures}=await call('pet_inspect',{assetId,stage});
   const appearance={stage,textures:[{assetId:texture.assetId,mode:0}]};
   const changes=[{stage,ball:0,field:'texture',value:textures.length}];
   ({assetId}=await call('pet_edit',{assetId,appearance,changes}));
   const linked=await call('pet_inspect',{assetId,stage});
   assert.equal(linked.textures.at(-1).assetId,texture.assetId);
   assert.equal(linked.balls[0].texture,textures.length);
  }
  const pet=await call('pet_set_traits',{assetId,paletteId:palette.assetId});
  const check=await call('validate_asset',{assetId:pet.assetId});
  assert.deepEqual(check.hexOptions.trial,{enableTransparency:true,enablePaletteSwaps:true});
  assert.deepEqual(check.hexOptions.transparentTextures,[texture.name]);
  assert.equal(check.dependencies.find(file=>file.kind==='texture').transparentIndex,253);
  const zip=await call('export_bundle',{assetIds:[pet.assetId]});
  assert.deepEqual(zip.hexOptions,check.hexOptions);
  const result=Buffer.from(zip.data,'base64');
  for(const name of [pet.name,texture.name,palette.name])assert.ok(result.includes(Buffer.from(name)));
 }
});

test('linked files survive discard attempts and export together until the dependent pet is removed',async()=>{
 const {workspace,call}=fixture(),bytes=visitor();
 const {assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:musicId}=await call('create_music',{name:'Chime',notes:[{pitch:69,beats:0.25}]});
 const voice=await call('create_sound_pack',{name:'Chorus',species:'cat',clips:[{musicId,name:'one.wav'}]});
 const pet=await call('pet_set_traits',{assetId,soundId:voice.assetId});
 await call('discard_draft',{assetId:musicId});
 await assert.rejects(call('discard_draft',{assetId:voice.assetId}),new RegExp(pet.assetId));
 const bundle=await workspace.exportBundle(pet.assetId);
 assert.ok(Buffer.from(bundle.bytes).includes(Buffer.from(voice.name)));
 assert.equal((await workspace.exportFile(pet.assetId)).name,pet.name);
 workspace.drop(pet.assetId);
 await call('discard_draft',{assetId:voice.assetId});
 assert.deepEqual(workspace.list().map(row=>row.assetId),[assetId]);
});

test('loose textures follow the File Manager folder in Reframed and the LNZ path in retail bundles',async()=>{
 const {workspace,call}=fixture();
 const texture=await call('create_texture',{name:'Tile',rows:['a.','.a'],colors:{a:'#218565'},transparent:'.'});
 const zip=await workspace.exportBundle(texture.assetId);
 assert.ok(Buffer.from(zip.bytes).includes(Buffer.from('Resource/Textures/Tile.bmp')));
 for(const game of ['petz4','petz5']){
  workspace.setTarget(game);
  const archive=Buffer.from((await workspace.exportBundle(texture.assetId)).bytes);
  assert.ok(archive.includes(Buffer.from('Art/Textures/Tile.bmp')),game);
  assert.ok(!archive.includes(Buffer.from('Resource/Textures/')),game);
  assert.equal((await workspace.exportFile(texture.assetId)).name,'Tile.bmp');
 }
});

test('exported retail sound lists use exactly the folders and clips in the bundle',async()=>{
 const {workspace,call}=fixture();
 const {assetId:musicId}=await call('create_music',{name:'Chime',notes:[{pitch:69,beats:0.25}]});
 for(const [species,folder] of [['cat','Catz'],['dog','Dogz']]){
  const voice=await call('create_sound_pack',{name:'Short',species,clips:[{musicId,name:'one.wav'},{name:'ONE.wav'}]});
  for(const target of ['petz4','petz5']){
   workspace.setTarget(target);
   const file=await call('export_asset',{assetId:voice.assetId});
   const bundle=await call('export_bundle',{assetIds:[voice.assetId,musicId]});
   for(const {data} of [file,bundle]){
    const bytes=Buffer.from(data,'base64');
    assert.ok(bytes.includes(Buffer.from('Resource/'+folder+'/Short/one.wav')));
    assert.ok(bytes.includes(Buffer.from('Resource/'+folder+'/Short/Shortsnd.txt')));
    assert.ok(bytes.includes(Buffer.from('Sounds root path=Resource\\'+folder+'\\Short\r\none.wav\r\none.wav\r\n')));
   }
   assert.ok(Buffer.from(bundle.data,'base64').includes(Buffer.from('Resource/Songz/Chime.wav')));
  }
 }
});

test('only Petz 4 gets the opaque Playpen wallpaper tool and archive directory',async()=>{
 const {workspace,call}=fixture();
 const rows=Array(128).fill('a'.repeat(128));
 const texture=await call('create_texture',{name:'Tile',rows,colors:{a:'#218565'}});
 const args={name:'Lagoon',textureId:texture.assetId};
 await assert.rejects(call('create_wallpaper',args),/Unknown tool/);
 workspace.setTarget('petz4');
 const {assetId}=await call('create_wallpaper',args);
 assert.equal((await call('validate_asset',{assetId})).kind,'wallpaper');
 const bundle=await workspace.exportBundle(assetId);
 assert.ok(Buffer.from(bundle.bytes).includes(Buffer.from('Resource/Wallpaper/Lagoon.bmp')));
 await assert.rejects(call('request_install',{assetId}),/export only/);
 await assert.rejects(call('create_wallpaper',{...args,name:'Logo'}),/reserved/);
 workspace.setTarget('petz5');
 await assert.rejects(call('export_asset',{assetId}),/wallpaper/);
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
 await assert.rejects(call('import_asset',{kind:'toy',data:part(0,30)}),/filename/);
 await assert.rejects(call('import_asset',{kind:'toy',name:'Invalid.toy',data:part(0,30)}),/damaged/);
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
