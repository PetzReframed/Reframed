import test from 'node:test';
import assert from 'node:assert/strict';
import {File} from 'node:buffer';
import {createHash} from 'node:crypto';
import {createModArchiveReader} from '../../web/petz/browser-mod-service.js';
import {MOD_ARCHIVE_READ_MS} from '../../web/petz/browser-mod-archive-client.js';
import {readModArchiveMessage} from '../../web/petz/browser-mod-archive-worker.js';
import {buildPack,buildArchive,skinBmp,tone,ENGINE} from './mod-pack-fixture.mjs';
import {zipSync} from '../../web/vendor/fflate.js';
import {decodeBackupArchive,encodeFileBackup,decodeFileBackup} from '../../web/shared/browser-file-backup.js';
globalThis.File??=File;
const enc=new TextEncoder(),pattern=/^(?:manifest\.json|music\/[A-Za-z.]+)$/;
const file=(members,level=0)=>new File([zipSync(members,{level})],'pack.petzmod');
const members=()=>({'manifest.json':enc.encode(' { "name": "owned" }\n'),'music/test.wav':new Uint8Array([1,2,3])});
const read=(f,opts={})=>decodeBackupArchive(f,'manifest.json',pattern,opts);
function archiveClock(){
 let now=0;
 const timers=new Map();
 return {performance:{now:()=>now},setTimeout(fn,delay){timers.set(fn,now+delay);return fn;},
  clearTimeout(fn){timers.delete(fn);},get pending(){return timers.size;},
  advance(ms,fire=true){now+=ms;if(fire)for(const [fn,end] of timers)if(end<=now)fn();}};
}
test('archive verification deadline terminates a stalled worker, ignores late completion and admits a fresh retry',async()=>{
 const clock=archiveClock(),workers=[];
 class Worker{
  constructor(){workers.push(this);this.terminated=0;}
  postMessage(){this.reply=this.onmessage;}
  terminate(){this.terminated++;}
 }
 const reader=createModArchiveReader(Worker,clock),pack=file(members());
 const first=reader.read(pack,{});
 clock.advance(MOD_ARCHIVE_READ_MS-1);assert.equal(workers[0].terminated,0);
 clock.advance(1);await assert.rejects(first,{code:'archive-timeout'});
 assert.deepEqual([clock.pending,workers[0].terminated],[0,1]);
 const retry=reader.read(pack,{});
 workers[0].reply({data:{result:'stale'}});workers[1].reply({data:{result:'fresh'}});
 assert.equal(await retry,'fresh');assert.deepEqual([clock.pending,workers[1].terminated],[0,1]);
 reader.close();
});
test('archive verification deadline rejects late fallback results while keeping uncancellable reads serialized',async()=>{
 const bytes=await file(members()).arrayBuffer(),clock=archiveClock(),reader=createModArchiveReader(null,clock);
 let ready,resume,reads=0;
 const started=new Promise(resolve=>{ready=resolve;}),held=new Promise(resolve=>{resume=resolve;});
 class Slow extends File{async arrayBuffer(){reads++;ready();await held;return super.arrayBuffer();}}
 class Next extends File{async arrayBuffer(){reads++;return super.arrayBuffer();}}
 const first=reader.read(new Slow([bytes],'first'),{});await started;
 clock.advance(MOD_ARCHIVE_READ_MS);await assert.rejects(first,{code:'archive-timeout'});
 const next=reader.read(new Next([bytes],'next'),{});await Promise.resolve();assert.equal(reads,1);
 resume();assert.deepEqual((await next).manifestBytes,members()['manifest.json']);
 assert.deepEqual([reads,clock.pending],[2,0]);
 class Late extends File{async arrayBuffer(){clock.advance(MOD_ARCHIVE_READ_MS,false);return super.arrayBuffer();}}
 const late=reader.read(new Late([bytes],'late'),{}),queued=reader.read(new Next([bytes],'queued'),{});
 await assert.rejects(late,{code:'archive-timeout'});
 await assert.rejects(queued,{code:'archive-timeout'});
 assert.deepEqual([reads,clock.pending],[2,0]);reader.close();
});
test('installer worker validates the Case and Wave and transfers only compact verified members',async()=>{
 const source=await buildPack({id:'worker.owned',files:{'assets/skins/case.bmp':skinBmp(),
  'assets/music/chime.wav':tone(.05),'notices/LICENSE.txt':enc.encode('Authored notice.')}});
 const archive=await buildArchive(source),file=archive.file();
 const options={expectedSha256:archive.sha256,includeArchiveSha256:true,validation:{engineVersion:ENGINE,expectedManifestSha256:source.manifestSha256}};
 let message,buffers;
 await readModArchiveMessage({file,options},(data,transfer)=>{message=data;buffers=transfer;});
 assert.equal(message.error,undefined,JSON.stringify(message.error));
 const pack=message.result.pack,members=[pack.manifestBytes,...pack.files.map(([,bytes])=>bytes)];
 assert.deepEqual(buffers,members.map(bytes=>bytes.buffer));
 assert.equal(new Set(buffers).size,members.length);
 for(const bytes of members){assert.equal(bytes.byteOffset,0);assert.equal(bytes.buffer.byteLength,bytes.length);}
 assert.equal(buffers.reduce((n,buffer)=>n+buffer.byteLength,0),pack.storedBytes);
 assert.ok(pack.storedBytes<file.size);
 const received=structuredClone(message.result,{transfer:buffers});
 assert.ok(buffers.every(b=>b.byteLength===0));
 assert.deepEqual(Object.keys(received).sort(),['archiveSha256','pack']);
 assert.equal(received.archiveSha256,archive.sha256);assert.equal(received.pack.manifestSha256,source.manifestSha256);
 assert.deepEqual(new Map(received.pack.files),source.files);
 assert.deepEqual(received.pack.content.map(row=>row.type).sort(),['music','skins']);
 const fallback=createModArchiveReader(null);
 try{assert.deepEqual(await fallback.read(file,options),received);}finally{fallback.close();}
});
test('installer worker and local fallback reject the same catalog, manifest and member failures before transfer',async()=>{
 const pack=await buildPack(),archive=await buildArchive(pack),zeros='0'.repeat(64),fallback=createModArchiveReader(null);
 const damaged=new Map(pack.files),skin=[...damaged.keys()].find(k=>k.endsWith('.bmp')),bmp=damaged.get(skin).slice();
 bmp[bmp.length-10]^=8;damaged.set(skin,bmp);
 const badBytes=file({'manifest.json':pack.manifestBytes,...Object.fromEntries(damaged)});
 try{
  for(const [candidate,validation,expected] of [
   [archive.file(),{expectedManifestSha256:zeros,catalogRelease:{id:'wrong.id',version:pack.version,dependencies:[],conflicts:[]}},'catalog-mismatch'],
   [archive.file(),{expectedManifestSha256:zeros},'manifest-hash'],
   [badBytes,{},'file-hash'],
   [file({'manifest.json':enc.encode('{"key":1,"key":2}')}),{},'manifest-json'],
  ]){
   const options={validation:{engineVersion:ENGINE,...validation}};
   await readModArchiveMessage({file:candidate,options},(message,transfer)=>{
    assert.equal(transfer,undefined);assert.equal(message.error.code,expected);
   });
   await assert.rejects(fallback.read(candidate,options),{code:expected});
  }
 }finally{fallback.close();}
});
test('mod archive worker transfers the one shared STORE buffer and preserves exact package hashes and member slices',async()=>{
 const fields=members(),pack=file(fields),digest=createHash('sha256').update(new Uint8Array(await pack.arrayBuffer())).digest('hex');
 let terminated=0,transferred=0;
 class Worker{
  constructor(url,options){assert.equal(url.pathname.split('/').pop(),'browser-mod-archive-worker.js');assert.deepEqual(options,{type:'module'});}
  postMessage(request){
   assert.equal(request.file,pack);
   void readModArchiveMessage(request,(data,buffers=[])=>{
    transferred+=buffers.length;
    const received=structuredClone(data,{transfer:buffers});
    if(data.result)assert.equal(data.result.manifestBytes.buffer.byteLength,0);
    this.onmessage({data:received});
   });
  }
  terminate(){terminated++;}
 }
 const reader=createModArchiveReader(Worker);
 const decoded=await reader.read(pack,{includeArchiveSha256:true});
 assert.equal(decoded.archiveSha256,digest);
 assert.deepEqual(decoded.manifestBytes,fields['manifest.json']);
 assert.deepEqual(decoded.files.get('music/test.wav'),fields['music/test.wav']);
 assert.equal(decoded.files.get('music/test.wav').buffer,decoded.manifestBytes.buffer);
 assert.equal(transferred,1);
 await assert.rejects(reader.read(pack,{expectedSha256:'0'.repeat(64)}),{code:'archive-hash'});
 assert.equal(terminated,2);
 const fallback=createModArchiveReader(null);
 assert.deepEqual(await fallback.read(pack,{includeArchiveSha256:true}),decoded);
 reader.close();fallback.close();
});
test('mod archive worker terminates immediately on cancellation or service disposal and discards late replies',async()=>{
 let started=0,terminated=0,lateReply;
 class Worker{
  postMessage(){started++;lateReply=this.onmessage;}
  terminate(){terminated++;}
 }
 const reader=createModArchiveReader(Worker),pack=file(members()),controller=new AbortController();
 const first=reader.read(pack,{},controller.signal);
 controller.abort();lateReply({data:{result:{}}});
 await assert.rejects(first,{code:'cancelled'});
 const second=reader.read(pack,{});
 reader.close();lateReply({data:{result:{}}});
 await assert.rejects(second,{code:'cancelled'});
 await assert.rejects(reader.read(pack,{}),{code:'cancelled'});
 assert.deepEqual([started,terminated],[2,2]);
});
test('mod archive worker construction can fall back but a worker error fails the pending decode',async()=>{
 const pack=file(members());
 class Unavailable{constructor(){throw new DOMException('Worker disabled','SecurityError');}}
 const fallback=createModArchiveReader(Unavailable);
 assert.deepEqual((await fallback.read(pack,{})).manifestBytes,members()['manifest.json']);
 fallback.close();
 let terminated=0;
 class Broken{
  postMessage(){this.onerror();}
  terminate(){terminated++;}
 }
 const broken=createModArchiveReader(Broken);
 await assert.rejects(broken.read(pack,{}),{code:'archive',detail:'archive worker failed'});
 assert.equal(terminated,1);
 broken.close();
});
test('fallback archive reads stay bounded across cancellation and a replacement reader',async()=>{
 const bytes=await file(members()).arrayBuffer();
 let ready,release,reads=0;
 const started=new Promise(resolve=>{ready=resolve;});
 class SlowFile extends File{
  async arrayBuffer(){reads++;ready();await new Promise(resolve=>{release=resolve;});return super.arrayBuffer();}
 }
 class NextFile extends File{async arrayBuffer(){reads++;return super.arrayBuffer();}}
 const first=createModArchiveReader(null),replacement=createModArchiveReader(null);
 const old=first.read(new SlowFile([bytes],'old'),{});await started;
 first.close();await assert.rejects(old,{code:'cancelled'});
 const next=replacement.read(new NextFile([bytes],'new'),{});
 await Promise.resolve();assert.equal(reads,1);
 release();assert.deepEqual((await next).manifestBytes,members()['manifest.json']);assert.equal(reads,2);
 replacement.close();
});
test('existing backup roundtrip remains unchanged',async()=>{const id='a'.repeat(64),bytes=new Uint8Array([9,8]);const got=await decodeFileBackup(encodeFileBackup({v:1},[{id,bytes}]));assert.deepEqual(got.manifest,{v:1});assert.deepEqual(got.files.get(id),bytes);});
test('exact raw manifest and STORE member bytes retained',async()=>{const m=members(),got=await read(file(m),{methods:[0],files:1,nameBytes:64,includeManifestBytes:true,fileBytes:100});assert.deepEqual(got.manifestBytes,m['manifest.json']);assert.deepEqual(got.members.get('music/test.wav'),m['music/test.wav']);});
test('DEFLATE default supported and STORE policy rejects before manifest parsing',async()=>{assert.equal((await read(file(members(),6))).manifest.name,'owned');await assert.rejects(read(file({'manifest.json':enc.encode('INVALID')},6),{methods:[0]}),/unsupported ZIP entry/);});
test('all numeric limits tighten only; invalid policy rejects before File read',async()=>{for(const opts of [{archiveBytes:2**30},{memberBytes:2**30},{files:0},{nameBytes:NaN},{methods:[99]},{caseFoldPaths:'true'},{unknown:1}])await assert.rejects(read(null,opts),/decoder|policy/);});
test('declared central size is rejected before extraction/CRC/JSON',async()=>{const raw=new Uint8Array(await file({'manifest.json':enc.encode('INVALID')}).arrayBuffer()),v=new DataView(raw.buffer),cd=v.getUint32(raw.length-6,true);v.setUint32(cd+24,1024,true);v.setUint32(cd+20,1024,true);await assert.rejects(read(new File([raw],'x'),{manifestBytes:16}),/entry size limit/);});
test('manifest participates in optional expanded limit before extraction',async()=>{await assert.rejects(read(file({'manifest.json':enc.encode('INVALID')}),{includeManifestBytes:true,fileBytes:3}),/expanded size limit/);});
test('entry count/name/member/archive bounds reject',async()=>{const f=file(members());await assert.rejects(read(f,{nameBytes:5}),/name size/);await assert.rejects(read(f,{memberBytes:2}),/entry size/);await assert.rejects(read(f,{archiveBytes:22}),/archive size/);await assert.rejects(read(file({...members(),'music/extra.wav':new Uint8Array()}),{files:1}),/count/);});
test('case-fold duplicates and manifest aliases reject only with explicit policy',async()=>{const m={...members(),'music/TEST.wav':new Uint8Array([4])};assert.equal((await read(file(m))).members.size,2);await assert.rejects(read(file(m),{caseFoldPaths:true}),/case-fold/);await assert.rejects(decodeBackupArchive(file({'Manifest.json':enc.encode('{}')}),'manifest.json',/.*/,{caseFoldPaths:true}),/case-fold/);});
test('existing traversal, corruption, prefix, local-name and encryption guards remain',async()=>{await assert.rejects(read(file({...members(),'../bad':new Uint8Array()})),/unsafe/);const good=new Uint8Array(await file(members()).arrayBuffer());for(const change of [b=>{b[6]|=1;},b=>{b[30]^=1;},b=>{b[14]^=1;}]){const b=good.slice();change(b);await assert.rejects(read(new File([b],'x')));}const b=new Uint8Array(good.length+1);b.set(good,1);await assert.rejects(read(new File([b],'x')));});
test('policy is captured before asynchronous File read',async()=>{
 async function delayed(f,opts,mutate,reason){let release;class SlowFile extends File{async arrayBuffer(){await new Promise(r=>release=r);return super.arrayBuffer();}}const slow=new SlowFile([await f.arrayBuffer()],'slow');const pending=read(slow,opts);assert.equal(typeof release,'function');mutate();release();await assert.rejects(pending,reason);}
 let opts={methods:[0]};await delayed(file(members(),6),opts,()=>opts.methods.push(8),/unsupported/);
 opts={caseFoldPaths:true};await delayed(file({...members(),'music/TEST.wav':new Uint8Array()}),opts,()=>opts.caseFoldPaths=false,/case-fold/);
 opts={includeManifestBytes:true,fileBytes:3};await delayed(file({'manifest.json':enc.encode('INVALID')}),opts,()=>opts.includeManifestBytes=false,/expanded/);
 opts={nameBytes:5};await delayed(file(members()),opts,()=>delete opts.nameBytes,/name size/);
 for(const bad of [null,[],{methods:null}])await assert.rejects(read(null,bad),/decoder/);
});
