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
