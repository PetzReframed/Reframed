import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoundTools,wavDiagnostics} from '../src/editor-sounds.js';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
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

function recording16(samples,sampleRate=22050){
 const bytes=Buffer.alloc(44+samples.length*2);
 bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);
 bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);
 bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(sampleRate,24);bytes.writeUInt32LE(sampleRate*2,28);
 bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);
 bytes.write('data',36);bytes.writeUInt32LE(samples.length*2,40);
 samples.forEach((v,i)=>bytes.writeInt16LE(v,44+i*2));
 return new Uint8Array(bytes);
}

function breedModuleWithVoice(resourceName,lines){
 const text=new TextEncoder().encode(lines.join('\r\n')+'\r\n');
 const bytes=new Uint8Array(1024+text.length),d=new DataView(bytes.buffer);
 const w=(o,n)=>d.setUint16(o,n,true),u=(o,n)=>d.setUint32(o,n,true);
 const wide=(o,s)=>{w(o,s.length);for(let i=0;i<s.length;i++)w(o+2+2*i,s.charCodeAt(i));};
 w(0,0x5a4d);u(60,64);u(64,0x4550);w(68,0x14c);w(70,1);w(84,120);w(88,0x10b);
 u(180,3);u(200,0x1000);u(204,bytes.length-512);
 bytes.set(new TextEncoder().encode('.rsrc'),208);
 u(216,bytes.length-512);u(220,0x1000);u(224,bytes.length-512);u(228,512);
 w(524,1);u(528,0x80000000+160);u(532,0x80000000+32);
 w(556,1);u(560,0x80000000+170);u(564,0x80000000+64);
 w(588,1);u(592,1033);u(596,96);
 u(608,0x1000+512);u(612,text.length);
 wide(672,'TXT');wide(682,resourceName);
 bytes.set(text,1024);
 return bytes;
}

test('create_sound_pack accepts workFile and replaceAssetId, and inspect_sound_pack reports WAV diagnostics and bound rows',async()=>{
 const assets=new Map();
 const quiet=recording16(new Array(2205).fill(0));
 const loud=recording16([0,16384,32767,-32768,0,16384,0,-16384]);
 const {call}=createSoundTools({
  readWorkFile:async path=>{
   if(path==='voice/quiet.wav')return quiet;
   if(path==='voice/scream.wav')return loud;
   throw Error('Missing work file '+path);
  },
  get:id=>assets.get(id),
  stage:asset=>{assets.set('draft-1',asset);return {assetId:'draft-1'};},
  replace:(id,asset)=>{assets.set(id,asset);return {assetId:id,replaced:true};}
 });
 const first=await call('create_sound_pack',{
  name:'Haunted',species:'cat',actionCount:4,
  clips:[{name:'quiet.wav',workFile:'voice/quiet.wav'},{name:'scream.wav',workFile:'voice/scream.wav',rows:[1,3]}]
 });
 assert.equal(first.assetId,'draft-1');
 const info=await call('inspect_sound_pack',{assetId:'draft-1'});
 const qInfo=info.clips.find(c=>c.name==='quiet.wav');
 const sInfo=info.clips.find(c=>c.name==='scream.wav');
 assert.equal(qInfo.sampleRate,22050);
 assert.equal(qInfo.bitsPerSample,16);
 assert.equal(qInfo.durationMs,100);
 assert.equal(qInfo.silent,true);
 assert.equal(qInfo.clipped,false);
 assert.deepEqual(qInfo.rows,[0,2]);
 assert.equal(sInfo.silent,false);
 assert.equal(sInfo.clipped,true);
 assert.deepEqual(sInfo.rows,[1,3]);
 const replaced=await call('create_sound_pack',{
  name:'Haunted',species:'cat',replaceAssetId:'draft-1',
  clips:[{name:'scream.wav',workFile:'voice/scream.wav'}]
 });
 assert.equal(replaced.assetId,'draft-1');
 assert.equal(replaced.replaced,true);
 assert.equal(replaced.actions,1);
 assert.equal(wavDiagnostics(new Uint8Array(10)),null);
});

test('inspect_voice_template supports petAssetId, grouped semantic summaries and Petz 4 stock breeds',async()=>{
 const moduleBytes=breedModuleWithVoice('CASND',[
  'Sounds root path=ptzfiles\\cat',
  'ca_hiss01.wav','ca_scream03.wav','ac_meowhappy00.wav','ca_hiss01.wav','ca_ouch02.wav','ct_chewcrunch01.wav'
 ]);
 const petBytes=visitor();
 const drafts=new Map([['draft-5',{kind:'pet',name:readLocalSavedPet(petBytes).name+'.pet',bytes:petBytes}]]);
 const templates=async kind=>kind==='cat'?[{id:'Catz/Calico.cat',name:'Calico.cat'},{id:'Catz/Desert Lynx.cat',name:'Desert Lynx.cat'}]:[];
 const template=async()=>moduleBytes;
 const p4=createSoundTools({target:'petz4',get:id=>drafts.get(id),templates,template});
 const byPet=await p4.call('inspect_voice_template',{petAssetId:'draft-5',grouped:true});
 assert.equal(byPet.species,'cat');
 assert.equal(byPet.actionCount,6);
 assert.equal(byPet.source,'built-in-reference');
 assert.deepEqual(byPet.categories.angry.rows,[0,3]);
 assert.deepEqual(byPet.categories.scream.rows,[1]);
 assert.deepEqual(byPet.categories.happy.rows,[2]);
 assert.deepEqual(byPet.categories.pain.rows,[4]);
 assert.deepEqual(byPet.categories.eat.rows,[5]);
 assert.equal(byPet.byFile[0].file,'ca_hiss01.wav');
 assert.deepEqual(byPet.byFile[0].rows,[0,3]);
 const byStock=await p4.call('inspect_voice_template',{kind:'cat',templateId:'Calico.cat',category:'angry'});
 assert.deepEqual(byStock.actions,[{row:0,file:'ca_hiss01.wav',category:'angry'},{row:3,file:'ca_hiss01.wav',category:'angry'}]);
 await assert.rejects(p4.call('inspect_voice_template',{kind:'cat',templateId:'Catz/Desert Lynx.cat'}),/Petz 4 breed/);
});
