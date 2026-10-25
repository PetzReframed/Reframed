import { createNativeLnzParser } from './native-lnz-parser.js';
import { createNativeLnzSections } from './native-lnz-sections.js';
import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage } from './native-lnz-clothing-construction.js';
import { createNativeLnzClothingFlat } from './native-lnz-clothing-flat.js';
import { createNativeLnzClothingAdded } from './native-lnz-clothing-added.js';
import { createNativeTextureStorage } from './native-texture-ownership.js';
import { createNativeTextureDataStorage } from './native-texture-images.js';
import { createNativeTextureCacheStorage } from './native-texture-sources.js';

const encode = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const text = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
const words = (row, count) => {
  const view = new DataView(row.backing.buffer, row.backing.byteOffset, row.backing.byteLength);
  return Array.from({length:count}, (_,i) => view.getInt32(i * 4, true));
};

// Data-only projection of the existing native parsers, not a live pet attachment.
// Species selects the original #2.A branch explicitly. Other random directives
// require a full runtime and are rejected here. resolveTexture(path) supplies an
// actual decoded indexed bitmap {width,height,pixels,palette}; null means absent.
// No texture pixels are manufactured and missing slots keep their original IDs.
export function decodeClothingDefinition({bytes, species, resolveTexture}) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 1024 * 1024 || !['cat','dog'].includes(species) || typeof resolveTexture !== 'function') {
    throw new Error('Clothing definition requires bounded CLZ bytes, species and a texture resolver.');
  }
  const normalized = Uint8Array.from([...bytes.filter(b => b !== 13), 0]);
  const sourceText = new TextDecoder('latin1').decode(normalized);
  for (const line of sourceText.split('\n')) {
    const directive = line.split(';')[0].trim();
    if (directive.startsWith('#') && !['#2.A','#1','##'].includes(directive)) throw new Error('Clothing definition requires runtime variation selection.');
  }
  const allocations = new Set(), materials = [], warnings = [], cache = {field0:null,field4:0,field8:0};
  const errorState = {code:0,previousCode:0};
  const world = {
    getNativeLnzParserLocale:()=> 'C', getNativeLnzTextureLocale:()=> 'C',
    allocateNativePetConstruction(size) {
      const backing = new Uint8Array(size);
      const value = size === 0x144 ? createNativeTextureStorage(backing) : size === 0x184 ? createNativeTextureDataStorage(backing) : backing;
      allocations.add(value); return value;
    },
    freeNativePetConstruction(value) { if (!allocations.delete(value)) throw new Error('Clothing definition ownership mismatch.'); },
    getNativeLnzFlatClothingScratch:()=>new Uint8Array(0x14c),
    getNativeLnzAddedClothingScratch:()=>new Uint8Array(56),
    getNativeLnzPaintColorScratch:()=>new Uint8Array(28),
    getNativeTextureCache:()=>cache,
    compareNativeTexturePaths(a,b) {const x=text(a).toLowerCase(),y=text(b).toLowerCase(); return x===y?0:x<y?-1:1;},
    allocateNativeTextureCache:size=>createNativeTextureCacheStorage(new Uint8Array(size)),
    freeNativeTextureCache() {}, // Cache arrays are scoped to this decode call.
    getShlGlobals:()=>null,
    getRawMemoryErrorState:()=>errorState,
    reportNativeLnzTextureLoadFailure(_flags,_message,path) { warnings.push({kind:'missing-texture',path:text(path)}); },
    lockNativeTexturePixels(texture) {
      const path = text(texture.field18), bitmap = resolveTexture(path);
      if (bitmap !== null && (!(bitmap?.pixels instanceof Uint8Array) || !Number.isInteger(bitmap.width) || !Number.isInteger(bitmap.height) || bitmap.width <= 0 || bitmap.height <= 0 || bitmap.pixels.length !== bitmap.width * bitmap.height || !Array.isArray(bitmap.palette))) {
        throw new Error(`Clothing texture resolver returned invalid indexed pixels: ${path}`);
      }
      materials.push({path,remappable:!!texture.field11c,colorGroup:texture.field120,width:texture.fieldc,height:texture.field10,bitmap});
      if (bitmap === null) {errorState.code=14; const error=new Error(`Missing clothing texture: ${path}`); error.nativeCode=14; throw error;}
      return bitmap.pixels;
    },
    unlockNativeTexturePixels() {}, // Resolver-owned immutable pixels, no native pixel allocation.
  };
  const parserWorld = {
    getNativeLnzParserLocale:()=> 'C', seedNativeLnzSectionRandom() {},
    nextNativeLnzSectionRandom() {throw new Error('Clothing definition requires runtime random state.');},
    allocateNativePetConstruction:size=>Array(size/4), freeNativePetConstruction() {},
    reportNativeLnzParserWarning() {throw new Error('Unexpected clothing text outside a section.');},
  };
  const section = {field104:0,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},
    field17c:{field0:[],field4:0,field8:0,fieldc:0,field10:null,field14:-1}};
  section.field108[0] = species === 'dog' ? 1 : 0;
  const parser = createNativeLnzParser(parserWorld), sections = createNativeLnzSections(parserWorld);
  if (parser.parse(section,normalized) !== null) throw new Error('Clothing definition includes require resource resolution.');
  const kind = sections.select(section.field17c,encode('[Flat Clothing]')) ? 'flat' :
    sections.select(section.field17c,encode('[Add Clothing]')) ? 'added' : null;
  if (kind === null) throw new Error('Clothing definition has no supported geometry section.');
  const clothing = createNativeLnzClothingConstruction(world);
  const row = createNativeLnzClothingRecordStorage(new Uint8Array(kind==='flat'?0x110:0x128),kind);
  clothing.initializeRecord(row,kind);
  const nextLine = s => {
    const cursor=s.field17c, entry=cursor.field10;
    if (entry===null || cursor.field14>=entry.field8) return null;
    const line=entry.field4[cursor.field14];
    if (line===null || line===0 || line[0]===0) return null;
    cursor.field14++; return line;
  };
  let completed = false;
  try {
    const api = kind==='flat' ? createNativeLnzClothingFlat(world,{nextLine,clothing}) : createNativeLnzClothingAdded(world,{nextLine,clothing});
    if (!api.load(row,section,null)) throw new Error('Clothing geometry parser rejected its section.');
    const entry=(offset,type,index)=>clothing.vectorEntry(row,offset,type,index);
    const result={kind,species,category:row.field4,materials,warnings,parts:[],addedBalls:[],lines:[],remaps:[]};
    if (kind==='flat') {
      result.parts=Array.from({length:row.fielde4},(_,i)=>{
        const part=entry(0xe0,'part',i), fields=words(part,9);
        return {ball:fields[0],color:fields[1],outlineColor:fields[3],fuzz:fields[4],outlineType:fields[5],sizeDifference:fields[6],group:fields[7],texture:fields[8],
          paints:Array.from({length:part.field28},(_,j)=>({bytes:Array.from(clothing.vectorEntry(part,0x24,'paint',j).backing),texture:clothing.vectorEntry(part,0x24,'paint',j).field34}))};
      });
      result.lines=Array.from({length:row.fieldfc},(_,i)=>words(entry(0xf8,'line',i),10));
    } else {
      result.scale={pet:row.fielde0,ball:row.fielde4,baseBallSize:row.fielde8};
      result.addedBalls=Array.from({length:row.field104},(_,i)=>{
        const fields=words(entry(0x100,'addBall',i),14);
        return {parent:fields[0],position:fields.slice(1,4),color:fields[4],outlineColor:fields[5],fuzz:fields[6],group:fields[7],outlineType:fields[8],size:fields[9],texture:fields[12]};
      });
      result.lines=Array.from({length:row.field118},(_,i)=>words(entry(0x114,'ball',i),10));
      result.remaps=Array.from({length:row.fieldf8},(_,i)=>entry(0xf4,'index',i).field0);
    }
    const used=new Set([...result.parts.flatMap(p=>[p.texture,...p.paints.map(p=>p.texture)]),...result.addedBalls.map(p=>p.texture)].filter(i=>i>=0));
    for (const index of used) if (index>=materials.length) throw new Error('Clothing geometry references an undeclared texture.');
    result.materials=materials.map((m,i)=>({...m,used:used.has(i)}));
    // Dependency completeness only: live pet scaling/attachment/drawing is separate.
    result.renderable=result.materials.every(m=>!m.used || m.bitmap!==null);
    completed = true;
    return result;
  } finally {
    clothing.destroyRecord(row,kind);
    sections.clear(section.field17c);
    if (completed && allocations.size) throw new Error('Clothing definition leaked owned parser storage.');
  }
}
