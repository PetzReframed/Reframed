// Bunny coats (port addition; web/petz/native-bunny-coats.js). A new bunny's LnZ seed can be
// a coat code: one colour or one of four patterns. The port answers the read of bn.lnz for such a seed with BN.lnz
// rewritten as that coat (native-bunny-looks.js text), and every other seed keeps the merged classic looks.
// These tests need no game files except the one that reads the real BN.lnz of the project's tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {createNativeLnzParser} from '../../web/petz/native-lnz-parser.js';
import {createNativeLnzSections} from '../../web/petz/native-lnz-sections.js';
import {createNativeBunnyLooks,nativeBunnyAdoptionSeed} from '../../web/petz/native-bunny-looks.js';
import {NATIVE_BREED_STARTUP_EVIDENCE,admitNativeBreedChild} from '../../web/petz/native-breed-startup-values.js';
import {NATIVE_BUNNY_COAT_FUR,NATIVE_BUNNY_COAT_WHITE,NATIVE_BUNNY_COAT_COLORS,NATIVE_BUNNY_COAT_PURE,NATIVE_BUNNY_COAT_ADOPTION_PATTERNS,NATIVE_BUNNY_COAT_PATTERN_COLORS,NATIVE_BUNNY_COAT_PARTS,NATIVE_BUNNY_COAT_LAYOUTS,NATIVE_BUNNY_COAT_PATTERNS,NATIVE_BUNNY_COAT_AREAS,
 nativeBunnyCoatSeed,nativeBunnyCoat,isNativeBunnyCoatSeed,nativeBunnyAdoptionChoice,nativeBunnyKitWhole,nativeBunnyCoatLayout,nativeBunnyCoatText} from '../../web/petz/native-bunny-coats.js';

const ascii=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)));
const nul=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
const text=value=>String.fromCharCode(...value.subarray(0,value.indexOf(0)));
const C=NATIVE_BUNNY_COAT_COLORS,P=NATIVE_BUNNY_COAT_PARTS;
// The parser's section rows (comments and blank lines are not kept).
function parse(source){
 const section={field104:13,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}},
  world={getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom(){},nextNativeLnzSectionRandom:()=>20,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){}};
 createNativeLnzParser(world).parse(section,source.slice());
 const out={};for(const entry of section.field17c.field0.slice(0,section.field17c.field4))out[text(entry.field0)]=entry.field4.slice(0,entry.field8).map(line=>text(line).trim()).filter(Boolean);
 return out;
}
const numbers=line=>(line.split(/;|\/\//)[0].match(/-?\d+(?:\.\d+)?/g)??[]).map(Number);

// A stand-in for BN.lnz with its shape: 67 balls (eyes, nose, whiskers and the two z balls without a texture, the
// irises 195), 27 added balls (ten utility ones, three on the nose, fourteen on the ears as BN.lnz has them:
// [base ball, texture]), sixteen paw pads, and sections a coat must leave alone.
const EARS=[[8,1],[8,2],[8,1],[10,1],[10,2],[10,1],[8,1],[9,2],[10,1],[11,2],[8,-1],[10,-1],[8,1],[10,1]],FLAT=[14,15,37,57,58,59,60,61,62,65,66];
const ballRow=i=>i===27||i===28?`195,     195,      244,        0,        4,       12,       -1,       1    eBall_iris${i}, ;was19 color`
 :`${i===24?25:15},      31,      244,        2,       -1,       ${10+i},        ${FLAT.includes(i)?-1:i%5},       ${FLAT.includes(i)?-1:1}    eBall_${i},`;
const bnText=['; white bunny','','[Species]','1','[Little one]','\\ptzfiles\\cat\\bn\\bnkit.lnz','','[Sounds]','\\ptzfiles\\cat\\bn\\bnsnd.txt','','[Default Scales]','85\t\t; normal pet scale','85','',
 '[256 Eyelid Color]','20','','; the texture list','[Texture List]','\\art\\textures\\cottonwhite.bmp        0','\\art\\textures\\cottonwhite.bmp        0','\\art\\textures\\cottongrey.bmp        0','','',
 ';col       outCol    spklCl    fuzz      otlntTyp  sizeDif   group     texture','[Ballz Info]',...Array.from({length:67},(_,i)=>ballRow(i)),'','',
 '[Paint Ballz]',';base ball\tdiameter\tdirection',';6,\t\t65\t\t\t0, 1, -.7\t\t75\t-1\t0\t-1\t-1\t2\t0',';paws',...Array.from({length:16},(_,i)=>`${16+i},\t\t50\t\t\t0, 1, .3\t\t75\t-1\t0\t-1\t-1\t-1`),'',
 '[Add Ball]','; first ball is 67',...Array.from({length:10},(_,i)=>[`; utility ball ${67+i}`,'2,\t0,0,-230\t\t75\t0\t0\t0\t-1\t-1\t50\t0\t\t1\t-1']).flat(),';nose',...Array(3).fill('37, \t5, \t-5, \t-8, \t31, \t0, \t0, \t0, \t-1, \t -2, \t18, \t8,          0,\t\t-1 '),
 ';ears 80',...EARS.map(([base,texture],k)=>`${base}, \t-10, \t-80, \t${20+k}, \t${texture===1?33:15}, \t0, \t0, \t0, \t0, \t -1, \t22, \t8,          0,\t\t${texture} `),
 '[Default Linez Thickness]','90','','[Linez]','2, \t3, \t3, \t-1, \t-1, \t-1,\t90,\t90','','[Fur Color Areas]','1\t\t\t\t2\t\t\t\t\t0, 1, 2, 3, 4','','[Lnz Version]','2',''].join('\r\n');
const BN=ascii(bnText),original=parse(nul(bnText));
const coat=(pattern,a,b=0,variant=0)=>nativeBunnyCoatSeed({pattern,a,b,variant});
const rowsOf=seed=>parse(nativeBunnyCoatText(BN,seed));
const ballColours=rows=>rows['[Ballz Info]'].map(line=>numbers(line)[0]);
const patches=rows=>rows['[Paint Ballz]'].slice(original['[Paint Ballz]'].length).map(numbers);
const part=(colours,name)=>P[name].map(ball=>colours[ball]);

test('a coat code holds its pattern, colours and variant; no seed the game makes is one',()=>{
 for(const pattern of NATIVE_BUNNY_COAT_PATTERNS)for(const a of Object.values(C))for(const variant of[0,1,0x1234,0x1fff]){
  const b=['harlequin','tricolour'].includes(pattern)?C.orange:0,seed=coat(pattern,a,b,variant);
  assert.ok(Number.isInteger(seed)&&seed>=0x40000000&&seed<0x80000000,'a positive signed DWORD above every drawn seed');
  assert.deepEqual(nativeBunnyCoat(seed),{pattern,a,b,variant});assert.equal(isNativeBunnyCoatSeed(seed),true);
 }
 // The adoption's draw is 1..32767 (and the classic search may go a few seeds on), a kit's (rand >> 2) + 1.
 for(let seed=0;seed<=40000;seed++)assert.equal(isNativeBunnyCoatSeed(seed),false);
 for(const seed of[-1,-0x40000000,0x3fffffff,0x80000000,0xffffffff,0x40000000,0x40000000|(7<<27)|(34<<20),0x40000000|(4<<27)|(34<<20),0x40000000|(9<<20),0x40000000|(34<<20)|(5<<13),1.5,undefined,null,'1'])assert.equal(nativeBunnyCoat(seed),null,String(seed));
 assert.deepEqual(nativeBunnyCoat(0x40000000|(34<<20)),{pattern:'solid',a:34,b:0,variant:0});
 for(const bad of[{pattern:'striped',a:34},{pattern:'solid',a:9},{pattern:'solid',a:128},{pattern:'solid',a:34,b:200},{pattern:'harlequin',a:34},{pattern:'solid',a:34,variant:0x2000},{pattern:'solid',a:34,variant:-1}])assert.throws(()=>nativeBunnyCoatSeed(bad),/Bunny coat/);
 assert.deepEqual(NATIVE_BUNNY_COAT_PATTERNS.slice(0,6),['solid','broken','dutch','himalayan','harlequin','tricolour'],'pattern numbers are kept in saved bunnies: the list only grows at its end');
 for(const colour of Object.values(C))assert.ok(colour>=10&&colour<128);
 for(const name of[...NATIVE_BUNNY_COAT_PURE.filter(n=>!n.startsWith('classic ')),...NATIVE_BUNNY_COAT_PATTERN_COLORS.dutch,...NATIVE_BUNNY_COAT_PATTERN_COLORS.himalayan,...NATIVE_BUNNY_COAT_PATTERN_COLORS.broken,...NATIVE_BUNNY_COAT_PATTERN_COLORS.harlequin.flat()])assert.ok(C[name]!==undefined,name);
});

// The letter-A value of a seed in the merged text ("#4.A": 3 white, 2 albino, 1 brown, 0 pink), as the parser's table has it.
const letter=seed=>{const random=new NativeRandom((seed+1)>>>0);let sample;for(let i=0;i<26;i++)sample=random.next();return(sample>>2)%4;};
test('the Adoption Center: about one bunny in two is one colour, the rest are the four patterns in equal parts',context=>{
 const kinds=new Map(),names=new Map(),count=(map,key)=>map.set(key,(map.get(key)??0)+1),total=32767,colourName=value=>Object.keys(C).find(name=>C[name]===value);
 for(let seed=1;seed<=total;seed++){
  const choice=nativeBunnyAdoptionChoice(seed),adopted=nativeBunnyAdoptionSeed(seed);
  assert.deepEqual(nativeBunnyAdoptionChoice(seed),choice,'the same seed gives the same bunny');
  if(choice.classic!==undefined){
   count(kinds,'pure');count(names,'classic '+choice.classic);
   assert.equal(isNativeBunnyCoatSeed(adopted),false);assert.ok(adopted>=seed&&adopted-seed<=8,'a classic look is a nearby old-style seed');
   assert.equal(letter(adopted),{white:3,albino:2,brown:1}[choice.classic]);
  }else{
   assert.equal(adopted,choice.seed);assert.equal(nativeBunnyAdoptionSeed(adopted),adopted,'a coat code is kept');
   const {pattern,a,b}=nativeBunnyCoat(choice.seed),kind=pattern==='solid'?'pure':pattern;
   count(kinds,kind);count(names,pattern==='solid'?colourName(a):`${pattern} ${colourName(a)}${b?'+'+colourName(b):''}`);
  }
 }
 const share=key=>(kinds.get(key)??0)/total,name=key=>(names.get(key)??0)/total;
 assert.ok(share('pure')>0.48&&share('pure')<0.52,`pure ${share('pure')}`);
 for(const pure of NATIVE_BUNNY_COAT_PURE)assert.ok(name(pure)>0.033&&name(pure)<0.044,`${pure} ${name(pure)}`);
 const classic=['white','albino','brown'].reduce((sum,look)=>sum+name('classic '+look),0);assert.ok(classic>0.09&&classic<0.14,`the three classic looks ${classic}`);
 for(const pattern of['broken','dutch','himalayan'])assert.ok(share(pattern)>0.115&&share(pattern)<0.135,`${pattern} ${share(pattern)}`);
 const two=share('harlequin')+share('tricolour');assert.ok(two>0.115&&two<0.135,`harlequin and tricolour ${two}`);assert.ok(share('harlequin')>0.055&&share('tricolour')>0.055);
 for(const pattern of['broken','dutch','himalayan'])for(const colour of NATIVE_BUNNY_COAT_PATTERN_COLORS[pattern])assert.ok(name(`${pattern} ${colour}`)>0,`${pattern} ${colour}`);
 for(const [a,b] of NATIVE_BUNNY_COAT_PATTERN_COLORS.harlequin)for(const pattern of['harlequin','tricolour'])assert.ok(name(`${pattern} ${a}+${b}`)>0,`${pattern} ${a}+${b}`);
 assert.equal([...names.keys()].some(key=>key.includes('pink')),false);assert.equal(names.has('white'),false,'white is the classic white');
 assert.deepEqual(NATIVE_BUNNY_COAT_ADOPTION_PATTERNS,['broken','dutch','himalayan','harlequin']);
 // A few seeds by name (counted beforehand with local/petz/bunny-coats/coat_distribution.py, which repeats the rule).
 assert.deepEqual(nativeBunnyCoat(nativeBunnyAdoptionSeed(1)),{pattern:'tricolour',a:C.blue,b:C.fawn,variant:5443});
 assert.deepEqual(nativeBunnyCoat(nativeBunnyAdoptionSeed(4)),{pattern:'broken',a:C.red,b:0,variant:742});
 assert.deepEqual(nativeBunnyCoat(nativeBunnyAdoptionSeed(5)),{pattern:'solid',a:C.cream,b:0,variant:3320});
 assert.deepEqual(nativeBunnyCoat(nativeBunnyAdoptionSeed(100)),{pattern:'dutch',a:C.agouti,b:0,variant:7144});
 assert.deepEqual([nativeBunnyAdoptionChoice(3),nativeBunnyAdoptionSeed(3),nativeBunnyAdoptionSeed(1234)],[{classic:'brown'},3,1234],'a classic brown whose own seed already is brown');
 context.diagnostic(JSON.stringify({seeds:total,kinds:Object.fromEntries([...kinds].sort()),names:Object.fromEntries([...names].sort())}));
});

test('a litter: one kit in two takes a whole coat, by its own seed',context=>{
 let whole=0;for(let seed=1;seed<=8192;seed++){const value=nativeBunnyKitWhole(seed);assert.equal(nativeBunnyKitWhole(seed),value);whole+=Number(value);}
 assert.ok(whole>0.48*8192&&whole<0.52*8192,String(whole));context.diagnostic(`whole coat for ${whole} of the 8192 kit seeds`);
});

test('the parts and areas name every furred ball of the bunny once',()=>{
 const furred=Array.from({length:67},(_,i)=>i).filter(i=>!FLAT.includes(i)&&![27,28,55,56].includes(i)),parts=Object.values(P).flat();
 assert.deepEqual([...parts].sort((a,b)=>a-b),furred);assert.equal(new Set(parts).size,parts.length);
 const balls=NATIVE_BUNNY_COAT_AREAS.flatMap(area=>area.balls),added=NATIVE_BUNNY_COAT_AREAS.flatMap(area=>area.added);
 assert.deepEqual([...balls].sort((a,b)=>a-b),[...furred,14,15,27,28].sort((a,b)=>a-b),'the areas: the parts and the eyes');assert.equal(new Set(balls).size,balls.length);
 assert.deepEqual([...added].sort((a,b)=>a-b),Array.from({length:17},(_,i)=>10+i),'every added ball but the ten utility ones');
 assert.deepEqual(NATIVE_BUNNY_COAT_AREAS.map(area=>[area.name,area.trait]),[['ears',3],['head',4],['feet',6],['legs',7],['tail',8],['body',9]]);
 assert.deepEqual(NATIVE_BUNNY_COAT_AREAS.filter(area=>area.eyelid).map(area=>area.name),['head']);
 for(const layout of Object.values(NATIVE_BUNNY_COAT_LAYOUTS)){for(const name of Object.keys(layout.parts??{}))assert.ok(P[name],name);for(const row of[...(layout.paint??[]),...(layout.choose?.from??[])]){assert.ok(parts.includes(row[0]),'a patch sits on a furred ball');assert.ok(row[1]>0&&row[1]<=100);}}
 assert.deepEqual(Object.keys(NATIVE_BUNNY_COAT_LAYOUTS).sort(),[...NATIVE_BUNNY_COAT_PATTERNS].sort());
});

test('a coat is BN.lnz with its own fur, colours and patches; everything else is BN.lnz\'s',()=>{
 const seeds=[coat('solid',C.black),coat('solid',C.fawn,0,77),coat('himalayan',C.chocolate),coat('dutch',C.blue),coat('broken',C.orange,0,0),coat('broken',C.grey,0,0x1fff),coat('broken',C.sable,0,0b1000000100101),coat('tricolour',C.black,C.orange,0x155),coat('harlequin',C.black,C.orange,0),coat('harlequin',C.blue,C.fawn,1)];
 for(const seed of seeds){
  const made=nativeBunnyCoatText(BN,seed),rows=parse(made),label=JSON.stringify(nativeBunnyCoat(seed));
  assert.equal(made[made.length-1],0);assert.equal(made.indexOf(13),-1,'no CR, as a resource read in text mode');assert.equal(text(made).includes('#'),false,'no choice is left to the parser');
  for(const [name,body] of Object.entries(original))if(!['[256 Eyelid Color]','[Texture List]','[Ballz Info]','[Paint Ballz]','[Add Ball]'].includes(name))assert.deepEqual(rows[name],body,`${name} ${label}`);
  assert.deepEqual(Object.keys(rows),Object.keys(original));
  assert.deepEqual(rows['[Texture List]'].map(line=>line.split(/\s+/)),Array(3).fill([NATIVE_BUNNY_COAT_FUR.path,String(NATIVE_BUNNY_COAT_FUR.mode)]));
  assert.equal(rows['[Ballz Info]'].length,67);assert.equal(rows['[Add Ball]'].length,27);
  const layout=nativeBunnyCoatLayout(nativeBunnyCoat(seed));
  rows['[Ballz Info]'].forEach((line,i)=>{const own=numbers(line),old=numbers(original['[Ballz Info]'][i]);
   assert.deepEqual(own.slice(2,8),old.slice(2,8),`ball ${i}: fuzz, outline, size, group and texture stay`);
   if(layout.balls.has(i)){assert.equal(own[0],layout.balls.get(i));assert.equal(own[1],old[1]);assert.ok(own[0]>=10&&own[0]<150,'a furred ball has a fur colour');}
   else if(layout.ruby&&(i===27||i===28))assert.deepEqual(own.slice(0,2),[52,70]);
   else assert.deepEqual(own.slice(0,2),old.slice(0,2),`ball ${i} is not part of a coat`);});
  rows['[Add Ball]'].forEach((line,k)=>{const own=numbers(line),old=numbers(original['[Add Ball]'][k]);assert.equal(own.length,14);
   assert.deepEqual([...own.slice(0,4),...own.slice(5)],[...old.slice(0,4),...old.slice(5)],`added ball ${k}: only its colour may change`);
   if(k<13)assert.equal(own[4],old[4]);
   else{const side=[8,9].includes(own[0])?'left':'right';assert.equal(own[4],own[13]===1?layout.ears[side]:layout.inside[side]);}});
  assert.deepEqual(rows['[Paint Ballz]'].slice(0,original['[Paint Ballz]'].length),original['[Paint Ballz]'],'the paw pads stay, first');
  const own=patches(rows);assert.equal(own.length,layout.paint.length);assert.ok(own.length<=16,'at most 16 patches');
  own.forEach((patch,i)=>{const [ball,size,x,y,z,colour]=layout.paint[i];assert.equal(patch.length,12);assert.deepEqual(patch.slice(0,2),[ball,size]);assert.equal(patch[5],colour);assert.ok(colour>=10&&colour<150);
   assert.deepEqual(patch.slice(6),[-1,2,-1,-1,1,0],'no outline colour, fuzz 2, no outline, no group, texture 1, 0');assert.ok(Math.abs(patch[2]-x)<1e-9&&Math.abs(patch[3]-y)<1e-9&&Math.abs(patch[4]-z)<1e-9);});
  assert.deepEqual(rows['[256 Eyelid Color]'],[String(layout.eyelid)]);
 }
 assert.throws(()=>nativeBunnyCoatText(BN,5),/coat code/);assert.throws(()=>nativeBunnyCoatText(ascii(bnText.replace('eBall_66,','eBall_66,\r\n15, 31, 244, 2, -1, 0, 0, 1 extra,')),seeds[0]),/67 balls/);
 assert.throws(()=>nativeBunnyCoatText(ascii(bnText.replace('[Texture List]','[Textures]')),seeds[0]),/Texture List/);
});

test('each coat is what its name says',()=>{
 const white=NATIVE_BUNNY_COAT_WHITE,all=(colours,names,colour)=>{for(const name of names)assert.deepEqual(part(colours,name),P[name].map(()=>colour),name);},names=Object.keys(P);
 // One colour: every part, the ears' outsides too; the insides a lighter shade; the eyelid the coat's colour.
 {const rows=rowsOf(coat('solid',C.black)),colours=ballColours(rows);all(colours,names,C.black);assert.equal(patches(rows).length,0);assert.deepEqual(rows['[256 Eyelid Color]'],['34']);
  assert.deepEqual(rows['[Add Ball]'].slice(13).map(line=>numbers(line)[4]),EARS.map(([,texture])=>texture===1?34:30));assert.deepEqual([colours[14],colours[27]],[15,195],'eyes as BN.lnz has them');}
 {const layout=nativeBunnyCoatLayout(nativeBunnyCoat(coat('solid',C.white)));assert.deepEqual([layout.inside.left,layout.eyelid],[72,20],'a white ear is pale pink inside; a white head keeps BN.lnz\'s eyelid');}
 // Himalayan: white with coloured ears, feet, tail and nose, and ruby eyes.
 {const rows=rowsOf(coat('himalayan',C.chocolate)),colours=ballColours(rows),points=['earL','earR','snout','frontFootL','frontFootR','hindFootL','hindFootR','tail'];
  all(colours,points,C.chocolate);all(colours,names.filter(name=>!points.includes(name)),white);assert.deepEqual(numbers(rows['[Ballz Info]'][27]).slice(0,2),[52,70]);assert.deepEqual(numbers(rows['[Ballz Info]'][28]).slice(0,2),[52,70]);
  assert.deepEqual(patches(rows).map(p=>[p[0],p[5]]),[[24,C.chocolate]]);assert.deepEqual(rows['[256 Eyelid Color]'],['20']);}
 // Dutch: coloured ears, head and rear half; white muzzle, collar, chest, front legs and hind feet; a white blaze on the head.
 {const rows=rowsOf(coat('dutch',C.blue)),colours=ballColours(rows),whites=['snout','jowlL','jowlR','chin','neck','chest','frontLegL','frontLegR','frontFootL','frontFootR','hindFootL','hindFootR'];
  all(colours,whites,white);all(colours,names.filter(name=>!whites.includes(name)),C.blue);const blaze=patches(rows).filter(p=>p[0]===24);
  assert.ok(blaze.length>=5&&blaze.every(p=>p[5]===white&&p[2]===0&&p[4]<0),'white, on the middle of the face');
  assert.ok(blaze.some(p=>p[3]>0.2)&&blaze.some(p=>p[3]<-0.9),'from above the muzzle to the forehead');assert.ok(blaze.every((p,i)=>i===0||(p[1]<blaze[i-1][1]&&p[3]<blaze[i-1][3])),'a wedge: narrower the higher it goes');
  assert.equal(white,10,'the lightest shade of the white family');assert.equal(C.white,white);assert.deepEqual(rows['[256 Eyelid Color]'],[String(C.blue)]);}
 // Broken: white, coloured ears, eye rings, nose and tail, four to eight body patches chosen by the variant.
 for(const [variant,wanted] of[[0,4],[0b111,4],[0b1111111,7],[0x1fff,8],[0b1000000100101,4]]){const rows=rowsOf(coat('broken',C.orange,0,variant)),colours=ballColours(rows),coloured=['earL','earR','snout','tail'];
  all(colours,coloured,C.orange);all(colours,names.filter(name=>!coloured.includes(name)),white);const own=patches(rows);assert.equal(own.length,2+wanted,`variant ${variant}`);
  assert.ok(own.every(p=>p[5]===C.orange));assert.deepEqual(own.slice(0,2).map(p=>[p[0],Math.sign(p[2])]),[[24,1],[24,-1]],'a ring by each eye');assert.ok(own.slice(2).every(p=>[2,3,6,25,26,36].includes(p[0])),'the rest on the body');}
 assert.notDeepEqual(patches(rowsOf(coat('broken',C.orange,0,0b10101010))),patches(rowsOf(coat('broken',C.orange,0,0b01010101))),'bunnies differ');
 // Tricolour: the broken coat in two colours.
 {const rows=rowsOf(coat('tricolour',C.black,C.orange,0x1fff)),colours=ballColours(rows),own=patches(rows);assert.deepEqual([colours[8],colours[10]],[C.black,C.orange]);all(colours,['chest','belly','butt','head'],white);
  assert.ok(own.some(p=>p[5]===C.black)&&own.some(p=>p[5]===C.orange)&&own.every(p=>[C.black,C.orange].includes(p[5])));assert.equal(own.length,10);}
 // Harlequin: the two colours in turn, and bit 0 of the variant swaps them.
 {const colours=ballColours(rowsOf(coat('harlequin',C.black,C.orange,0))),swapped=ballColours(rowsOf(coat('harlequin',C.black,C.orange,1)));
  assert.notEqual(colours[8],colours[10],'the ears');assert.notEqual(colours[4],colours[5],'the cheeks');assert.notEqual(colours[38],colours[39],'the front legs');assert.notEqual(colours[25],colours[26],'the hind legs');
  assert.equal(colours[38],colours[26],'crosswise');assert.notEqual(colours[6],colours[2],'chest and belly');assert.notEqual(colours[8],colours[4],'an ear against its side of the face');
  for(const name of names)assert.ok(part(colours,name).every(c=>[C.black,C.orange].includes(c)));
  assert.deepEqual(swapped,colours.map(c=>c===C.black?C.orange:c===C.orange?C.black:c));}
});

const realBn=new URL('../../resources/petz/breeds/bunnyz/Bunny/lnz/BN.lnz',import.meta.url);
test('the real BN.lnz takes every coat',{skip:!existsSync(realBn)},()=>{
 const bytes=new Uint8Array(readFileSync(realBn)),plain=parse(Uint8Array.from([...bytes,0]));
 assert.equal(plain['[Ballz Info]'].length,67);assert.equal(plain['[Add Ball]'].length,27);assert.equal(plain['[Paint Ballz]'].length,16);
 assert.deepEqual(plain['[Add Ball]'].slice(13).map(line=>{const v=numbers(line);return[v[0],v[13]];}),EARS,'the stand-in has BN.lnz\'s ear balls');
 assert.deepEqual(FLAT,plain['[Ballz Info]'].map((line,i)=>numbers(line)[7]===-1?i:-1).filter(i=>i>=0),'and its balls without a texture');
 for(const seed of[coat('solid',C.agouti),coat('himalayan',C.black),coat('dutch',C.grey),coat('broken',C.red,0,0x0f0f),coat('tricolour',C.blue,C.fawn,0x1234),coat('harlequin',C.sable,C.cream,3)]){
  const rows=parse(nativeBunnyCoatText(bytes,seed)),layout=nativeBunnyCoatLayout(nativeBunnyCoat(seed));
  assert.equal(rows['[Ballz Info]'].length,67);assert.equal(rows['[Add Ball]'].length,27);assert.equal(rows['[Paint Ballz]'].length,16+layout.paint.length);
  assert.deepEqual(rows['[Little one]'],plain['[Little one]']);assert.deepEqual(rows['[Sounds]'],plain['[Sounds]']);assert.deepEqual(rows['[Linez]'],plain['[Linez]']);assert.deepEqual(rows['[Fur Color Areas]'],plain['[Fur Color Areas]']);assert.deepEqual(rows['[Default Scales]'],plain['[Default Scales]']);
  for(const [ball,colour] of layout.balls)assert.equal(numbers(rows['[Ballz Info]'][ball])[0],colour);
  rows['[Ballz Info]'].forEach((line,i)=>{const v=numbers(line);if(v[7]>=0&&i!==27&&i!==28&&i!==55&&i!==56)assert.ok(layout.balls.has(i),`ball ${i} has fur and so a part`);});
 }
});

const row=(type,name,size=8)=>({type,name,language:'1033',offset:0,size,sha256:'0'.repeat(64),encoded:new Uint8Array(size)});
const lnz=(name,source)=>({...row('LNZ',name,source.length),encoded:ascii(source)});
const extra=look=>bnText.replace('eBall_0,',`eBall_0, ; ${look}`);
const packet=()=>({breedId:'cat-1',textures:[],modules:[{container:'Catz/Bunny.cat',resources:[lnz('BN',bnText),lnz('BUNNYALBINO',extra('albino')),lnz('BUNNYBROWN',extra('brown')),lnz('BUNNYPINK',extra('pink'))]},{container:'Catz 5 Rez.dll',resources:[]},{container:'Petz 5 Rez.dll',resources:[]}]});
const looks={version:1,container:'Petz 5 Rez.dll',resources:[row('BMP','TERRYPINK')]};
test('the looks service answers a coat code with its coat and every other seed with the merged looks',()=>{
 const service=createNativeBunnyLooks([packet()],looks),name=nul('\\PtzFiles\\Cat\\Bn\\Bn.lnz'),black=coat('solid',C.black),dutch=coat('dutch',C.blue);
 const merged=service.text(name);assert.ok(text(merged).includes('#4.A'));
 for(const seed of[undefined,0,1,5,32767,40000,-5,0x3fffffff])assert.equal(service.text(name,seed),merged,String(seed));
 assert.deepEqual(service.text(name,black),nativeBunnyCoatText(BN,black));assert.equal(service.text(name,black),service.text(name,black),'kept for the young LnZ\'s include and the next read');
 assert.deepEqual(service.text(name,dutch),nativeBunnyCoatText(BN,dutch));assert.notDeepEqual(service.text(name,dutch),service.text(name,black));
 assert.equal(service.text(nul('\\ptzfiles\\cat\\bn\\bnkit.lnz'),black),null);assert.equal(service.text(nul('\\ptzfiles\\cat\\ac\\ac.lnz'),black),null);
 for(let i=0;i<40;i++)assert.deepEqual(service.text(name,coat('broken',C.grey,0,i)),nativeBunnyCoatText(BN,coat('broken',C.grey,0,i)),'more coats than are kept');
 // The adoption rule is asked only while a pet is being adopted, and only for bn.lnz.
 const drawn=100,adopted=nativeBunnyAdoptionSeed(drawn);assert.equal(isNativeBunnyCoatSeed(adopted),true);
 assert.equal(service.adoptionSeed(name,drawn),drawn);assert.equal(service.withAdoption(()=>service.adoptionSeed(name,drawn)),adopted);
 assert.equal(service.withAdoption(()=>service.adoptionSeed(nul('\\ptzfiles\\cat\\bn\\bnkit.lnz'),drawn)),drawn);assert.equal(service.adoptionSeed(name,drawn),drawn,'the scope ends');
});

test('a read of bn.lnz, also as bnkit.lnz\'s include, is parsed as the coat of its seed; saved text comes first',()=>{
 const service=createNativeBunnyLooks([packet()],looks),kit='[Default Linez File]\n\\ptzfiles\\cat\\bn\\bn.lnz\n\n[Default Scales]\n65\n75\n'; // LF, as a resource read in text mode gives it
 function load(name,seed,saved=null,child=null){
  const section={field0:new Uint8Array(260),field104:0,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field170:{field0:[],field4:0,field8:0},field17c:{field0:[],field4:0,field8:0,fieldc:0,field10:null,field14:-1}},random=new NativeRandom(1);
  const world={nativeBunnyLooks:service,getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom:n=>random.reseed(n),nextNativeLnzSectionRandom:()=>random.next(),getNativeLnzSectionTickCount:()=>170,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){},
   readNativeLnzSectionResource:(_s,target,_l,source)=>source??(text(target).toLowerCase().endsWith('bnkit.lnz')?nul(kit):nul(bnText)),parseNativeLnzSectionResource:(s,b)=>createNativeLnzParser(world).parse(s,b.slice())};
  if(child)world.getRawMemoryLibraryHandles=()=>[child];
  service.withAdoption(()=>createNativeLnzSections(world).reload(section,nul(name),seed,{},saved));
  const ball=section.field17c.field0.slice(0,section.field17c.field4).find(e=>text(e.field0)==='[Ballz Info]');
  return{seed:section.field104,belly:numbers(text(ball.field4[2]))[0]};
 }
 const black=coat('solid',C.black);
 assert.deepEqual(load('\\ptzfiles\\cat\\bn\\bn.lnz',black),{seed:black,belly:C.black});
 assert.deepEqual(load('\\ptzfiles\\cat\\bn\\bnkit.lnz',black),{seed:black,belly:C.black},'the young LnZ includes bn.lnz with the same seed');
 const child={sha256:'ab'.repeat(32)};
 admitNativeBreedChild(child.sha256,NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Bunny.cat').sha256);
 const saved=nul('[Ballz Info]\r\n1, 31\r\n2, 31\r\n3, 31\r\n\r\n');
 assert.deepEqual(load('bnkit.lnz',black,null,child),{seed:black,belly:numbers(parse(nul(bnText))['[Ballz Info]'][2])[0]},'the custom young definition inherits its own adult coat');
 assert.deepEqual(load('bn.lnz',black,saved,child),{seed:black,belly:3});
 assert.deepEqual(load('\\ptzfiles\\cat\\bn\\bn.lnz',black,nul('[Ballz Info]\r\n1, 31\r\n2, 31\r\n3, 31\r\n\r\n')),{seed:black,belly:3},'a saved pet\'s own text');
 for(const seed of[1,5,1234])assert.equal(load('\\ptzfiles\\cat\\bn\\bn.lnz',seed).seed,seed,'a seed that is given is kept, during adoption too');
});

test('only a seed the adoption drew becomes a coat: the rule is asked where the draw is made',()=>{
 const source=name=>readFileSync(new URL(`../../web/petz/${name}`,import.meta.url),'utf8');
 assert.match(source('native-lnz-loading.js'),/if \(chosenSeed === 0\) chosenSeed = Math\.max\(1, signed\(call\("nextNativeLnzSectionRandom"\)\)\);/,'the original draw');
 assert.match(source('native-lnz-loading.js'),/if \(signed\(seed\) === 0 && nil\(text\) && world\?\.nativeBunnyLooks\?\.adoptionSeed\) chosenSeed = signed\(world\.nativeBunnyLooks\.adoptionSeed\(bytes\(name\), chosenSeed, world, libraries\) \| 0\);/);
 assert.equal(source('native-lnz-sections.js').includes('adoptionSeed'),false);
 assert.equal(/nextRandom|world\b/.test(source('native-bunny-coats.js').replace(/\/\/.*$/gm,'')),false,'the coats module takes nothing from a world: no game random value');
});
