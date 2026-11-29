import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {readNativeApplicationJxl,rebuildNativeApplicationJxl,writeNativeApplicationJxl} from '../../web/shared/browser-packet-form.js';
import {BROWSER_CONTAINER_FORM_GAIN,browserContainerKept,breedContainerPlaces,packBrowserContainer,unpackBrowserContainer,packBrowserBreedFile,packBrowserPlaysceneFile} from '../../web/petz/browser-container-form.js';
import {readBreedModule} from '../../web/petz/custom-breed-file.js';
import {readEditorPlayscene} from '../../web/petz/browser-playscene-file.js';
import {openBrowserLocalFilesStore,localFileKey,loadBrowserLocalBreedFiles} from '../../web/petz/browser-local-files-store.js';
import {LocalFileError} from '../../web/petz/browser-local-files-types.js';
import {openBrowserNativePlaysceneStorage} from '../../web/petz/browser-native-playscene-storage.js';
import {createModPackStore,openModPackBackend} from '../../web/petz/browser-mod-store.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {buildPack,ENGINE} from './mod-pack-fixture.mjs';
import {memoryIndexedDB} from './local-files-idb-model.mjs';
import {makeHexedBreed} from './custom-breed-fixture.mjs';
import {skinBmp,wav} from './local-files-fixture.mjs';
import {buildEditorPlayscene,playsceneImaWave} from './playscene-fixture.mjs';
import {gameFile,gameFilesAvailable} from './game-files.mjs';
// A player's container file (a breed module, an Editor playscene) kept as a form (web/petz/browser-container-form.js;
// docs formats/converted-formats.md, "Containers"): the browser's form writer, the forms of containers made here, and Local
// Files' breed files over a small in-memory model of IndexedDB, with a keeper that packs on the calling thread. Every
// container is made here; the breed files of the store's tests are made from the shipped Calico by the fixture.
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const inline=()=>createBrowserPictureKeeper({Worker:null,quiet:0});
const concat=parts=>{const out=new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));let at=0;for(const part of parts){out.set(part,at);at+=part.length;}return out;};
const u32=values=>new Uint8Array(new Uint32Array(values).buffer);
// Bytes no packer takes and that say nothing: a small generator, so that no run repeats.
function noise(length,seed){const out=new Uint8Array(length);let x=seed>>>0||1;for(let i=0;i<length;i++){x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;out[i]=x&255;}return out;}
// A smooth 24-bit BMP file, an 8-bit packed DIB (an RT_BITMAP resource, a playscene's icon) and a 16-bit PCM tone.
const bmp=(width,height,colour=[40,90,200])=>skinBmp(colour,{width,height});
function dib8(width,height){
 const stride=(width+3)&~3,out=new Uint8Array(1064+stride*height),v=new DataView(out.buffer);
 v.setUint32(0,40,true);v.setInt32(4,width,true);v.setInt32(8,height,true);v.setUint16(12,1,true);v.setUint16(14,8,true);
 for(let k=0;k<256;k++){out[40+k*4]=k;out[41+k*4]=(k*3)&255;out[42+k*4]=255-k;}
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[1064+y*stride+x]=(x+y)>>1&255;return out;
}
const tone=(seconds=0.5,hertz=440)=>wav({bits:16,seconds,hertz});
// A container of the test's own: parts one after the other, and where the named ones lie.
function container(parts){const data=concat(parts.map(part=>part.bytes??part)),places=[];let at=0;for(const part of parts){const bytes=part.bytes??part;if(part.bytes)places.push({offset:at,length:bytes.length,name:part.name});at+=bytes.length;}return{data,places};}

test('the browser writer lays a form out as the bundle writer does: version 1 for pictures only, kind bytes in version 2',()=>{
 const data=noise(200,3),a=noise(20,5),b=Uint8Array.from([0x50,0x5a,0x53,0x46,...noise(9,7)]);
 const places=[{offset:10,length:30,package:a},{offset:50,length:5,package:b,kind:2},{offset:100,length:30,package:a}];
 const rest=concat([data.subarray(0,10),data.subarray(40,50),data.subarray(55,100),data.subarray(130)]);
 const form=writeNativeApplicationJxl(data,places);
 assert.deepEqual(form,concat([Uint8Array.of(0x50,0x5a,0x4a,0x46,2,0,0,0),u32([3,2,10,30,0,50,5,1,100,30,0,20,13]),Uint8Array.of(0,2),rest,a,b]));
 const layout=readNativeApplicationJxl(form,data.length);
 assert.deepEqual(layout.places,[{offset:10,length:30,package:0},{offset:50,length:5,package:1},{offset:100,length:30,package:0}]);
 assert.deepEqual(layout.packages.map(range=>[range.end-range.start,range.kind]),[[20,0],[13,2]]);assert.equal(layout.rest,16+36+8+2);
 const pictures=writeNativeApplicationJxl(data,[places[0],places[2]]);
 assert.deepEqual(pictures,concat([Uint8Array.of(0x50,0x5a,0x4a,0x46,1,0,0,0),u32([2,1,10,30,0,100,30,0,20]),data.subarray(0,10),data.subarray(40,100),data.subarray(130),a]));
 assert.deepEqual(readNativeApplicationJxl(pictures,data.length).packages.map(range=>range.kind),[0]);
});

test('a container becomes a form of picture and sound packages that rebuilds it byte for byte; equal parts share a package',async()=>{
 const keeper=inline(),picture=bmp(96,64),{data,places}=container([noise(700,1),{name:'picture',bytes:picture},noise(90,2),{name:'tone',bytes:tone()},{name:'adpcm',bytes:playsceneImaWave()},noise(33,3),{name:'icon',bytes:dib8(64,64)},{name:'again',bytes:picture},noise(410,4)]);
 const form=await packBrowserContainer(data,places,keeper);
 assert.ok(browserContainerKept(form));assert.equal(form[4],2);assert.ok(form.length<=data.length-Math.ceil(data.length/BROWSER_CONTAINER_FORM_GAIN));
 const layout=readNativeApplicationJxl(form,data.length),at=name=>places.find(place=>place.name===name).offset,placed=layout.places.map(place=>place.offset);
 assert.ok(placed.includes(at('picture'))&&placed.includes(at('tone'))&&placed.includes(at('again')));assert.ok(!placed.includes(at('adpcm')),'an ADPCM sound stays where it is');
 const of=name=>layout.places.find(place=>place.offset===at(name)).package;
 assert.equal(of('picture'),of('again'));assert.equal(layout.packages[of('picture')].kind,0);assert.equal(layout.packages[of('tone')].kind,2);
 assert.deepEqual(await rebuildNativeApplicationJxl(form,data.length,keeper),data);
 assert.deepEqual(await unpackBrowserContainer(form,data.length,keeper,await sha(data)),data);
 // The places may come in any order, twice, overlapping or outside the file: what cannot be taken is left out.
 const untidy=[...places].reverse().concat(places[0],{offset:at('tone')+10,length:50},{offset:data.length-5,length:99},{offset:-1,length:40});
 assert.deepEqual(await packBrowserContainer(data,untidy,keeper),form);
});

test('a damaged form is refused, never a wrong file',async()=>{
 const keeper=inline(),{data,places}=container([noise(500,5),{bytes:bmp(96,64,[200,40,90])},noise(64,6),{bytes:tone(0.4,330)},noise(300,7)]);
 const form=await packBrowserContainer(data,places,keeper),id=await sha(data),layout=readNativeApplicationJxl(form,data.length);
 const changed=edit=>{const copy=form.slice();edit(copy);return copy;},reason=async(bytes,size=data.length)=>{try{await unpackBrowserContainer(bytes,size,keeper,id);}catch(error){return error.reason;}return null;};
 assert.equal(await reason(form),null);
 assert.equal(await reason(changed(c=>{c[layout.rest+40]^=1;})),'checksum','a changed byte of the file itself');
 const sound=layout.packages.find(range=>range.kind===2);
 assert.ok(await reason(changed(c=>{c[sound.start+(sound.end-sound.start>>1)]^=0xff;})),'a sound package that does not unpack');
 assert.equal(await reason(form.subarray(0,form.length-1)),'form');assert.equal(await reason(changed(c=>{c[4]=3;})),'form');assert.equal(await reason(changed(c=>{c[16]^=1;})),'checksum','a place moved by one byte');
 assert.equal(await reason(form,data.length+1),'form');assert.equal(await reason(form,0),'size');assert.equal(await reason(form,2**31),'size');
 assert.equal(await reason(data),'form','the file itself is no form');
 // A swapped package of the right kind rebuilds other bytes: only the SHA-256 tells.
 const other=await packBrowserContainer(concat([data.subarray(0,500),bmp(96,64,[10,10,10]),data.subarray(500+bmp(96,64).length)]),places,keeper);
 assert.ok(other);assert.equal(await reason(other),'checksum');
});

test('a container with nothing convertible, or with too little to gain, stays as its bytes',async()=>{
 const keeper=inline(),text=Uint8Array.from('[Ballz Info]\r\n'.repeat(400),c=>c.charCodeAt(0));
 const none=container([noise(300,8),{bytes:playsceneImaWave({blocks:40})},{bytes:text},noise(200,9)]);
 assert.equal(await packBrowserContainer(none.data,none.places,keeper),null);
 assert.equal(await packBrowserContainer(none.data,[],keeper),null);
 // One picture in a file eight times its size and more: the form would be smaller, but not by the margin.
 const picture=bmp(96,64),little=container([noise(picture.length*9,10),{bytes:picture}]);
 assert.equal(await packBrowserContainer(little.data,little.places,keeper),null);
 const small=container([noise(100,11),{bytes:bmp(16,16)}]);
 assert.equal(await packBrowserContainer(small.data,small.places,keeper),null,'under the least saving');
 // A keeper that cannot pack now (no codec) says so: the file is tried again later, not marked.
 const gain=container([noise(100,12),{bytes:picture},{bytes:tone()}]);
 assert.equal(await packBrowserContainer(gain.data,gain.places,{pack:async()=>undefined}),undefined);
 assert.ok(await packBrowserContainer(gain.data,gain.places,keeper));
});

// A Windows module of one .rsrc section whose resources are [{type, bytes}] (type: a name or a number), each under
// the name of its place in the list and one language: what the strict reader of a breed file follows.
function moduleOf(resources){
 const types=[...new Set(resources.map(resource=>resource.type))],typeAt=new Map(),textAt=new Map(),RVA=0x1000;let at=16+8*types.length;
 for(const type of types){typeAt.set(type,at);at+=16+8*resources.filter(resource=>resource.type===type).length;}
 const nameAt=resources.map(()=>{const offset=at;at+=24;return offset;}),leafAt=resources.map(()=>{const offset=at;at+=16;return offset;});
 for(const type of types)if(typeof type==='string'){textAt.set(type,at);at+=2+type.length*2;}
 at=(at+3)&~3;const dataAt=resources.map(resource=>{const offset=at;at+=resource.bytes.length;return offset;});
 const rsrc=new Uint8Array(at),d=new DataView(rsrc.buffer);d.setUint16(14,types.length,true);
 types.forEach((type,i)=>{
  d.setUint32(16+i*8,typeof type==='string'?(0x80000000|textAt.get(type))>>>0:type,true);d.setUint32(20+i*8,(0x80000000|typeAt.get(type))>>>0,true);
  const own=resources.map((resource,index)=>[resource,index]).filter(([resource])=>resource.type===type),table=typeAt.get(type);d.setUint16(table+14,own.length,true);
  own.forEach(([,index],k)=>{d.setUint32(table+16+k*8,index+1,true);d.setUint32(table+20+k*8,(0x80000000|nameAt[index])>>>0,true);});
 });
 resources.forEach((resource,index)=>{d.setUint16(nameAt[index]+14,1,true);d.setUint32(nameAt[index]+16,1033,true);d.setUint32(nameAt[index]+20,leafAt[index],true);d.setUint32(leafAt[index],RVA+dataAt[index],true);d.setUint32(leafAt[index]+4,resource.bytes.length,true);rsrc.set(resource.bytes,dataAt[index]);});
 for(const [type,offset]of textAt){d.setUint16(offset,type.length,true);[...type].forEach((c,i)=>d.setUint16(offset+2+i*2,c.charCodeAt(0),true));}
 const out=new Uint8Array(512+rsrc.length),v=new DataView(out.buffer);
 v.setUint16(0,0x5a4d,true);v.setUint32(60,64,true);v.setUint32(64,0x4550,true);v.setUint16(68,0x14c,true);v.setUint16(70,1,true);v.setUint16(84,120,true);
 v.setUint16(88,0x10b,true);v.setUint32(180,3,true);v.setUint32(200,RVA,true);v.setUint32(204,rsrc.length,true); //three data directories; the third is the resources'
 out.set([0x2e,0x72,0x73,0x72,0x63],208);v.setUint32(216,rsrc.length,true);v.setUint32(220,RVA,true);v.setUint32(224,rsrc.length,true);v.setUint32(228,512,true);
 out.set(rsrc,512);return out;
}

test('a breed module\'s BMP, RT_BITMAP and PCM sound resources are its places; a file its reader refuses stays as it is',async()=>{
 const keeper=inline(),lnz=Uint8Array.from('[Ballz Info]\r\n1 2 3\r\n'.repeat(60),c=>c.charCodeAt(0));
 const resources=[{type:'LNZ',bytes:lnz},{type:'BMP',bytes:bmp(64,64)},{type:'WAV',bytes:tone(0.6)},{type:'WAV',bytes:playsceneImaWave({blocks:8})},{type:2,bytes:dib8(48,48)},{type:'SCP',bytes:noise(900,13)}];
 const file=moduleOf(resources),module=readBreedModule(file),places=breedContainerPlaces(module);
 assert.deepEqual(module.resources.map(resource=>resource.type),['LNZ','BMP','WAV','WAV','2','SCP']);
 assert.deepEqual(places.map(place=>place.length),[resources[1],resources[2],resources[3],resources[4]].map(resource=>resource.bytes.length));
 for(const [place,resource]of[[places[0],resources[1]],[places[3],resources[4]]])assert.deepEqual(file.subarray(place.offset,place.offset+place.length),resource.bytes);
 const form=await packBrowserBreedFile(file,keeper);
 assert.ok(browserContainerKept(form)&&form.length<file.length);assert.deepEqual(await unpackBrowserContainer(form,file.length,keeper,await sha(file)),file);
 const kinds=readNativeApplicationJxl(form,file.length).packages.map(range=>range.kind);assert.ok(kinds.includes(0)&&kinds.includes(2));
 assert.equal(await packBrowserBreedFile(moduleOf([{type:'LNZ',bytes:lnz},{type:'WAV',bytes:playsceneImaWave({blocks:30})}]),keeper),null,'only text and an ADPCM sound');
 assert.equal(await packBrowserBreedFile(file.subarray(0,600),keeper),null);assert.equal(await packBrowserBreedFile(noise(5000,14),keeper),null);
});

test('a playscene\'s embedded pictures, icon and PCM sounds are its places; a small scene and a file its reader refuses stay as they are',async()=>{
 const keeper=inline(),backdrop=bmp(256,192),sound=tone(0.5);
 const file=buildEditorPlayscene({name:'Meadow',backdrop,floor:{sounds:['Tone.wav','Loop.wav']},sounds:[{name:'Tone.wav',bytes:sound},{name:'Loop.wav',bytes:playsceneImaWave()}]});
 assert.equal(readEditorPlayscene(file).files.length,3);
 const form=await packBrowserPlaysceneFile(file,keeper);
 assert.ok(browserContainerKept(form)&&form.length<file.length/2);assert.deepEqual(await unpackBrowserContainer(form,file.length,keeper,await sha(file)),file);
 assert.deepEqual(readNativeApplicationJxl(form,file.length).packages.map(range=>range.kind),[0,2]);
 assert.equal(await packBrowserPlaysceneFile(buildEditorPlayscene({backdrop:bmp(16,16)}),keeper),null,'under the least saving');
 assert.equal(await packBrowserPlaysceneFile(file.subarray(0,file.length-1),keeper),null);
});

// Local Files' breed files. A breed made from the shipped Calico keeps its ADPCM sounds and gains too little; the
// same file with every sound resource written over, in place, by a PCM tone of its size gains most of its size.
const shipped=gameFilesAvailable;let calico;
const hexed=()=>makeHexedBreed(calico??=gameFile('Resource/Catz/Calico.cat'),{parentName:'Calico',name:'Hexcat',id:21001});
function withPcmSounds(bytes){
 const out=bytes.slice();
 for(const resource of readBreedModule(out).resources){
  if(resource.type!=='WAV'||resource.size<64)continue;
  const frames=resource.size-44>>1,sound=new Uint8Array(resource.size),d=new DataView(sound.buffer);
  sound.set(Buffer.from('RIFF'));d.setUint32(4,resource.size-8,true);sound.set(Buffer.from('WAVEfmt '),8);d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);
  d.setUint32(24,22050,true);d.setUint32(28,44100,true);d.setUint16(32,2,true);d.setUint16(34,16,true);sound.set(Buffer.from('data'),36);d.setUint32(40,frames*2,true);
  for(let i=0;i<frames;i++)d.setInt16(44+i*2,Math.round(Math.sin(i/9)*9000),true);
  out.set(sound,resource.offset);
 }
 return out;
}
const KEY=localFileKey('catz','Hexcat.cat'),STAT={mtime:5,ctime:6};
const kept=async model=>({row:model.data.files.get(KEY),bytes:new Uint8Array(await model.data.bytes.get(KEY).arrayBuffer())});
const refused=work=>assert.rejects(work,error=>{assert.ok(error instanceof LocalFileError,String(error));assert.deepEqual([error.code,error.detail],['stored','checksum']);return true;});

test('Local Files keeps a breed file as its form where that is smaller by the margin; the file read back is the file given',{skip:!shipped&&'needs the imported game files'},async()=>{
 const keeper=inline(),file=withPcmSounds(hexed()),id=await sha(file),model=memoryIndexedDB(),store=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper});
 const added=await store.put({folder:'catz',name:'Hexcat.cat',bytes:file,stat:STAT});
 assert.deepEqual(added,{key:KEY,folder:'catz',name:'Hexcat.cat',id,size:file.length,stat:STAT,packed:true});
 const {row,bytes:form}=await kept(model);
 assert.equal(row.packed,true);assert.equal(row.plain,undefined);assert.ok(browserContainerKept(form));
 assert.ok(form.length<=file.length-Math.ceil(file.length/BROWSER_CONTAINER_FORM_GAIN),'no row holds the file itself');
 const read=await store.read(KEY);assert.deepEqual(read.bytes,file);assert.equal(read.id,id);assert.equal(read.blob,null);
 const backup=await store.backupEntry(KEY);assert.deepEqual(new Uint8Array(await backup.blob.arrayBuffer()),file);assert.equal(backup.size,file.length);
 assert.deepEqual((await store.list()).map(entry=>[entry.name,entry.size,entry.id]),[['Hexcat.cat',file.length,id]]);
 assert.deepEqual(await store.breedInventory(),[{fileName:'Hexcat.cat',id:21001,listedName:'Hexcat',petz4:false}]);
 // The start-up reader gets the file itself.
 const handed=await loadBrowserLocalBreedFiles({open:()=>openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper})});
 assert.deepEqual(handed.map(entry=>entry.fileName),['Hexcat.cat']);assert.deepEqual(handed[0].bytes,file);
 // A restored backup's breed file is packed before it is written.
 const target=memoryIndexedDB(),other=await openBrowserLocalFilesStore({name:'r',indexedDB:target.indexedDB,keeper});
 assert.deepEqual(await other.restoreFiles([{key:KEY,folder:'catz',name:'Hexcat.cat',id,size:file.length,blob:new Blob([file]),stat:STAT}]),{imported:1,duplicates:0,kept:0,total:1});
 assert.equal((await kept(target)).row.packed,true);assert.deepEqual((await kept(target)).bytes,form);assert.deepEqual((await other.read(KEY)).bytes,file);
 store.close();other.close();
});

test('a breed file with too little to gain stays as its bytes and is marked; one stored before is read, given back identically and converted',{skip:!shipped&&'needs the imported game files'},async()=>{
 const keeper=inline(),plain=hexed(),model=memoryIndexedDB(),store=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper});
 assert.equal(await packBrowserBreedFile(plain,keeper),null,'ADPCM sounds, text and a few small bitmaps');
 assert.equal((await store.put({folder:'catz',name:'Hexcat.cat',bytes:plain,stat:STAT})).packed,undefined);
 let now=await kept(model);assert.equal(now.row.packed,undefined);assert.equal(now.row.plain,true);assert.deepEqual(now.bytes,plain);assert.deepEqual((await store.read(KEY)).bytes,plain);
 await store.convert();now=await kept(model);assert.equal(now.row.packed,undefined);assert.deepEqual(now.bytes,plain,'a marked file is not tried again');
 // A row stored before this form: the file's bytes, no mark.
 const file=withPcmSounds(plain),id=await sha(file);
 model.data.files.set(KEY,{key:KEY,folder:'catz',name:'Hexcat.cat',id,size:file.length,stat:STAT});model.data.bytes.set(KEY,new Blob([file]));
 assert.deepEqual((await store.read(KEY)).bytes,file);assert.deepEqual(new Uint8Array(await (await store.backupEntry(KEY)).blob.arrayBuffer()),file);
 await store.convert();now=await kept(model);
 assert.deepEqual(now.row,{key:KEY,folder:'catz',name:'Hexcat.cat',id,size:file.length,stat:STAT,packed:true});assert.ok(browserContainerKept(now.bytes)&&now.bytes.length<file.length);
 assert.deepEqual((await store.read(KEY)).bytes,file);assert.deepEqual(new Uint8Array(await (await store.backupEntry(KEY)).blob.arrayBuffer()),file);
 // A file written again while it was being packed keeps the newer bytes: the exchange checks the record first.
 model.data.files.set(KEY,{key:KEY,folder:'catz',name:'Hexcat.cat',id,size:file.length,stat:STAT});model.data.bytes.set(KEY,new Blob([file]));
 const racing={...keeper,pack:async(...args)=>{const made=await keeper.pack(...args);model.data.files.set(KEY,{...model.data.files.get(KEY),id:'0'.repeat(64)});return made;}};
 const late=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper:racing});await late.convert();
 now=await kept(model);assert.equal(now.row.packed,undefined);assert.deepEqual(now.bytes,file);
 store.close();late.close();
});

test('a damaged form of a breed file is refused by every reader, and a start leaves that breed out',{skip:!shipped&&'needs the imported game files'},async()=>{
 const keeper=inline(),file=withPcmSounds(hexed()),model=memoryIndexedDB(),store=await openBrowserLocalFilesStore({name:'t',indexedDB:model.indexedDB,keeper});
 await store.put({folder:'catz',name:'Hexcat.cat',bytes:file,stat:STAT});
 const {bytes:form}=await kept(model),layout=readNativeApplicationJxl(form,file.length),sound=layout.packages.find(range=>range.kind===2);
 const damaged=[form.subarray(0,form.length-1),(()=>{const copy=form.slice();copy[layout.rest+200]^=1;return copy;})(),(()=>{const copy=form.slice();copy[sound.start+(sound.end-sound.start>>1)]^=0xff;return copy;})(),file];
 for(const bytes of damaged){
  model.data.bytes.set(KEY,new Blob([bytes]));
  await refused(()=>store.read(KEY));await refused(()=>store.backupEntry(KEY));await refused(()=>store.breedInventory());
  assert.deepEqual(await store.loadFiles({folders:['catz']}),{files:[],damaged:[{folder:'catz',name:'Hexcat.cat',code:'stored'}]});
 }
 model.data.bytes.set(KEY,new Blob([form]));assert.deepEqual((await store.read(KEY)).bytes,file);
 // A record that names another size or another file does not get this form's bytes.
 model.data.files.set(KEY,{...model.data.files.get(KEY),size:file.length-1});await refused(()=>store.read(KEY));
 model.data.files.set(KEY,{...model.data.files.get(KEY),size:file.length,id:'0'.repeat(64)});await refused(()=>store.read(KEY));
 store.close();
});

// Stored playscenes (browser-native-playscene-storage.js) over a model of its one object store: rows by ordinal, an
// index on key.
function rowsIndexedDB(){
 const s={next:1,rows:new Map()};let made=false;const clone=v=>structuredClone(v),keys=()=>[...s.rows.keys()].sort((a,b)=>a-b);
 const db={createObjectStore(){made=true;return{createIndex(){}};},close(){},transaction(_names,mode){
  const draft=new Map(s.rows),queue=[];let done=false,running=false,next=s.next;
  const run=()=>{if(running)return;running=true;queueMicrotask(function step(){if(done)return;const work=queue.shift();if(work){work();queueMicrotask(step);return;}done=true;if(mode==='readwrite'){s.rows=draft;s.next=next;}tx.oncomplete?.();});};
  const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});run();return request;};
  const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;queueMicrotask(()=>tx.onabort?.());},
   objectStore(){return{getAll:()=>ask(()=>[...draft.keys()].sort((a,b)=>a-b).map(k=>clone(draft.get(k)))),get:k=>ask(()=>clone(draft.get(k))),delete:k=>ask(()=>{draft.delete(k);}),
    put:value=>ask(()=>{const row=clone(value);row.ordinal??=next++;draft.set(row.ordinal,row);return row.ordinal;}),add:value=>ask(()=>{const row=clone(value);row.ordinal=next++;draft.set(row.ordinal,row);return row.ordinal;}),
    openCursor(){const list=[...draft.keys()].sort((a,b)=>a-b),request={};let at=0;const emit=()=>{queue.push(()=>{request.result=at<list.length?{value:clone(draft.get(list[at])),continue(){at++;emit();}}:null;request.onsuccess?.();});run();};emit();return request;},
    index:()=>({get:k=>ask(()=>clone([...draft.values()].find(row=>row.key===k))),getKey:k=>ask(()=>[...draft.values()].find(row=>row.key===k)?.ordinal)})};}};
  run();return tx;}};
 return{rows:()=>keys().map(k=>s.rows.get(k)),indexedDB:{open(){const request={};queueMicrotask(()=>{request.result=db;if(!made)request.onupgradeneeded?.();request.onsuccess?.();});return request;}}};
}
const meadow=()=>buildEditorPlayscene({name:'Meadow',backdrop:bmp(256,192),floor:{sounds:['Tone.wav']},sounds:[{name:'Tone.wav',bytes:tone()}]}),nook=()=>buildEditorPlayscene({name:'Nook',backdrop:bmp(16,16)});
const SCENE_STAT={mtime:5,ctime:6},damagedScene=/Stored playscene checksum mismatch/;
// A keeper whose background work waits an hour: the exchange of a save for its form runs only when the test asks.
const patient=()=>createBrowserPictureKeeper({Worker:null,quiet:3600000});

test('an Editor save is stored as its bytes at once and exchanged for its form afterwards; every reader gets the file that was saved',async()=>{
 const keeper=patient(),model=rowsIndexedDB(),store=await openBrowserNativePlaysceneStorage({name:'p',indexedDB:model.indexedDB,keeper});
 const scene=meadow(),id=await sha(scene),entry=await store.commit({name:'Meadow.env',bytes:scene,stat:SCENE_STAT,expectedId:null});
 assert.equal(entry.id,id);assert.deepEqual(model.rows()[0].bytes,scene,'the save does not wait for the codec');assert.deepEqual((await store.loadFiles())[0].bytes,scene);
 await store.convert();
 const [row]=model.rows();assert.equal(row.bytes,undefined,'no row holds the file itself');assert.ok(browserContainerKept(row.jxl)&&row.jxl.length<scene.length/2);
 assert.deepEqual([row.id,row.size,row.sum,row.name,row.key,row.stat],[id,scene.length,await sha(row.jxl),'Meadow.env','meadow.env',SCENE_STAT]);
 const [loaded]=await store.loadFiles(),[mounted]=await store.mountFiles();
 assert.deepEqual(loaded.bytes,scene);assert.equal(loaded.id,id);assert.deepEqual(mounted.bytes,scene);assert.equal(mounted.owned,true);
 let reserved=0;await store.loadFiles({budget:{count(){},reserve(n){reserved+=n;}}});assert.equal(reserved,scene.length,'a bounded export counts the file, not its form');
 // A rename keeps the form; a save over it is the new file's bytes again, and a newer save is never undone by a late exchange.
 const renamed=await store.rename({name:'Meadow.env',to:'Field.env',expectedId:id,stat:SCENE_STAT});assert.equal(renamed.id,id);
 assert.ok(browserContainerKept(model.rows()[0].jxl));assert.deepEqual((await store.loadFiles()).map(file=>[file.name,file.bytes.length]),[['Field.env',scene.length]]);
 const second=buildEditorPlayscene({name:'Field',backdrop:bmp(256,192,[9,200,90])}),secondId=await sha(second);
 await store.commit({name:'Field.env',bytes:second,stat:SCENE_STAT,expectedId:id});assert.deepEqual(model.rows()[0].bytes,second);assert.equal(model.rows()[0].jxl,undefined);
 const racing={...keeper,pack:async(...args)=>{const made=await keeper.pack(...args);model.rows()[0].id=id;return made;}};
 const late=await openBrowserNativePlaysceneStorage({name:'p',indexedDB:model.indexedDB,keeper:racing});await late.convert();
 assert.deepEqual(model.rows()[0].bytes,second);model.rows()[0].id=secondId;
 await store.convert();assert.deepEqual((await store.loadFiles())[0].bytes,second);assert.ok(browserContainerKept(model.rows()[0].jxl));
 store.close();late.close();
});

test('a playscene with too little to gain stays as its bytes and is marked; one stored before is read and converted; a restored one is packed before it is written',async()=>{
 const keeper=patient(),model=rowsIndexedDB(),store=await openBrowserNativePlaysceneStorage({name:'p',indexedDB:model.indexedDB,keeper});
 const small=nook(),scene=meadow(),id=await sha(scene);
 await store.commit({name:'Nook.env',bytes:small,stat:SCENE_STAT,expectedId:null});await store.convert();
 assert.equal(model.rows()[0].plain,true);assert.deepEqual(model.rows()[0].bytes,small);assert.equal(model.rows()[0].jxl,undefined);assert.deepEqual((await store.loadFiles())[0].bytes,small);
 let asked=0;const counting={...keeper,pack:(...args)=>{asked++;return keeper.pack(...args);}},again=await openBrowserNativePlaysceneStorage({name:'p',indexedDB:model.indexedDB,keeper:counting});
 await again.convert();assert.equal(asked,0,'a marked playscene is not tried again');again.close();
 // Restore: the form is what is written; a stored name is kept; a small one is written as its bytes, marked.
 const target=rowsIndexedDB(),other=await openBrowserNativePlaysceneStorage({name:'r',indexedDB:target.indexedDB,keeper});
 const entries=[{key:'meadow.env',name:'Meadow.env',id,bytes:scene,stat:SCENE_STAT},{key:'nook.env',name:'Nook.env',id:await sha(small),bytes:small,stat:SCENE_STAT}];
 assert.deepEqual(await other.restoreFiles(entries),{imported:2,duplicates:0,kept:0,total:2});
 const [first,next]=target.rows();assert.ok(browserContainerKept(first.jxl)&&first.bytes===undefined&&first.size===scene.length);assert.deepEqual([next.plain,next.bytes],[true,small]);
 assert.deepEqual(await other.restoreFiles(entries),{imported:0,duplicates:2,kept:0,total:2});
 assert.deepEqual((await other.loadFiles()).map(file=>file.bytes),[scene,small]);
 // A row stored before this form: bytes, no mark.
 const old=rowsIndexedDB(),legacy=await openBrowserNativePlaysceneStorage({name:'o',indexedDB:old.indexedDB,keeper});
 await legacy.commit({name:'Meadow.env',bytes:scene,stat:SCENE_STAT,expectedId:null});
 assert.deepEqual(Object.keys(old.rows()[0]).sort(),['bytes','id','key','name','ordinal','stat']);assert.deepEqual((await legacy.mountFiles())[0].bytes,scene);
 await legacy.convert();assert.ok(browserContainerKept(old.rows()[0].jxl));assert.deepEqual((await legacy.loadFiles())[0].bytes,scene);
 store.close();other.close();legacy.close();
});

test('a damaged form of a playscene is refused, never a wrong file',async()=>{
 const keeper=inline(),model=rowsIndexedDB(),store=await openBrowserNativePlaysceneStorage({name:'p',indexedDB:model.indexedDB,keeper});
 const scene=meadow();await store.restoreFiles([{key:'meadow.env',name:'Meadow.env',id:await sha(scene),bytes:scene,stat:SCENE_STAT}]);
 const row=model.rows()[0],form=row.jxl,sum=row.sum,layout=readNativeApplicationJxl(form,scene.length);
 const changed=edit=>{const copy=form.slice();edit(copy);return copy;};
 for(const bad of[changed(c=>{c[layout.rest+60]^=1;}),form.subarray(0,form.length-1),changed(c=>{c[4]=9;}),scene]){
  row.jxl=bad;row.sum=sum;await assert.rejects(store.loadFiles(),damagedScene);await assert.rejects(store.mountFiles(),damagedScene);
  row.sum=await sha(bad);await assert.rejects(store.loadFiles(),damagedScene,'a form that matches its own sum is still rebuilt and checked');
 }
 row.jxl=form;row.sum=sum;row.size=scene.length+1;await assert.rejects(store.loadFiles(),damagedScene);
 row.size=scene.length;assert.deepEqual((await store.loadFiles())[0].bytes,scene);
 store.close();
});

// Mod packs (browser-mod-music-storage.js keep / restore through the installed-pack store).
const LOCAL={source:'local',packageSha256:'1'.repeat(64),packageBytes:1000},notice=new TextEncoder().encode('Authored; MIT.');
const packError=expected=>error=>{assert.ok(error instanceof ModPackError,String(error?.stack??error));assert.equal(error.code,expected,error.message);return true;};
test('a pack\'s playscene is stored as its form where that is smaller by the margin and read as the exact file; a version kept before containers had forms is kept again by convert(); a damaged form fails as a changed file',async()=>{
 const model=idbModel(),backend=await openModPackBackend({indexedDB:model.indexedDB}),store=createModPackStore(backend);
 const scene=meadow(),small=nook(),path='assets/playscenes/meadow.env',plain='assets/playscenes/nook.env',key='room.pack@1.0.0';
 const pack=await buildPack({id:'room.pack',files:{[path]:scene,[plain]:small,'notices/LICENSE.txt':notice}});
 await store.stage(pack.input(),{expectedRevision:0,origin:LOCAL});
 const row=model.rows.get('pack:'+key),form=new Map(row.files).get(path);
 assert.deepEqual(row.packed,[[path,await sha(form)]]);assert.equal(row.forms,1);assert.ok(browserContainerKept(form)&&form.length<scene.length/2,'the row holds no playscene file');
 assert.deepEqual(new Map(row.files).get(plain),small);assert.ok((await store.overview()).bytes>scene.length,'the quota counts the files\' own sizes');
 const read=await store.read(key,{currentEngineVersion:ENGINE});assert.deepEqual(new Map(read.files).get(path),scene);assert.deepEqual(new Map(read.files).get(plain),small);
 // Kept before containers had forms: a packed list (nothing was smaller then) and no mark.
 const {forms:_forms,...before}=row;model.rows.set('pack:'+key,{...before,packed:[],files:row.files.map(([name])=>[name,pack.files.get(name)])});
 assert.deepEqual(new Map((await store.read(key,{currentEngineVersion:ENGINE})).files).get(path),scene);
 await backend.convert();assert.deepEqual(model.rows.get('pack:'+key).packed,row.packed);assert.equal(model.rows.get('pack:'+key).forms,1);assert.deepEqual(model.rows.get('pack:'+key).files,row.files);
 const stored=model.rows.get('pack:'+key);await backend.convert();assert.equal(model.rows.get('pack:'+key),stored,'a marked version is not kept again');
 const kept=new Map(stored.files).get(path),at=readNativeApplicationJxl(kept,scene.length).rest+60;kept[at]^=1;
 await assert.rejects(store.read(key,{currentEngineVersion:ENGINE}),error=>packError('file-hash')(error)&&error.detail===path);kept[at]^=1;
 assert.deepEqual(new Map((await store.read(key,{currentEngineVersion:ENGINE})).files).get(path),scene);
 store.close();
});
