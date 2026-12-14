import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {zipSync} from '../../web/vendor/fflate.js';
import {unpackArchive} from '../../web/shared/browser-file-archive-worker.js';
import {importPath,importGroups,prepareFileImport} from '../../web/shared/browser-file-import.js';

const unpack=async(bytes,limits={files:8,bytes:512})=>unpackArchive(bytes,256,limits,
 await readFile(new URL('../../web/vendor/libarchive.wasm',import.meta.url)));
const content=new TextEncoder().encode('recording');

test('the archive decoder retains each folder and exact bytes of a compressed member',async()=>{
 const files=await unpack(zipSync({'Outer/Inner/clip.wav':content,'Outer/other.wav':content}));
 assert.deepEqual(files,[{parts:['Outer','Inner','clip.wav'],data:content},{parts:['Outer','other.wav'],data:content}]);
});

test('an unsafe path, duplicate, unreadable archive or exceeded limit returns no partial list',async()=>{
 const first={'a.wav':content};
 for(const path of ['../file','a/../../file','/absolute','drive:/file','A.wav']){
  await assert.rejects(unpack(zipSync({...first,[path]:content})),/path/);
 }
 await assert.rejects(unpack(new Uint8Array(64)),/archive/);
 const broken=new Uint8Array(64);broken.set([0x50,0x4b,3,4]);
 await assert.rejects(unpack(broken),/archive/);
 await assert.rejects(unpack(zipSync({...first,'b.wav':new Uint8Array(257)})),/limit/);
 const pair=zipSync({...first,'b.wav':content});
 await assert.rejects(unpack(pair,{files:1,bytes:512}),/limit/);
 await assert.rejects(unpack(pair,{files:2,bytes:17}),/limit/);
});

test('paths accept relative TAR and Windows names and enforce the folder depth',()=>{
 assert.deepEqual(importPath('./one\\two\\three.wav'),['one','two','three.wav']);
 for(const name of ['..\\song.wav','/root','a//b','a/./b','a/'.repeat(17)+'x','x'.repeat(81)+'/file'])assert.throws(()=>importPath(name),/path/);
});

test('a sound set keeps its parent and uses the archive name for root recordings',()=>{
 const wav=new File([content],'clip.wav');
 const rows=[{file:wav,archive:'Meows',path:[]},{file:wav,path:['Collection','Barks']}];
 const list={file:new File([content],'barksnd.txt'),path:['Collection','Barks']};
 rows.push(list);
 const groups=[...importGroups(rows,true)];
 assert.deepEqual(groups[1].files,[wav,list.file]);
 assert.deepEqual(groups.map(({path,set})=>[path,set]),[[[],'Meows'],[['Collection'],'Barks']]);
 assert.ok([...importGroups(rows,false)].every(group=>!group.set));
});

test('a full folder is checked before any content file is read',async()=>{
 const item=size=>({name:'clip.wav',webkitRelativePath:'Set/clip.wav',size,arrayBuffer:()=>assert.fail('early read')});
 await assert.rejects(prepareFileImport([item(2),item(257)],256,()=>true),/limit/);
});
