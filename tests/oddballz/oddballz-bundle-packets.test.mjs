// The Oddballz bundle's packets (docs oddballz/formats-and-bundle.md "The packets of a start"): the many small items every start reads
// travel in a few files in Petz 5's packet form (web/shared/browser-packet-form.js 'PZJF'; written by
// tools/oddballz/assets/bundle.py _pack with tools/petz/bundle_jxl.py form), and the page's reader
// (web/oddballz/bundle.js) asks for a packet once, rebuilds it and cuts each item out, checked against its own row.
// - The first tests use stand-ins: no browser, no server, no original file. The form is written by the browser's
//   writer (byte for byte the Python writer's: tests/petz/test_container_form_writer.py), a sound is a real sound
//   package, a picture's package is a stand-in the test's keeper answers.
// - The last one reads every packed item of a real bundle (ODDBALLZ_BUNDLE_DIR, or build/resources/oddballz/bundle
//   as python -m tools.oddballz.assets bundle --include-food writes it) with the real decoder; skipped without one.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {openOddballzBundle,checkOddballzManifest,namedResource,ODDBALLZ_BUNDLE_FORMAT,ODDBALLZ_BUNDLE_ROUTE} from '../../web/oddballz/bundle.js';
import {writeNativeApplicationJxl} from '../../web/shared/browser-packet-form.js';
import {packBrowserSound} from '../../web/shared/browser-sound-flac.js';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sha=data=>createHash('sha256').update(data).digest('hex'),record=data=>({size:data.length,sha256:sha(data)});
// An 8-bit PCM WAV file of one channel.
function wave(samples,rate=11025){
 const data=new Uint8Array(44+samples.length),view=new DataView(data.buffer);
 const text=(at,word)=>[...word].forEach((c,i)=>{data[at+i]=c.charCodeAt(0);});
 text(0,'RIFF');view.setUint32(4,36+samples.length,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate,true);
 view.setUint16(32,1,true);view.setUint16(34,8,true);text(36,'data');view.setUint32(40,samples.length,true);
 samples.forEach((s,i)=>{data[44+i]=s+128;});
 return data;
}
const palette=Uint8Array.from({length:40},(_,i)=>i*3&255),table=new TextEncoder().encode('Sounds root path=.\r\nONE.WAV\r\n\r\n');
const bitmap=Uint8Array.from({length:300},(_,i)=>i*7&255),picturePackage=Uint8Array.from({length:24},(_,i)=>200+i);
const tone=wave(Array.from({length:6000},(_,i)=>Math.round(100*Math.sin(i/40)))),soundPackage=packBrowserSound(tone);
const toneSource={module:'sounds/base',type:'WAV',name:'TONE',path:'sounds/TONE.wav'};
// items: [key, the bytes the page reads, its package or null, the package's kind, more of its row]. Equal bytes share
// their place, as the writer lays them. The manifest and the files a server holds.
function bundleOf(items,name='start'){
 const parts=[],places=[],files={},laid=new Map();let at=0;
 for(const [key,bytes,pack=null,kind=0,more={}] of items){
  const id=sha(bytes);
  if(!laid.has(id)){laid.set(id,at);parts.push(bytes);if(pack)places.push({offset:at,length:bytes.length,package:pack,kind});at+=bytes.length;}
  files[key]={packet:name,offset:laid.get(id),...record(bytes),...(pack&&kind===0?{picture:record(bytes)}:{}),...more};
 }
 const data=new Uint8Array(Buffer.concat(parts)),file=places.length?writeNativeApplicationJxl(data,places):data;
 const manifest={format:ODDBALLZ_BUNDLE_FORMAT,eggs:[],playpens:[],files,packets:{[name]:{file:sha(file)+'.bin',...record(file),...(places.length?{bytes:data.length}:{})}}};
 return{manifest,file,blobs:new Map([[sha(file)+'.bin',file]])};
}
const standard=()=>bundleOf([['palette',palette],['textures/A.bmp',bitmap,picturePackage,0],
 ['sounds/TONE',tone,soundPackage,2,{resource:record(tone),source:toneSource}],['textures/B.bmp',bitmap,picturePackage,0],['cat-sounds/WA',table]]);
// answers: what the server does for the next file asked (not the manifest), in order; then it serves blobs.
function served({manifest,blobs},answers=[]){
 const asked=[];
 return{asked,fetch:async url=>{
  const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);asked.push(name);
  if(name==='manifest.json')return{ok:true,status:200,json:async()=>structuredClone(manifest)};
  const next=answers.shift();if(next)return next();
  const bytes=blobs.get(name);
  return bytes?{ok:true,status:200,arrayBuffer:async()=>new Uint8Array(bytes).buffer}:{ok:false,status:404};
 }};
}
function keeperOf(answer=()=>bitmap.slice()){
 const seen=[];
 return{seen,unpack:async packed=>{seen.push(Buffer.from(packed).toString('hex'));return answer();}};
}
const open=(made,{answers=[],keeper=keeperOf(),onProgress=null}={})=>{
 const server=served(made,answers);
 return openOddballzBundle({fetch:server.fetch,unpack:keeper.unpack,retryWait:0,onProgress}).then(bundle=>({bundle,server,keeper}));
};
const same=(read,expected,what)=>assert.equal(Buffer.compare(read,expected),0,what);

test('the items of a packet come from one transfer, each exactly: literal bytes, a picture and a sound rebuilt',async()=>{
 assert.ok(soundPackage instanceof Uint8Array&&soundPackage.length<tone.length);
 const made=standard(),file=made.manifest.packets.start.file,progress=[];
 assert.equal(made.manifest.files['textures/A.bmp'].offset,made.manifest.files['textures/B.bmp'].offset);
 assert.equal(made.file[4],2,'a form with a sound names its packages\' kinds');
 const {bundle,server,keeper}=await open(made,{onProgress:value=>progress.push(structuredClone(value))});
 const [p,a,s,b,t]=await Promise.all(['palette','textures/A.bmp','sounds/TONE','textures/B.bmp','cat-sounds/WA'].map(key=>bundle.file(key)));
 same(p,palette,'palette');same(a,bitmap,'picture');same(s,tone,'sound');same(b,bitmap,'the same picture under a second name');same(t,table,'table');
 assert.deepEqual(server.asked,['manifest.json',file]);
 assert.deepEqual(keeper.seen,[Buffer.from(picturePackage).toString('hex')],'equal pictures are one package, decoded once');
 assert.deepEqual(progress.at(-1),{files:{done:1,count:1},bytes:{loaded:made.file.length,total:made.file.length}});
 // A read answers its own copy; the packet is kept, so a later read (an egg's sound list when it is taken out) asks
 // the server nothing.
 p[0]^=255;a.fill(0);
 same(await bundle.file('palette'),palette,'palette again');same(await bundle.file('textures/A.bmp'),bitmap,'picture again');
 same(await namedResource(bundle,'sounds/TONE','WAV','TONE','sounds/TONE.wav','sounds/base'),tone,'a named resource');
 assert.deepEqual(server.asked,['manifest.json',file]);assert.equal(keeper.seen.length,1);
});

test('a packet without packages is the byte file itself, and a packet of pictures only is a version 1 form',async()=>{
 const plain=bundleOf([['palette',palette],['cat-sounds/WA',table]]);
 assert.equal(plain.manifest.packets.start.bytes,undefined);same(plain.file,Buffer.concat([palette,table]),'plain');
 const {bundle,server}=await open(plain);
 same(await bundle.file('cat-sounds/WA'),table,'table');same(await bundle.file('palette'),palette,'palette');
 assert.equal(server.asked.length,2);
 const pictures=bundleOf([['textures/A.bmp',bitmap,picturePackage,0],['palette',palette]],'eggs/WA');
 assert.deepEqual([...pictures.file.subarray(0,5)],[0x50,0x5a,0x4a,0x46,1]);
 const second=await open(pictures);
 same(await second.bundle.file('palette'),palette,'palette after a picture');same(await second.bundle.file('textures/A.bmp'),bitmap,'picture');
 assert.deepEqual(second.server.asked,['manifest.json',pictures.manifest.packets['eggs/WA'].file]);
});

test('a packet whose transfer fails is asked again as an item is, names itself when it keeps failing, and is asked anew by the next read',async()=>{
 const busy=()=>({ok:false,status:503}),network=()=>{throw new TypeError('NetworkError when attempting to fetch resource.');};
 const once=await open(standard(),{answers:[network]});
 same(await once.bundle.file('palette'),palette,'after one failed transfer');assert.equal(once.server.asked.length,3);
 const lost=await open(standard(),{answers:[busy,busy,busy]});
 const reads=await Promise.allSettled([lost.bundle.file('palette'),lost.bundle.file('sounds/TONE')]);
 for(const read of reads){assert.equal(read.status,'rejected');assert.equal(read.reason.message,'Cannot load start of the Oddballz bundle (HTTP 503).');}
 assert.equal(lost.server.asked.length,4,'three attempts for both reads together');
 same(await lost.bundle.file('palette'),palette,'the next read asks again');assert.equal(lost.server.asked.length,5);
 const gone=await open(standard(),{answers:[()=>({ok:false,status:404})]});
 await assert.rejects(gone.bundle.file('palette'),/^Error: Cannot load start of the Oddballz bundle \(HTTP 404\)\.$/);assert.equal(gone.server.asked.length,2);
});

test('a packet or an item that is not the manifest\'s is refused: the file, the form, a rebuilt picture, one item\'s bytes',async()=>{
 const altered=standard(),name=altered.manifest.packets.start.file,other=altered.file.slice();other[other.length-1]^=1;altered.blobs.set(name,other);
 const first=await open(altered);
 await assert.rejects(first.bundle.file('palette'),/^Error: The Oddballz bundle's start is not the file its manifest names\.$/);
 assert.equal(first.server.asked.length,2,'bytes that are not the manifest\'s are not asked for again by that read');
 // A file the manifest names truly, which is no form of a byte file of that size.
 const short=standard(),cut=short.file.slice(0,-3);
 short.manifest.packets.start={...short.manifest.packets.start,file:sha(cut)+'.bin',...record(cut)};short.blobs.set(sha(cut)+'.bin',cut);
 await assert.rejects((await open(short)).bundle.file('palette'),/^Error: The Oddballz bundle's start does not rebuild its items \(form\)\.$/);
 // A picture the keeper rebuilds wrongly: of another length the form refuses it, of the right length its item does.
 await assert.rejects((await open(standard(),{keeper:keeperOf(()=>bitmap.slice(1))})).bundle.file('palette'),/^Error: The Oddballz bundle's start does not rebuild its items \(picture\)\.$/);
 const wrong=await open(standard(),{keeper:keeperOf(()=>{const made=bitmap.slice();made[7]^=1;return made;})});
 await assert.rejects(wrong.bundle.file('textures/A.bmp'),/^Error: The Oddballz bundle's textures\/A\.bmp is not the file its manifest names\.$/);
 same(await wrong.bundle.file('palette'),palette,'the other items of that packet are still themselves');
 // A row that names other bytes than its range holds.
 const lying=standard();Object.assign(lying.manifest.files.palette,{sha256:sha(table)});
 const fourth=await open(lying);
 await assert.rejects(fourth.bundle.file('palette'),/^Error: The Oddballz bundle's palette is not the file its manifest names\.$/);
 same(await fourth.bundle.file('cat-sounds/WA'),table,'table');
});

test('the manifest check admits packets and refuses a packed row that is not one',()=>{
 const good=()=>standard().manifest,bad=change=>{const manifest=good();change(manifest);assert.throws(()=>checkOddballzManifest(manifest),/The Oddballz bundle manifest is not valid\./);};
 assert.equal(checkOddballzManifest(good()).packets.start.bytes,palette.length+bitmap.length+tone.length+table.length);
 const whole={file:sha(palette)+'.bin',...record(palette)};
 assert.ok(checkOddballzManifest({...good(),files:{...good().files,cursors:whole}}),'whole items and packed ones side by side');
 bad(m=>{m.packets=[];});bad(m=>{m.packets=null;});
 bad(m=>{m.packets.start.file='../'+m.packets.start.file;});bad(m=>{m.packets.start.sha256='0'.repeat(64);});
 bad(m=>{m.packets.start.size=0;});bad(m=>{m.packets.start.bytes=0;});bad(m=>{m.packets.start.bytes=1.5;});bad(m=>{m.packets.start.bytes=1e9;});
 bad(m=>{m.packets['../x']=m.packets.start;});
 bad(m=>{m.files.palette.packet='other';});bad(m=>{m.files.palette.packet=7;});bad(m=>{m.files.palette.packet='constructor';});
 bad(m=>{delete m.packets;});
 bad(m=>{m.files.palette.file=sha(palette)+'.bin';});
 bad(m=>{delete m.files.palette.offset;});bad(m=>{m.files.palette.offset=-1;});bad(m=>{m.files.palette.offset=0.5;});
 bad(m=>{m.files['cat-sounds/WA'].offset+=1;});
 bad(m=>{m.files['sounds/TONE'].sound=record(tone);});bad(m=>{m.files.palette.voice={waves:1};});
 bad(m=>{m.files.palette.sha256='x';});bad(m=>{m.files.palette.size=0;});
 // In a plain packet the items lie within the file itself.
 const plain=()=>bundleOf([['palette',palette],['cat-sounds/WA',table]]).manifest;
 assert.ok(checkOddballzManifest(plain()));
 const past=plain();past.files['cat-sounds/WA'].offset+=1;assert.throws(()=>checkOddballzManifest(past),/not valid/);
});

const folder=process.env.ODDBALLZ_BUNDLE_DIR?path.resolve(process.env.ODDBALLZ_BUNDLE_DIR):path.join(root,'build/resources/oddballz/bundle');
const listed=fs.existsSync(path.join(folder,'manifest.json'))?JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8')):null;
test('every packed item of a real bundle is rebuilt exactly from its packet, one transfer for each packet',
 {skip:listed?.packets?false:'needs a bundle written with packets: python -m tools.oddballz.assets bundle --include-food'},async()=>{
 const asked=[],keeper=createBrowserPictureKeeper({Worker:null});
 const fetch=async url=>{
  const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);asked.push(name);
  if(!/^(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(name))return{ok:false,status:404};
  const bytes=fs.readFileSync(path.join(folder,name));
  return{ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
 };
 try{
  const bundle=await openOddballzBundle({fetch,unpack:packed=>keeper.unpack(packed)}),{files,packets,eggs}=bundle.manifest;
  // One packet for each egg and one for the shared start set; what the image's check and the page ask for by
  // themselves stays a file of its own.
  assert.deepEqual(Object.keys(packets).sort(),[...eggs.map(egg=>'eggs/'+egg.code),'start'].sort());
  for(const key of ['creature/header','creature/animations','food/scripts','brain/defaults','cursors','help/oddballz-help.json'])if(files[key])assert.equal(files[key].file,files[key].sha256+'.bin',key);
  for(const [key,row] of Object.entries(files))if(/^(?:cat-waves\/(?:[A-Z0-9]+\/voice|common)$|help\/|about\/|startup\/|egg-info\/|playpens\/)/.test(key))assert.equal(row.packet,undefined,key+' stays on demand');
  const packed=Object.entries(files).filter(([,row])=>row.packet!==undefined);
  assert.ok(packed.length*2>Object.keys(files).length,'most items, the start\'s small ones, are packed: '+packed.length);
  for(const [key,row] of packed){
   const bytes=await bundle.file(key);
   assert.deepEqual([bytes.length,sha(bytes)],[row.size,row.sha256],key);
   if(row.picture)assert.deepEqual(row.picture,{size:row.size,sha256:row.sha256},key);
   if(row.resource)assert.equal(sha(bytes.subarray(0,row.resource.size)),row.resource.sha256,key);
  }
  assert.deepEqual(asked.slice().sort(),['manifest.json',...Object.values(packets).map(packet=>packet.file)].sort(),'one transfer for each packet');
 }finally{keeper.close?.();}
});
