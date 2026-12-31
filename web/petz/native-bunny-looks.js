import {nativeDefinitionColor} from './color-state.js';
import {createNativeLnzAddBallSections} from './native-lnz-add-ball-sections.js';
import {createNativeLnzLinesPaint} from './native-lnz-lines-paint.js';
import {createNativeLnzInputStream} from './native-lnz-texture-row.js';
import {createNativeLnzTextOutput} from './native-lnz-text-output.js';
// Bunny's three unused profiles as extra looks (port addition;
// only with the pigs and bunnies switch, native-pigs-bunnies.js).
// Pink remains loadable for saved compatibility but is excluded from new adoption.
// Bunny.cat ships BUNNYALBINO, BUNNYBROWN and BUNNYPINK unreferenced, without a
// [Sounds] or [Little one] row, and their textures sit in Petz 5 Rez.dll. At load
// BN.lnz is merged with them: BN stays the structure (sounds, baby LnZ, scales,
// species) and each section below holds every look under one "#4.A" choice, the
// LnZ parser's lettered variation (as PG.lnz's "#10.B"). The choice follows the
// pet's stored LnZ seed, so a look survives saving. native-lnz-sections.js supplies
// the merged text to a BN.lnz read, but a saved pet's own LnZ text comes first, so
// bunnies made before keep their fur. The module bytes stay untouched.
// A new bunny is one of these looks (white, albino, brown) or has a coat (native-bunny-coats.js):
// a seed that is a coat code gets BN.lnz as that coat instead of the merged text.
import {decodeNativeBase64} from './native-base64.js';
import {NativeRandom} from './goal-selection.js';
import {isNativeBreedChildDigest} from './native-breed-startup-values.js';
import {isNativeBunnyCoatSeed,nativeBunnyAdoptionChoice,nativeBunnyCoatText} from './native-bunny-coats.js';

const LOOK_SECTIONS = ['[256 Eyelid Color]', '[Texture List]', '[Ballz Info]', '[Paint Ballz]', '[Add Ball]'];
const LOOKS = ['BN', 'BUNNYALBINO', 'BUNNYBROWN', 'BUNNYPINK'];
const lines = bytes => String.fromCharCode(...bytes).split('\n').map(line => line.replace(/\r$/, ''));
const header = line => line.trimStart().startsWith('[');
// The rows the parser keeps for a section: a blank line closes it, ; and // lines are comments.
function sectionSpan(rows, name) {
  const start = rows.findIndex(line => line.trimStart().startsWith(name));
  if (start < 0) throw new Error(`Native Bunny looks require ${name}.`);
  let end = start + 1;
  while (end < rows.length && rows[end].trim() !== '' && !header(rows[end])) end++;
  return [start + 1, end];
}
const sectionRows = (rows, name) => {
  const [start, end] = sectionSpan(rows, name);
  return rows.slice(start, end).filter(line => !/^\s*(;|\/\/)/.test(line));
};
export function mergeNativeBunnyLooks(bn, albino, brown, pink) {
  const looks = [bn, albino, brown, pink].map(lines);
  const merged = looks[0].slice();
  for (const name of LOOK_SECTIONS) {
    const [start, end] = sectionSpan(merged, name);
    const body = looks.flatMap((rows, index) => [`#${4 - index}.A`, ...sectionRows(rows, name)]);
    merged.splice(start, end - start, ...body, '##');
  }
  // As text mode reads a resource ("rt"): a kept CR would stay in the [Little one] path.
  const text = merged.join('\n');
  const out = new Uint8Array(text.length + 1);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}
const isBunny = packet => packet?.modules?.[0]?.container === 'Catz/Bunny.cat' && !isNativeBreedChildDigest(packet.modules[0].sha256);
// Custom breeds also use BN.lnz and BNKIT.lnz. Keep the file's own appearance,
// including when the child replaces Bunny.cat under the original name.
const custom = (world,libraries) => libraries && isNativeBreedChildDigest(world?.getRawMemoryLibraryHandles?.(libraries)?.[0]?.sha256);
// The look textures join the Bunny packet as Petz 5 Rez rows and declared names.
export function nativeBunnyLooksPacket(packet, looks) {
  if (!looks || !isBunny(packet)) return packet;
  const textures = [...packet.textures, ...looks.resources.map((row, index) =>
    ({ index: packet.textures.length + index, name: row.name, type: 'BMP', mode: 0 }))];
  const modules = packet.modules.map((module, index) => index === 2
    ? { ...module, resources: [...module.resources, ...looks.resources] } : module);
  return { ...packet, textures, modules };
}
const rowBytes = row => row.encoded instanceof Uint8Array ? row.encoded : decodeNativeBase64(row.encoded, row.size);
const isBnLnz = name => {
  const text = String.fromCharCode(...name.subarray(0, name.indexOf(0))).toLowerCase();
  return text.slice(text.lastIndexOf('\\') + 1) === 'bn.lnz';
};
// Extra profiles and their textures were authored against the same foreign palette.
// Convert only literal colour columns; LnZ control colours and geometry stay intact.
function correctedLook(bytes, authored, palette, lookup, preserveTextureColors = true, preservePaintColors = preserveTextureColors) {
  const rows = lines(bytes);
  const sections = [['[256 Eyelid Color]', [0, 1]], ['[Ballz Info]', [0, 1], 7],
    ['[Paint Ballz]', [5, 6], 10], ['[Add Ball]', [4, 5], 13]];
  const reserved = value => [0, 8, 9, 255].includes(value);
  for (const [name, columns, textureColumn] of sections) {
    const [start, end] = sectionSpan(rows, name);
    for (let i = start; i < end; i++) {
      const comment = rows[i].search(/;|\/\//), split = comment < 0 ? rows[i].length : comment;
      const values = rows[i].slice(0, split).match(/-?\d+(?:\.\d+)?/g), textured = textureColumn !== undefined && Number(values?.[textureColumn] ?? -1) >= 0;
      let column = 0;
      rows[i] = rows[i].slice(0, split).replace(/-?\d+(?:\.\d+)?/g, token => {
        if (!columns.includes(column++)) return token;
        const value = Number(token);
        if (!Number.isInteger(value) || value > 255) throw new Error('Native Bunny look has an invalid colour index.');
        if (value < 0 || reserved(value)) return token;
        // Native pens use 10..149 for texture eligibility and shade. Ear33->185 drops fur; paint75->119 changes shade5 to9.
        if ((name === '[Paint Ballz]' ? preservePaintColors : preserveTextureColors) && textured && column - 1 === columns[0] && value >= 10 && value < 150) return token;
        if (value * 4 + 2 >= authored.length) throw new Error('Native Bunny look colour is outside its authored palette.');
        const offset = value * 4;
        if ([0, 1, 2].every(c => authored[offset + c] === palette[offset + c])) return token;
        const mapped = lookup[((authored[offset] & 240) << 4) | (authored[offset + 1] & 240) | (authored[offset + 2] >>> 4)];
        if (reserved(mapped)) throw new Error('Native Bunny palette colour cannot be represented as a literal LnZ colour.');
        return String(mapped);
      }) + rows[i].slice(split);
    }
  }
  return Uint8Array.from(rows.join('\n'), c => c.charCodeAt(0));
}
// Tail2 is the visible puff: the unused brown/pink profiles assign texture 2
// (tan/grey) while their body and remaining tail balls use texture 1.
function matchingTail(bytes) {
  const rows=lines(bytes),[start,end]=sectionSpan(rows,'[Ballz Info]');let ball=0;
  for(let i=start;i<end;i++){
    if(!rows[i].trim()||/^\s*(;|\/\/)/.test(rows[i]))continue;
    if(ball++!==44)continue;
    let column=0;rows[i]=rows[i].replace(/-?\d+(?:\.\d+)?/g,token=>++column===8?'1':token);break;
  }
  return Uint8Array.from(rows.join('\n'),c=>c.charCodeAt(0));
}
// The letter-A value (value % 4) that picks each classic look in the merged text: "#4.A" keeps label value % 4 + 1,
// and the labels are 4 BN (white), 3 albino, 2 brown, 1 pink. Pink is not offered.
const CLASSIC_LOOKS=Object.freeze({white:3,albino:2,brown:1});
// The seed of a new bunny, from the seed its adoption drew (native-lnz-loading.js: only a drawn seed comes here).
// native-bunny-coats.js says what the bunny is: a coat (the seed becomes its coat code) or one of the three
// classic looks, which keeps an old-style seed: the first one at or after the drawn seed whose letter picks it.
export function nativeBunnyAdoptionSeed(seed) {
  if(isNativeBunnyCoatSeed(seed))return seed;
  const choice=nativeBunnyAdoptionChoice(seed);
  if(choice.classic===undefined)return choice.seed;
  const wanted=CLASSIC_LOOKS[choice.classic];
  // The letter A entry is the 26th draw from seed+1. Use an independent CRT
  // instance: selecting an offered look consumes no additional game RNG.
  for(let offset=0;offset<1024;offset++){
    const candidate=(seed+offset)|0;if(candidate===0)continue;
    const random=new NativeRandom((candidate+1)>>>0);let sample;
    for(let i=0;i<26;i++)sample=random.next();
    if(((sample>>2)%4)===wanted)return candidate;
  }
  throw Error('Native Bunny adoption could not select an enabled look.');
}
function authoredPalette(looks) {
  let result;
  for (const name of ['TERRYPINK', 'BUNNYBROWN2', 'BUNNYTAN', 'BUNNYGREY']) {
    const row = looks.resources.find(row => row.type === 'BMP' && row.name.toUpperCase() === name);
    if (!row) throw new Error(`Native Bunny looks require ${name}'s authored palette.`);
    const bytes = rowBytes(row), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 1074 || view.getUint16(0, true) !== 0x4d42 || view.getUint32(14, true) !== 40 ||
        view.getUint16(28, true) !== 8 || view.getUint32(46, true) !== 255 || view.getUint32(10, true) < 1074)
      throw new Error('Native Bunny texture has an unsupported authored palette.');
    const current = bytes.slice(54, 1074);
    if (result && !result.every((value, i) => value === current[i])) throw new Error('Native Bunny textures disagree on their authored palette.');
    result = current;
  }
  return result;
}
// Resolve the active palette after native initialization, at the first BN read.
export function createNativeBunnyLooks(packets, looks, {palette: resolvePalette} = {}) {
  const packet = packets.find(isBunny);
  if (!looks || !packet) return undefined;
  const rows = packet.modules[0].resources;
  let merged,adoptionDepth=0,savedProfiles=null,savedExpected=null;
  const coats=new Map();
  return { withAdoption(callback){adoptionDepth++;try{return callback();}finally{adoptionDepth--;}},
    adoptionSeed(name,seed,world,libraries){return adoptionDepth&&isBnLnz(name)&&!custom(world,libraries)?nativeBunnyAdoptionSeed(seed):seed;},
    repairSaved(name,bytes,world,libraries){
      const path=String.fromCharCode(...name.subarray(0,name.indexOf(0))).toLowerCase(),base=path.slice(path.lastIndexOf('\\')+1);
      if(!['bn.lnz','bnkit.lnz'].includes(base)||custom(world,libraries)||!(bytes instanceof Uint8Array)||bytes.length>1024*1024)return bytes;
      const candidate=sections(bytes);if(!candidate||candidate.map.get('[Ballz Info]')?.length!==67||candidate.map.get('[Add Ball]')?.length!==27)return bytes;
      this.text(Uint8Array.of(98,110,46,108,110,122,0));
      if(!savedExpected){const resources=looks.resources.map(row=>({name:row.name,bytes:rowBytes(row)}));savedExpected=savedProfiles.map(profile=>materializedBunnyLook(profile,resources));}
      return repairMaterializedBunnyTail(bytes,savedExpected);
    },
    text(name,seed,world,libraries) {
    if (!isBnLnz(name)||custom(world,libraries)) return null;
    // A coat code (native-bunny-coats.js): BN.lnz as that coat. Every other seed, and a read without one, gets the merged looks.
    if (isNativeBunnyCoatSeed(seed)) {
      const code = seed >>> 0;
      if (!coats.has(code)) {
        if (coats.size >= 16) coats.clear();
        coats.set(code, nativeBunnyCoatText(rowBytes(rows.find(row => row.type === 'LNZ' && row.name.toUpperCase() === 'BN')), code));
      }
      return coats.get(code);
    }
    if (!merged) {
      let profiles = LOOKS.map(name => rowBytes(rows.find(row => row.type === 'LNZ' && row.name.toUpperCase() === name)));
      profiles=profiles.map((profile,i)=>i>=2?matchingTail(profile):profile);
      savedProfiles=profiles.slice(2);
      if (resolvePalette) {
        const {palette, lookup} = resolvePalette();
        if (!(palette instanceof Uint8Array) || palette.length !== 1024 || !(lookup instanceof Uint8Array) || lookup.length !== 4096)
          throw new Error('Native Bunny looks require initialized native palette tables.');
        const authored = authoredPalette(looks);
        // Keep recognizing the earlier palette-corrected saves for the existing
        // tail-only repair; their saved ear colours remain exactly as written.
        savedProfiles.push(...profiles.slice(2).map(profile => correctedLook(profile, authored, palette, lookup, false)));
        // The intermediate generation preserved ear textures but still mapped textured paint75 to119.
        savedProfiles.push(...profiles.slice(2).map(profile => correctedLook(profile, authored, palette, lookup, true, false)));
        profiles = profiles.map((profile, i) => i === 0 ? profile : correctedLook(profile, authored, palette, lookup));
      }
      savedProfiles.push(...profiles.slice(2));
      merged = mergeNativeBunnyLooks(...profiles);
    }
    return merged;
  } };
}

// Recognize native-generated saved profiles while preserving customized appearance.
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
function sections(bytes){
 const end=bytes.indexOf(0),text=Array.from(end<0?bytes:bytes.subarray(0,end),c=>String.fromCharCode(c)).join(''),rows=text.split('\n'),map=new Map();let current=null;
 for(let i=0;i<rows.length;i++){
  const line=rows[i].split(/;|\/\//)[0].trim();if(!line)continue;
  if(line.startsWith('[')){if(map.has(line))return null;current=[];map.set(line,current);}
  else if(current)current.push({text:line,index:i});
 }
 return {text,rows,map};
}
const numeric=line=>{const values=line.trim().split(/[\s,]+/);return values.every(v=>/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v))?values.map(Number):null;};
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i])||v===b[i]);
export function materializedBunnyLook(profile,resources){
 const parsed=sections(profile);if(!parsed)throw Error('Duplicate Bunny profile section');
 const rows=name=>parsed.map.get(name)?.map(r=>r.text)??[];
 const numbers=line=>{const values=line.match(/-?\d+(?:\.\d+)?/g);return values?values.map(Number):[];};
 const ball=rows('[Ballz Info]').map(line=>{const n=numbers(line).slice(0,8);n[0]=nativeDefinitionColor(n[0]);n[1]=nativeDefinitionColor(n[1]);n[2]=0;return n;});
 const world={getNativeLnzParserLocale:()=>'C',getNativeLnzPaintColorScratch:()=>new Uint8Array(28)};
 const add={fieldc:0,field10:0,field1510c:0,field15110:new Int32Array(512*14),field8:67};let index=0;const input=rows('[Add Ball]').map(ansi);
 createNativeLnzAddBallSections(world,{nextLine:()=>input[index++]??null}).loadAddBall(add,{});
 const added=Array.from({length:add.fieldc},(_,i)=>{const n=Array.from(add.field15110.subarray(i*14,i*14+14));return [...n.slice(0,6),0,...n.slice(6)];});
 let output='';const formatter=createNativeLnzTextOutput({writeNativeLnzOutputStream(_s,b,n){output+=String.fromCharCode(...b.subarray(0,n));},flushNativeLnzOutputStream(){}});
 const decimal=n=>{output='';formatter.double({},n);return Number(output);};
 const paint=rows('[Paint Ballz]').map(line=>{
  const stream=createNativeLnzInputStream(ansi(line)),parent={value:0},b=new Uint8Array(144),d=new DataView(b.buffer);stream.integer(parent);stream.skipComma();
  try{createNativeLnzLinesPaint(world,{}).readPaint(d,stream);}finally{stream.destroy();}
  return [parent.value,d.getInt32(24,true),decimal(d.getFloat64(0,true)),decimal(d.getFloat64(8,true)),decimal(d.getFloat64(16,true)),...[0x38,0x54,0x58,0x68,0x48,0x34].map(o=>d.getInt32(o,true)),d.getUint8(0x44)];
 }).sort((a,b)=>a[0]-b[0]);
 const textures=rows('[Texture List]').map(line=>{const [path,mode]=line.split(/\s+/),name=path.split('\\').pop().replace(/\.bmp$/i,'').toUpperCase(),resource=resources.find(r=>r.name.toUpperCase()===name);if(!resource)throw Error('Missing Bunny texture '+name);const b=resource.bytes,d=new DataView(b.buffer,b.byteOffset,b.byteLength);return [path.toLowerCase(),Number(mode),d.getInt32(18,true),Math.abs(d.getInt32(22,true))];});
 return {ball,added,paint,textures};
}
export function repairMaterializedBunnyTail(bytes,expected){
 if(!(bytes instanceof Uint8Array)||bytes.length>1024*1024)return bytes;
 const saved=sections(bytes);if(!saved)return bytes;
 const rows=name=>saved.map.get(name)??[];
 const balls=rows('[Ballz Info]').map(r=>numeric(r.text)),added=rows('[Add Ball]').map(r=>numeric(r.text)),paint=rows('[Paint Ballz]').map(r=>numeric(r.text));
 if(balls.length!==67||added.length!==27||[...balls,...added,...paint].some(n=>!n))return bytes;
 const textures=rows('[Texture List]').map(r=>{const tokens=r.text.split(/\s+/);return [tokens[0].toLowerCase(),...tokens.slice(1).map(Number)];});
 const match=expected.find(e=>same(textures.map(JSON.stringify),e.textures.map(JSON.stringify))&&added.length===e.added.length&&added.every((r,i)=>same(r,e.added[i]))&&paint.length===e.paint.length&&paint.every((r,i)=>same(r,e.paint[i]))&&balls.every((r,i)=>r.length===8&&r.every((v,k)=>i===44&&k===7?(v===2||v===1):v===e.ball[i][k])));
 if(!match||balls[44][7]!==2)return bytes;
 // Return an owned copy and change exactly the eighth numeric token of row44.
 // Every other byte, including names, traits and unrelated sections, is retained.
 const row=rows('[Ballz Info]')[44],original=saved.rows[row.index];
 const tokens=[...original.matchAll(/-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/gi)],token=tokens[7];
 if(!token||Number(token[0])!==2)return bytes;
 const offset=saved.rows.slice(0,row.index).reduce((sum,line)=>sum+line.length+1,0)+token.index;
 const result=new Uint8Array(bytes.length-token[0].length+1);result.set(bytes.subarray(0,offset));result[offset]=49;result.set(bytes.subarray(offset+token[0].length),offset+1);return result;
}
