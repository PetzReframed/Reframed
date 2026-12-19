import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoundTools} from '../src/editor-sounds.js';
import {readBrowserPetSoundFolder} from '../../web/petz/browser-pet-sounds.js';
import {checkLocalFile} from '../../web/petz/browser-local-files-types.js';

function recording(count=4,format=1){
 const bytes=Buffer.alloc(44+count);
 bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);
 bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(format,20);
 bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(22050,24);bytes.writeUInt32LE(22050,28);
 bytes.writeUInt16LE(1,32);bytes.writeUInt16LE(8,34);
 bytes.write('data',36);bytes.writeUInt32LE(count,40);bytes.fill(128,44);
 return bytes.toString('base64');
}

test('sound packs round-trip through File Manager in the original action order',async()=>{
 for(const species of ['cat','dog']){
  let asset;
  const {call}=createSoundTools({stage:async draft=>{asset=draft;return {id:'draft',bytes:draft.bytes};}});
  const result=await call('create_sound_pack',{name:'voice',species,clips:[
   {name:'Call.wav',wavBase64:recording()},{name:'Reply.WAV',wavBase64:recording(12)},{name:'CALL.WAV'}
  ]});
  assert.deepEqual(result,{id:'draft',kind:'sound',name:'voice.pzsound',size:asset.bytes.length,clips:2,actions:3});
  assert.equal(asset.kind,'sound');
  assert.equal(checkLocalFile('sounds',asset.name,asset.bytes).info.clips,2);
  const files=readBrowserPetSoundFolder(asset.bytes);
  assert.deepEqual(files.map(file=>file.bytes.length),[48,56]);
  assert.deepEqual(files.list.rows,['Call.wav','Reply.wav','Call.wav']);
  assert.equal(files.list.path,'\\ptzfiles\\'+species+'\\voice\\voicesnd.txt');
 }
});

test('a short list of sound overrides fills the native action slots without shifting later calls',async()=>{
 let draft;
 const {call}=createSoundTools({stage:item=>{draft=item;return {assetId:'draft-1'};}});
 const quiet={name:'Quiet.wav',wavBase64:recording()},reply={name:'Reply.wav',wavBase64:recording(12)};
 const make=(actionCount,clips)=>call('create_sound_pack',{name:'Voice',species:'cat',actionCount,clips});
 const result=await make(623,[quiet,{...reply,rows:[0,19,622]}]);
 assert.equal(result.actions,623);
 const rows=readBrowserPetSoundFolder(draft.bytes).list.rows;
 assert.deepEqual(rows,Array.from({length:623},(_,i)=>[0,19,622].includes(i)?reply.name:quiet.name));
 await assert.rejects(make(3,[quiet,{...reply,rows:[3]}]),/within/);
 await assert.rejects(make(3,[quiet,{...reply,rows:[1,1]}]),/once/);
 await assert.rejects(make(3,[quiet,reply]),/Choose sound rows/);
 await assert.rejects(make(undefined,[quiet,{...reply,rows:[1]}]),/actionCount/);
});

test('uploaded recordings and composed songs can share a voice larger than an inline request',async()=>{
 const assets=new Map();
 const {call}=createSoundTools({
  upload:id=>{assert.equal(id,'upload-1');return new Uint8Array(Buffer.from(recording(700000),'base64'));},
  get:id=>assets.get(id),stage:asset=>{assets.set('draft-2',asset);return {assetId:'draft-2'};}
 });
 assets.set('draft-1',{kind:'music',bytes:new Uint8Array(Buffer.from(recording(),'base64'))});
 const clips=[{name:'long.wav',uploadId:'upload-1'},{name:'ring.wav',musicId:'draft-1'},{name:'ring.wav'}];
 const {assetId}=await call('create_sound_pack',{species:'cat',name:'Voice',clips});
 const info=await call('inspect_sound_pack',{assetId});
 assert.deepEqual(info.actions,clips.map(c=>c.name));
 assert.deepEqual(info.clips.map(c=>c.size),[700044,48]);
 await assert.rejects(call('create_sound_pack',{species:'cat',name:'Voice',clips:[{...clips[0],musicId:'draft-1'}]}),/one source/);
});

test('invalid sound inputs leave staging empty',async()=>{
 const {call}=createSoundTools({stage:async()=>assert.fail('A rejected folder reached staging.')});
 const clip={name:'Call.wav',wavBase64:recording()};
 const create=clips=>call('create_sound_pack',{name:'voice',species:'dog',clips});
 for(const clips of [
  [],[clip,clip],[{name:'Missing.wav'}],[{...clip,name:'../Call.wav'}],[{...clip,url:'external'}],
  [{...clip,wavBase64:'bad='}],[{...clip,wavBase64:recording(4,3)}],[{...clip,wavBase64:recording(0)}],
  [{...clip,wavBase64:recording(340000)},{name:'Reply.wav',wavBase64:recording(340000)}],
  [{...clip,wavBase64:recording(640*1024-44)}]
 ])await assert.rejects(create(clips),error=>error.code!=='ERR_ASSERTION');
});
