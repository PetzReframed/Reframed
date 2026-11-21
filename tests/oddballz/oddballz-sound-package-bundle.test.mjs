// Sounds of the Oddballz bundle as sound packages (docs oddballz.md "The bundle", converted-formats.md "Oddballz"):
// small sounds made here go through the bundle writer's bridge (tools/petz/bundle_formats.mjs, as
// tools/oddballz/assets/bundle.py sound_packages starts it) and the page's reader (web/oddballz/bundle.js). No asset.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openOddballzBundle,checkOddballzManifest,namedResource} from '../../web/oddballz/bundle.js';
import {packBrowserSound,unpackBrowserSound} from '../../web/shared/browser-sound-flac.js';
import {openOddballzEggPackStorage} from '../../web/oddballz/storage.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sha=data=>createHash('sha256').update(data).digest('hex');
const row=data=>({file:sha(data)+'.bin',size:data.length,sha256:sha(data)});
const record=data=>({size:data.length,sha256:sha(data)});
// A PCM WAV file of one channel: samples are signed numbers within bits.
function wave(bits,samples,rate=22050){
 const wide=bits/8,data=new Uint8Array(44+samples.length*wide),view=new DataView(data.buffer);
 const text=(at,word)=>[...word].forEach((c,i)=>{data[at+i]=c.charCodeAt(0);});
 text(0,'RIFF');view.setUint32(4,36+samples.length*wide,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*wide,true);
 view.setUint16(32,wide,true);view.setUint16(34,bits,true);text(36,'data');view.setUint32(40,samples.length*wide,true);
 samples.forEach((s,i)=>{if(bits===8)data[44+i]=s+128;else view.setInt16(44+i*2,s,true);});
 return data;
}
function noise(seed){return ()=>(seed=Math.imul(seed,1103515245)+12345>>>0)>>>16;}
// A 16-bit tone under a little noise (a FLAC stream of it is far smaller than its brotli form), an 8-bit one, and
// 8-bit noise, which no coder makes smaller: its package is not answered and it travels as its file.
const a=noise(1),b=noise(2),c=noise(3);
const tone16=wave(16,Array.from({length:20000},(_,i)=>Math.round(8000*Math.sin(i/50))+a()%9-4));
const tone8=wave(8,Array.from({length:12000},(_,i)=>Math.round(100*Math.sin(i/50))+b()%3-1),11025);
const hiss=wave(8,Array.from({length:2000},()=>c()%256-128),11025);

// The writer's step for sounds: the files as the ranges of one byte file, packed by the Petz bundle's bridge.
function bridge(files){
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'oddballz-sound-package-'));
 try{
  const source=path.join(work,'sounds.bin'),out=source+'.packages',job=path.join(work,'job.json'),ranges=[];let at=0;
  for(const file of files){ranges.push([at,file.length]);at+=file.length;}
  fs.writeFileSync(source,Buffer.concat(files));
  fs.writeFileSync(job,JSON.stringify({balls:[],tasks:[{file:source,out,ranges}]}));
  const done=spawnSync(process.execPath,[path.join(root,'tools/petz/bundle_formats.mjs'),job],{encoding:'utf8'});
  assert.equal(done.status,0,done.stderr);
  const packed=new Uint8Array(fs.readFileSync(out)),made=new Map();
  for(const [index,kind,start,size] of JSON.parse(done.stdout).results[0]){assert.equal(kind,2);made.set(index,packed.slice(start,start+size));}
  return made;
 }finally{fs.rmSync(work,{recursive:true,force:true});}
}
// A bundle of sound items as bundle.py writes their rows: {name: [file's bytes, its package or null]}.
function bundleOf(items){
 const manifest={format:'oddballz-bundle-v1',eggs:[],playpens:[],files:{}},blobs=new Map(),asked=[];
 for(const [name,[file,packed]] of Object.entries(items)){
  const stem=name.split('/').pop(),shipped=packed??file;
  manifest.files[name]={...row(shipped),...(packed&&{sound:record(file)}),resource:record(file),
   source:{module:'sounds/base',type:'WAV',name:stem,path:'sounds/'+stem+'.wav'}};
  blobs.set(row(shipped).file,shipped);
 }
 const fetch=async url=>{
  if(url.endsWith('/manifest.json'))return new Response(JSON.stringify(manifest));
  const name=url.split('/').pop();asked.push(name);
  return blobs.has(name)?new Response(blobs.get(name)):new Response(null,{status:404});
 };
 return {manifest,blobs,asked,open:()=>openOddballzBundle({fetch,unpack(){assert.fail('a sound is no picture');}})};
}
const read=(bundle,name)=>{const stem=name.split('/').pop();return namedResource(bundle,name,'WAV',stem,'sounds/'+stem+'.wav','sounds/base');};

test('the writer\'s bridge packs PCM sounds and the page gives the port the WAV files byte for byte',async()=>{
 const made=bridge([tone16,tone8,hiss,tone16]);
 assert.ok(made.has(0),'a 16-bit tone travels as a package');
 assert.deepEqual(made.get(3),made.get(0),'the same file gets the same package');
 assert.ok(!made.has(2),'noise is not smaller as a package and travels as its file');
 for(const packed of made.values()){assert.deepEqual([...packed.subarray(0,8)],[0x50,0x5a,0x53,0x46,1,0,0,0]);}
 assert.ok(made.get(0).length<tone16.length/2);
 const f=bundleOf({'sounds/TONE16':[tone16,made.get(0)],'sounds/TONE8':[tone8,made.get(1)??null],'sounds/HISS':[hiss,null]});
 checkOddballzManifest(f.manifest);
 assert.equal(f.manifest.files['sounds/TONE16'].size,made.get(0).length);
 assert.equal(f.manifest.files['sounds/HISS'].sound,undefined);
 const bundle=await f.open();
 for(const [name,file] of [['sounds/TONE16',tone16],['sounds/TONE8',tone8],['sounds/HISS',hiss]]){
  const got=await read(bundle,name);
  assert.equal(Buffer.compare(got,file),0,name);
  assert.equal(Buffer.compare(await bundle.file(name),file),0,name+' as a plain item');
 }
 assert.ok(!f.blobs.has(row(tone16).file)&&!f.asked.includes(row(tone16).file),'the WAV file is not shipped beside its package');
 // Each reader owns its bytes: the port's Wave code may write into what it was given.
 const [one,two]=await Promise.all([bundle.file('sounds/TONE16'),bundle.file('sounds/TONE16')]);
 one[60]^=255;assert.equal(Buffer.compare(two,tone16),0);
});

test('an 8-bit sound, as every Oddballz sound is, comes back exactly whatever the writer\'s size rule says',async()=>{
 const packed=packBrowserSound(tone8);
 assert.ok(packed&&packed.length<tone8.length);
 const f=bundleOf({'sounds/TONE8':[tone8,packed]}),bundle=await f.open();
 assert.equal(Buffer.compare(await read(bundle,'sounds/TONE8'),tone8),0);
 // The player's device reads from offset 0x2c for the length at 0x28 (sound-wave.js decodeHmiSample): the same bytes.
 const got=await bundle.file('sounds/TONE8'),view=new DataView(got.buffer,got.byteOffset,got.byteLength);
 assert.equal(view.getUint32(0x28,true),12000);
 assert.equal(sha(got.subarray(0x2c)),sha(tone8.subarray(0x2c)));
});

test('a sound item from before, a plain WAV file with no sound record, still loads',async()=>{
 const f=bundleOf({'sounds/TONE8':[tone8,null],'sounds/HISS':[hiss,null]}),bundle=await f.open();
 assert.equal(Buffer.compare(await read(bundle,'sounds/TONE8'),tone8),0);
 assert.equal(Buffer.compare(await bundle.file('sounds/HISS'),hiss),0);
});

test('a damaged or mislabelled package is refused and never gives a sound',async()=>{
 const packed=packBrowserSound(tone8),other=packBrowserSound(tone16);
 const refused=/sounds\/TONE8.* is not the file its manifest names|not the resource its manifest names/;
 // The file that arrives is not the one the manifest names.
 const swapped=bundleOf({'sounds/TONE8':[tone8,packed]});
 const flipped=packed.slice();flipped[flipped.length-9]^=1;
 swapped.blobs.set(row(packed).file,flipped);
 await assert.rejects(async()=>read(await swapped.open(),'sounds/TONE8'),refused);
 // A manifest that names a damaged package by its own hash: every damage is caught before a reader sees bytes.
 const head=12+new DataView(packed.buffer).getUint32(8,true);
 const damages={
  'a flipped sample bit':()=>{const x=packed.slice();x[x.length-9]^=1;return x;},
  'a cut stream':()=>packed.slice(0,packed.length-40),
  'a flipped recipe byte':()=>{const x=packed.slice();x[20]^=1;return x;},
  'another mark':()=>{const x=packed.slice();x[3]=0x58;return x;},
  'a flipped stream header bit':()=>{const x=packed.slice();x[head+20]^=4;return x;},
  'bytes after the stream':()=>Uint8Array.from([...packed,0]),
  'no package at all':()=>tone8.slice()
 };
 for(const [what,make] of Object.entries(damages)){
  const f=bundleOf({'sounds/TONE8':[tone8,make()]});
  await assert.rejects(async()=>read(await f.open(),'sounds/TONE8'),refused,what);
  await assert.rejects(async()=>(await f.open()).file('sounds/TONE8'),refused,what);
 }
 // A sound package of another sound: whole and valid, but not the WAV file the row names.
 const wrong=bundleOf({'sounds/TONE8':[tone8,other]});
 await assert.rejects(async()=>read(await wrong.open(),'sounds/TONE8'),refused);
 // The package's own recipe names another file than the manifest: the manifest's record decides.
 const lying=bundleOf({'sounds/TONE8':[tone8,packed]});
 lying.manifest.files['sounds/TONE8'].sound={size:tone8.length,sha256:sha(tone16)};
 await assert.rejects(async()=>(await lying.open()).file('sounds/TONE8'),refused);
 assert.equal(Buffer.compare(unpackBrowserSound(packed),tone8),0);
});

test('the manifest check takes a sound record only where it can be one',()=>{
 const packed=packBrowserSound(tone8),good=()=>bundleOf({'sounds/TONE8':[tone8,packed]}).manifest;
 assert.doesNotThrow(()=>checkOddballzManifest(good()));
 for(const change of [r=>{r.sound={size:0,sha256:r.sound.sha256};},r=>{r.sound={size:r.sound.size,sha256:'x'};},r=>{r.sound=null;},
  r=>{r.picture={...r.sound};},r=>{r.resource={...r.resource,size:r.sound.size+1};}]){
  const manifest=good();change(manifest.files['sounds/TONE8']);
  assert.throws(()=>checkOddballzManifest(manifest),/manifest is not valid/);
 }
 // Without the record the resource cannot be longer than the shipped file, as before.
 const plain=good();delete plain.files['sounds/TONE8'].sound;
 assert.throws(()=>checkOddballzManifest(plain),/manifest is not valid/);
});

test('an installed egg pack keeps the pack\'s own blobs: a package is rebuilt when read, a plain WAV from an older pack is read as it is',async()=>{
 const packed=packBrowserSound(tone8),raw=Uint8Array.of(11,21),local=Uint8Array.of(35,57,89);
 const egg={code:'GZ',name:'Grinnz',tray:2,slot:1};
 const base={format:'oddballz-bundle-v1',stageContents:1,playpens:['PLAY'],eggs:[],hatchable:[],downloads:[egg],files:{}};
 for(const name of ['eggs/GZ.flh','eggs/GZ.flm','cat-sounds/GZ','egg-tips/GZ'])base.files[name]=row(raw);
 const encoded=JSON.stringify(base,null,1)+'\n';
 const source=stem=>({module:'eggs/GRINNZ/odd',type:'WAV',name:stem,path:'sounds/'+stem+'.wav'});
 const pack={format:'oddballz-egg-pack-v1',baseManifestSha256:sha(encoded),egg,hatchable:{code:'GZ',name:'Grinnz',textures:[]},removedFiles:[],files:{
  'creatures/GZ/lnz':row(local),'creatures/GZ/scripts':row(local),
  'cat-waves/GZ/GZ_EGOT1':{...row(packed),sound:record(tone8),resource:record(tone8),source:source('GZ_EGOT1')},
  'cat-waves/GZ/GZ_EGOT2':{...row(hiss),resource:record(hiss),source:source('GZ_EGOT2')}}};
 const model=idbModel();
 const open=()=>openOddballzBundle({openEggStorage:()=>openOddballzEggPackStorage({indexedDB:model.indexedDB}),fetch:async url=>{
  if(url.endsWith('/manifest.json'))return new Response(encoded);
  assert.ok(url.endsWith('/'+row(raw).file),'local egg data was requested from the server: '+url);
  return new Response(raw);
 }});
 const first=await open();
 assert.equal(await first.installEggPack([new File([JSON.stringify(pack)],'pack.json'),new File([local],row(local).file),
  new File([packed],row(packed).file),new File([hiss],row(hiss).file)]),'Grinnz');
 const db=await openOddballzEggPackStorage({indexedDB:model.indexedDB});
 try{
  const stored=new Uint8Array(await (await db.getEggPackBlob(sha(packed))).arrayBuffer());
  assert.equal(Buffer.compare(stored,packed),0,'the browser stores the package');
  assert.equal(await db.getEggPackBlob(sha(tone8)),null,'and no WAV file beside it');
 }finally{db.close();}
 const next=await open();
 assert.equal(next.hasInstalledEggPacks,true);
 const module='eggs/GRINNZ/odd';
 assert.equal(Buffer.compare(await namedResource(next,'cat-waves/GZ/GZ_EGOT1','WAV','GZ_EGOT1','sounds/GZ_EGOT1.wav',module),tone8),0);
 assert.equal(Buffer.compare(await namedResource(next,'cat-waves/GZ/GZ_EGOT2','WAV','GZ_EGOT2','sounds/GZ_EGOT2.wav',module),hiss),0);
});
