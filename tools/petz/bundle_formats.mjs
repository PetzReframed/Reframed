// Sprite, sound and animation packages of the bundle's byte files for tools/petz/bundle_jxl.py (converted_places), made
// with the browser's own modules (web/shared/browser-sprite-package.js, browser-sound-flac.js,
// browser-animation-package.js): Python is too slow for the transforms, and one code packs and unpacks.
//
//   node tools/petz/bundle_formats.mjs JOB.json
//
// JOB.json is {"balls": [ball counts of the BHDs], "sounds": {SHA-256 of a sound's bytes: the asset tree's .flac file of
// it}, "tasks": [{"file": a byte file, "out": FILE, "ranges": [[offset,
// length], ...]}, ...]}. Each range is told by its bytes: RIFF/WAVE is packed as a sound (kind 2), a version 15 BDT
// (its size, then 15) as an animation (kind 3) with the first ball count that tiles it, anything else as a sprite
// (kind 1). A package is answered only when it unpacks to the range's bytes and is smaller after brotli (quality 5)
// than those bytes after brotli; everything else stays in the byte file as it is. A sound that "sounds" names is
// packed with the tree's stream (the reference encoder's) and the recipe of the range's own bytes; only when that pair
// does not rebuild the range is the project's encoder's stream used, as for a sound the tree does not hold as FLAC.
// The packages of a task are written
// one after the other to its "out" file; the answer, one JSON line on stdout, is {"results": [...]} in the tasks'
// order, each a list of [index of the range, kind, start in the out file, length].
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import zlib from 'node:zlib';
import {packBrowserSprite,unpackBrowserSprite} from '../../web/shared/browser-sprite-package.js';
import {browserSoundFlacPack,browserSoundFlacUnpack,unpackBrowserSound,writeBrowserSoundFlacPackage} from '../../web/shared/browser-sound-flac.js';
import {packBrowserAnimation,unpackBrowserAnimation} from '../../web/shared/browser-animation-package.js';

const job=JSON.parse(readFileSync(process.argv[2],'utf8')),results=[],seen=new Map();
const brotli=bytes=>zlib.brotliCompressSync(bytes,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:bytes.length}}).length;
const ascii=(bytes,at,text)=>bytes.length>=at+text.length&&[...text].every((c,i)=>bytes[at+i]===c.charCodeAt(0));
// The package of a sound's bytes with the asset tree's stream of it, or null when the tree holds none or its stream
// and the bytes' recipe do not rebuild them. made: browserSoundFlacPack's answer for the bytes.
function treeSound(bytes,key,made){
 const file=job.sounds?.[key];if(!file||!made)return null;
 try{const flac=new Uint8Array(readFileSync(file));return Buffer.compare(browserSoundFlacUnpack({recipe:made.recipe,flac}),bytes)?null:writeBrowserSoundFlacPackage({recipe:made.recipe,flac});}
 catch{return null;}
}
// [kind, package] of a range's bytes (key: their SHA-256), or null.
function convert(bytes,key){
 let kind,packed=null,unpack;
 if(ascii(bytes,0,'RIFF')&&ascii(bytes,8,'WAVE')){kind=2;unpack=unpackBrowserSound;const made=browserSoundFlacPack(bytes);packed=treeSound(bytes,key,made)??(made&&writeBrowserSoundFlacPackage(made));}
 else if(bytes.length>=6&&(bytes[0]|bytes[1]<<8|bytes[2]<<16|bytes[3]<<24)>>>0===bytes.length&&bytes[4]===15&&bytes[5]===0){
  kind=3;unpack=unpackBrowserAnimation;for(const balls of job.balls){packed=packBrowserAnimation(bytes,balls);if(packed)break;}
 }else{kind=1;unpack=unpackBrowserSprite;packed=packBrowserSprite(bytes);}
 if(!packed||Buffer.compare(unpack(packed),bytes)||brotli(packed)>=brotli(bytes))return null;
 return[kind,packed];
}
for(const task of job.tasks){
 const data=new Uint8Array(readFileSync(task.file)),rows=[],parts=[];let at=0;
 task.ranges.forEach(([offset,length],index)=>{
  const bytes=data.subarray(offset,offset+length),key=createHash('sha256').update(bytes).digest('hex');
  if(!seen.has(key))seen.set(key,convert(bytes,key));
  const made=seen.get(key);if(!made)return;
  rows.push([index,made[0],at,made[1].length]);parts.push(made[1]);at+=made[1].length;
 });
 writeFileSync(task.out,Buffer.concat(parts));results.push(rows);
}
process.stdout.write(JSON.stringify({results})+'\n');
