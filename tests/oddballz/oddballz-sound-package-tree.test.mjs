// Every sound of the Oddballz asset tree (resources/oddballz/**/*.wav) through the bundle writer's step for sounds
// (tools/petz/bundle_formats.mjs, as tools/oddballz/assets/bundle.py sound_packages starts it) and back through the
// unpacking the page does (web/oddballz/bundle.js: unpackBrowserSound without the package's own SHA-256 check, the
// rebuilt file compared here byte for byte). Totals are printed: files, how many travel as a package by the writer's
// rule, the bytes before and after (plain, and as served: the smaller of a file and its brotli form, quality 5 as the
// rule compares, or the quality ODDBALLZ_SOUND_BROTLI names, 11 being what the server's prepared files use), and the
// unpacking time in all and for the slowest sound. Without resources/oddballz (the asset-free CI checkout) it is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {unpackBrowserSound} from '../../web/shared/browser-sound-flac.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),tree=path.join(root,'resources/oddballz');
const quality=Number(process.env.ODDBALLZ_SOUND_BROTLI)||5;
const served=bytes=>Math.min(bytes.length,zlib.brotliCompressSync(bytes,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:quality,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:bytes.length}}).length);

test('every sound of the Oddballz tree rebuilds byte for byte from the package the bundle writer makes',{skip:!fs.existsSync(path.join(tree,'index.json'))&&'resources/oddballz is not in this checkout'},t=>{
 const names=fs.readdirSync(tree,{recursive:true}).map(String).filter(name=>name.toLowerCase().endsWith('.wav')).sort();
 assert.ok(names.length>0);
 const files=names.map(name=>new Uint8Array(fs.readFileSync(path.join(tree,name))));
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'oddballz-sound-tree-'));
 let rows,packed,seconds;
 try{
  const source=path.join(work,'sounds.bin'),out=source+'.packages',job=path.join(work,'job.json'),ranges=[];let at=0;
  for(const file of files){ranges.push([at,file.length]);at+=file.length;}
  fs.writeFileSync(source,Buffer.concat(files));
  fs.writeFileSync(job,JSON.stringify({balls:[],tasks:[{file:source,out,ranges}]}));
  const started=performance.now();
  const done=spawnSync(process.execPath,[path.join(root,'tools/petz/bundle_formats.mjs'),job],{encoding:'utf8',maxBuffer:64*1024*1024});
  seconds=(performance.now()-started)/1000;
  assert.equal(done.status,0,done.stderr);
  rows=JSON.parse(done.stdout).results[0];packed=new Uint8Array(fs.readFileSync(out));
 }finally{fs.rmSync(work,{recursive:true,force:true});}
 const made=new Map(rows.map(([index,kind,start,size])=>{assert.equal(kind,2,names[index]);return [index,packed.subarray(start,start+size)];}));
 let wav=0,travels=0,before=0,after=0,packedWav=0,packages=0,unpack=0,slowest=[0,''];
 files.forEach((file,index)=>{
  const item=made.get(index);
  wav+=file.length;before+=served(file);
  if(!item){travels+=file.length;after+=served(file);return;}
  const started=performance.now(),back=unpackBrowserSound(item,{verify:false}),took=performance.now()-started;
  assert.ok(back.length===file.length&&Buffer.compare(back,file)===0,names[index]+' does not rebuild from its package');
  unpack+=took;if(took>slowest[0])slowest=[took,names[index]+' ('+file.length+' bytes)'];
  packedWav+=file.length;packages+=item.length;travels+=item.length;after+=served(item);
 });
 t.diagnostic(`${files.length} sounds, ${wav} bytes; ${made.size} travel as a package (${packedWav} bytes of WAV as ${packages} bytes of packages), ${files.length-made.size} as their file`);
 t.diagnostic(`as items: ${wav} -> ${travels} bytes; as served with brotli ${quality} where smaller: ${before} -> ${after} bytes`);
 t.diagnostic(`the writer's step (pack, unpack and compare, brotli 5 twice): ${seconds.toFixed(1)} s; unpacking every package on this thread: ${(unpack/1000).toFixed(2)} s, slowest ${slowest[0].toFixed(1)} ms: ${slowest[1]}`);
 assert.ok(after<before,'the packages make what is served smaller');
});
