// Convert the Zott ant form and its two authored gaits into the small Petz resource.
// Run with: node tools/petz/convert_backyard_ant_model.mjs
// Original formats are read only here. The browser consumes the converted packet.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzHeader,readOddballzBallzFrames,createOddballzBallz} from '../../web/oddballz/ballz.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {readOddballzScripts,oddballzScriptAt,decodeOddballzScript} from '../../web/oddballz/script.js';
import {readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
import {loadBrowserPictureJxl,browserPictureJxlUnpack} from '../../web/shared/browser-picture-jxl.js';

const root=new URL('../../',import.meta.url),sources=[];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function read(path){const bytes=readFileSync(new URL(path,root));sources.push({path,sha256:hash(bytes)});return new Uint8Array(bytes);}
const json=path=>JSON.parse(new TextDecoder().decode(read(path)));
const base='resources/oddballz/common/base/';
const master=read(base+'lnz/MASTER.lnz'),ant=read('resources/oddballz/eggs/ZOTT/odd/lnz/ANT.lnz');
const model=readOddballzLnzModel(ant,readOddballzLnzModel(master));
if(model.breedName!=='RedAnt'||model.locomoteTypes.join(',')!=='28,84')throw Error('The Zott ant form has changed.');
const header=readOddballzBallzHeader(read(base+'animations/ODD.bhd')),ballz=createOddballzBallz(header,model);
const library=readOddballzScripts(read('resources/oddballz/common/retail/scripts/ODD.json'));
// The shared locomotion table maps the ANT sliders 28 and 84 to actions 3 and 5.
function gait(action){
 const words=decodeOddballzScript(library,oddballzScriptAt(library,action,0));
 const sequences=words.filter(row=>row.name==='sequence2');
 if(sequences.length!==1||words.some(row=>row.frame!==undefined))throw Error('The ant gait is no longer one authored frame sequence.');
 const [first,last]=sequences[0].operands;
 if(!Number.isInteger(first)||!Number.isInteger(last)||last<first)throw Error('Invalid ant gait sequence.');
 return Array.from({length:last-first+1},(_,i)=>first+i);
}
const walkNumbers=gait(3),carryNumbers=gait(5),numbers=[...walkNumbers,...carryNumbers],clips=new Map();
for(const number of numbers){
 const animation=header.animations.findIndex(row=>number>=row.first&&number<row.first+row.count);
 if(animation<0)throw Error('Ant gait refers to an absent animation.');
 if(!clips.has(animation)){
  const frames=readOddballzBallzFrames(read(base+`animations/ODD${animation}.bdt`),header,animation);
  shapeOddballzFrames(frames,ballz,model);clips.set(animation,frames);
 }
}
const frames=numbers.map(number=>{
 const animation=header.animations.findIndex(row=>number>=row.first&&number<row.first+row.count);
 return {number,...clips.get(animation)[number-header.animations[animation].first]};
});
const palette=readOddballzPalette(read(base+'text/PAL.out')),colours=oddballzColourLookup(palette);
const metadata=json(base+'module.json'),tree=json('resources/oddballz/index.json');
const record=metadata.entries.find(row=>row.type==='BMP'&&row.name==='ANT4')?.picture;
if(!record||!tree.pictures.palettes[record.palette])throw Error('The canonical ANT4 material has no conversion recipe.');
const {palette:paletteKey,...recipe}=record;
recipe.format='petz-picture-jxl-v1';recipe.head+=tree.pictures.palettes[paletteKey];
await loadBrowserPictureJxl();
const bitmap=browserPictureJxlUnpack({recipe,jxl:read(base+'bitmaps/ANT4.jxl')},{trusted:true});
if(hash(bitmap)!==record.sha256)throw Error('The ant texture does not match its canonical bitmap.');
const texture=readOddballzTexture(bitmap,palette,colours);
const packet={format:'reframed-backyard-ant-model',version:1,source:'ZOTT/ANT',sources,
 model,header:{balls:header.balls,sizes:ballz.sizes.subarray(0,header.balls)},frames,
 walk:walkNumbers.map((_,i)=>i),carry:carryNumbers.map((_,i)=>walkNumbers.length+i),
 palette,index:Uint8Array.from({length:256},(_,i)=>colours.index(i)),textures:[texture]};
const target=new URL('resources/shared/backyard-ants/model.json',root);
mkdirSync(new URL('.',target),{recursive:true});
const encoded=JSON.stringify(packet,(_key,value)=>ArrayBuffer.isView(value)?Array.from(value):value)+'\n';
writeFileSync(target,encoded);
process.stdout.write(JSON.stringify({file:fileURLToPath(target),bytes:Buffer.byteLength(encoded),frames:frames.length,walk:walkNumbers,carry:carryNumbers})+'\n');
