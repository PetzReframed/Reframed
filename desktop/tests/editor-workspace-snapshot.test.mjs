import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {playsceneWave,fullEditorPlayscene} from '../../tests/petz/playscene-fixture.mjs';
import {png,wav} from '../../tests/petz/local-files-fixture.mjs';
import {makeHexedBreed} from '../../tests/petz/custom-breed-fixture.mjs';
import {gameFile,gameFiles,gameFilesAvailable} from '../../tests/petz/game-files.mjs';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {compileReframedBreedToPe,decompilePeBreedToReframed,readItemModule} from '../../web/petz/custom-breed-file.js';
import {compileReframedItemToPe,inspectItemFile,serializeReframedItem} from '../../web/petz/browser-item-file.js';
import {decompilePetSaveToReframedBytes} from '../../web/petz/reframed-pet-save.js';
import {writeReframedPaletteJson} from '../../web/shared/browser-palette-file.js';
import {serializeReframedVoice} from '../../web/petz/reframed-voice-format.js';
import {decompilePlaysceneToReframed} from '../../web/petz/reframed-playscene-format.js';
import {createWorkspace} from '../src/editor-workspace.js';

function editor(recycle){
 const events=[];
 const workspace=createWorkspace({
  templates:{palette:async()=>new Uint8Array(1024)},application:()=>null,pen:{clear(){}},trial:{stop(){}},
  recycle,change:(event,id)=>events.push([event,id])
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

test('discard keeps a private copy with its links and recovery adds just those files without changing the target',async()=>{
 let row,copy;
 const {workspace,call,events}=editor(async(entry,snapshot)=>{row=entry;copy=snapshot;});
 const id=await workspace.restore(await petSnapshot()),pet=workspace.get(id);
 const remaining=await call('discard_draft',{assetId:id});
 assert.deepEqual(remaining.map(item=>item.kind),['sound','palette']);
 assert.throws(()=>workspace.get(id),/existing/);
 assert.deepEqual(row,{kind:'pet',name:pet.name,size:copy.assets.reduce((n,item)=>n+item.bytes.length,0)});
 assert.notEqual(copy.assets.at(-1).bytes.buffer,pet.bytes.buffer);
 workspace.setTarget('petz4');
 events.length=0;
 const restored=await workspace.recover(copy);
 const [, ,voice,palette,opened]=workspace.list();
 assert.deepEqual(events,[voice,palette,opened].map(item=>['added',item.assetId]));
 assert.equal(restored,opened.assetId);
 assert.deepEqual(workspace.get(restored).bytes,pet.bytes);
 assert.equal(workspace.get(restored).soundDraft,voice.assetId);
 assert.equal(workspace.get(restored).paletteDraft,palette.assetId);
 assert.equal((await call('editor_target')).target,'petz4');
 await assert.rejects(call('recover',copy),/Unknown tool/);
});

test('connected discards continue past 32 drafts without hitting a save limit',async()=>{
 let archived=0;
 const {workspace,call}=editor(async()=>{archived++;});
 for(let i=0;i<33;i++){
  const {assetId}=await call(...texture);
  await call('discard_draft',{assetId});
 }
 assert.equal(archived,33);
 assert.deepEqual(workspace.list(),[]);
});

test('a failed bin write keeps the draft active and prevents duplicate discards and new dependencies while pending',async()=>{
 let reject;
 const {workspace,call}=editor(()=>new Promise((_,fail)=>{reject=fail;}));
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const {assetId:paletteId}=await call('create_palette',{name:'Lagoon',changes:[{index:7,color:'#123456'}]});
 const before=workspace.list(),moving=workspace.drop(paletteId);
 assert.throws(()=>workspace.drop(paletteId),/already moving/);
 await assert.rejects(call('pet_set_traits',{assetId,paletteId}),/moving to the Recycle Bin/);
 reject(Error('Storage full'));
 await assert.rejects(moving,/Storage full/);
 assert.deepEqual(workspace.list(),before);
 const edited=await call('pet_set_traits',{assetId,paletteId});
 assert.equal(workspace.get(edited.assetId).paletteDraft,paletteId);
});

test('recovery checks the combined draft limit and rejects concurrent changes before publishing',async()=>{
 const saved=await petSnapshot(),{workspace,call}=editor();
 const {assetId}=await call(...texture);
 const interrupted=workspace.recover(saved);
 workspace.drop(assetId);
 await assert.rejects(interrupted,/editor changed/);
 for(let i=0;i<30;i++)await call(...texture);
 const before=workspace.list();
 await assert.rejects(workspace.recover(saved),/storage is full/);
 assert.deepEqual(workspace.list(),before);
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

function shortPaletteTexture(){
 const bytes=new Uint8Array(54+16+8),d=new DataView(bytes.buffer);
 d.setUint16(0,0x4d42,true);d.setUint32(2,bytes.length,true);d.setUint32(10,54+16,true);
 d.setUint32(14,40,true);d.setInt32(18,2,true);d.setInt32(22,2,true);
 d.setUint16(26,1,true);d.setUint16(28,8,true);d.setUint32(34,8,true);d.setUint32(46,4,true);
 bytes.set([10,20,30,0,40,50,60,0,70,80,90,0,100,110,120,0],54);
 bytes.set([0,1,0,0,2,3,0,0],70);
 return bytes;
}

function wavWithListChunk(){
 const base=wav({seconds:0.02}),extra=Buffer.from('LIST\x0c\x00\x00\x00INFOINAM\x00\x00\x00\x00');
 const out=new Uint8Array(base.length+extra.length);
 out.set(base);out.set(extra,base.length);
 new DataView(out.buffer).setUint32(4,out.length-8,true);
 return out;
}

test('Open File and import_asset normalize short-table BMPs, PNG Case skins, WAVs with metadata and plural folders',async()=>{
 const {workspace,call}=editor();
 const shortBmp=shortPaletteTexture();
 const openTex=await workspace.openFile('Tile.bmp',shortBmp,'textures');
 assert.equal(openTex.kind,'texture');
 assert.equal(workspace.get(openTex.assetId).bytes.length,1086);
 const impTex=await call('import_asset',{kind:'texture',name:'Tile2.bmp',data:Buffer.from(shortBmp).toString('base64')});
 assert.equal(impTex.kind,'texture');
 assert.equal(workspace.get(impTex.assetId).bytes.length,1086);

 const noisyWav=wavWithListChunk();
 const openWav=await workspace.openFile('Track.wav',noisyWav);
 assert.equal(openWav.kind,'music');
 assert.equal(workspace.get(openWav.assetId).bytes.length,wav({seconds:0.02}).length);
 const impWav=await call('import_asset',{kind:'music',name:'Track2.wav',data:Buffer.from(noisyWav).toString('base64')});
 assert.equal(impWav.kind,'music');
 assert.equal(workspace.get(impWav.assetId).bytes.length,wav({seconds:0.02}).length);

 const skinPng=png(800,600,[40,120,180]);
 const openSkin=await workspace.openFile('Meadow.png',skinPng,'skinz');
 assert.equal(openSkin.kind,'skin');
 assert.equal(openSkin.name,'Meadow.bmp');
 const {uploadId}=await call('upload_chunk',{size:skinPng.length,data:Buffer.from(skinPng).toString('base64')});
 const impSkin=await call('import_asset',{kind:'skin',name:'Meadow2.png',uploadId});
 assert.equal(impSkin.kind,'skin');
 assert.equal(impSkin.name,'Meadow2.bmp');

 // Plural folder IDs resolve bitmaps properly and 8-bit bitmaps never trigger breed-tools in Skinz.
 const palBytes=workspace.get((await call('create_palette',{name:'Mint',changes:[{index:1,color:'#112233'}]})).assetId).bytes;
 assert.equal((await workspace.openFile('Mint2.bmp',palBytes,'palettes')).kind,'palette');
 await assert.rejects(workspace.openFile('Mint2.bmp',palBytes,'skinz'),/valid skin/);
 await assert.rejects(workspace.openFile('Mint2.bmp',palBytes,'skin'),/valid skin/);

 workspace.setTarget('petz4');
 assert.ok(!workspace.accept.split(',').includes('.png'));
 await assert.rejects(workspace.openFile('Meadow.png',skinPng),/supported/);
 assert.equal((await workspace.openFile('Tile.bmp',shortBmp,'textures')).kind,'texture');
 assert.equal((await workspace.openFile('Mint3.bmp',palBytes,'palettes')).kind,'palette');
 await assert.rejects(workspace.openFile('Mint3.bmp',palBytes,'wallpapers'),/opaque indexed|128|256/);
});

test('Open File accepts modern Reframed pet, palette, voice and playscene files and rejects unsupported JSON',async()=>{
 const {workspace}=editor();
 for(const ext of ['.json','.zip','.act'])assert.ok(workspace.accept.split(',').includes(ext),ext);
 const petJson=decompilePetSaveToReframedBytes(visitor());
 const openedPet=await workspace.openFile('Guest.pet.json',petJson,'pet');
 assert.equal(openedPet.kind,'pet');
 const palJson=writeReframedPaletteJson(Array.from({length:256},(_,i)=>[i,i,i]),{name:'Slate'});
 const openedPal=await workspace.openFile('Slate.palette.json',palJson,'palette');
 assert.equal(openedPal.kind,'palette');
 assert.equal(openedPal.name,'Slate.palette.json');
 const openedAct=await workspace.openFile('Sunset.act',new Uint8Array(768),'palette');
 assert.equal(openedAct.kind,'palette');
 assert.equal(openedAct.name,'Sunset.palette.json');
 const voiceZip=serializeReframedVoice({clips:[{name:'call.wav',bytes:playsceneWave()}],name:'Chorus',zip:true});
 const openedVoice=await workspace.openFile('Chorus.voice.zip',voiceZip,'sound');
 assert.equal(openedVoice.kind,'sound');
 assert.equal(openedVoice.name,'Chorus.pzsound');
 const sceneZip=decompilePlaysceneToReframed(fullEditorPlayscene());
 const openedScene=await workspace.openFile('Garden.playscene.zip',sceneZip,'playscene');
 assert.equal(openedScene.kind,'playscene');
 assert.equal(openedScene.name,'Garden.env');
 const savedSession=workspace.exportSession();
 await workspace.loadSession(savedSession);
 assert.equal(workspace.list().length,5);
 workspace.setTarget('petz4');
 await assert.rejects(workspace.openFile('Garden.playscene.zip',sceneZip),/supported/);
 await assert.rejects(workspace.openFile('Other.json',new TextEncoder().encode('{"hello":1}')),/supported/);
});

test('Open File opens stock, renamed and cross-target breeds for preview when editable reopening does not apply',{skip:!gameFilesAvailable&&'needs imported game files'},async()=>{
 let picture,saved;
 const calico=gameFile('Resource/Catz/Calico.cat');
 const hexed=makeHexedBreed(calico,{parentName:'Calico',name:'PreCat',id:21045});
 const workspace=createWorkspace({
  templates:{palette:async()=>new Uint8Array(1024),templates:async()=>[],template:async()=>{throw Error('unavailable');}},
  application:()=>null,pen:{place(_,image){picture=image;},clear(){}},trial:{stop(){}},
  recycle:async(_,copy)=>{saved=copy;},change(){}
 });
 for(const [target,name,bytes,expectedName] of [
  ['reframed','Calico.cat',calico,'Calico.cat'],
  ['reframed','Renamed.cat',hexed,'PreCat.cat'],
  ['petz4','Renamed.cat',hexed,'PreCat.cat']
 ]){
  workspace.setTarget(target);
  const opened=await workspace.openFile(name,bytes);
  assert.equal(opened.kind,'cat');
  assert.equal(opened.name,expectedName);
  assert.equal(workspace.get(opened.assetId).previewOnly,true);
  await workspace.place({assetId:opened.assetId});
  assert.ok(picture&&picture.width>0&&picture.height>0);
  assert.throws(()=>workspace.snapshot(opened.assetId),/preview only/);
  await assert.rejects(workspace.exportFile(opened.assetId),/preview only/);
  const session=workspace.exportSession();
  await workspace.loadSession(session);
  assert.equal(workspace.get(opened.assetId).previewOnly,true);
  await workspace.drop(opened.assetId);
  const recovered=await workspace.recover(saved);
  assert.equal(workspace.get(recovered).previewOnly,true);
  workspace.drop(recovered);
 }
});

test('Open File and import_appearance reopen Reframed breed and item JSON, ZIP and compiled PE files',{skip:!gameFilesAvailable&&'needs imported game files'},async()=>{
 const [persian,pig,sweater]=gameFiles('Resource/Catz/Persian.cat','Resource/Dogz/Pig.dog','Resource/Clothes/Black Sweater.clo');
 const templates={
  async templates(kind){
   if(kind==='cat')return [{id:'Catz/Persian.cat',name:'Persian.cat'}];
   if(kind==='pig')return [{id:'Dogz/Pig.dog',name:'Pig.pig'}];
   if(kind==='clothes')return [{id:'Clothes/Black Sweater.clo',name:'Black Sweater.clo'}];
   return [];
  },
  async template(_,id){
   if(id==='Catz/Persian.cat')return persian.slice();
   if(id==='Dogz/Pig.dog')return pig.slice();
   if(id==='Clothes/Black Sweater.clo')return sweater.slice();
   throw Error('Unknown template: '+id);
  },
  async palette(){return new Uint8Array(1024);}
 };
 const workspace=createWorkspace({
  templates,application:()=>null,pen:{place(){},clear(){},image:()=>''},trial:{stop(){}},change(){}
 });
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 async function upload(bytes){
  let uploadId;
  for(let offset=0;offset<bytes.length;offset+=256*1024){
   const data=Buffer.from(bytes.subarray(offset,offset+256*1024)).toString('base64');
   ({uploadId}=await call('upload_chunk',{data,offset,...(uploadId?{uploadId}:{size:bytes.length})}));
  }
  return uploadId;
 }
 const createdBreed=await call('edit_asset',{
  kind:'cat',templateId:'Catz/Persian.cat',breedName:'StarCat',breedId:25120,breedDisplayName:'Star Cat',
  changes:[{resource:'PR',section:'ballz info',row:0,field:'color',value:45}]
 });
 const breedBytes=workspace.get(createdBreed.assetId).bytes;
 const breedJson=decompilePeBreedToReframed(createdBreed.name,breedBytes,persian,{zip:false});
 const breedZip=decompilePeBreedToReframed(createdBreed.name,breedBytes,persian,{zip:true});
 const compiledBreed=compileReframedBreedToPe(breedJson,persian,{target:'petz5',fileName:'StarCat.cat'});
 for(const [fileName,data] of [
  ['StarCat.cat.json',breedJson],
  ['RenamedCopy.breed.json',breedJson],
  ['StarCat.cat.zip',breedZip],
  ['StarCat.cat',compiledBreed]
 ]){
  const opened=await workspace.openFile(fileName,data,'cat');
  const draft=workspace.get(opened.assetId);
  assert.equal(draft.kind,'cat');
  assert.equal(draft.name,'StarCat.cat');
  assert.equal(draft.templateId,'Catz/Persian.cat');
  assert.equal(draft.previewOnly,undefined);
  assert.deepEqual(draft.bytes,breedBytes);
  assert.ok(workspace.snapshot(opened.assetId));
  await workspace.drop(opened.assetId);
 }
 for(const [fileName,data] of [['StarCat.cat.json',breedJson],['StarCat.cat.zip',breedZip],['StarCat.cat',compiledBreed]]){
  const uploadId=await upload(data);
  const imported=await call('import_appearance',{name:fileName,uploadId});
  assert.equal(imported.name,'StarCat.cat');
  assert.equal(imported.templateId,'Catz/Persian.cat');
  assert.equal(workspace.get(imported.assetId).previewOnly,undefined);
  await call('discard_upload',{uploadId});
  await workspace.drop(imported.assetId);
 }
 const tamperedBreed=compiledBreed.slice();
 tamperedBreed[2]^=1;
 const badBreedUpload=await upload(tamperedBreed);
 await assert.rejects(call('import_appearance',{name:'StarCat.cat',uploadId:badBreedUpload}),/Only supported/);
 await call('discard_upload',{uploadId:badBreedUpload});
 const previewBreed=await workspace.openFile('StarCat.cat',tamperedBreed,'cat');
 assert.equal(workspace.get(previewBreed.assetId).previewOnly,true);
 await workspace.drop(previewBreed.assetId);

 const extraDoc=JSON.parse(new TextDecoder().decode(breedJson));
 extraDoc.texts={EXTRA_NOTE:'custom text'};
 const extraBytes=new TextEncoder().encode(JSON.stringify(extraDoc));
 const extraPreview=await workspace.openFile('StarCat.cat.json',extraBytes,'cat');
 assert.equal(workspace.get(extraPreview.assetId).previewOnly,true);
 await workspace.drop(extraPreview.assetId);

 const pigCreated=await call('edit_asset',{kind:'pig',templateId:'Dogz/Pig.dog',breedName:'MiniPig',breedId:25121});
 const pigJson=decompilePeBreedToReframed(pigCreated.name,workspace.get(pigCreated.assetId).bytes,pig,{zip:false});
 const openedPig=await workspace.openFile('MiniPig.pig.json',pigJson,'pig');
 assert.equal(openedPig.kind,'pig');
 assert.equal(openedPig.name,'MiniPig.pig');
 assert.equal(workspace.get(openedPig.assetId).previewOnly,undefined);
 await workspace.drop(openedPig.assetId);

 workspace.setTarget('petz4');
 const petz4Preview=await workspace.openFile('StarCat.cat.json',breedJson,'cat');
 assert.equal(workspace.get(petz4Preview.assetId).previewOnly,true);
 await workspace.drop(petz4Preview.assetId);
 workspace.setTarget('reframed');

 const createdItem=await call('edit_asset',{
  kind:'clothes',templateId:'Clothes/Black Sweater.clo',itemName:'Cozy Coat',itemId:22120,
  colors:[{from:35,to:55}],adjectives:{color:5}
 });
 const itemBytes=workspace.get(createdItem.assetId).bytes;
 const itemInfo=inspectItemFile(createdItem.name,itemBytes,true);
 const clzRow=readItemModule(itemBytes).resources.find(row=>row.type==='CLZ');
 const clzBytes=itemBytes.subarray(clzRow.offset,clzRow.offset+clzRow.size);
 const itemJson=serializeReframedItem({
  info:itemInfo,resources:[{type:'CLZ',name:clzRow.name,language:clzRow.language,bytes:clzBytes}],
  adjectives:{color:5},zip:false
 });
 const itemZip=serializeReframedItem({
  info:itemInfo,resources:[{type:'CLZ',name:clzRow.name,language:clzRow.language,bytes:clzBytes}],
  adjectives:{color:5},zip:true
 });
 const compiledItem=compileReframedItemToPe(itemJson,sweater,{target:'petz5',filename:createdItem.name});
 for(const [fileName,data] of [['Cozy Coat.clo.json',itemJson],['Cozy Coat.clo.zip',itemZip],['Cozy Coat.clo',compiledItem]]){
  const opened=await workspace.openFile(fileName,data,'clothes');
  const draft=workspace.get(opened.assetId);
  assert.equal(draft.kind,'clothes');
  assert.equal(draft.name,'Cozy Coat.clo');
  assert.equal(draft.templateId,'Clothes/Black Sweater.clo');
  assert.equal(draft.previewOnly,undefined);
  await workspace.drop(opened.assetId);
 }
 const itemUpload=await upload(itemJson);
 const importedItem=await call('import_appearance',{name:'Cozy Coat.clo.json',uploadId:itemUpload});
 assert.equal(importedItem.name,'Cozy Coat.clo');
 assert.deepEqual(workspace.get(importedItem.assetId).adjectives,{color:5});
 await call('discard_upload',{uploadId:itemUpload});
 await workspace.drop(importedItem.assetId);

 const tamperedItem=compiledItem.slice();
 tamperedItem[2]^=1;
 const badItemUpload=await upload(tamperedItem);
 await assert.rejects(call('import_appearance',{name:'Cozy Coat.clo',uploadId:badItemUpload}),/intact|supported template|fixed-size/);
 await call('discard_upload',{uploadId:badItemUpload});
});
