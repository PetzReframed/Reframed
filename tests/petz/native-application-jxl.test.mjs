import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {getEventListeners} from 'node:events';
import {loadBrowserPictureJxl,browserPictureJxlPack,writeBrowserPictureJxlPackage} from '../../web/shared/browser-picture-jxl.js';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {readNativeApplicationJxl,rebuildNativeApplicationJxl} from '../../web/shared/browser-packet-form.js';
import {packBrowserSprite} from '../../web/shared/browser-sprite-package.js';
import {packBrowserSound} from '../../web/shared/browser-sound-flac.js';
import {packBrowserAnimation} from '../../web/shared/browser-animation-package.js';
import {loadNativeApplicationPayload,openNativeApplicationBundle} from '../../web/petz/native-application-loader.js';

// JPEG XL forms of the bundle's byte files (docs formats/jpeg-xl-pictures.md, "Shipped pictures"): the form, the loader's
// path through it, and its failures (there is no plain file to go back to). The pictures are the tests' own, packed
// with the vendored encoder; the form is written here in the layout tools/petz/bundle_jxl.py writes.
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const keys=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
// A 24-bit BMP file with row padding (as a room's BMP resource) and an 8-bit packed DIB (as an RT_BITMAP resource).
function bmp24(width,height,seed){
 const stride=(width*3+3)&~3,out=new Uint8Array(54+stride*height),v=new DataView(out.buffer);out[0]=0x42;out[1]=0x4d;
 v.setUint32(2,out.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,width,true);v.setInt32(22,height,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0;x<width*3;x++)out[54+y*stride+x]=(x*seed+y*7)&255;return out;
}
function dib8(width,height,seed){
 const stride=(width+3)&~3,out=new Uint8Array(1064+stride*height),v=new DataView(out.buffer);
 v.setUint32(0,40,true);v.setInt32(4,width,true);v.setInt32(8,height,true);v.setUint16(12,1,true);v.setUint16(14,8,true);
 for(let k=0;k<256;k++){out[40+k*4]=k;out[41+k*4]=(k*3)&255;out[42+k*4]=255-k;}
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[1064+y*stride+x]=(x+y*seed)&255;return out;
}
const filler=(length,seed)=>Uint8Array.from({length},(_,i)=>(i*seed+3)&255);
const concat=parts=>{const out=new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));let at=0;for(const part of parts){out.set(part,at);at+=part.length;}return out;};
// The form of data whose pictures lie at places [{offset, length, package}], package being a package's bytes (equal
// pictures pass the same package and share it).
// Version 2 adds a kind byte a package (a place's kind: 1 sprite, 2 sound, 3 animation; a picture's is 0).
function writeForm(data,places,version=1){
 const packages=[...new Set(places.map(place=>place.package))],u32=values=>new Uint8Array(new Uint32Array(values).buffer);
 const rest=[];let at=0;for(const place of places){rest.push(data.subarray(at,place.offset));at=place.offset+place.length;}rest.push(data.subarray(at));
 const kinds=version===2?[Uint8Array.from(packages,p=>places.find(place=>place.package===p).kind??0)]:[];
 return concat([Uint8Array.of(0x50,0x5a,0x4a,0x46,version,0,0,0),u32([places.length,packages.length]),...places.map(place=>u32([place.offset,place.length,packages.indexOf(place.package)])),u32(packages.map(p=>p.length)),...kinds,...rest,...packages]);
}
let made=null;
async function fixture(){
 if(made)return made;
 await loadBrowserPictureJxl({encoder:true});
 const a=bmp24(33,17,5),b=dib8(20,10,3),pack=bytes=>writeBrowserPictureJxlPackage(browserPictureJxlPack(bytes));
 const [packA,packB]=[pack(a),pack(b)],parts=[filler(100,7),a,filler(50,11),b,filler(30,13),a,filler(20,17)];
 const data=concat(parts),at=i=>parts.slice(0,i).reduce((sum,part)=>sum+part.length,0);
 const places=[{offset:at(1),length:a.length,package:packA},{offset:at(3),length:b.length,package:packB},{offset:at(5),length:a.length,package:packA}];
 return made={data,places,form:writeForm(data,places),packA,packB};
}
const inline=()=>createBrowserPictureKeeper({Worker:null});

test('one exact-cover picture keeps its private worker reply while borrowed decoder replies remain isolated',async()=>{
 const picture=bmp24(7,3,5),form=writeForm(picture,[{offset:0,length:picture.length,package:filler(16,7)}]);
 const replies=[],progress=[];let replyView=null;
 class PictureWorker{
  postMessage({op}){assert.equal(op,'unpack');const source=picture.slice();
   const message=structuredClone({bytes:source},{transfer:[source.buffer]});assert.equal(source.byteLength,0);
   if(replyView)message.bytes=replyView;
   replies.push(message.bytes);queueMicrotask(()=>this.onmessage({data:message}));
  }
  terminate(){}
 }
 const original=Object.getOwnPropertyDescriptor(globalThis,'Worker');let keeper;
 try{
  Object.defineProperty(globalThis,'Worker',{configurable:true,value:PictureWorker});
  keeper=createBrowserPictureKeeper();
  const first=await rebuildNativeApplicationJxl(form,picture.length,keeper,{onProgress:event=>progress.push(event)});
  const second=await rebuildNativeApplicationJxl(form,picture.length,keeper);
  assert.deepEqual(progress,[{done:0,count:1},{done:1,count:1}]);assert.deepEqual(first,picture);assert.deepEqual(second,picture);
  assert.notEqual(first.buffer,second.buffer);second[0]=0;assert.equal(first[0],picture[0]);
  const borrowed=await rebuildNativeApplicationJxl(form,picture.length,{slots:1,unpack:async()=>first});
  assert.deepEqual(borrowed,picture);assert.notEqual(borrowed.buffer,first.buffer);
  const publicReply=await keeper.unpack(filler(16,1)),originalUnpack=keeper.unpack;
  keeper.unpack=async()=>publicReply;
  const replaced=await rebuildNativeApplicationJxl(form,picture.length,keeper);
  assert.deepEqual(replaced,picture);assert.notEqual(replaced.buffer,publicReply.buffer);keeper.unpack=originalUnpack;
  const pkg=filler(16,7),twice=concat([picture,picture]);
  const repeated=writeForm(twice,[{offset:0,length:picture.length,package:pkg},{offset:picture.length,length:picture.length,package:pkg}]);
  const before=replies.length;assert.deepEqual(await rebuildNativeApplicationJxl(repeated,twice.length,keeper),twice);
  assert.equal(replies.length,before+1);
  const views=[new Uint8Array(picture.length+2).subarray(1,-1)];
  if(typeof SharedArrayBuffer==='function')views.push(new Uint8Array(new SharedArrayBuffer(picture.length)));
  for(replyView of views){
   replyView.set(picture);const privateCopy=await rebuildNativeApplicationJxl(form,picture.length,keeper);
   replyView[0]=0;assert.deepEqual(privateCopy,picture);assert.notEqual(privateCopy.buffer,replyView.buffer);
  }
  replyView=null;
  const stop=new AbortController();
  await assert.rejects(rebuildNativeApplicationJxl(form,picture.length,keeper,{signal:stop.signal,onProgress:({done})=>{
   if(done)stop.abort();
  }}),{name:'AbortError'});
  const file=bundleFixture(picture,form);
  const payload=await loadNativeApplicationPayload({...file.options,pictureKeeper:keeper,cacheStorage:null});
  assert.equal(payload.breeds.encoded.buffer,replies.at(-1).buffer);
  assert.equal(sha(payload.breeds.encoded),file.plain.sha256);
  replyView=picture.slice();replyView[0]^=1;
  const {value:error}=await quiet(()=>loadNativeApplicationPayload({...file.options,pictureKeeper:keeper,cacheStorage:null}));
  assert.match(error.message,/rebuilt file is not the one the manifest names/);
  assert.ok(first.buffer===replies[0].buffer,'an exact-cover worker reply needs no second output allocation');
 }finally{keeper?.close();if(original)Object.defineProperty(globalThis,'Worker',original);else delete globalThis.Worker;}
});

test('a form rebuilds its byte file exactly; equal pictures share one package',async()=>{
 const {data,form,packA,packB}=await fixture(),unpacked=[],keeper=inline(),spy={slots:keeper.slots,unpack:packed=>{unpacked.push(packed.length);return keeper.unpack(packed);}};
 const layout=readNativeApplicationJxl(form,data.length);
 assert.deepEqual(layout.places.map(place=>place.package),[0,1,0]);assert.deepEqual(layout.packages.map(range=>range.end-range.start),[packA.length,packB.length]);
 const progress=[],out=await rebuildNativeApplicationJxl(form,data.length,spy,{onProgress:p=>progress.push(p)});
 assert.deepEqual(progress,[{done:0,count:2},{done:1,count:2},{done:2,count:2}],'three placements share two completed packages');
 assert.equal(sha(out),sha(data));assert.deepEqual(unpacked.sort(),[packA.length,packB.length].sort(),'each different picture is unpacked once');
 assert.ok(form.length<data.length);
});

test('a form is read only when it describes a byte file of that size, before anything is decoded',async()=>{
 const {data,form}=await fixture(),v=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const changed=edit=>{const copy=form.slice();edit(copy,v(copy));return copy;};
 const bad=[
  changed(c=>{c[0]=0x51;}),changed(c=>{c[4]=2;}),changed(c=>{c[6]=1;}),
  changed((c,d)=>d.setUint32(8,0,true)),changed((c,d)=>d.setUint32(12,4,true)), //no place; more packages than places
  changed((c,d)=>d.setUint32(16+12,d.getUint32(16,true),true)), //the second place overlaps the first
  changed((c,d)=>{d.setUint32(16+8,1,true);d.setUint32(16+24+8,1,true);}), //the first package is not used
  changed((c,d)=>d.setUint32(16+4,0,true)),changed((c,d)=>d.setUint32(16+8,9,true)),
  form.subarray(0,form.length-1),concat([form,Uint8Array.of(0)]),form.subarray(0,12)];
 for(const bytes of bad)assert.throws(()=>readNativeApplicationJxl(bytes,data.length),error=>error.reason==='form',String(bytes.length));
 assert.throws(()=>readNativeApplicationJxl(form,data.length+1),error=>error.reason==='form','a byte file of another size');
 assert.throws(()=>readNativeApplicationJxl([...form],data.length),error=>error.reason==='form');
});

test('a picture that does not unpack, or unpacks to another length, fails the rebuild and stops the queued ones',async()=>{
 const {data,form}=await fixture(),keeper=inline();let calls=0;
 await assert.rejects(rebuildNativeApplicationJxl(form,data.length,{slots:1,unpack:async()=>{calls++;throw Object.assign(Error('Unusable picture (checksum).'),{reason:'checksum'});}}),error=>error.reason==='checksum');
 assert.equal(calls,1,'with one slot the second package is never decoded');
 await assert.rejects(rebuildNativeApplicationJxl(form,data.length,{slots:2,unpack:async packed=>(await keeper.unpack(packed)).subarray(1)}),error=>error.reason==='picture');
});

// A sprite of one 4 x 2 frame of 24-bit pixels, a 16-bit mono WAV of 64 samples and a version 15 BDT of three frames
// of two balls: the smallest files their packers take.
const le=(...values)=>values.flatMap(x=>[x&255,x>>>8&255,x>>>16&255,x>>>24&255]);
function sprite(){
 const frame=[...le(29),8,...Array.from({length:24},(_,i)=>(i*37+11)&255)],record=new Uint8Array(24),v=new DataView(record.buffer);
 v.setUint16(8,2,true);v.setUint16(10,4,true);v.setUint32(20,2,true);
 return Uint8Array.from([...le(1,0),0,...le(0,1),...record,...le(frame.length),...frame]);
}
function wav(){
 const n=64,out=new Uint8Array(44+2*n),v=new DataView(out.buffer);
 out.set(Buffer.from('RIFF'));v.setUint32(4,36+2*n,true);out.set(Buffer.from('WAVEfmt '),8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
 v.setUint32(24,22050,true);v.setUint32(28,44100,true);v.setUint16(32,2,true);v.setUint16(34,16,true);out.set(Buffer.from('data'),36);v.setUint32(40,2*n,true);
 for(let i=0;i<n;i++)v.setInt16(44+2*i,i*i-900,true);return out;
}
function bdt(){
 const out=new Uint8Array(116),v=new DataView(out.buffer);v.setUint32(0,116,true);v.setUint16(4,15,true);out[6]=0x78;
 for(let i=8;i<116;i++)out[i]=(i*29+5)&255;for(let f=0;f<3;f++)v.setInt16(8+f*36+34,0,true);return out;
}
test('a version 2 form rebuilds sprites, sounds and animations here and pictures through the keeper',async()=>{
 const {packA}=await fixture(),a=bmp24(33,17,5),s=sprite(),w=wav(),b=bdt(),packS=packBrowserSprite(s),packW=packBrowserSound(w),packB=packBrowserAnimation(b,2);
 assert.ok(packS&&packW&&packB);
 const parts=[filler(40,7),s,filler(9,3),a,w,filler(5,9),b,s],data=concat(parts),at=i=>parts.slice(0,i).reduce((sum,part)=>sum+part.length,0);
 const places=[{offset:at(1),length:s.length,package:packS,kind:1},{offset:at(3),length:a.length,package:packA},{offset:at(4),length:w.length,package:packW,kind:2},{offset:at(6),length:b.length,package:packB,kind:3},{offset:at(7),length:s.length,package:packS,kind:1}];
 const form=writeForm(data,places,2),layout=readNativeApplicationJxl(form,data.length);
 assert.equal(form[4],2);assert.deepEqual(layout.packages.map(range=>range.kind),[1,0,2,3]);assert.deepEqual(layout.places.map(place=>place.package),[0,1,2,3,0]);
 const keeper=inline(),unpacked=[],progress=[],spy={slots:keeper.slots,unpack:packed=>{unpacked.push(packed.length);return keeper.unpack(packed);}};
 const out=await rebuildNativeApplicationJxl(form,data.length,spy,{onProgress:p=>progress.push(p)});
 assert.deepEqual(out,data);assert.deepEqual(unpacked,[packA.length],'only the picture goes to the keeper');
 assert.deepEqual(progress,[0,1,2,3,4].map(done=>({done,count:4})));
 // Without a picture no keeper is asked; pictures alone may travel in a version 2 form too.
 const plain=concat([s,filler(3,5),w]),own=writeForm(plain,[{offset:0,length:s.length,package:packS,kind:1},{offset:s.length+3,length:w.length,package:packW,kind:2}],2);
 assert.deepEqual(await rebuildNativeApplicationJxl(own,plain.length,{slots:1,unpack:()=>assert.fail('no picture')}),plain);
 const {data:old,places:pictures}=await fixture();
 assert.equal(sha(await rebuildNativeApplicationJxl(writeForm(old,pictures,2),old.length,inline())),sha(old));
 // Refused before anything is unpacked: an unknown kind, a package that is not of its kind, a form cut short.
 const kinds=16+12*5+4*4,changed=edit=>{const copy=form.slice();edit(copy);return copy;};
 assert.deepEqual([...form.subarray(kinds,kinds+4)],[1,0,2,3]);
 for(const bad of[changed(c=>{c[kinds]=4;}),changed(c=>{c[kinds]=2;}),changed(c=>{c[kinds+1]=1;}),changed(c=>{c[kinds+3]=1;}),changed(c=>{c[4]=1;}),form.subarray(0,form.length-1)])
  assert.throws(()=>readNativeApplicationJxl(bad,data.length),error=>error.reason==='form');
 // A package that does not unpack, or unpacks to another length, fails the rebuild.
 const first=layout.packages[0].start;
 await assert.rejects(rebuildNativeApplicationJxl(changed(c=>{c[first+8]^=1;}),data.length,inline()),error=>error.reason==='corrupt');
 const shorter=writeForm(data,places.map(place=>place.kind===2?{...place,package:packB,kind:3}:place),2);
 await assert.rejects(rebuildNativeApplicationJxl(shorter,data.length,inline()),error=>error.reason==='picture');
});

/// A v2 bundle of one byte file that travels only as its form, its packets naming the whole file. plain is the identity
// of the byte file the form rebuilds: no server has it.
function bundleFixture(data,form){
 const bodies=new Map(),requests=[],publish=(body,extension)=>{const digest=sha(body),file=digest+extension;bodies.set('/bundle/'+file,Buffer.from(body));return{file,sha256:digest,size:body.length};};
 const strings=publish(Buffer.from('{}'),'.json'),plain={file:sha(data)+'.bin',sha256:sha(data),size:data.length},jxl=publish(form,'.bin');
 const entries=keys.map(key=>({key,...publish(Buffer.from(JSON.stringify(key==='breeds'?{encoded:{$nativeBytes:['Area/Room.env',0,data.length]}}:{key})),'.json')}));
 const manifest={format:'petz-native-application-v2',strings,entries,bytes:{size:data.length,files:[{name:'Area/Room.env',size:data.length,sha256:plain.sha256,jxl}]}};
 const fetchImpl=async url=>{requests.push(url);if(url.endsWith('/manifest.json'))return{ok:true,json:async()=>manifest};const body=bodies.get(url.replace(/\?nostore$/,''));if(!body)return{ok:false,status:404};return{ok:true,arrayBuffer:async()=>body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength)};};
 return{bodies,requests,manifest,plain,jxl,options:{manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,fetchImpl}};
}
function cacheFixture(){
 const rows=new Map(),marks=new Map(),deleted=[];
 const cache={async keys(){return[...rows.keys()].map(url=>({url}));},async match(url){const bytes=rows.get(url);return bytes===undefined?undefined:new Response(bytes,{headers:marks.get(url)});},async put(url,response){marks.set(url,[...response.headers]);rows.set(url,await response.arrayBuffer());},async delete(request){const url=typeof request==='string'?request:request.url;deleted.push(url);return rows.delete(url);}};
 return{rows,marks,deleted,storage:{async open(){return cache;},async delete(){return true;}}};
}
const asked=(f,row)=>f.requests.filter(url=>url.replace(/\?nostore$/,'')==='/bundle/'+row.file).length;
const quiet=async work=>{const error=console.error,said=[];console.error=(...a)=>said.push(a.map(String).join(' '));try{return{value:await work().catch(failure=>failure),said};}finally{console.error=error;}};

test('the loader fetches the form, keeps it as it is and admits the rebuilt file by its SHA-256; nothing plain is fetched or kept',async()=>{
 const {data,form}=await fixture(),f=bundleFixture(data,form),c=cacheFixture(),events=[];
 const payload=await loadNativeApplicationPayload({...f.options,cacheStorage:c.storage,pictureKeeper:inline(),onProgress:event=>events.push(event)});
 assert.equal(sha(payload.breeds.encoded),sha(data));assert.equal(asked(f,f.jxl),1);assert.equal(asked(f,f.plain),0);
 const url='http://localhost/bundle/'+f.jxl.file;
 assert.equal(sha(new Uint8Array(c.rows.get(url))),f.jxl.sha256,'the cache keeps the form as it is');assert.equal(new Headers(c.marks.get(url)).get('X-Petz-Verified-Sha256'),f.jxl.sha256);
 assert.deepEqual([...c.rows.keys()].filter(key=>key.endsWith('.bin')),[url],'and not the rebuilt file');
 const last=events.at(-1);assert.equal(last.bytes.loaded,last.bytes.total,'the form counts as its byte file');
 for(let i=1;i<events.length;i++)assert.ok(events[i].bytes.loaded>=events[i-1].bytes.loaded);
 // The next visit rebuilds from the kept form without asking the network for it.
 f.requests.length=0;const again=await loadNativeApplicationPayload({...f.options,cacheStorage:c.storage,pictureKeeper:inline()});
 assert.equal(sha(again.breeds.encoded),sha(data));assert.deepEqual(f.requests,['/bundle/manifest.json']);
});

test('a plain copy of the byte file kept by an earlier bundle leaves the cache; the form is fetched and rebuilt',async()=>{
 const {data,form}=await fixture(),f=bundleFixture(data,form),c=cacheFixture(),old='http://localhost/bundle/'+f.plain.file;
 await c.storage.open().then(cache=>cache.put(old,new Response(data,{headers:{'X-Petz-Verified-Sha256':f.plain.sha256}})));
 const payload=await loadNativeApplicationPayload({...f.options,cacheStorage:c.storage,pictureKeeper:inline()});
 assert.equal(sha(payload.breeds.encoded),sha(data));assert.ok(c.deleted.includes(old));assert.equal(c.rows.has(old),false);
 assert.equal(asked(f,f.jxl),1);assert.equal(asked(f,f.plain),0);
});

test('a form that does not rebuild its file fails the load with an error naming the file; no plain file is asked for',async()=>{
 const {data,form,places}=await fixture();
 const damagedPicture=(()=>{const copy=form.slice(),layout=readNativeApplicationJxl(form,data.length),end=layout.packages[1].end;copy[end-3]^=0xff;return copy;})();
 const wrongRest=(()=>{const copy=form.slice();copy[readNativeApplicationJxl(form,data.length).rest+5]^=1;return copy;})();
 const named=(f,body)=>{const digest=sha(body);f.bodies.set('/bundle/'+digest+'.bin',Buffer.from(body));Object.assign(f.manifest.bytes.files[0].jxl,{file:digest+'.bin',sha256:digest,size:body.length});};
 const cases={'a picture does not unpack':[f=>named(f,damagedPicture),/a picture does not unpack/],'the rebuilt file differs':[f=>named(f,wrongRest),/the rebuilt file is not the one the manifest names/]};
 for(const [label,[change,reason]] of Object.entries(cases)){
  const f=bundleFixture(data,form),c=cacheFixture();change(f);
  const {value:error,said}=await quiet(()=>loadNativeApplicationPayload({...f.options,cacheStorage:c.storage,pictureKeeper:inline()}));
  assert.ok(error instanceof Error&&error.jxl===true,label);assert.match(error.message,/Area\/Room\.env: its JPEG XL form does not rebuild the file/,label);assert.match(error.message,reason,label);
  assert.equal(said.length,1,label);assert.match(said[0],/Area\/Room\.env/,label);assert.equal(asked(f,f.plain),0,label);
 }
 // A form the server does not have, or sends damaged, fails as any file does (no plain file is tried either).
 for(const change of[f=>f.bodies.delete('/bundle/'+f.jxl.file),f=>f.bodies.set('/bundle/'+f.jxl.file,Buffer.from(form.subarray(1)))]){
  const f=bundleFixture(data,form);change(f);
  await assert.rejects(loadNativeApplicationPayload({...f.options,pictureKeeper:inline()}),/Cannot load native application resources \(404\)|size mismatch/);assert.equal(asked(f,f.plain),0);
 }
 assert.equal(places.length,3);
});

test('without the picture decoder a file with a form fails with an error that says so',async()=>{
 const {data,form}=await fixture(),f=bundleFixture(data,form);
 const missing={slots:1,unpack:async()=>{throw Error('The JPEG XL decoder is not loaded (loadBrowserPictureJxl).');}};
 const bundle=await openNativeApplicationBundle({...f.options,pictureKeeper:missing});
 const {value:error,said}=await quiet(()=>bundle.loadModules(['Area/Room.env']));
 assert.ok(error?.jxl===true);assert.match(error.message,/Area\/Room\.env: .*\(the picture decoder did not load\)/);assert.match(said.join('\n'),/the picture decoder did not load/);
 assert.equal(asked(f,f.plain),0);assert.equal(bundle.present('Area/Room.env'),false);
});

test('a prefetch keeps the form without rebuilding it; loading the file later rebuilds it from the kept form',async()=>{
 const {data,form}=await fixture(),f=bundleFixture(data,form),c=cacheFixture(),keeper=inline();let unpacked=0;
 const counting={slots:keeper.slots,unpack:packed=>{unpacked++;return keeper.unpack(packed);}};
 const bundle=await openNativeApplicationBundle({...f.options,cacheStorage:c.storage,pictureKeeper:counting});
 await bundle.prefetch(['Area/Room.env']);assert.equal(unpacked,0);assert.equal(bundle.present('Area/Room.env'),false);assert.equal(asked(f,f.jxl),1);
 await bundle.loadModules(['Area/Room.env']);assert.equal(unpacked,2);assert.equal(asked(f,f.jxl),1,'from the cache');assert.equal(asked(f,f.plain),0);
 assert.equal(sha(bundle.payload().breeds.encoded),sha(data));
 // A load asked for while a prefetch of the same file is on the way is answered from that one transfer.
 const g=bundleFixture(data,form),d=cacheFixture(),second=await openNativeApplicationBundle({...g.options,cacheStorage:d.storage,pictureKeeper:inline()});
 await Promise.all([second.prefetch(['Area/Room.env']),second.loadModules(['Area/Room.env'])]);
 assert.equal(asked(g,g.jxl),1);assert.equal(asked(g,g.plain),0);assert.equal(sha(second.payload().breeds.encoded),sha(data));
 assert.deepEqual(second.files[0],{name:'Area/Room.env',size:data.length,sha256:g.plain.sha256,jxl:g.jxl},'the bundle lists the form, and no plain file');
});

test('without a cache, a prefetch with hold keeps the form in memory until the file is loaded; without hold it is let go',async()=>{
 const {data,form}=await fixture();
 for(const hold of[true,false]){
  const f=bundleFixture(data,form),bundle=await openNativeApplicationBundle({...f.options,cacheStorage:null,pictureKeeper:inline()});
  await bundle.prefetch(['Area/Room.env'],{hold});assert.equal(asked(f,f.jxl),1);
  await bundle.loadModules(['Area/Room.env']);assert.equal(asked(f,f.jxl),hold?1:2,String(hold));
  assert.equal(sha(bundle.payload().breeds.encoded),sha(data));
 }
});

test('a row that names a form and a plain file, or an invalid form, is an invalid byte table',async()=>{
 const {data,form}=await fixture();
 for(const change of[f=>{f.manifest.bytes.files[0].file=f.plain.file;},f=>{f.manifest.bytes.files[0].jxl={...f.jxl,file:'x.bin'};},f=>{f.manifest.bytes.files[0].sha256='x';}]){
  const f=bundleFixture(data,form);change(f);
  await assert.rejects(loadNativeApplicationPayload({...f.options,pictureKeeper:{slots:1,unpack:async()=>{throw Error('not used');}}}),/Invalid native application byte table/);
  assert.deepEqual(f.requests,['/bundle/manifest.json']);
 }
});

function controlledForm(count=3){
 const data=Uint8Array.from({length:count},(_,i)=>i+1),places=Array.from(data,(value,offset)=>({offset,length:1,package:Uint8Array.of(value,...Array(11).fill(0))}));
 return{data,form:writeForm(data,places)};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function controlledKeeper(slots=1){
 const calls=[],waiters=[];
 return{slots,calls,waitForCall(index){return calls[index]?Promise.resolve(calls[index]):new Promise(resolve=>{waiters[index]=resolve;});},unpack(bytes,options){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});calls.push({value:bytes[0],signal:options?.signal,resolve:()=>resolve(Uint8Array.of(bytes[0])),reject});waiters[calls.length-1]?.(calls.at(-1));return promise;},async drain(){for(let i=0;i<10;i++){for(const call of calls)call.resolve();await turn();}}};
}

test('picture startup schedules only the available decoder slots for a many-picture file',async()=>{
 const {data,form}=controlledForm(48);
 for(const slots of [1,2]){
  let peak=0,started=0;
  const keeper={slots,async unpack(bytes,{signal}){
   started++;
   peak=Math.max(peak,getEventListeners(signal,'abort').length);
   await turn();
   return Uint8Array.of(bytes[0]);
  }};
  assert.deepEqual(await rebuildNativeApplicationJxl(form,data.length,keeper),data);
  assert.equal(started,48);
  assert.equal(peak,slots,'queued packages should occupy no cancellation listeners until a decoder slot is available');
 }
});

test('a small file gets the next free decoder while a many-picture file is rebuilding',async()=>{
 const large=controlledForm(8),small=controlledForm(1),keeper=controlledKeeper();
 const first=rebuildNativeApplicationJxl(large.form,large.data.length,keeper);
 await keeper.waitForCall(0);
 const second=rebuildNativeApplicationJxl(small.form,small.data.length,keeper);
 try{
  keeper.calls[0].resolve();
  const next=await keeper.waitForCall(1);
  assert.notEqual(next.signal,keeper.calls[0].signal,'the pending small file owns the second decode');
  next.resolve();
  assert.deepEqual(await second,small.data);
 }finally{
  await keeper.drain();
  await Promise.all([first,second]);
 }
 assert.deepEqual(await first,large.data);
});

test('picture-only files reserve their expanded buffer only when a decoded picture is ready',async()=>{
 const size=65536,data=new Uint8Array(size).fill(7),pkg=new Uint8Array(12).fill(7);
 const form=writeForm(data,[{offset:0,length:size,package:pkg}]);
 const decoding=Promise.withResolvers(),started=Promise.withResolvers(),cancel=new AbortController();
 const keeper={slots:1,unpack(){started.resolve();return decoding.promise;}};
 const Bytes=Uint8Array;let outputs=0;
 globalThis.Uint8Array=new Proxy(Bytes,{construct(type,args){
  if(args[0]===size)outputs++;
  return Reflect.construct(type,args);
 }});
 const first=rebuildNativeApplicationJxl(form,size,keeper);
 const waiting=rebuildNativeApplicationJxl(form,size,keeper,{signal:cancel.signal});
 const cancelled=assert.rejects(waiting,{name:'AbortError'});
 try{
  await started.promise;
  cancel.abort();await cancelled;
  assert.equal(outputs,0,'waiting and cancelled jobs have no expanded destination');
  decoding.resolve(data);
  const result=await first;
  assert.equal(outputs,1);assert.deepEqual(result,data);
  result[0]=1;assert.equal(data[0],7,'the returned file owns its bytes');
 }finally{
  cancel.abort();decoding.resolve(data);
  await Promise.allSettled([first,waiting,cancelled]);globalThis.Uint8Array=Bytes;
 }
});

test('single-use picture packages do not build individual placement lists',async t=>{
 const data=Uint8Array.of(3,8,8,5,9),a=new Uint8Array(12).fill(3),b=new Uint8Array(12).fill(8),
  c=new Uint8Array(12).fill(5),d=new Uint8Array(12).fill(9);
 const pictures=[a,b,b,c,d],form=writeForm(data,pictures.map((picture,offset)=>({offset,length:1,package:picture})));
 const original=Array.prototype.push,seen=new WeakSet(),placementLists=[];
 t.after(()=>{Array.prototype.push=original;});
 Array.prototype.push=function(...items){
  const value=items[0];
  if(items.length===1&&value&&typeof value==='object'&&Object.hasOwn(value,'offset')&&Object.hasOwn(value,'package')){
   if(seen.has(value)&&this.length===0)placementLists.push(value.package);
   seen.add(value);
  }
  return original.apply(this,items);
 };
 const decoded=[];
 const rebuilt=await rebuildNativeApplicationJxl(form,data.length,{slots:1,unpack:async bytes=>{
  decoded.push(bytes[0]);return Uint8Array.of(bytes[0]);
 }});
 assert.deepEqual(rebuilt,data);assert.deepEqual(decoded,[3,8,5,9]);
 assert.deepEqual(placementLists,[1],'only the package used twice needs more placement storage');
});

test('literal gaps are snapshotted before progress callbacks while shared pictures keep independent placements',async()=>{
 const data=Uint8Array.of(1,7,2,9,9,7,3),a=new Uint8Array(12).fill(7),b=new Uint8Array(12).fill(9);
 const form=writeForm(data,[{offset:1,length:1,package:a},{offset:3,length:2,package:b},{offset:5,length:1,package:a}]);
 const {rest,packages}=readNativeApplicationJxl(form,data.length);
 const reads=[];
 const result=await rebuildNativeApplicationJxl(form,data.length,{
  slots:1,unpack:async input=>{reads.push(input[0]);return input[0]===7?Uint8Array.of(7):Uint8Array.of(9,9);}
 },{onProgress:({done})=>{if(!done)form.fill(0,rest,packages[0].start);}});
 assert.deepEqual(result,data);assert.deepEqual(reads,[7,9]);
});

test('rebuild progress counts completed packages, not places or starts',async()=>{
 const {data,form}=controlledForm(),keeper=controlledKeeper(2),progress=[];
 const rebuilding=rebuildNativeApplicationJxl(form,data.length,keeper,{onProgress:p=>progress.push(p)});
 try{
  await turn();assert.deepEqual(progress,[{done:0,count:3}]);assert.equal(keeper.calls.length,2);
  keeper.calls[1].resolve();await turn();assert.deepEqual(progress,[{done:0,count:3},{done:1,count:3}]);
  keeper.calls[0].resolve();await turn();keeper.calls[2].resolve();assert.deepEqual(await rebuilding,data);
  assert.deepEqual(progress,[{done:0,count:3},{done:1,count:3},{done:2,count:3},{done:3,count:3}]);
 }finally{await keeper.drain();await rebuilding.catch(()=>{});}
});

test('aborting queued and active rebuilds promptly rejects, removes queued jobs and frees the shared limiter',async()=>{
 const {data,form}=controlledForm(),keeper=controlledKeeper(),first=new AbortController(),queued=new AbortController(),progress=[];
 const reason=new DOMException('cancel rebuild','AbortError'),a=rebuildNativeApplicationJxl(form,data.length,keeper,{signal:first.signal,onProgress:p=>progress.push(p)});
 let errorA,errorB;a.catch(e=>{errorA=e;});await turn();
 const b=rebuildNativeApplicationJxl(form,data.length,keeper,{signal:queued.signal});b.catch(e=>{errorB=e;});
 try{
  await turn();assert.equal(keeper.calls.length,1);queued.abort(reason);await turn();assert.equal(errorB,reason,'a queued rebuild settles without waiting for another decode');
  first.abort(reason);await turn();assert.equal(errorA,reason);assert.equal(keeper.calls[0].signal.aborted,true);
  const complete={slots:1,unpack:async bytes=>Uint8Array.of(bytes[0])};
  const c=rebuildNativeApplicationJxl(form,data.length,complete);let result;c.then(v=>{result=v;});await turn();assert.deepEqual(result,data,'later rebuild does not wait for an abandoned decoder');
  const before=progress.slice();keeper.calls[0].resolve();await turn();assert.deepEqual(progress,before,'late decoder completion cannot publish progress');
 }finally{first.abort(reason);queued.abort(reason);await keeper.drain();await Promise.allSettled([a,b]);}
});

test('a failed package aborts siblings before queued packages start and a later rebuild succeeds',async()=>{
 const {data,form}=controlledForm(),keeper=controlledKeeper(2),reason=Error('decoder failed'),progress=[];
 const rebuilding=rebuildNativeApplicationJxl(form,data.length,keeper,{onProgress:p=>progress.push(p)});let failed;rebuilding.catch(e=>{failed=e;});
 try{
  await turn();assert.equal(keeper.calls.length,2);keeper.calls[0].reject(reason);await turn();
  assert.equal(failed,reason);assert.equal(keeper.calls[1].signal?.aborted,true);assert.equal(keeper.calls.length,2,'queued third package never decodes');
  const next=rebuildNativeApplicationJxl(form,data.length,{slots:1,unpack:async bytes=>Uint8Array.of(bytes[0])});let result;next.then(v=>{result=v;});await turn();assert.deepEqual(result,data);
  assert.deepEqual(progress,[{done:0,count:3}]);
 }finally{await keeper.drain();await rebuilding.catch(()=>{});}
});


test('an already aborted rebuild neither decodes nor publishes progress',async()=>{
 const {data,form}=controlledForm(),controller=new AbortController(),reason=new DOMException('already cancelled','AbortError');controller.abort(reason);
 await assert.rejects(rebuildNativeApplicationJxl(form,data.length,{slots:1,unpack:()=>assert.fail('no decode')},{signal:controller.signal,onProgress:()=>assert.fail('no progress')}),e=>e===reason);
 assert.deepEqual(await rebuildNativeApplicationJxl(form,data.length,{slots:1,unpack:async bytes=>Uint8Array.of(bytes[0])}),data);
});

test('loader reconstruction progress keeps resource details; timeout/cancel fences late pictures and permits retry',{timeout:3000},async()=>{
 for(const mode of ['timeout','cancel']){
  const {data,form}=controlledForm(),f=bundleFixture(data,form),keeper=controlledKeeper(),controller=new AbortController(),events=[],own=[];
  // WebCrypto finishes on an I/O turn, not within a fixed number of setImmediate callbacks.
  f.options.cryptoImpl={subtle:{async digest(algorithm,bytes){if(new Uint8Array(bytes)[0]===0x50)await new Promise(resolve=>setTimeout(resolve,100));return webcrypto.subtle.digest(algorithm,bytes);}}};
  let timerId=0;const timers=new Map(),clock={setTimeout(callback,ms){const id=++timerId;timers.set(id,{callback,ms});return id;},clearTimeout:id=>timers.delete(id)};
  const bundle=await openNativeApplicationBundle({...f.options,clock,cacheStorage:null,pictureKeeper:keeper,signal:controller.signal,onProgress:e=>events.push(e)});
  const pending=bundle.loadModules(['Area/Room.env'],{onProgress:e=>own.push(e)}),failure=assert.rejects(pending,mode==='timeout'?/Area\/Room.env.*image preparation timed out/:/cancel image preparation/);
  await keeper.waitForCall(0);assert.equal(keeper.calls.length,1);
  const first=[...timers].find(([,t])=>t.ms===120000);assert.ok(first);
  keeper.calls[0].resolve();await keeper.waitForCall(1);assert.equal(keeper.calls.length,2);
  assert.equal(timers.has(first[0]),false,'a completed picture renews the idle deadline');
  assert.deepEqual(own.filter(e=>e.stage==='rebuild').map(e=>[e.resource,e.images,e.files.count]),[['Area/Room.env',{done:0,count:3},1],['Area/Room.env',{done:1,count:3},1]]);
  if(mode==='timeout')[...timers.values()].find(t=>t.ms===120000).callback();else controller.abort(Error('cancel image preparation'));
  await failure;assert.equal(keeper.calls[1].signal.aborted,true);assert.equal(bundle.present('Area/Room.env'),false);assert.equal(timers.size,0);
  const prior=[events.length,own.length];keeper.calls[1].resolve();await turn();assert.deepEqual([events.length,own.length],prior,'late decoder result reports nothing');assert.equal(keeper.calls.length,2,'third picture is cancelled before decoding');
  if(mode==='timeout'){
   keeper.unpack=async bytes=>Uint8Array.of(bytes[0]);await bundle.loadModules(['Area/Room.env']);
   assert.equal(bundle.present('Area/Room.env'),true);assert.deepEqual(bundle.payload().breeds.encoded,data);
   assert.equal(events.at(-1).completed,true);assert.equal(events.at(-1).files.done,events.at(-1).files.count);assert.equal(timers.size,0);
  }
 }
});
