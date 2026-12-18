import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {playsceneWave} from '../../tests/petz/playscene-fixture.mjs';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {createWorkspace} from '../src/editor-workspace.js';

function editor(){
 const events=[];
 const workspace=createWorkspace({
  templates:{palette:async()=>new Uint8Array(1024)},application:()=>null,pen:{clear(){}},trial:{stop(){}},
  change:(event,id)=>events.push([event,id])
 });
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 return {workspace,events,call};
}
const texture=['create_texture',{name:'Tile',rows:['a.','.a'],colors:{a:'#218565'},transparent:'.'}];

async function petSnapshot(){
 const {workspace,call}=editor(),bytes=visitor();
 const {assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:soundId}=await call('create_sound_pack',{
  name:'Chorus',species:'cat',clips:[{name:'call.wav',wavBase64:Buffer.from(playsceneWave()).toString('base64')}]
 });
 const {assetId:paletteId}=await call('create_palette',{name:'Lagoon',changes:[{index:7,color:'#123456'}]});
 const pet=await call('pet_set_traits',{assetId,soundId,paletteId});
 await call(...texture);
 const saved=workspace.snapshot(pet.assetId);
 assert.deepEqual(saved.assets.map(item=>item.assetId),[soundId,paletteId,pet.assetId]);
 assert.notEqual(saved.assets[0].bytes.buffer,workspace.get(soundId).bytes.buffer);
 return saved;
}

test('a player save keeps only the selected revision with its voice and palette and reassigns all links together',async()=>{
 const saved=await petSnapshot(),{workspace,call}=editor();
 for(let i=0;i<2;i++){
  const {assetId}=await call(...texture);
  await assert.rejects(workspace.restore(saved),/empty editor/);
  workspace.drop(assetId);
 }
 const id=await workspace.restore(saved);
 const [sound,palette,pet]=workspace.list();
 assert.equal(id,pet.assetId);
 assert.notEqual(id,saved.assets.at(-1).assetId);
 const info=await call('pet_traits',{assetId:id});
 assert.equal(info.soundId,sound.assetId);
 assert.equal(info.paletteId,palette.assetId);
 assert.throws(()=>workspace.drop(sound.assetId),/linked/);
 const copy=workspace.get(id).bytes;
 assert.deepEqual(copy,saved.assets.at(-1).bytes);
 assert.notEqual(copy.buffer,saved.assets.at(-1).bytes.buffer);
 const next=await call(...texture);
 assert.ok(![sound,palette,pet].some(row=>row.assetId===next.assetId));
 assert.deepEqual(workspace.get(id).bytes,copy);
 await assert.rejects(call('snapshot',{assetId:id}),/Unknown tool/);
 await assert.rejects(call('restore',saved),/Unknown tool/);
});

test('invalid saved drafts publish no files or changes to the selected game',async()=>{
 const saved=await petSnapshot(),{workspace,events,call}=editor();
 workspace.setTarget('petz5');
 for(const damage of [
  data=>{data.target='unknown';},
  data=>{data.assets[2].bytes=new Uint8Array(5);},
  data=>{data.assets[1].name='../folder.bmp';},
  data=>{data.assets[2].soundDraft=data.assets[1].assetId;},
  data=>{delete data.assets[2].paletteDraft;},
  data=>{data.assets[1].assetId=data.assets[0].assetId;},
  data=>{data.assets[2].templateId='untrusted';},
  data=>{data.assets[2].textureDrafts=false;},
  data=>{data.assets=Array(33).fill(data.assets[0]);}
 ]){
  const broken=structuredClone(saved);
  damage(broken);
  await assert.rejects(workspace.restore(broken));
  assert.deepEqual(workspace.list(),[]);
  assert.deepEqual(events,[]);
  assert.equal((await call('editor_target')).target,'petz5');
 }
 assert.equal(await workspace.restore(saved),'draft-3');
 assert.equal((await call('editor_target')).target,saved.target);
});

test('Open File offers target formats and resolves indexed bitmaps by draft folder',async()=>{
 const {workspace,call}=editor();
 const {assetId}=await call(...texture);
 const {name,bytes}=workspace.get(assetId);
 assert.ok(workspace.accept.includes('.env'));
 workspace.setTarget('petz4');
 const pet=visitor();
 assert.equal((await workspace.openFile(readLocalSavedPet(pet).name+'.pet',pet)).kind,'pet');
 const extensions=workspace.accept.split(',');
 for(const ext of ['.pet','.toy','.clo','.dog','.cat','.bmp','.wav','.pzsound'])assert.ok(extensions.includes(ext),ext);
 for(const ext of ['.env','.pig','.bunny'])assert.ok(!extensions.includes(ext),ext);
 assert.equal((await workspace.openFile(name,bytes)).kind,'texture');
 assert.equal((await workspace.openFile(name,bytes,'palette')).kind,'palette');
 await assert.rejects(workspace.openFile(name,bytes,'wallpaper'),/opaque indexed/);
 assert.equal((await workspace.openFile('Tune.wav',playsceneWave())).kind,'music');
 await assert.rejects(workspace.openFile('Room.env',bytes),/supported/);
});

test('saving a texture restores transparency from its pixels and switches to the saved target',async()=>{
 const source=editor(),{workspace,call}=editor();
 source.workspace.setTarget('petz4');
 const {assetId}=await source.call(...texture);
 const item=source.workspace.get(assetId),buffer=new Uint8Array(item.bytes.length+10);
 buffer.set(item.bytes,5);
 item.bytes=buffer.subarray(5,-5);
 const saved=source.workspace.snapshot(assetId);
 assert.equal(saved.assets[0].bytes.buffer.byteLength,item.bytes.length);
 delete saved.assets[0].transparentIndex;
 const interrupted=workspace.restore(saved);
 workspace.setTarget('petz5');
 await assert.rejects(interrupted,/editor changed/);
 assert.deepEqual(workspace.list(),[]);
 const id=await workspace.restore(saved);
 assert.equal(workspace.get(id).transparentIndex,253);
 assert.equal((await call('editor_target')).target,'petz4');
});

test('a saved flag or unverified original cannot authenticate a Petz 4 module',async()=>{
 const {workspace}=editor();
 const asset={assetId:'draft-1',name:'Tennis Ball.toy',kind:'toy',petz4:true,bytes:new Uint8Array(1024)};
 const saved={target:'petz4',assets:[asset]};
 await assert.rejects(workspace.restore(saved),/unmodified/);
 asset.legacyOriginal=asset.bytes.slice();
 await assert.rejects(workspace.restore(saved),/unmodified/);
 assert.deepEqual(workspace.list(),[]);
});

test('a saved Petz 4 filmstrip edit replays against its verified input without exposing the original as a draft',async t=>{
 const root=process.env.PETZ4_GAME_DIR;
 if(!root){t.skip('Set PETZ4_GAME_DIR to an original Petz 4 installation.');return;}
 const source=editor(),{workspace}=editor();
 const input=readFileSync(join(root,'Resource','Toyz','Tennis Ball.toy'));
 source.workspace.setTarget('petz4');
 const {uploadId}=await source.call('upload_chunk',{data:input.toString('base64'),size:input.length});
 const {assetId}=await source.call('import_item_template',{uploadId});
 const {resources:[{resource}]}=await source.call('inspect_filmstrip',{assetId});
 const {frames}=await source.call('inspect_filmstrip',{assetId,resource});
 const {frame}=frames.find(row=>row.width&&row.height);
 const info=await source.call('inspect_filmstrip',{assetId,resource,frame});
 const pixels=Buffer.from(info.pixels,'base64');
 pixels[0]^=1;
 const edit=await source.call('edit_filmstrip',{assetId,resource,frame,pixels:pixels.toString('base64')});
 source.workspace.drop(assetId);
 const saved=source.workspace.snapshot(edit.assetId);
 assert.deepEqual(saved.assets[0].legacyOriginal,new Uint8Array(input));
 for(const key of ['legacyOriginal','bytes']){
  const broken=structuredClone(saved);
  broken.assets[0][key][0]^=1;
  await assert.rejects(workspace.restore(broken));
  assert.deepEqual(workspace.list(),[]);
 }
 const id=await workspace.restore(saved);
 assert.equal(workspace.get(id).legacyOriginal,undefined);
 assert.deepEqual((await workspace.exportFile(id)).bytes,saved.assets[0].bytes);
 assert.deepEqual(workspace.snapshot(id).assets[0].legacyOriginal,new Uint8Array(input));
});
