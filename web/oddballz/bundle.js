// The Oddballz bundle (port addition; tools/oddballz_assets/bundle.py writes it, the server sends it only with the game
// chooser on): manifest.json names every item and its content-addressed file, <SHA-256>.bin. Each file is checked
// against its size and SHA-256 when it arrives. A picture (a filmstrip's sheet, a playpen background) arrives as a
// JPEG XL package and is rebuilt in memory, exactly, by the project's picture keeper (browser-picture-keep.js); a
// filmstrip's FLM frames are then cut out of its sheet and checked against the size and SHA-256 the asset tree records
// for them. Nothing rebuilt is stored.
import {browserPictureKeeper} from '../browser-picture-keep.js';
import {readOddballzPalette,oddballzColourLookup,readOddballzFrameTable,oddballzSheetFrames,readOddballzFilmstrip,readOddballzBitmapFrame} from './art.js';
import {readOddballzLnzModel} from './lnz.js';
import {readOddballzBallzHeader} from './ballz.js';
import {readOddballzTexture} from './texture.js';
import {createOddballzSpanTables,createOddballzRandom,ODDBALLZ_FUZZ_SEED} from './raster.js';
export const ODDBALLZ_BUNDLE_FORMAT='oddballz-bundle-v1',ODDBALLZ_BUNDLE_ROUTE='/api/oddballz/bundle/';
const HASH=/^[a-f0-9]{64}$/,MOST=16*1024*1024;
const sum=async bytes=>[...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
const sized=value=>value!==null&&typeof value==='object'&&Number.isInteger(value.size)&&value.size>0&&value.size<=MOST&&typeof value.sha256==='string'&&HASH.test(value.sha256);
export function checkOddballzManifest(manifest){
 const fail=()=>{throw Error('The Oddballz bundle manifest is not valid.');};
 if(manifest?.format!==ODDBALLZ_BUNDLE_FORMAT||manifest.files===null||typeof manifest.files!=='object'||Array.isArray(manifest.files)||!Array.isArray(manifest.eggs)||!Array.isArray(manifest.playpens))fail();
 for(const [name,row] of Object.entries(manifest.files)){
  if(!/^[A-Za-z0-9_]+(?:[/.][A-Za-z0-9_]+)*$/.test(name)||!sized(row)||row.file!==row.sha256+'.bin')fail();
  if(row.picture!==undefined&&!sized(row.picture)||row.frames!==undefined&&!(sized(row.frames)&&row.picture)||row.resource!==undefined&&!(sized(row.resource)&&row.resource.size<=row.size))fail();
  if(row.parts!==undefined&&!(Array.isArray(row.parts)&&row.parts.length>0&&row.parts.length<=1200&&row.parts.every(sized)&&row.parts.reduce((total,part)=>total+part.size,0)===row.size))fail();
 }
 for(const egg of manifest.eggs)if(typeof egg?.code!=='string'||!/^[A-Z0-9]{1,8}$/.test(egg.code)||typeof egg.name!=='string'||!Number.isInteger(egg.tray)||!Number.isInteger(egg.slot)||egg.tray<1||egg.slot<1||egg.slot>12)fail();
 if(manifest.playpens.some(name=>typeof name!=='string'||!/^[A-Z0-9_]{1,8}$/.test(name)))fail();
 const c=manifest.creature,stems=list=>Array.isArray(list)&&list.every(stem=>typeof stem==='string'&&/^[A-Z0-9_]{1,8}$/.test(stem));
 if(c!==undefined&&(c===null||typeof c!=='object'||typeof c.code!=='string'||!/^[A-Z0-9]{1,8}$/.test(c.code)||typeof c.name!=='string'||!Number.isInteger(c.animation)||c.animation<0||!Number.isInteger(c.frame)||c.frame<0
  ||!stems(c.textures)))fail();
 if(manifest.hatchable!==undefined&&!(Array.isArray(manifest.hatchable)&&manifest.hatchable.every(h=>typeof h?.code==='string'&&/^[A-Z0-9]{1,8}$/.test(h.code)&&typeof h.name==='string'&&stems(h.textures))))fail();
 if(manifest.cursors!==undefined&&!(Array.isArray(manifest.cursors)&&manifest.cursors.every(id=>Number.isInteger(id)&&id>=1000&&id<2000)))fail();
 return manifest;
}
// file(name): an item's bytes, a picture rebuilt. filmstrip(name): a filmstrip of art.js. A server without the bundle
// answers the manifest 404: the error then has missing: true.
export async function openOddballzBundle({fetch=globalThis.fetch,unpack=packed=>browserPictureKeeper().unpack(packed)}={}){
 const response=await fetch(ODDBALLZ_BUNDLE_ROUTE+'manifest.json',{cache:'no-store'});
 if(response.status===404)throw Object.assign(Error('This server has no Oddballz bundle.'),{missing:true});
 if(!response.ok)throw Error('Cannot load the Oddballz bundle.');
 const manifest=checkOddballzManifest(await response.json());
 const row=name=>manifest.files[name]??(()=>{throw Error(`The Oddballz bundle has no ${name}.`);})();
 const checked=async(bytes,record,what)=>{if(!(bytes instanceof Uint8Array)||bytes.length!==record.size||await sum(bytes)!==record.sha256)throw Error(`The Oddballz bundle's ${what} is not the file its manifest names.`);return bytes;};
 async function file(name){
  const item=row(name),answer=await fetch(ODDBALLZ_BUNDLE_ROUTE+item.file);if(!answer.ok)throw Error(`Cannot load ${name} of the Oddballz bundle.`);
  const raw=await checked(new Uint8Array(await answer.arrayBuffer()),item,name);
  return item.picture?checked(await unpack(raw),item.picture,name+' (rebuilt)'):raw;
 }
 async function filmstrip(name){
  const [flh,sheet]=await Promise.all([file(name+'.flh'),file(name+'.flm')]);
  return readOddballzFilmstrip(flh,await checked(oddballzSheetFrames(readOddballzFrameTable(flh),sheet),row(name+'.flm').frames,name+' (frames)'));
 }
 return{manifest,file,filmstrip};
}
// What the playpen of a first start is drawn from (playpen.js drawOddballzPlaypen): the palette and its look-up, the
// shelf, the eggs with their filmstrips, and the background's tile: frame 0 of PLAY (the background named "Logo", the
// program's default), or with background the playpen bitmap of that name, read as the program reads it.
export async function loadOddballzPlaypen(bundle,{background=null}={}){
 const rgb=readOddballzPalette(await bundle.file('palette')),colours=oddballzColourLookup(rgb),bitmap=bundle.manifest.playpens.includes(background);
 const funnel=bundle.manifest.files?.['filmstrips/FUNL.flh']?bundle.filmstrip('filmstrips/FUNL'):null;
 const [tile,shelf,funnelStrip,...strips]=await Promise.all([
  bitmap?bundle.file(`playpens/${background}.bmp`).then(bmp=>readOddballzBitmapFrame(bmp,rgb,colours)):bundle.filmstrip('filmstrips/PLAY').then(play=>play.frames[0]),
  bundle.filmstrip('filmstrips/SHLF'),funnel,...bundle.manifest.eggs.map(egg=>bundle.filmstrip('eggs/'+egg.code))]);
 return{rgb,colours,tile,shelf,funnel:funnelStrip,background:bitmap?background:'Logo',eggs:bundle.manifest.eggs.map((egg,i)=>({...egg,filmstrip:strips[i]}))};
}
// What hatching needs (milestone 6, world.js): every creature the manifest lists as one that can hatch (its LNZ over
// the default one, its egg's script library, the textures it names), the animations' header and the whole set (as
// loadOddballzCreature checks them), the frame a creature stands at before its first script, and the drawing surface's
// span tables, after which the C library's random numbers go on to the playpen (randomState).
export async function loadOddballzHatching(bundle,{rgb,colours}){
 const m=bundle.manifest,c=m.creature;if(!c||!m.hatchable)return null;
 const padded=async name=>{
  const bytes=await bundle.file(name),record=m.files[name].resource;
  if(await sum(bytes.subarray(0,record.size))!==record.sha256||bytes.subarray(record.size).some(Boolean))throw Error(`The Oddballz bundle's ${name} is not the resource its manifest names.`);
  return bytes;
 };
 const stemsAll=[...new Set(m.hatchable.flatMap(h=>h.textures))];
 const [master,header,set,...rest]=await Promise.all([padded('creature/master'),padded('creature/header'),bundle.file('creature/animations'),...m.hatchable.flatMap(h=>[padded(`creatures/${h.code}/lnz`),padded(`creatures/${h.code}/scripts`)]),...stemsAll.map(stem=>bundle.file(`textures/${stem}.bmp`))]);
 const parts=[];let at=0;
 for(const part of m.files['creature/animations'].parts){const bytes=set.subarray(at,at+part.size);if(await sum(bytes)!==part.sha256)throw Error(`The Oddballz bundle's animation ${parts.length} is not the resource its manifest names.`);parts.push(bytes);at+=part.size;}
 const bhd=readOddballzBallzHeader(header);if(parts.length!==bhd.animations.length)throw Error('The Oddballz bundle\'s animations are not its header\'s.');
 const range=bhd.animations[c.animation];if(!range||c.frame>=range.count)throw Error(`Animation ${c.animation} has no frame ${c.frame}.`);
 const pictures=new Map(stemsAll.map((stem,i)=>[stem,readOddballzTexture(rest[2*m.hatchable.length+i],rgb,colours)]));
 const stemOf=name=>name.split('\\').pop().replace(/\.[^.]*$/,'').toUpperCase();
 const creatures=new Map(m.hatchable.map((h,i)=>{
  const model=readOddballzLnzModel(rest[2*i],readOddballzLnzModel(master));
  return[h.code,{code:h.code,name:h.name,model,scripts:rest[2*i+1],textures:n=>{const entry=model.textureList[n];if(!entry?.name)return null;return pictures.get(stemOf(entry.name))??(()=>{throw Error(`The Oddballz bundle has no texture ${entry.name}.`);})();}}];
 }));
 const random=createOddballzRandom(ODDBALLZ_FUZZ_SEED),tables=createOddballzSpanTables(random);
 return{creatures,header:bhd,animations:n=>parts[n]??(()=>{throw Error(`The Oddballz bundle has no animation ${n}.`);})(),standFrame:range.first+c.frame,drawing:{tables,index:colours.index},randomState:random.state};
}
// The program's cursors (resources 1000 + n, .cur files) by number, each checked against its record.
export async function loadOddballzCursors(bundle){
 const m=bundle.manifest;if(!m.cursors||!m.files.cursors)return new Map();
 const all=await bundle.file('cursors'),out=new Map();let at=0;
 for(const [i,part] of m.files.cursors.parts.entries()){const bytes=all.subarray(at,at+part.size);if(await sum(bytes)!==part.sha256)throw Error(`The Oddballz bundle's cursor ${m.cursors[i]} is not the one its manifest names.`);out.set(m.cursors[i],bytes);at+=part.size;}
 return out;
}
// The playpen's creature (milestones 4 and 5), when the manifest names one: its LNZ read over the default one (both at
// their padded length, their true bytes checked against the tree's record and the rest zeros), the animations' header,
// its script library, every animation of the header's set (each part checked against the tree's record), the texture
// pictures its [Texture List] names (by the file's name: \art\textures\hair10.bmp is textures/HAIR10.bmp), the span
// tables of the drawing surface (raster.js: the port's fuzz seed; the C library's random numbers then go on to the
// creature, randomState). frame: where it stands before its first script, a frame number of the whole set. Answers what
// playpen.js makes the creature from (creature.js), or null.
export async function loadOddballzCreature(bundle,{rgb,colours}){
 const c=bundle.manifest.creature;if(!c)return null;
 const padded=async name=>{
  const bytes=await bundle.file(name),record=bundle.manifest.files[name].resource;
  if(await sum(bytes.subarray(0,record.size))!==record.sha256||bytes.subarray(record.size).some(Boolean))throw Error(`The Oddballz bundle's ${name} is not the resource its manifest names.`);
  return bytes;
 };
 const [lnz,master,header,scripts,set,...pictures]=await Promise.all([padded('creature/lnz'),padded('creature/master'),padded('creature/header'),padded('creature/scripts'),bundle.file('creature/animations'),...c.textures.map(stem=>bundle.file(`textures/${stem}.bmp`))]);
 const parts=[];let at=0;
 for(const part of bundle.manifest.files['creature/animations'].parts){const bytes=set.subarray(at,at+part.size);if(await sum(bytes)!==part.sha256)throw Error(`The Oddballz bundle's animation ${parts.length} is not the resource its manifest names.`);parts.push(bytes);at+=part.size;}
 const model=readOddballzLnzModel(lnz,readOddballzLnzModel(master)),bhd=readOddballzBallzHeader(header);
 if(parts.length!==bhd.animations.length)throw Error('The Oddballz bundle\'s animations are not its header\'s.');
 const range=bhd.animations[c.animation];if(!range||c.frame>=range.count)throw Error(`Animation ${c.animation} has no frame ${c.frame}.`);
 const textures=new Map(c.textures.map((stem,i)=>[stem,readOddballzTexture(pictures[i],rgb,colours)]));
 const stemOf=name=>name.split('\\').pop().replace(/\.[^.]*$/,'').toUpperCase();
 const random=createOddballzRandom(ODDBALLZ_FUZZ_SEED),tables=createOddballzSpanTables(random);
 return{code:c.code,name:c.name,model,header:bhd,scripts,animations:n=>parts[n]??(()=>{throw Error(`The Oddballz bundle has no animation ${n}.`);})(),frame:range.first+c.frame,randomState:random.state,
  scene:{tables,index:colours.index,textures:n=>{const entry=model.textureList[n];if(!entry?.name)return null;return textures.get(stemOf(entry.name))??(()=>{throw Error(`The Oddballz bundle has no texture ${entry.name}.`);})();}}};
}
