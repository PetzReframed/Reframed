import test from 'node:test';
import assert from 'node:assert/strict';
import {File} from 'node:buffer';
import {zipSync} from '../web/vendor/fflate.js';
import {decodeBackupArchive,encodeFileBackup,decodeFileBackup} from '../web/browser-file-backup.js';
globalThis.File??=File;
const enc=new TextEncoder(),pattern=/^(?:manifest\.json|music\/[A-Za-z.]+)$/;
const file=(members,level=0)=>new File([zipSync(members,{level})],'pack.petzmod');
const members=()=>({'manifest.json':enc.encode(' { "name": "owned" }\n'),'music/test.wav':new Uint8Array([1,2,3])});
const read=(f,opts={})=>decodeBackupArchive(f,'manifest.json',pattern,opts);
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
