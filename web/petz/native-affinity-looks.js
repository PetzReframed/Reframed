import {NATIVE_BASE_BODY_AREAS} from './native-lnz-ball-groups.js';
import {NativeRandom} from './goal-selection.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeGenomeValueAt} from './native-genome-startup.js';
import {createNativePhenotypeMixHelpers} from './native-phenotype-mix-helpers.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeTextureStorage} from './native-texture-ownership.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {nativePigBunnyBreed} from './native-pigs-bunnies.js';
import {nativeBehaviorSpecies} from './native-behavior-options.js';
// Behavior Options > Affinity Goals, rule mixedLooks (port addition, petz/pets/affinity.md "Mixed looks"): the looks a
// young takes from the parent who does not carry it, laid on its two LnZ after DoLnzMate's MixTraits 4899c0, as the
// pig's and the bunny's coat passes are (native-lnz-offspring-appearance.js). The young keeps its carrier's breed
// files and so every count, position, outline, fuzz, colour group, line and move of its kind. A part it takes from the
// other parent gets his colours, outline colours, textures and spots, and his proportions and tail sizes within what
// its own kind's stock breeds have. No value is taken from the game's random stream. The size, eye colour, coat hues,
// spot amounts and lengths it may take from the other parent are genes (native-affinity-rules.js
// NATIVE_AFFINITY_MIXED_LOOKS_GENES).

// The balls the dog family (dogs and pigs, LnZ species 2) and the cat family (cats and bunnies, species 1) both have,
// [cat ball, dog ball]. Both are in one body area of the original's tables (native-lnz-ball-groups.js 5aab44 and
// 5aad5c) and in one place of the original's ball trees, XSkeleton 0x5aaf70 (cat, root 2) and 0x5ab148 (dog, root 48):
// the root is a pair, and every other ball's parent is the partner of its partner's parent.
// tests/petz/native-affinity-looks.test.mjs holds the trees and checks this table against them.
export const NATIVE_AFFINITY_LOOKS_PAIRS=Object.freeze([
 [2,48],[3,49],[6,50], //belly, butt, chest
 [43,57],[44,58],[45,59],[46,60],[47,61],[48,62], //tail, base to tip
 [25,19],[32,16],[0,0],[41,12],[26,43],[33,40],[1,24],[42,36], //hind legs, left then right: hip, knee, ankle, foot
 [49,20],[50,21],[51,22],[52,44],[53,45],[54,46], //hind toes
 [38,18],[12,7],[63,23],[22,13],[39,42],[13,31],[64,47],[23,37], //front legs: shoulder, elbow, wrist, hand
 [16,9],[17,10],[18,11],[19,33],[20,34],[21,35], //fingers
 [36,54],[24,52],[14,8],[15,32],[27,14],[28,38],[8,6],[10,30], //neck, head, eyes, irises, ear bases
 [40,56],[37,55],[55,63],[56,64],[29,53],[7,51],[30,15],[31,39], //snout, nose, tongue, jaw, chin, jowls
].map(pair=>Object.freeze(pair)));
// Each ear's tip: one cat ball on the ear's base, two dog balls on it. A dog's two take the cat's tip, a cat's tip the
// first of the dog's two.
export const NATIVE_AFFINITY_LOOKS_EAR_TIPS=Object.freeze([[9,Object.freeze([4,5])],[11,Object.freeze([28,29])]].map(tip=>Object.freeze(tip)));
// Not in the tables, so they keep the young's own look: the cat's cheeks (4, 5), knuckles (34, 35) and whiskers (57 to
// 62); the dog's brows (1 to 3, 25 to 27) and nostrils (17, 41); both families' utility balls 65 and 66.

// The parts of the body a look is laid on by, as the original's body categories (DAT_005aaaa0) group them: the ears
// (11, 12), the head (8, with 15 the jowlz, 17 and 18 the brows, 20 the extra head), the feet (the hands 4, 5 and feet
// 6, 7), the legs (the legs 2, 3 and arms 9, 10), the tail (13) and the body (1, with 19 the extra balls). The
// whiskers (14) and the tongue (16) are in none.
export const NATIVE_AFFINITY_LOOKS_PARTS=Object.freeze(['ears','head','feet','legs','tail','body']);
const PART_OF=Object.freeze([-1,5,3,3,2,2,2,2,1,3,3,0,0,4,-1,1,-1,1,1,5,1]);
const FAMILY=Object.freeze({1:'cat',2:'dog'});
export const nativeAffinityLooksPart=(family,ball)=>PART_OF[NATIVE_BASE_BODY_AREAS[family]?.[ball]]??-1;
// The young's ball -> the ball of a look of that family it takes its look from.
function sources(kid,from){
 const map=new Map(),cat=kid==='cat';
 for(const [c,d] of NATIVE_AFFINITY_LOOKS_PAIRS)map.set(cat?c:d,kid===from?(cat?c:d):(cat?d:c));
 for(const [c,dogs] of NATIVE_AFFINITY_LOOKS_EAR_TIPS){if(cat)map.set(c,kid===from?c:dogs[0]);else for(const d of dogs)map.set(d,kid===from?d:c);}
 return map;
}
const MAPS=Object.freeze(Object.fromEntries(['cat','dog'].map(kid=>[kid,Object.freeze({cat:sources(kid,'cat'),dog:sources(kid,'dog')})])));
export const nativeAffinityLooksSources=(kid,from)=>new Map(MAPS[kid][from]);
// An LnZ a look is laid on or taken from: the 67 base balls of a family's skeleton.
const usable=lnz=>!!lnz&&lnz.field8===67&&FAMILY[lnz.field18]!==undefined;

// The ranges a kind's stock breeds have, by age: each proportion a part may take from the other parent, and the size
// offsets of the tail's six balls from its base (cat 43 to 48, dog 57 to 62). Built from the tracked LnZ files of the
// kind's breed folders (resources/petz/breeds/catz and dogz), every file of them: a young one is a file some file names
// as its [Little one], an adult one every other. A file without a section takes the section of its [Default Linez File]
// (found by file name), else the construction's default (native-lnz-construction.js), and every alternative of a random
// variation block counts.
// - ears, face, body: [Ear Extension] +118e0, [Face Extension] +118dc, [Body Extension] +118d8;
// - legs: the two values of [Leg Extension], +118e4 (front) and +118e8 (hind);
// - head, feet: the value MixTraits makes of [Head Enlargement] +118ec/+118f0 and [Feet Enlargement] +118f4/+118f8,
//   half of (first - second + 100), its second then 100 minus it (an adopted pet's pair as its file has it, a born
//   pet's as MixTraits made it, which the same halving keeps);
// - tail: the values a file gives the ball's size offset +1d270: its [Ballz Info] size column or, without rows of its
//   own, every value its [Default Linez File] gives, and every value its [Ball Size Override] gives.
// Legs and body stay within the limits MixTraits keeps them in, the ranges of genes 23 and 24 (-20 to 20, -50 to 30).
// tests/petz/native-affinity-looks.test.mjs builds the table again from those files. The pig and the bunny are one
// stock breed each, so their kinds have no range: their young keep the proportions and tail MixTraits gave them.
const deepFreeze=value=>{if(value&&typeof value==='object'){for(const inner of Object.values(value))deepFreeze(inner);Object.freeze(value);}return value;};
export const NATIVE_AFFINITY_LOOKS_STOCK_RANGES=deepFreeze({
 catz:{
  adult:{ears:[55,105],face:[-8,2],head:[102,110],feet:[85,105],legs:[[-3,15],[-10,15]],body:[-25,10],tail:[[-7,22],[-9,33],[-11,55],[-9,60],[-8,45],[-6,16]]},
  young:{ears:[75,104],face:[-8,-1],head:[105,126],feet:[98,110],legs:[[-12,10],[-12,7]],body:[-42,0],tail:[[-7,22],[-9,36],[-11,60],[-9,70],[-8,55],[-6,26]]},
 },
 dogz:{
  adult:{ears:[100,120],face:[-20,10],head:[95,112],feet:[93,112],legs:[[-12,20],[-15,17]],body:[-20,29],tail:[[-4,14],[-4,15],[0,100],[-3,38],[-4,18],[-15,6]]},
  young:{ears:[90,120],face:[-20,5],head:[100,117],feet:[95,130],legs:[[-12,10],[-15,10]],body:[-30,3],tail:[[-4,22],[-4,18],[0,100],[-3,38],[-4,18],[-15,8]]},
 },
});
export const NATIVE_AFFINITY_LOOKS_TAILS=deepFreeze({cat:[43,44,45,46,47,48],dog:[57,58,59,60,61,62]});
// MixTraits' halving of an enlargement pair (truncating toward zero).
export const nativeAffinityLooksEnlargement=(first,second)=>{const value=(((first-second)|0)+100)|0;return((value-(value>>31))|0)>>1;};
const clamp=(value,[low,high])=>Math.max(low,Math.min(high,value));

// A look kept in a genome: chromosome 2 gene 0, which neither the original nor the port reads (gather 4c7ca0,
// recombine 4c7f30, its mutation 4c80f0 and BodyDef 4c8260 begin at gene 2; MixTraits 4899c0 reads the selector they
// fill), and which every save, read, export and gamete carries as it is: the colour of each part of the body, or none.
// Its value (+4) is 0x4c in bits 24 to 31, the parts it has in bits 16 to 21 (bit i: part i), the ears' colour in bits
// 8 to 15 and the head's in 0 to 7; its variation (+8) has the feet's, the legs', the tail's and the body's, from bit
// 24 down. The rest of the allele is a new allele's (weight 100, enabled, not a set of bits), so the gamete copies the
// variation with the value (4bd3e0's assignment copies it only for an allele that is not a set of bits).
export function nativeAffinityLooksGene(colours){
 let mask=0,value=0x4c000000,variation=0;
 colours.forEach((colour,part)=>{if(colour===null)return;mask|=1<<part;if(part<2)value|=colour<<(8-part*8);else variation|=colour<<(24-(part-2)*8);});
 return mask?{value:(value|mask<<16)|0,variation:variation|0}:null;
}
// The colours of an allele that holds a look (a part it does not have: null), or null.
export function nativeAffinityLooksColours(allele){
 if(!allele||allele.flag12!==0)return null;
 const value=allele.field4>>>0,variation=allele.field8>>>0,mask=value>>>16&63;
 if(value>>>24!==0x4c||(value>>>22&3)!==0||mask===0)return null;
 const colours=[value>>>8&255,value&255,variation>>>24,variation>>>16&255,variation>>>8&255,variation&255];
 for(let part=0;part<6;part++)if(!(mask&1<<part)){if(colours[part]!==0)return null;colours[part]=null;}
 return colours;
}
// The look of an LnZ by part: the colour most of the part's coat balls (base balls of a colour group of 0 or more) have,
// the first met on a tie; null for a part without one, and no look for an LnZ of another skeleton.
export function nativeAffinityLooksPartColours(lnz){
 if(!usable(lnz))return null;
 const family=FAMILY[lnz.field18],counts=NATIVE_AFFINITY_LOOKS_PARTS.map(()=>new Map());
 for(let ball=0;ball<67;ball++){const part=nativeAffinityLooksPart(family,ball);if(part<0||lnz.fieldf7d4[ball]<0)continue;const colour=lnz.fielddfd4[ball];counts[part].set(colour,(counts[part].get(colour)??0)+1);}
 return counts.map(seen=>{let best=null,most=0;for(const [colour,n] of seen)if(n>most){best=colour;most=n;}return best;});
}
// Chromosome 2's gene 0 (an allele view), or null.
function geneZero(chromosome){
 const h=nativeRuntimeMemoryFor(chromosome);if(!h)return null;
 const b=h.bytes(chromosome,8,4);if(new DataView(b.buffer,b.byteOffset,4).getInt32(0,true)<1)return null;
 return nativeGenomeValueAt(h.readPointer(chromosome,4),20,0);
}
// Which side of the litter's genome gives each part its look: null (the young's own), 0 (the mother's side) or 1 (the
// father's), from the young's own seed (4c7a30, selector +74) with a NativeRandom of its own: even odds for each part,
// and even odds between the two sides when both have one (has(side, part)).
export function nativeAffinityLooksChoice(seed,has){
 const random=new NativeRandom(((seed>>>0)^0x6c6f6f6b)>>>0);for(let i=0;i<4;i++)random.next();
 return NATIVE_AFFINITY_LOOKS_PARTS.map((_,part)=>{const draw=random.next()>>2,sides=[0,1].filter(side=>has(side,part));return draw%2===0||sides.length===0?null:sides[sides.length===1?0:(draw>>1)%2];});
}
// Textures a port restoration added to one module (native-texture-resources.js PETZ4_RESTORED): the Bunny's COTTONGREY
// is never laid on a young of another kind.
export const NATIVE_AFFINITY_LOOKS_RESTORED_TEXTURES=Object.freeze(['COTTONGREY']);

export function createNativeAffinityLooks(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native mixed looks require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native mixed looks require synchronous ${n}.`);return r;},nil=p=>p===null||p===0||p===undefined;
 const helpers=createNativePhenotypeMixHelpers(world),view=a=>a instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(a):a;
 const aggregateOf=pet=>{const a=pet?.execution?.field4b64?.field1414;return nil(a)?null:view(a);};
 // Mate 57f1b0, a litter of two kinds with mixed looks (native-pet-mating.js): the look of the parent who does not
 // carry it (his adult LnZ, PetzInfo +1414 +1e274), kept in the litter's genome (+5bb90) on its father's side.
 function writeGene(genome,father){
  const colours=nativeAffinityLooksPartColours(aggregateOf(father)?.field1e274),gene=colours&&nativeAffinityLooksGene(colours),h=nativeRuntimeMemoryFor(genome);if(!gene||!h)return false;
  const allele=geneZero(h.readPointer(h.readPointer(genome,12),8));if(!allele)return false;
  allele.flag12=0;allele.field4=gene.value;allele.field8=gene.variation;allele.fieldc=100;allele.flag10=1;allele.flag11=0;return true;
 }
 // The modules the young's own LnZ finds a texture in when it is loaded again: its breed's (its library, +8b8) and the
 // game's base module (Rez.dll, shell +518), as findResource looks first; other loaded modules do not count, since
 // they need not be loaded where the pet is read next.
 function modules(lnz){
  const library=lnz.field8b8,list=nil(library)?[]:world.getRawMemoryLibraryHandles!==undefined?call('getRawMemoryLibraryHandles',library):createNativeResourceLibrary(world).handles(library),own=[];
  for(const module of nativeRuntimeMemoryFor(list)?.pointerWords(list)??list){if(nil(module))break;own.push(module);}
  return[...own,call('getShlGlobals').field518];
 }
 // Whether the young may wear a texture of the source's list (by its index): none (-1) is the plain colour; a texture
 // only if the young's own modules have its file, and the Bunny's restored texture only on a bunny.
 function findable(own,source,index,bunny){
  if(!(index>=0))return true;
  const pointers=source.field8cc.field0,texture=(nativeRuntimeMemoryFor(pointers)?.pointerWords(pointers)??pointers)[index];if(nil(texture))return false;
  const bytes=(texture instanceof Uint8Array?createNativeTextureStorage(texture):texture).field18,end=bytes.indexOf(0),path=String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));
  const file=path.slice(path.lastIndexOf('\\')+1),dot=file.lastIndexOf('.'),name=dot<0?file:file.slice(0,dot),type=dot<0?'':file.slice(dot+1);
  if(!name||!bunny&&NATIVE_AFFINITY_LOOKS_RESTORED_TEXTURES.includes(name.toUpperCase()))return false;
  return own().some(module=>!nil(module)&&!nil(call('findResource',module,name,type)));
 }
 // An added ball's base ball (+15110 rows of 14 DWORDs, the parent at 0), or -1.
 function attached(lnz,j){const base=lnz.field8,rows=lnz.field15110;let ball=rows[j*14];for(let n=0;ball>=base&&n<lnz.fieldc;n++)ball=rows[(ball-base)*14];return ball>=0&&ball<base?ball:-1;}
 // A coat ball takes the look: a base ball of the parts of a colour group of 0 or more, and the added balls of a
 // colour group on it (the first ten are InitFromBase's utility balls). The eye balls (+8a8, +8ac) never do: their
 // colour is the eye gene's (helper +84). The base balls that took it.
 function paint(lnz,parts,ballLook,addedLook){
  const family=FAMILY[lnz.field18],eyes=[lnz.field8a8,lnz.field8ac],done=new Map();
  for(const ball of MAPS[family][family].keys()){if(!parts.has(nativeAffinityLooksPart(family,ball))||lnz.fieldf7d4[ball]<0||eyes.includes(ball))continue;const look=ballLook(ball);if(look)done.set(ball,look);}
  for(let j=10;j<lnz.fieldc;j++){if(lnz.field15110[j*14+7]<0)continue;const look=done.get(attached(lnz,j));if(look)addedLook(j,look);}
  return done;
 }
 // A look by part (kept in a genome): the colour of the part.
 function paintColours(lnz,colours,parts){
  return paint(lnz,parts,ball=>{const colour=colours[nativeAffinityLooksPart(FAMILY[lnz.field18],ball)];if(colour===null)return null;lnz.fieldd7d4[ball]=colour;return{colour};},(j,{colour})=>{lnz.field15110[j*14+4]=colour;}).size>0;
 }
 // A ball's paint rows (144 bytes each, +34 the texture, +48 the colour group): heap bytes, or a stand-in's records.
 const paintWord=(row,offset)=>row instanceof Uint8Array?new DataView(row.buffer,row.byteOffset,144).getInt32(offset,true):row['field'+offset.toString(16)];
 function paintRows(vector){const rows=vector.field0,h=nativeRuntimeMemoryFor(rows);return Array.from({length:vector.field4},(_,i)=>h?h.bytes(rows,i*144,144):rows[i]);}
 // A painted ball's spots (its paint rows of a colour group) are the other parent's: the young's own are taken off and
 // his laid on by AddPaintBall 488e30 (helper +60), out of any colour group so that they keep his colour, each where
 // the young's modules find its texture. Its other paint rows (nostrils, a mouth) stay. In the rest pose of each
 // skeleton (the first frame of its first animation) no ball is turned, so a paint row's direction is the same side of
 // its ball in both families (tests/petz/native-affinity-looks.test.mjs).
 function spots(lnz,source,done,wearable){
  for(const [ball,{from}] of done){
   const own=lnz.field8dc[ball].field8,rows=own.field0,h=nativeRuntimeMemoryFor(rows);let kept=0;
   for(let i=0;i<own.field4;i++){const row=h?h.bytes(rows,i*144,144):rows[i];if(paintWord(row,0x48)>=0)continue;if(kept!==i){if(h)h.bytes(rows,kept*144,144).set(row);else rows[kept]=row;}kept++;}
   own.field4=kept;
   for(const row of paintRows(source.field8dc[from].field8))if(paintWord(row,0x48)>=0&&wearable(paintWord(row,0x34)))helpers.invoke(lnz,lnz.field0,0x60,ball,row,-1,source,0,-1);
  }
 }
 // His proportions of the parts taken from him, each within its range for the young's kind and age
 // (NATIVE_AFFINITY_LOOKS_STOCK_RANGES): the ears' extension, the head's enlargement (as MixTraits halves it) and the
 // face's extension, the feet's enlargement, the legs' extensions, the body's extension, and the tail's size offsets,
 // ball by ball along the chain through the map.
 function proportions(lnz,source,parts,range){
  if(parts.has(0))lnz.field118e0=clamp(source.field118e0,range.ears);
  if(parts.has(1)){const head=clamp(nativeAffinityLooksEnlargement(source.field118ec,source.field118f0),range.head);lnz.field118ec=head;lnz.field118f0=(100-head)|0;lnz.field118dc=clamp(source.field118dc,range.face);}
  if(parts.has(2)){const feet=clamp(nativeAffinityLooksEnlargement(source.field118f4,source.field118f8),range.feet);lnz.field118f4=feet;lnz.field118f8=(100-feet)|0;}
  if(parts.has(3)){lnz.field118e4=clamp(source.field118e4,range.legs[0]);lnz.field118e8=clamp(source.field118e8,range.legs[1]);}
  if(parts.has(4)){const kid=FAMILY[lnz.field18],map=MAPS[kid][FAMILY[source.field18]];NATIVE_AFFINITY_LOOKS_TAILS[kid].forEach((ball,i)=>{lnz.field1d270[ball]=clamp(source.field1d270[map.get(ball)],range.tail[i]);});}
  if(parts.has(5))lnz.field118d8=clamp(source.field118d8,range.body);
 }
 // The other parent himself: each ball takes the colour, outline colour and texture of its partner in his LnZ, when it
 // is a coat ball there too; the added balls on it take the same. +4c (native-phenotype-mix-helpers.js) adds the
 // texture to the young's list as CopyBall does. Then his spots on those balls, and his proportions when the young's
 // kind has ranges (range: null for none).
 function paintExact(lnz,source,parts,{bunny,range}){
  const map=MAPS[FAMILY[lnz.field18]][FAMILY[source.field18]],seen=new Map();let own=null;
  const wearable=index=>{if(!seen.has(index))seen.set(index,findable(()=>own??=modules(lnz),source,index,bunny));return seen.get(index);};
  const wear=(out,ball)=>{const ok=wearable(source.field8dc[ball].field0);if(ok)helpers.invoke(lnz,lnz.field0,0x4c,out,ball,source);return ok;};
  const done=paint(lnz,parts,ball=>{const from=map.get(ball);if(source.fieldf7d4[from]<0)return null;lnz.fieldd7d4[ball]=source.fielddfd4[from];lnz.fielde7d4[ball]=source.fielde7d4[from];wear(lnz.field8dc[ball],from);return{from};},
   (j,{from})=>{const rows=lnz.field15110,out=lnz.field8dc[lnz.field8+j];rows[j*14+4]=source.fielddfd4[from];rows[j*14+5]=source.fielde7d4[from];if(wear(out,from))rows[j*14+12]=out.field0;});
  spots(lnz,source,done,wearable);
  if(range)proportions(lnz,source,parts,range);
  return done.size>0||range!==null&&parts.size>0;
 }
 // DoLnzMate's finish for one young (native-lnz-offspring-appearance.js), its adult pass and then its young one, or
 // null when every part keeps the young's own look. seed: the young's; mother: the parent who carries it; father: the
 // other; maternal, paternal: the litter genome's two chromosomes 2. The father's side is the father himself for a
 // litter of two kinds (fresh), his adult LnZ for the adult pass and his young one for the young pass; else, and when
 // his LnZ is of another skeleton, the look kept on that side. The mother's side is the look kept on hers. The young's
 // kind is its mother's: the ranges of its proportions are that kind's, for an LnZ of that kind's family.
 function finish({seed,mother,father,fresh,maternal,paternal}){
  const kept=[nativeAffinityLooksColours(geneZero(maternal)),nativeAffinityLooksColours(geneZero(paternal))],exact=fresh?aggregateOf(father):null;
  const sides=nativeAffinityLooksChoice(seed,(side,part)=>side===1&&exact!==null||kept[side]?.[part]!=null);
  if(sides.every(side=>side===null))return null;
  const parts=side=>new Set(sides.flatMap((own,part)=>own===side?[part]:[])),bunny=nativePigBunnyBreed(world,mother)==='Bunny.cat',kind=nativeBehaviorSpecies(mother),ranges=NATIVE_AFFINITY_LOOKS_STOCK_RANGES[kind]??null,family={catz:1,dogz:2}[kind];let pass=0;
  return function mixedLooksFinish(receiver){
   const age=pass++,source=exact?.[age===0?'field1e274':'field3c4e8'];if(!usable(receiver))return;
   const range=ranges!==null&&receiver.field18===family?ranges[age===0?'adult':'young']:null;
   const first=kept[0]!==null&&paintColours(receiver,kept[0],parts(0)),second=usable(source)?paintExact(receiver,source,parts(1),{bunny,range}):kept[1]!==null&&paintColours(receiver,kept[1],parts(1));
   if(first||second)helpers.setValid(receiver);
  };
 }
 return{writeGene,finish};
}
