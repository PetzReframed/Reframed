import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {packBrowserSprite,unpackBrowserSprite} from '../../web/shared/browser-sprite-package.js';
import {packBrowserSound,unpackBrowserSound} from '../../web/shared/browser-sound-flac.js';
import {packBrowserAnimation,unpackBrowserAnimation} from '../../web/shared/browser-animation-package.js';
// Every sprite (.spr), sound (.wav) and body animation (.bdt) of the asset trees through its package and back: what
// packs must rebuild byte for byte (with the packages' own SHA-256 check, and again without it for the time alone);
// what does not pack stays as its bytes and is counted (sprites without 24-bit pixels, ADPCM sounds, the version 11
// animations of Oddballz, an animation the frame walk does not tile). An animation's ball count is its folder's BHD
// files' (offset 6); each of them is tried. Totals a kind and tree are printed: files, bytes, the packages' bytes
// (before HTTP compression, which is where a sprite or animation package gains) and seconds. Without resources/ (the
// asset-free CI checkout) it is skipped.
const ROOT=fileURLToPath(new URL('../..',import.meta.url)),TREES=['petz','oddballz'].map(name=>path.join(ROOT,'resources',name)).filter(tree=>existsSync(tree));
const same=(a,b)=>a.length===b.length&&Buffer.from(a.buffer,a.byteOffset,a.length).equals(b);
function balls(folder,cache){
 let counts=cache.get(folder);
 if(!counts){
  counts=new Set();
  for(const name of readdirSync(folder))if(name.toLowerCase().endsWith('.bhd')){const bhd=readFileSync(path.join(folder,name));if(bhd.length>=8)counts.add(bhd.readUInt16LE(6));}
  cache.set(folder,counts);
 }
 return counts;
}
const KINDS={
 '.spr':{name:'sprites',pack:packBrowserSprite,unpack:unpackBrowserSprite},
 '.wav':{name:'sounds',pack:packBrowserSound,unpack:unpackBrowserSound},
 '.bdt':{name:'animations',unpack:unpackBrowserAnimation,pack(bytes,file,cache){for(const count of balls(path.dirname(file),cache)){const packed=packBrowserAnimation(bytes,count);if(packed)return packed;}return null;}},
};
test('every sprite, PCM sound and body animation of the asset trees rebuilds from its package',{skip:!TREES.length&&'resources/ is not in this checkout'},t=>{
 let packedFiles=0;
 for(const tree of TREES){
  const totals={},cache=new Map();
  for(const entry of readdirSync(tree,{recursive:true}).sort()){
   const kind=KINDS[path.extname(entry).toLowerCase()];if(!kind||entry.includes('.preview.'))continue;
   const file=path.join(tree,entry),bytes=new Uint8Array(readFileSync(file)),sum=totals[kind.name]??={files:0,bytes:0,packed:0,packedFrom:0,packedTo:0,kept:0,keptBytes:0,packSeconds:0,unpackSeconds:0,unpackUncheckedSeconds:0};
   sum.files++;sum.bytes+=bytes.length;
   let at=performance.now();const packed=kind.pack(bytes,file,cache);sum.packSeconds+=performance.now()-at;
   if(!packed){sum.kept++;sum.keptBytes+=bytes.length;continue;}
   at=performance.now();const back=kind.unpack(packed);sum.unpackSeconds+=performance.now()-at;
   assert.ok(same(back,bytes),entry);
   at=performance.now();const fast=kind.unpack(packed,{verify:false});sum.unpackUncheckedSeconds+=performance.now()-at;
   assert.ok(same(fast,bytes),entry);
   sum.packed++;sum.packedFrom+=bytes.length;sum.packedTo+=packed.length;packedFiles++;
  }
  for(const sum of Object.values(totals))for(const key of['packSeconds','unpackSeconds','unpackUncheckedSeconds'])sum[key]=Math.round(sum[key])/1000;
  t.diagnostic(`${path.basename(tree)} ${JSON.stringify(totals)}`);
 }
 assert.ok(packedFiles>0);
});
