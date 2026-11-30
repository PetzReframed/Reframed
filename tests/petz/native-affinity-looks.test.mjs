// Behavior Options > Affinity Goals, Mixed looks (port addition, docs/petz/pets/affinity.md "Mixed looks";
// web/petz/native-affinity-looks.js). The ball map between the dog family and the cat family is held against the
// original's ball trees (XSkeleton: cat root 2 at 0x5aaf70, dog root 48 at 0x5ab148; read from Petz 5.exe when
// PETZ_GAME_DIR names the installation) and its body areas. The look a genome keeps reads back exactly and no other
// value reads as one. A young's finish changes the colour, the outline colour, the texture and the spots of coat balls,
// part by part, and the proportions and tail sizes of those parts within its kind's stock ranges (rebuilt here from the
// tracked breed files), the same for the same seed, with no draw of the game's random stream; the skeletons' rest poses
// turn no ball; and a young of two kinds keeps the eye pair of the side its eye gene came from. The pets and LnZ here are
// plain stand-ins; the breed and skeleton files read are the tracked ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_BASE_BODY_AREAS} from '../../web/petz/native-lnz-ball-groups.js';
import {NATIVE_AFFINITY_LOOKS_PAIRS,NATIVE_AFFINITY_LOOKS_EAR_TIPS,NATIVE_AFFINITY_LOOKS_PARTS,NATIVE_AFFINITY_LOOKS_RESTORED_TEXTURES,NATIVE_AFFINITY_LOOKS_STOCK_RANGES,NATIVE_AFFINITY_LOOKS_TAILS,nativeAffinityLooksEnlargement,nativeAffinityLooksPart,nativeAffinityLooksSources,nativeAffinityLooksGene,nativeAffinityLooksColours,nativeAffinityLooksPartColours,nativeAffinityLooksChoice,createNativeAffinityLooks} from '../../web/petz/native-affinity-looks.js';
import {decodeRawFrameDirectory} from '../../web/petz/raw-frame-directory.js';
import {decodeRawBallFrame} from '../../web/petz/raw-frame-data.js';
import {createNativePhenotypeMixHelpers} from '../../web/petz/native-phenotype-mix-helpers.js';
import {createNativeGenomeStartup,nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzOffspringAppearance,nativePigPartSources} from '../../web/petz/native-lnz-offspring-appearance.js';
import {createNativeLnzAppearanceSelection} from '../../web/petz/native-lnz-appearance-selection.js';
import {nativeAffinityRules} from '../../web/petz/native-affinity-rules.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';

// XSkeleton's rows as the original holds them, [ball, its parent] (-1: the root), 8 bytes each.
const rows=text=>text.trim().split(/\s+/).map(row=>row.split(':').map(Number));
const CAT_TREE=rows(`0:32 4:24 8:24 9:8 12:38 14:24 16:22 17:22 18:22 22:63 25:3 27:14 30:24 32:25 34:41 38:6 63:12 41:0 49:34 50:34 51:34
 1:33 5:24 10:24 11:10 13:39 15:24 19:23 20:23 21:23 23:64 26:3 28:15 31:24 33:26 35:42 39:6 64:13 42:1 52:35 53:35 54:35
 2:-1 3:2 6:2 7:29 24:36 29:40 36:6 37:40 40:24 43:3 44:43 45:44 46:45 47:46 48:47 55:40 56:40`);
const DOG_TREE=rows(`0:16 1:52 2:52 3:52 4:6 5:6 6:52 7:18 8:52 9:13 10:13 11:13 12:0 13:23 14:8 15:52 16:19 17:55 18:50 19:49 20:12 21:12
 22:12 23:7 24:40 25:52 26:52 27:52 28:30 29:30 30:52 31:42 32:52 33:37 34:37 35:37 36:24 37:47 38:32 39:52 40:43 41:55 42:50 43:49
 44:36 45:36 46:36 47:31 48:-1 49:48 50:48 51:53 52:54 53:56 54:50 55:56 56:52 57:49 58:57 59:58 60:59 61:60 62:61 63:56 64:56`);
const balls=Array.from({length:67},(_,i)=>i);

test('the ball map: 53 pairs, one to one, each in one body area and one place of the original\'s ball trees; the ear tips; the balls left out',()=>{
 const cat=new Map(CAT_TREE),dog=new Map(DOG_TREE),pairs=NATIVE_AFFINITY_LOOKS_PAIRS,tips=NATIVE_AFFINITY_LOOKS_EAR_TIPS,toDog=new Map(pairs),toCat=new Map(pairs.map(([c,d])=>[d,c]));
 assert.equal(pairs.length,53);assert.equal(toDog.size,53,'no cat ball twice');assert.equal(toCat.size,53,'no dog ball twice');
 assert.ok(Object.isFrozen(pairs)&&pairs.every(pair=>Object.isFrozen(pair))&&Object.isFrozen(tips));
 assert.deepEqual(tips,[[9,[4,5]],[11,[28,29]]]);
 // Each pair, and each ear tip with its two dog balls, in one body area of 5aab44 and 5aad5c.
 for(const [c,d] of pairs)assert.equal(NATIVE_BASE_BODY_AREAS.cat[c],NATIVE_BASE_BODY_AREAS.dog[d],`${c} and ${d}`);
 for(const [c,dogs] of tips)for(const d of dogs)assert.equal(NATIVE_BASE_BODY_AREAS.cat[c],NATIVE_BASE_BODY_AREAS.dog[d],`ear tip ${c} and ${d}`);
 // The roots are a pair (the bellies), and for every pair the nearest ancestors that have a partner are partners: the
 // two trees agree on the map. (A cat's toes hang from its knuckle, which has none, and so from the foot.)
 const up=(tree,ball,partners)=>{for(let p=tree.get(ball);p!==undefined&&p!==-1;p=tree.get(p))if(partners.has(p))return p;return -1;};
 assert.deepEqual([CAT_TREE.find(([,p])=>p===-1)[0],DOG_TREE.find(([,p])=>p===-1)[0]],[2,48]);assert.equal(toDog.get(2),48);
 for(const [c,d] of pairs){const pc=up(cat,c,toDog),pd=up(dog,d,toCat);assert.equal(pc===-1?-1:toDog.get(pc),pd,`${c} and ${d}: their parents ${pc} and ${pd}`);}
 for(const [c,dogs] of tips)for(const d of dogs)assert.equal(toDog.get(up(cat,c,toDog)),up(dog,d,toCat),`ear tip ${c} and ${d}: one ear base`);
 // Every ball is in a pair, an ear tip, or left out (keeping the young's own look): the cat's cheeks, knuckles and
 // whiskers, the dog's brows and nostrils, and both utility balls.
 assert.deepEqual(balls.filter(ball=>!toDog.has(ball)&&!tips.some(([c])=>c===ball)),[4,5,34,35,57,58,59,60,61,62,65,66]);
 assert.deepEqual(balls.filter(ball=>!toCat.has(ball)&&!tips.some(([,dogs])=>dogs.includes(ball))),[1,2,3,17,25,26,27,41,65,66]);
 // The trees: 59 cat balls (no whiskers or utility balls) and 65 dog balls (no utility balls), each once, one root.
 for(const [tree,count,missing] of [[CAT_TREE,59,[57,58,59,60,61,62,65,66]],[DOG_TREE,65,[65,66]]]){
  assert.equal(tree.length,count);assert.equal(new Set(tree.map(([ball])=>ball)).size,count);assert.equal(tree.filter(([,p])=>p===-1).length,1);
  assert.deepEqual(balls.filter(ball=>!tree.some(([own])=>own===ball)),missing);
 }
});
// The file offset of a virtual address of Petz 5.exe, through its PE section table.
function fileOffset(exe,address){
 const view=new DataView(exe.buffer,exe.byteOffset,exe.byteLength),pe=view.getUint32(0x3c,true),sections=view.getUint16(pe+6,true),optional=view.getUint16(pe+20,true),rva=address-view.getUint32(pe+52,true);
 for(let i=0,at=pe+24+optional;i<sections;i++,at+=40){const start=view.getUint32(at+12,true),size=Math.max(view.getUint32(at+8,true),view.getUint32(at+16,true));if(rva>=start&&rva<start+size)return rva-start+view.getUint32(at+20,true);}
 throw Error('The address is in no section.');
}
test('the trees are the original\'s: XSkeleton\'s tables of Petz 5.exe, the cat\'s 59 rows at 0x5aaf70 and the dog\'s 65 at 0x5ab148',{skip:process.env.PETZ_GAME_DIR?false:'PETZ_GAME_DIR names the original Petz 5 installation; without it the executable\'s ball trees are not read.'},()=>{
 const exe=readFileSync(join(process.env.PETZ_GAME_DIR,'Petz 5.exe'));
 assert.equal(createHash('sha256').update(exe).digest('hex'),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');
 const table=(address,count)=>{const at=fileOffset(exe,address),view=new DataView(exe.buffer,exe.byteOffset+at,count*8);return Array.from({length:count},(_,i)=>[view.getInt32(i*8,true),view.getInt32(i*8+4,true)]);};
 assert.deepEqual(table(0x5aaf70,59),CAT_TREE);assert.deepEqual(table(0x5ab148,65),DOG_TREE);
});

test('the parts of the body by the original\'s categories, and the ball of the other family each ball takes its look from',()=>{
 assert.deepEqual(NATIVE_AFFINITY_LOOKS_PARTS,['ears','head','feet','legs','tail','body']);
 const part=(family,ball)=>NATIVE_AFFINITY_LOOKS_PARTS[nativeAffinityLooksPart(family,ball)]??null;
 assert.deepEqual([24,36,29,40,8,9,22,41,0,38,43,2,57,55,65].map(ball=>part('cat',ball)),['head','head','head','head','ears','ears','feet','feet','legs','legs','tail','body',null,null,null]);
 assert.deepEqual([52,54,53,56,1,4,13,12,0,18,57,48,63,65].map(ball=>part('dog',ball)),['head','head','head','head','head','ears','feet','feet','legs','legs','tail','body',null,null]);
 const dogFromCat=nativeAffinityLooksSources('dog','cat'),catFromDog=nativeAffinityLooksSources('cat','dog');
 assert.deepEqual([dogFromCat.size,catFromDog.size],[57,55]);
 assert.deepEqual([4,5,28,29,6,52,57,15].map(ball=>dogFromCat.get(ball)),[9,9,11,11,8,24,43,30],'a dog\'s ear tips both from the cat\'s, its jowl from the cat\'s');
 assert.deepEqual([9,11,8,24,43].map(ball=>catFromDog.get(ball)),[4,28,6,52,57],'a cat\'s ear tip from the first of the dog\'s');
 for(const family of ['cat','dog']){const same=nativeAffinityLooksSources(family,family);assert.ok([...same].every(([a,b])=>a===b),family+': a look of its own family, ball for ball');assert.deepEqual([...same.keys()],[...nativeAffinityLooksSources(family,family==='cat'?'dog':'cat').keys()]);}
});

test('a look kept in a genome reads back exactly; no other value of gene 0 reads as one',()=>{
 const allele=(gene,flag12=0)=>({field4:gene.value,field8:gene.variation,flag12});
 for(const colours of [[10,23,34,43,54,63],[255,0,128,1,200,93],[null,24,null,null,null,77],[12,null,null,null,null,null],[null,null,null,null,null,255]]){
  const gene=nativeAffinityLooksGene(colours);assert.ok(gene.value>0&&gene.value>>>24===0x4c,'a positive value marked 0x4c');
  assert.deepEqual(nativeAffinityLooksColours(allele(gene)),colours);assert.equal(nativeAffinityLooksColours(allele(gene,1)),null,'a set of bits keeps no look');
 }
 assert.equal(nativeAffinityLooksGene(Array(6).fill(null)),null,'no part, no look');
 // A new allele (-1), the values the original and the port write from gene 1 on, and every broken look: none.
 const good=nativeAffinityLooksGene([10,20,30,40,50,60]);
 for(const [field4,field8] of [[-1,0],[0,0],[100,0],[42,123456],[0x4c000000,0],[good.value|1<<22,good.variation],[good.value^0x01000000,good.variation],[good.value&~(1<<16),good.variation],[good.value&~(1<<21),good.variation]])
  assert.equal(nativeAffinityLooksColours({field4,field8,flag12:0}),null,`${field4}, ${field8}`);
 assert.equal(nativeAffinityLooksColours(null),null);
});

test('the look of an LnZ by part: the colour most of its coat balls have, the first met on a tie; none for another skeleton',()=>{
 // A cat: ears 105 with their tips 35 (a tie, 105 first), the head 105 with eyes, irises and nose of no colour group,
 // the feet 35, the legs 103, the tail 103 at its base and 35 at its tip (a tie), the body 107; whiskers and tongue in
 // no part.
 const plain=new Set([14,15,27,28,37]),colour=ball=>plain.has(ball)?201:[9,11].includes(ball)?35:[2,3,6].includes(ball)?107:[46,47,48].includes(ball)?35:NATIVE_BASE_BODY_AREAS.cat[ball]===13?103:[4,5,6,7].includes(NATIVE_BASE_BODY_AREAS.cat[ball])?35:[2,3,9,10].includes(NATIVE_BASE_BODY_AREAS.cat[ball])?103:105;
 const lnz=(species,count=67)=>({field8:count,field18:species,fieldf7d4:Int32Array.from({length:512},(_,ball)=>plain.has(ball)?-1:2),fielddfd4:Int32Array.from({length:512},(_,ball)=>colour(ball))});
 assert.deepEqual(nativeAffinityLooksPartColours(lnz(1)),[105,105,35,103,103,107]);
 assert.equal(nativeAffinityLooksPartColours(lnz(1,66)),null,'another count of base balls');assert.equal(nativeAffinityLooksPartColours(lnz(0)),null,'no family');
 const none=lnz(2);none.fieldf7d4.fill(-1);assert.deepEqual(nativeAffinityLooksPartColours(none),Array(6).fill(null),'no coat ball, no colour');
});

test('the choice of parts: from the young\'s own seed, even odds for each part and between two sides, the same for the same seed',()=>{
 const father=side=>side===1,both=()=>true;
 assert.deepEqual(nativeAffinityLooksChoice(1234,father),nativeAffinityLooksChoice(1234,father),'the same seed, the same choice');
 assert.deepEqual(nativeAffinityLooksChoice(1234,()=>false),Array(6).fill(null),'no side has a look: the young\'s own');
 const counts=NATIVE_AFFINITY_LOOKS_PARTS.map(()=>({own:0,0:0,1:0}));
 for(let seed=1;seed<=4000;seed++)nativeAffinityLooksChoice(seed,both).forEach((side,part)=>counts[part][side===null?'own':side]++);
 for(const [part,{own,0:mother,1:dad}] of counts.entries()){const name=NATIVE_AFFINITY_LOOKS_PARTS[part];assert.ok(own>1600&&own<2400,`${name}: its own look ${own} times in 4000`);assert.ok(mother>700&&mother<1300&&dad>700&&dad<1300,`${name}: the two sides ${mother} and ${dad} times`);}
 // A side without a look for a part leaves that part the young's own; the other parts are chosen as before.
 for(let seed=1;seed<=200;seed++){const all=nativeAffinityLooksChoice(seed,father);assert.deepEqual(nativeAffinityLooksChoice(seed,(side,part)=>side===1&&part!==4),all.map((side,part)=>part===4?null:side));}
});

// A texture of a list: a texture storage's path (+18).
const texture=path=>({field18:Uint8Array.from([...path,'\0'].map(c=>c.charCodeAt(0)))});
// A plain LnZ of a family (species 1 cat, 2 dog) as MixTraits leaves it: 67 base balls and twelve added balls (ten
// utility balls, then one on the head and one on the tail's base), colours and outline colours from `base`, fuzz and
// outline types, every ball a coat ball (colour group 3) but the eyes, the irises as its eye balls (+8a8, +8ac, coat
// balls here, which the eye gene colours all the same), the texture list `textures`, each base ball wearing its first
// or second texture in turn, the proportions `shape` (+118d8 to +118f8) and size offsets (+1d270) `sizes`.
const EYE_BALLS={1:[27,28],2:[14,38]};
const SHAPE=Object.freeze({field118d8:1,field118dc:2,field118e0:103,field118e4:4,field118e8:5,field118ec:106,field118f0:-6,field118f4:107,field118f8:-7});
function plainLnz(world,{species,base,textures,shape={},sizes=i=>i%7-3}){
 const head=species===1?24:52,tail=species===1?43:57,eyes=species===1?[14,15]:[8,32],ints=at=>Int32Array.from({length:512},(_,i)=>at(i)),added=12;
 const lnz={field0:{address:0x5aa99c},field4:1,field8:67,fieldc:added,field10:added,field18:species,field8a8:EYE_BALLS[species][0],field8ac:EYE_BALLS[species][1],field8b8:null,field3214:null,fieldffd8:new Int32Array(15),fieldffd4:0,field1510c:0,
  ...SHAPE,...shape,field1d270:ints(sizes),
  fieldd7d4:ints(i=>base+i%90),fielddfd4:new Int32Array(512),fielde7d4:ints(i=>base+100+i%40),fieldefd4:ints(i=>i%3-1),fieldf7d4:ints(i=>eyes.includes(i)?-1:3),field1ca70:ints(i=>i%4),field74:new Int32Array(512),
  field15110:new Int32Array(added*14),field8cc:{field0:[...textures],field4:textures.length,field8:textures.length},
  field8dc:Array.from({length:512},(_,i)=>({field0:i<67?i%2:-1,field4:1,flag4:1,field8:{field0:[],field4:0,field8:0}}))};
 for(let j=0;j<added;j++)lnz.field15110.set([j<10?0:j===10?head:tail,0,0,0,base+200+j,base+250+j,1,j<10?-1:3,0,1,0,-1,j<10?-1:0,0],j*14);
 createNativePhenotypeMixHelpers(world).setValid(lnz);return lnz;
}
// A ball's paint rows of a stand-in: records of the fields the finish reads (+34 texture, +48 colour group).
const paintBall=(lnz,ball,rows)=>{lnz.field8dc[ball].field8={field0:rows.map(row=>({...row})),field4:rows.length,field8:rows.length};};
// The finish's world: the game's base module answers `found` (module:NAME:TYPE), +4c adds a source texture to the
// young's list as ByTexture 488230 does, +60 a paint row to a ball as AddPaintBall 488e30 does (its colour group the one
// given), and the game's random stream may not be drawn.
function looksWorld({found=['REZ:HAIR10:BMP'],own=null}={}){
 const calls=[],paints=[],world={nativePigsBunnies:true,getShlGlobals:()=>({field518:'rez'}),nextRandom:()=>assert.fail('a draw of the game\'s random stream'),
  ...(own?{getRawMemoryLibraryHandles:()=>[own,null]}:{}),
  findResource:(module,name,type)=>found.includes(`${String(module).toUpperCase()}:${name.toUpperCase()}:${type.toUpperCase()}`)?{module,name}:null,
  invokeNativePhenotypeMixHelperVirtual(receiver,_table,slot,...args){
   if(slot===0x60){const [ball,row,area,,automatic,group]=args;assert.deepEqual([automatic,group],[0,-1],'his colour kept');paints.push([ball,row]);const vector=receiver.field8dc[ball].field8;vector.field0=[...vector.field0.slice(0,vector.field4),{...row,field48:area}];vector.field4++;vector.field8=vector.field4;return;}
   assert.equal(slot,0x4c,'a texture is added only through +4c or with a paint row');const [out,ball,source]=args;calls.push(ball);
   const index=source.field8dc[ball].field0,shared=index<0?null:source.field8cc.field0[index];let at=shared===null?-1:receiver.field8cc.field0.indexOf(shared);
   if(shared!==null&&at<0){receiver.field8cc.field0.push(shared);at=receiver.field8cc.field4++;receiver.field8cc.field8=receiver.field8cc.field4;}
   out.field0=at;out.flag4=source.field8dc[ball].field4&255;}};
 return{world,calls,paints};
}
// The proportions of an LnZ as the finish reads and writes them.
const PROPORTION_FIELDS=Object.freeze({ears:['field118e0'],head:['field118ec','field118f0','field118dc'],feet:['field118f4','field118f8'],legs:['field118e4','field118e8'],body:['field118d8']});
// What the finish makes of the other parent's proportions of the parts chosen, for a young of a kind with ranges.
function expectedShape(source,parts,range,family){
 const clamp=(value,[low,high])=>Math.max(low,Math.min(high,value)),out={};
 if(parts.has(0))out.field118e0=clamp(source.field118e0,range.ears);
 if(parts.has(1)){const head=clamp(nativeAffinityLooksEnlargement(source.field118ec,source.field118f0),range.head);Object.assign(out,{field118ec:head,field118f0:100-head,field118dc:clamp(source.field118dc,range.face)});}
 if(parts.has(2)){const feet=clamp(nativeAffinityLooksEnlargement(source.field118f4,source.field118f8),range.feet);Object.assign(out,{field118f4:feet,field118f8:100-feet});}
 if(parts.has(3))Object.assign(out,{field118e4:clamp(source.field118e4,range.legs[0]),field118e8:clamp(source.field118e8,range.legs[1])});
 if(parts.has(5))out.field118d8=clamp(source.field118d8,range.body);
 const tail=parts.has(4)?NATIVE_AFFINITY_LOOKS_TAILS[family].map((ball,i)=>[ball,clamp(source.field1d270[nativeAffinityLooksSources(family,source.field18===1?'cat':'dog').get(ball)],range.tail[i])]):[];
 return{fields:out,tail};
}
const shapePaths=(parts,family)=>[...[...parts].flatMap(part=>PROPORTION_FIELDS[NATIVE_AFFINITY_LOOKS_PARTS[part]]??[]),...(parts.has(4)?NATIVE_AFFINITY_LOOKS_TAILS[family].map(ball=>`field1d270[${ball}]`):[])];
// Every value of a plain LnZ, and the paths at which two of them differ.
const plain=value=>ArrayBuffer.isView(value)?Array.from(value):Array.isArray(value)?value.map(plain):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,plain(v)])):value;
function differences(a,b,path='',out=[]){
 if(Array.isArray(a)&&Array.isArray(b))for(let i=0;i<Math.max(a.length,b.length);i++)differences(a[i],b[i],`${path}[${i}]`,out);
 else if(a&&b&&typeof a==='object'&&typeof b==='object')for(const key of new Set([...Object.keys(a),...Object.keys(b)]))differences(a[key],b[key],path?`${path}.${key}`:key,out);
 else if(a!==b)out.push(path);
 return out;
}
// What a painted ball may change: its colour (and the copy setValid makes), its outline colour and its texture; an
// added ball's in its definition row too.
const paintedPaths=(balls,added)=>[...balls,...added.map(j=>67+j)].flatMap(ball=>['fieldd7d4','fielddfd4','fielde7d4'].map(key=>`${key}[${ball}]`).concat([`field8dc[${ball}].field0`,`field8dc[${ball}].flag4`])).concat(added.flatMap(j=>[4,5,12].map(k=>`field15110[${j*14+k}]`)));
const firstSeed=accept=>{for(let seed=1;seed<100000;seed++)if(accept(nativeAffinityLooksChoice(seed,side=>side===1)))return seed;throw Error('no such seed');};

test('a litter of two kinds: the father\'s colour, outline colour, texture and proportions on the parts chosen, through the map, and nothing else changes; the young pass takes the same parts from his young LnZ',()=>{
 const {world,calls}=looksWorld(),hers=[texture('\\art\\textures\\hair3.bmp'),texture('\\art\\textures\\hair3.bmp')],his=[texture('\\art\\textures\\hair10.bmp'),texture('\\art\\textures\\nothere.bmp')];
 // His proportions and tail sizes reach past the dogs' ranges, so the ranges show.
 const shape={field118e0:55,field118dc:20,field118e4:25,field118e8:-20,field118ec:130,field118f0:0,field118f4:60,field118f8:10,field118d8:40},sizes=i=>(i-40)*12;
 const aggregate={field1e274:plainLnz(world,{species:1,base:300,textures:his,shape,sizes}),field3c4e8:plainLnz(world,{species:1,base:600,textures:his,shape,sizes})};
 const mother={execution:{field0:{address:0x5b92d8}}},father={execution:{field0:{address:0x5b88c0},field4b64:{field1414:aggregate}}};
 // A seed whose young takes its head and tail from its father and keeps a part of its own.
 const seed=firstSeed(choice=>choice[1]===1&&choice[4]===1&&choice.includes(null)),chosen=new Set(nativeAffinityLooksChoice(seed,side=>side===1).flatMap((side,part)=>side===1?[part]:[]));
 const finish=createNativeAffinityLooks(world).finish({seed,mother,father,fresh:true,maternal:null,paternal:null});assert.equal(finish.name,'mixedLooksFinish');
 const map=nativeAffinityLooksSources('dog','cat'),results=[];
 for(const [pass,source] of [['adult',aggregate.field1e274],['young',aggregate.field3c4e8]]){
  const lnz=plainLnz(world,{species:2,base:10,textures:hers}),before=plain(lnz);calls.length=0;finish(lnz);const after=plain(lnz);
  const painted=[...map].filter(([ball,from])=>chosen.has(nativeAffinityLooksPart('dog',ball))&&lnz.fieldf7d4[ball]>=0&&source.fieldf7d4[from]>=0&&!EYE_BALLS[2].includes(ball));
  assert.ok(painted.length>=10&&painted.some(([ball])=>ball===52)&&painted.some(([ball])=>ball===57),pass);
  // Each painted ball: its partner's colour and outline colour, and his texture where the young's modules find it
  // (hair10, in the game's base module); where they do not (nothere), its own.
  for(const [ball,from] of painted){
   assert.deepEqual([lnz.fieldd7d4[ball],lnz.fielddfd4[ball],lnz.fielde7d4[ball]],[source.fielddfd4[from],source.fielddfd4[from],source.fielde7d4[from]],`${pass}: ball ${ball} from ${from}`);
   assert.equal(lnz.field8dc[ball].field0,source.field8dc[from].field0===0?lnz.field8cc.field0.indexOf(his[0]):before.field8dc[ball].field0,`${pass}: ball ${ball}'s texture`);
  }
  assert.deepEqual(EYE_BALLS[2].map(ball=>[lnz.fieldd7d4[ball],lnz.fielde7d4[ball]]),EYE_BALLS[2].map(ball=>[before.fieldd7d4[ball],before.fielde7d4[ball]]),pass+': the eye balls keep the eye gene\'s colours, in the head chosen');
  const added=j=>Array.from(lnz.field15110.subarray(j*14,j*14+14));
  assert.deepEqual([added(10)[4],added(10)[5],added(10)[12]],[source.fielddfd4[24],source.fielde7d4[24],lnz.field8cc.field0.indexOf(his[0])],pass+': the added ball on the head, from the cat\'s head');
  assert.deepEqual([added(11)[4],added(11)[5],added(11)[12]],[source.fielddfd4[43],source.fielde7d4[43],0],pass+': the added ball on the tail, its own texture kept');
  // His proportions of the parts chosen within the dogs' ranges at this age, his tail's sizes along the chain.
  const range=NATIVE_AFFINITY_LOOKS_STOCK_RANGES.dogz[pass],{fields,tail}=expectedShape(source,chosen,range,'dog');
  assert.deepEqual(Object.fromEntries(Object.keys(fields).map(key=>[key,lnz[key]])),fields,pass+': his proportions, within range');
  assert.deepEqual(tail.map(([ball])=>[ball,lnz.field1d270[ball]]),tail,pass+': his tail sizes, within range');
  // Nothing else: no count, other size, position, fuzz, outline type, colour group, category, other row field or paint.
  const allowed=new Set([...paintedPaths(painted.map(([ball])=>ball),[10,11]),...shapePaths(chosen,'dog')]);
  assert.deepEqual(differences(before,after).filter(path=>!allowed.has(path)&&!path.startsWith('field8cc.')),[],pass+': only colours, outline colours, textures and the parts\' proportions');
  assert.deepEqual(after.field8cc.field0.slice(0,before.field8cc.field0.length),before.field8cc.field0,pass+': the texture list only grows');assert.equal(lnz.field8cc.field0.length,hers.length+1,pass+': by his one texture found');
  assert.ok(calls.length>0&&calls.every(ball=>painted.some(([,from])=>from===ball)&&source.field8dc[ball].field0===0),pass+': +4c for found textures of painted balls only');
  results.push(painted.map(([ball])=>ball));
 }
 assert.deepEqual(results[1],results[0],'the young LnZ: the same balls');
 // The same seed again: the same young, ball for ball.
 const one=plainLnz(world,{species:2,base:10,textures:hers}),two=plainLnz(world,{species:2,base:10,textures:hers});
 for(const lnz of [one,two])createNativeAffinityLooks(world).finish({seed,mother,father,fresh:true,maternal:null,paternal:null})(lnz);
 assert.deepEqual(plain(one),plain(two),'the same seed, the same young');
 // A father's LnZ of another skeleton: nothing to take, and the young is left as it was.
 const odd={execution:{field0:{address:0x5b88c0},field4b64:{field1414:{field1e274:{...aggregate.field1e274,field8:66},field3c4e8:{...aggregate.field3c4e8,field8:66}}}}};
 const lnz=plainLnz(world,{species:2,base:10,textures:hers}),before=plain(lnz);createNativeAffinityLooks(world).finish({seed,mother,father:odd,fresh:true,maternal:null,paternal:null})(lnz);assert.deepEqual(differences(before,plain(lnz)),[]);
});

test('a texture is laid on only where the young\'s own modules or the game\'s base module find it; the Bunny\'s restored COTTONGREY only on a bunny',async()=>{
 const BUNNY=(await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Bunny.cat'))).vtable;
 // The restored textures are the BMP rows of the port's restoration (native-texture-resources.js PETZ4_RESTORED).
 const resources=readFileSync(new URL('../../web/petz/native-texture-resources.js',import.meta.url),'utf8');
 assert.deepEqual([...resources.matchAll(/"BMP:([A-Z0-9_]+)"/g)].map(match=>match[1]),[...NATIVE_AFFINITY_LOOKS_RESTORED_TEXTURES]);
 // The father here is of the cat family too, so each ball takes the look of the same ball of his.
 const seed=firstSeed(choice=>choice[1]===1),run=({mother,textures,found,own=null})=>{
  const {world,calls}=looksWorld({found,own}),father={execution:{field0:{address:0x5b88c0},field4b64:{field1414:{field1e274:plainLnz(world,{species:1,base:300,textures})}}}};
  const lnz=plainLnz(world,{species:1,base:10,textures:[texture('\\art\\textures\\hair4.bmp'),texture('\\art\\textures\\hair4.bmp')]});if(own)lnz.field8b8={library:own};
  createNativeAffinityLooks(world).finish({seed,mother,father,fresh:true,maternal:null,paternal:null})(lnz);return{lnz,calls};};
 const grey=texture('\\art\\autobuild\\cottongrey.bmp'),stripes=texture('\\art\\textures\\stripe3.bmp');
 // Found, but restored for the Bunny: a cat keeps its own textures, a bunny wears it.
 const cat=run({mother:{execution:{field0:{address:0x5b88c0}}},textures:[grey,grey],found:['REZ:COTTONGREY:BMP']});assert.deepEqual(cat.calls,[]);assert.equal(cat.lnz.field8cc.field0.length,2);
 const bunny=run({mother:{execution:{field0:BUNNY}},textures:[grey,grey],found:['REZ:COTTONGREY:BMP']});assert.ok(bunny.calls.length>0);assert.ok(bunny.lnz.field8cc.field0.includes(grey));
 // In the young's own breed module: worn; in no module the young has: not.
 const mine=run({mother:{execution:{field0:{address:0x5b88c0}}},textures:[stripes,stripes],found:['MINE:STRIPE3:BMP'],own:'mine'});assert.ok(mine.calls.length>0);assert.ok(mine.lnz.field8cc.field0.includes(stripes));
 const theirs=run({mother:{execution:{field0:{address:0x5b88c0}}},textures:[stripes,stripes],found:['THEIRS:STRIPE3:BMP'],own:'mine'});assert.deepEqual(theirs.calls,[]);
 // The colours are the father's either way.
 assert.equal(cat.lnz.fieldd7d4[24],300+24);assert.equal(theirs.lnz.fieldd7d4[24],300+24);
});

// A chromosome 2 of a genome made by the port, its gene 0 holding a look of these colours (or none).
function chromosome(colours){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},g=createNativeGenomeStartup(null,world).construct(world.allocateNativePetConstruction(24)),c=heap.readPointer(heap.readPointer(g,0),8);
 if(colours){const gene=nativeGenomeValues(heap.readPointer(c,4))[0],look=nativeAffinityLooksGene(colours);gene.field4=look.value;gene.field8=look.variation;gene.flag12=0;}
 return c;
}
test('a look kept in the litter\'s genome: the colour of each part chosen on its coat balls and the added balls on them, nothing else; for a litter of one kind too; no finish without a look',()=>{
 const {world,calls}=looksWorld(),hers=[texture('\\art\\textures\\hair4.bmp'),texture('\\art\\textures\\hair4.bmp')],mother={execution:{field0:{address:0x5b88c0}}},father={execution:{field0:{address:0x5b88c0}}};
 assert.equal(createNativeAffinityLooks(world).finish({seed:7,mother,father,fresh:false,maternal:chromosome(null),paternal:chromosome(null)}),null,'no look on either side');
 // The mother's side keeps a head and a tail colour.
 const kept=[null,77,null,null,88,null],has=(side,part)=>side===0&&kept[part]!==null,seed=(()=>{for(let s=1;;s++){const c=nativeAffinityLooksChoice(s,has);if(c[1]===0&&c[4]===0)return s;}})();
 const finish=createNativeAffinityLooks(world).finish({seed,mother,father,fresh:false,maternal:chromosome(kept),paternal:chromosome(null)}),lnz=plainLnz(world,{species:1,base:10,textures:hers}),before=plain(lnz);finish(lnz);
 const painted=[...nativeAffinityLooksSources('cat','cat').keys()].filter(ball=>[1,4].includes(nativeAffinityLooksPart('cat',ball))&&lnz.fieldf7d4[ball]>=0&&!EYE_BALLS[1].includes(ball));
 for(const ball of painted)assert.equal(lnz.fieldd7d4[ball],kept[nativeAffinityLooksPart('cat',ball)],'ball '+ball);
 assert.deepEqual([lnz.field15110[10*14+4],lnz.field15110[11*14+4]],[77,88],'the added balls on the head and the tail');
 const allowed=new Set([...painted,67+10,67+11].flatMap(ball=>[`fieldd7d4[${ball}]`,`fielddfd4[${ball}]`]).concat([`field15110[${10*14+4}]`,`field15110[${11*14+4}]`]));
 assert.deepEqual(differences(before,plain(lnz)).filter(path=>!allowed.has(path)),[],'colours only: no outline colour or texture');assert.deepEqual(calls,[]);
 // A look on each side: each part from one or the other.
 const seen=new Set();for(let s=1;s<=60;s++){const f=createNativeAffinityLooks(world).finish({seed:s,mother,father,fresh:false,maternal:chromosome(Array(6).fill(60)),paternal:chromosome(Array(6).fill(90))});if(!f)continue;const l=plainLnz(world,{species:1,base:10,textures:hers});f(l);for(const ball of [24,43,2,8])seen.add(l.fieldd7d4[ball]);}
 assert.ok(seen.has(60)&&seen.has(90),'both sides\' colours show in the litter');
});

test('the LnZ genes\' readers begin at gene 2: gather, recombine, its mutation and BodyDef never read chromosome 2 gene 0',()=>{
 const source=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8'),inheritance=source('native-lnz-appearance-inheritance.js'),descriptor=source('native-lnz-appearance-descriptor.js'),traits=source('native-phenotype-mix-traits.js');
 assert.match(inheritance,/function gather\(body,context\)[\s\S]*?let index=2;/,'gather 4c7ca0');
 assert.match(inheritance,/function recombine\(body,context\)[\s\S]*?put\(40,2\);put\(0,0x2c\);let offset=40;/,'recombine 4c7f30: gene 2, at 40 bytes');
 assert.match(inheritance,/for\(let i=2;i<25;i\+\+\)\{if\(range\(/,'the mutation pass 4c80f0');
 assert.match(descriptor,/for\(let index=2;index<25;index\+\+\)/,'BodyDef 4c8260');
 assert.match(traits,/for\(let trait=1;trait<25;trait\+\+\)\{const selector=readArg\(\)/,'MixTraits 4899c0 reads the selector, not the genome');
});

// 4c7a30 for a dog that carries a cat's litter (the eye-pair fixture of native-eye-pair-inheritance.test.mjs): the eye
// colour gene from the father's side (the second roll), the litter's genome otherwise empty.
test('a young of two kinds: with Mixed looks its DoLnzMate has the looks finish and it keeps its father\'s eye pair when his side gave the eye colour; unticked, the carrier\'s as before, and no draw is added',()=>{
 const seed=firstSeed(choice=>choice.some(side=>side===1));
 for(const mixed of [false,true]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global6413d8:-1},alloc=world.allocateNativePetConstruction,selection=createNativeLnzAppearanceSelection(world);
  const object=()=>createNativeLnzObjectConstruction(world).view(alloc(0x5a764)),eyes=(lnz,species,pair)=>{lnz.field8=67;lnz.field18=species;[lnz.field8a8,lnz.field8ac]=species===1?[14,15]:[8,32];lnz.fielde7d4[lnz.field8a8]=pair[0];lnz.fielde7d4[lnz.field8ac]=pair[1];};
  const appearance=(species,adult,young)=>{const out=object();eyes(out.field1e274,species,adult);eyes(out.field3c4e8,species,young);return out;};
  const genome={field0:alloc(12),fieldc:alloc(12)};heap.writePointer(genome.field0,8,{});heap.writePointer(genome.fieldc,8,{});
  const mother={execution:{field0:{address:0x5b92d8},field3692:42,field3080:{},field4b64:{field1414:appearance(2,[20,120],[21,121]),field5bb90:genome,field5bbb4:{flag30:1}}}};
  const father={execution:{field0:{address:0x5b88c0},field3692:43,field3080:{},field4b64:{field1414:appearance(1,[110,130],[111,131]),field5bbb4:{flag30:1}}}};
  const draws=[(seed-1)*4,99*4,99*4],finishes=[];
  Object.assign(world,{nativeAffinityRules:nativeAffinityRules({pairs:['dogzCatzCourtship','dogzCatzMateScene','dogzCatzLitter',...(mixed?['mixedLooks']:[])]}),getNativeLnzOffspringAppearanceStackBytes:n=>new Uint8Array(n),
   nextRandom:()=>{assert.ok(draws.length,'a draw of its own');return draws.shift();},buildNativeLnzAppearanceDescriptor:(_body,s)=>{s.field30=selection.combineValue(s,12,1,21);},
   doNativeLnzMate:(adult,young,_s,_trait,finish)=>{finishes.push(finish?.name??null);eyes(adult,2,[1,2]);eyes(young,2,[3,4]);},prepareNativeOffspringLnzLibraries:()=>{}});
  const out=object();out.field5a760={};createNativeLnzOffspringAppearance(world).generate(out,mother,father,new Uint8Array(1),{});
  assert.equal(draws.length,0,'the draws of the original, no more');assert.equal(out.field5a75c,seed);assert.equal(heap.stackDiagnostics().frames,0);
  assert.deepEqual(finishes,[mixed?'mixedLooksFinish':null]);
  const pair=lnz=>[lnz.fielde7d4[lnz.field8a8],lnz.fielde7d4[lnz.field8ac]];
  assert.deepEqual([pair(out.field1e274),pair(out.field3c4e8)],mixed?[[110,130],[111,131]]:[[20,120],[21,121]],mixed?'the father\'s eyes, his side\'s eye gene':'the carrier\'s eyes');
 }
});

// Part mixing of a dog and a pig (native-lnz-offspring-appearance.js pigParts): by trait (3 ears, 4 head, 6 feet, 7 legs,
// 8 tail, 9 body, 10 the coat, 21 and 22 the markings), which rows are the Pig's; for each part the trait whose row it
// takes its colours from, or null for MixTraits'.
test('part mixing of a dog and a pig: the pig finish follows the parts that are the Pig\'s',()=>{
 const sources=pigs=>nativePigPartSources(trait=>pigs.includes(trait));
 assert.deepEqual(sources([4,6]),{coat:false,parts:[null,4,6,null,null,null],nostrils:4,spots:[]},'a dog\'s coat: the Pig\'s head and feet their own row\'s, with the nostrils');
 assert.deepEqual(sources([10,8,21]),{coat:true,parts:[3,4,6,7,10,9],nostrils:null,spots:[21]},'the Pig\'s coat: its tail the coat\'s, the dog\'s parts their own rows\'');
 assert.deepEqual(sources([]),{coat:false,parts:Array(6).fill(null),nostrils:null,spots:[]},'no part of the Pig\'s: nothing');
});

// The ranges table again, from the tracked breed files, by the rules its comment states (native-affinity-looks.js): the
// files of a kind's breed folders, a young file one some file names as its [Little one]; a section a file lacks is its
// [Default Linez File]'s (by file name), else the construction's default; every alternative of a variation block (a
// line from "#" starts one); the sections read as the port's own reader cuts them (custom-breed-file.js lnzSections:
// comments after ";" or "//" left out, a blank line or the next header ends a section, a name's first appearance kept).
const RESOURCES=new URL('../../resources/petz/',import.meta.url);
function sectionsOf(text){
 const sections=new Map();let current=null;
 for(const raw of text.split(/\r\n|\r|\n/)){
  if(!/[^ \t]/.test(raw)){current=null;continue;}
  const line=raw.split(/;|\/\//,1)[0].replace(/^[ \t]+|[ \t]+$/g,'');if(!line)continue;
  const header=/^\[([^\]]+)\]/.exec(line);
  if(header){const name=header[1].toLowerCase();current=null;if(!sections.has(name))sections.set(name,current=[[]]);continue;}
  if(current===null)continue;
  if(line.startsWith('#'))current.push([]);else current.at(-1).push(line);
 }
 return sections;
}
const numbersOf=line=>(line.match(/-?\d+/g)??[]).map(token=>Number(token)+0);
// A kind's breed folders: the folders of its breeds folder with LnZ files (the pig's and the bunny's restored-rows have
// none), as the URLs of those LnZ folders.
function breedFolders(kind){
 const folder=new URL(kind+'/',new URL('breeds/',RESOURCES));
 return readdirSync(folder,{withFileTypes:true}).filter(entry=>entry.isDirectory()).map(entry=>new URL(encodeURIComponent(entry.name)+'/lnz/',folder)).filter(lnz=>existsSync(lnz));
}
function breedFiles(kind){
 const files=new Map();
 for(const lnz of breedFolders(kind))for(const name of readdirSync(lnz).filter(name=>/\.lnz$/i.test(name)))files.set(name.toLowerCase(),sectionsOf(readFileSync(new URL(encodeURIComponent(name),lnz),'latin1')));
 return files;
}
function stockRanges(kind){
 const files=breedFiles(kind),first=(sections,name)=>sections.get(name)?.[0]?.[0]??null,file=row=>row.split(/[\\/]/).at(-1).toLowerCase();
 const young=new Set([...files.values()].map(sections=>first(sections,'little one')).filter(row=>row!==null).map(file));
 const parent=key=>{const row=first(files.get(key),'default linez file');return row!==null&&files.has(file(row))?file(row):null;};
 const DEFAULTS={'ear extension':[100],'face extension':[0],'body extension':[0],'leg extension':[0,0],'head enlargement':[100,0],'feet enlargement':[100,0]};
 const values=(key,name,count)=>{const own=files.get(key).get(name);if(own)return own.map(segment=>segment.flatMap(numbersOf)).filter(n=>n.length>=count).map(n=>n.slice(0,count));const up=parent(key);return up?values(up,name,count):[DEFAULTS[name]];};
 const sizes=(key,ball)=>{const own=files.get(key),out=[];if(own.has('ballz info')){const rows=own.get('ballz info').flat();if(rows.length>ball)out.push(numbersOf(rows[ball])[5]);}else{const up=parent(key);if(up)out.push(...sizes(up,ball));}
  for(const line of (own.get('ball size override')??[]).flat()){const n=numbersOf(line);if(n.length>=2&&n[0]===ball)out.push(n[1]);}return out;};
 const span=list=>[Math.min(...list),Math.max(...list)],within=([low,high],[least,most])=>[Math.max(low,least),Math.min(high,most)];
 const limit=index=>{const min={field0:0},max={field0:0},initial={field0:0};createNativeLnzAppearanceSelection({}).getRange({field70:{field14:1}},index,min,max,initial);return[min.field0,max.field0];};
 const tails=NATIVE_AFFINITY_LOOKS_TAILS[kind==='catz'?'cat':'dog'],out={};
 for(const age of ['adult','young']){
  const keys=[...files.keys()].filter(key=>young.has(key)===(age==='young')),all=(name,count,pick)=>keys.flatMap(key=>values(key,name,count).map(pick));
  out[age]={ears:span(all('ear extension',1,v=>v[0])),face:span(all('face extension',1,v=>v[0])),head:span(all('head enlargement',2,([a,b])=>nativeAffinityLooksEnlargement(a,b))),feet:span(all('feet enlargement',2,([a,b])=>nativeAffinityLooksEnlargement(a,b))),
   legs:[0,1].map(i=>within(span(all('leg extension',2,v=>v[i])),limit(23))),body:within(span(all('body extension',1,v=>v[0])),limit(24)),tail:tails.map(ball=>span(keys.flatMap(key=>sizes(key,ball))))};
  assert.equal(keys.length,16,`${kind} ${age}: the files`);
 }
 return out;
}
test('the stock ranges are the ones the tracked breed files of the cats and the dogs have, adult and young apart; the pig and the bunny, one breed each, have none',{skip:!['catz','dogz','pigz','bunnyz'].every(kind=>existsSync(new URL(kind+'/',new URL('breeds/',RESOURCES))))&&'Original breed files unavailable'},()=>{
 assert.deepEqual(stockRanges('catz'),NATIVE_AFFINITY_LOOKS_STOCK_RANGES.catz);
 assert.deepEqual(stockRanges('dogz'),NATIVE_AFFINITY_LOOKS_STOCK_RANGES.dogz);
 for(const kind of ['pigz','bunnyz']){assert.equal(breedFolders(kind).length,1,kind+': one stock breed');assert.equal(NATIVE_AFFINITY_LOOKS_STOCK_RANGES[kind],undefined);}
 assert.ok(Object.isFrozen(NATIVE_AFFINITY_LOOKS_STOCK_RANGES.dogz.adult.legs[0]),'frozen through');
 // The tails are the map's tail pairs, base to tip.
 assert.deepEqual(NATIVE_AFFINITY_LOOKS_TAILS.cat.map(ball=>nativeAffinityLooksSources('cat','dog').get(ball)),NATIVE_AFFINITY_LOOKS_TAILS.dog);
 // MixTraits' halving: (first - second + 100) / 2, toward zero; a pair it made already halves to itself.
 assert.deepEqual([nativeAffinityLooksEnlargement(120,0),nativeAffinityLooksEnlargement(85,-1),nativeAffinityLooksEnlargement(110,-10),nativeAffinityLooksEnlargement(-120,0)],[110,93,110,-10]);
});

// The first frame of a skeleton's first animation (its BHD and first BDT, tracked), by the port's readers.
const SKELETONS=Object.freeze({cat:'species/catz/animations/CAT',dog:'species/dogz/animations/DOG',bunny:'breeds/bunnyz/Bunny/animations/BN'});
function restPose(path){
 const read=name=>{const bytes=readFileSync(new URL(name,RESOURCES));return new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);},directory=decodeRawFrameDirectory(read(path+'.bhd'));
 return decodeRawBallFrame(read(path+'0.bdt'),directory.groups[0][0],directory.ballCount);
}
test('the rest pose of each skeleton turns no ball: in the first frame of the first animation of the cat\'s, the dog\'s (the pig\'s too) and the bunny\'s every rotation is 0, and the families share their axes, so a paint row means the same side of a mapped ball',{skip:!Object.values(SKELETONS).every(path=>existsSync(new URL(path+'.bhd',RESOURCES))&&existsSync(new URL(path+'0.bdt',RESOURCES)))&&'Original cat, dog and bunny animations unavailable'},()=>{
 const poses=Object.fromEntries(Object.entries(SKELETONS).map(([name,path])=>[name,restPose(path)]));
 for(const [name,pose] of Object.entries(poses)){assert.equal(pose.points.length,67,name);assert.ok(pose.rotations.every(r=>r[0]===0&&r[1]===0&&r[2]===0),name+': no ball turned');}
 // x + is the pet's left, y + down, z + toward the tail: each mapped ball on the same side, feet below the body, the
 // head in front of the chest, the chest in front of the rump, the tail's tip behind it.
 const side=x=>x>8?1:x<-8?-1:0;
 for(const [c,d] of NATIVE_AFFINITY_LOOKS_PAIRS)assert.equal(side(poses.cat.points[c][0]),side(poses.dog.points[d][0]),`${c} and ${d}: one side`);
 for(let ball=0;ball<67;ball++)assert.equal(side(poses.bunny.points[ball][0]),side(poses.cat.points[ball][0]),`bunny ${ball}: the cat's side`);
 for(const [name,{head,chest,butt,tip,foot,belly}] of [['cat',{head:24,chest:6,butt:3,tip:48,foot:41,belly:2}],['dog',{head:52,chest:50,butt:49,tip:62,foot:12,belly:48}],['bunny',{head:24,chest:6,butt:3,tip:48,foot:41,belly:2}]]){
  const z=ball=>poses[name].points[ball][2],y=ball=>poses[name].points[ball][1];
  assert.ok(z(head)<z(chest)&&z(chest)<z(butt)&&z(butt)<z(tip),name+': front to back');assert.ok(y(foot)>y(belly),name+': the feet below');
 }
});

test('the parts taken from the other parent take his proportions and tail sizes within the young\'s kind\'s ranges, adult and young apart; a born father\'s pairs as MixTraits made them; a pig or a bunny keeps its own',async()=>{
 const PIG=(await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Pig.dog'))).vtable,BUNNY=(await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Bunny.cat'))).vtable;
 const textures=[texture('\\art\\textures\\hair3.bmp'),texture('\\art\\textures\\hair3.bmp')],seed=firstSeed(choice=>choice.every(side=>side===1)),all=new Set([0,1,2,3,4,5]);
 const shape={field118e0:55,field118dc:20,field118e4:25,field118e8:-20,field118ec:130,field118f0:0,field118f4:60,field118f8:10,field118d8:40},sizes=i=>(i-40)*12;
 const young=(world,mother,father,species)=>{const finish=createNativeAffinityLooks(world).finish({seed,mother,father,fresh:true,maternal:null,paternal:null}),adult=plainLnz(world,{species,base:10,textures}),kit=plainLnz(world,{species,base:10,textures});finish(adult);finish(kit);return[adult,kit];};
 const fatherOf=(world,species,own=shape)=>({execution:{field0:{address:0x5b88c0},field4b64:{field1414:{field1e274:plainLnz(world,{species,base:300,textures,shape:own,sizes}),field3c4e8:plainLnz(world,{species,base:600,textures,shape:own,sizes})}}}});
 // A dog carrying a cat's litter, and a cat a dog's: each pass within its kind's range for its age.
 for(const [kind,motherTable,kidSpecies,fatherSpecies,family] of [['dogz',{address:0x5b92d8},2,1,'dog'],['catz',{address:0x5b88c0},1,2,'cat']]){
  const {world}=looksWorld(),father=fatherOf(world,fatherSpecies),lnzs=young(world,{execution:{field0:motherTable}},father,kidSpecies);
  for(const [age,lnz,source] of [['adult',lnzs[0],father.execution.field4b64.field1414.field1e274],['young',lnzs[1],father.execution.field4b64.field1414.field3c4e8]]){
   const range=NATIVE_AFFINITY_LOOKS_STOCK_RANGES[kind][age],{fields,tail}=expectedShape(source,all,range,family);
   assert.deepEqual(Object.fromEntries(Object.keys(fields).map(key=>[key,lnz[key]])),fields,`${kind} ${age}`);assert.deepEqual(tail.map(([ball])=>[ball,lnz.field1d270[ball]]),tail,`${kind} ${age}: the tail`);
   for(const [key,[low,high]] of [['field118e0',range.ears],['field118dc',range.face],['field118ec',range.head],['field118f4',range.feet],['field118e4',range.legs[0]],['field118e8',range.legs[1]],['field118d8',range.body]])assert.ok(lnz[key]>=low&&lnz[key]<=high,`${kind} ${age} ${key} ${lnz[key]}`);
   assert.deepEqual([lnz.field118ec+lnz.field118f0,lnz.field118f4+lnz.field118f8],[100,100],'each enlargement pair as MixTraits leaves it');
  }
 }
 // A born father's pairs (as MixTraits made them) give the young what his breed's pairs would.
 {const {world}=looksWorld(),raw=young(world,{execution:{field0:{address:0x5b92d8}}},fatherOf(world,1,{...shape,field118ec:130,field118f0:0,field118f4:60,field118f8:10}),2),born=young(world,{execution:{field0:{address:0x5b92d8}}},fatherOf(world,1,{...shape,field118ec:115,field118f0:-15,field118f4:75,field118f8:25}),2);
  assert.deepEqual(born.map(lnz=>[lnz.field118ec,lnz.field118f0,lnz.field118f4,lnz.field118f8]),raw.map(lnz=>[lnz.field118ec,lnz.field118f0,lnz.field118f4,lnz.field118f8]));}
 // A pig carrying a dog's litter and a bunny a cat's: their kinds have no range, so their proportions and tails stay.
 for(const [motherTable,kidSpecies,fatherSpecies] of [[PIG,2,2],[BUNNY,1,1]]){
  const {world}=looksWorld(),[adult,kit]=young(world,{execution:{field0:motherTable}},fatherOf(world,fatherSpecies),kidSpecies),own=plainLnz(world,{species:kidSpecies,base:10,textures});
  const head=kidSpecies===2?52:24;
  for(const lnz of [adult,kit]){assert.deepEqual(Object.keys(SHAPE).map(key=>lnz[key]),Object.keys(SHAPE).map(key=>own[key]),'its own proportions');assert.deepEqual(Array.from(lnz.field1d270),Array.from(own.field1d270),'its own sizes');assert.notEqual(lnz.fieldd7d4[head],own.fieldd7d4[head],'his colours all the same');}
 }
});

test('the spots of a painted ball are the other parent\'s: the young\'s own grouped paint gives way to his, out of any colour group, where its texture is found; other paint, and the paint of a part not chosen, stay',()=>{
 const {world,paints}=looksWorld(),his=[texture('\\art\\textures\\hair10.bmp'),texture('\\art\\textures\\nothere.bmp')],seed=firstSeed(choice=>choice[1]===1&&choice[4]===null);
 const source=plainLnz(world,{species:1,base:300,textures:his}),father={execution:{field0:{address:0x5b88c0},field4b64:{field1414:{field1e274:source}}}};
 paintBall(source,24,[{field48:2,field34:0,field38:44,name:'his spot'},{field48:-1,field34:-1,field38:244,name:'his nostril'},{field48:1,field34:1,field38:55,name:'his spot of a texture not found'}]);
 paintBall(source,43,[{field48:2,field34:0,field38:44,name:'his tail ring'}]);
 const lnz=plainLnz(world,{species:2,base:10,textures:[texture('\\art\\textures\\hair3.bmp'),texture('\\art\\textures\\hair3.bmp')]});
 paintBall(lnz,52,[{field48:3,field34:0,field38:66,name:'her spot'},{field48:-1,field34:-1,field38:1,name:'her mouth'}]);paintBall(lnz,57,[{field48:3,field34:0,field38:66,name:'her tail spot'}]);
 createNativeAffinityLooks(world).finish({seed,mother:{execution:{field0:{address:0x5b92d8}}},father,fresh:true,maternal:null,paternal:null})(lnz);
 const names=ball=>lnz.field8dc[ball].field8.field0.slice(0,lnz.field8dc[ball].field8.field4).map(row=>[row.name,row.field48]);
 assert.deepEqual(names(52),[['her mouth',-1],['his spot',-1]],'the head: her mouth, his spot out of any group');
 assert.deepEqual(paints.map(([ball,row])=>[ball,row.name]),[[52,'his spot']]);
 assert.deepEqual(names(57),[['her tail spot',3]],'the tail, not chosen, keeps her spot');
});
