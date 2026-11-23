// Bunny coats (port addition, owner request 2026-11-23; only with the bunny's switch, native-pigs-bunnies.js).
// The original bunny is white: its colour is in its texture, so no colour gene shows and a litter cannot mix
// (docs: quirks "Bunnies are always white"). Here a new bunny gets a coat: one colour, or one of four patterns.
//
// A coat is a "coat code" kept in the pet's LnZ seed (PetzInfo +4c, and the (breed, seed) genes 4bed10 builds
// from it). Every seed the game itself makes is small (the adoption's draw is 1..32767, a kit's (rand >> 2) + 1),
// so a seed with bit 30 set and valid fields is a coat code and every other seed means what it always meant.
// For a coat code the port answers the read of bn.lnz with the text nativeBunnyCoatText makes
// (native-bunny-looks.js text), so the original loader builds the look, the pet's first save writes it as the
// pet's own LnZ text, and an ancestor loaded from a gene at mating (4c8260) has the coat of its seed.
// At birth the port lays the coat on by body area (bunnyCoat, native-lnz-offspring-appearance.js).
// No choice here takes a value from the game's random stream: each is drawn from a seed the original already
// drew, with a NativeRandom of its own.
import {NativeRandom} from './goal-selection.js';

// ---------------------------------------------------------------------------------------------------------------
// The lists to change. Colours are palette indices of the fur range: family (index - 10) div 10, shade 0..9.

// The fur of a coloured coat: its [Texture List] row. Mode 1 ("single colour") redraws the texture in the palette
// family of the ball that wears it, which needs every pixel of the texture in 10..149; COTTONWHITE is not such a
// texture. HAIR6 is the cats' fur in Petz 5 Rez.dll, which seven cat and four dog breeds list, so its row is in
// the shared module registry whenever the game runs (native-texture-resources.js registerNativeResourceModules).
// Without it: {path:'\\art\\autobuild\\bunnygrey.bmp',mode:15} is in the bunny's own packet (white flecks).
export const NATIVE_BUNNY_COAT_FUR=Object.freeze({path:'\\art\\textures\\hair6.bmp',mode:1});

// White is the lightest shade of its family: on the fur a ball's shade moves every pixel's shade (492600), and with
// 15, the classic bunny's ball colour, the fur came out light grey beside the white cotton. 10 cannot be lighter.
export const NATIVE_BUNNY_COAT_WHITE=10;
export const NATIVE_BUNNY_COAT_COLORS=Object.freeze({white:NATIVE_BUNNY_COAT_WHITE,grey:23,black:34,cream:43,chocolate:54,orange:63,red:84,sable:93,fawn:103,blue:113,agouti:123});

// What the Adoption Center offers. Half of the bunnies are one colour: one of these, each as likely as the other
// (thirteen, so the three classic looks are three in thirteen). 'classic ...' is a look Bunny.cat ships (white
// cotton, albino, dark brown); those keep an old-style seed and are exactly the bunnies of before.
export const NATIVE_BUNNY_COAT_PURE=Object.freeze(['classic white','classic albino','classic brown','grey','black','cream','chocolate','orange','red','sable','fawn','blue','agouti']);
// The other half: one of these patterns, each as likely as the other, in one of its colours (always with white;
// harlequin in a pair, and half of those with white areas too: the tricolour).
export const NATIVE_BUNNY_COAT_ADOPTION_PATTERNS=Object.freeze(['broken','dutch','himalayan','harlequin']);
export const NATIVE_BUNNY_COAT_PATTERN_COLORS=Object.freeze({
 dutch:Object.freeze(['black','blue','chocolate','grey','orange','agouti']),
 himalayan:Object.freeze(['black','blue','chocolate']),
 broken:Object.freeze(['grey','black','chocolate','orange','red','sable','fawn','blue','agouti']),
 harlequin:Object.freeze([['black','orange'],['blue','fawn'],['chocolate','orange'],['sable','cream']]),
});

// The bunny's parts: base ball numbers of BN.lnz's [Ballz Info] (the cat skeleton). L is the bunny's left.
// The added ear balls (80..93) follow their ear; eyes, nose, tongue and whiskers are in no part.
export const NATIVE_BUNNY_COAT_PARTS=Object.freeze({
 earL:[8,9],earR:[10,11],
 head:[24],cheekL:[4],cheekR:[5],jowlL:[30],jowlR:[31],chin:[7,29],snout:[40],
 neck:[36],chest:[6],belly:[2],butt:[3],
 frontLegL:[38,12,63],frontLegR:[39,13,64],frontFootL:[22,16,17,18],frontFootR:[23,19,20,21],
 hindLegL:[25,32,0],hindLegR:[26,33,1],hindFootL:[34,41,49,50,51],hindFootR:[35,42,52,53,54],
 tail:[43,44,45,46,47,48],
});

// The patterns. A key is 'A' (the coat's first colour), 'B' (its second) or 'W' (white).
//   base:   the key of every part that `parts` does not name.
//   parts:  part name -> key.
//   paint:  textured patches, [ball, size in % of the ball, x, y, z, key]. The direction is from the ball's
//           centre: x + is the bunny's left, y + is down, z + is toward the tail (z - is the face).
//   choose: patches of which a coat shows some: bit i of the coat's variant shows from[i]; fewer than `min` are
//           filled up from the start of the list, more than `max` are cut; keys cycles over the shown ones.
//   mirror: bit 0 of the variant swaps the two colours.
//   eyes:   'ruby' gives the albino's eyes.
// A coat has at most 16 of these patches (the paw pads of BN.lnz are not counted: they have no texture).
// Positions were set by reading, not by eye: these numbers are the ones to adjust from portraits.
const BROKEN_PATCHES=Object.freeze([
 [2,55,0.9,-0.5,0],[2,55,-0.9,-0.5,0.1],[2,45,0,-1,0.2],[2,40,0.7,-0.3,0.7],[2,40,-0.7,-0.3,0.7],
 [6,45,0.9,-0.3,0],[6,45,-0.9,-0.3,0],[3,50,0.8,-0.5,0.3],[3,50,-0.8,-0.5,0.3],[3,45,0,-1,0.4],
 [25,60,1,-0.2,0],[26,60,-1,-0.2,0],[36,50,0,-1,0],
]);
export const NATIVE_BUNNY_COAT_LAYOUTS=Object.freeze({
 solid:{base:'A'},
 // White, with coloured ears, feet, tail and nose; a smudge above the nose.
 himalayan:{base:'W',eyes:'ruby',
  parts:{earL:'A',earR:'A',snout:'A',frontFootL:'A',frontFootR:'A',hindFootL:'A',hindFootR:'A',tail:'A'},
  paint:[[24,26,0,0.3,-1,'A']]},
 // Coloured head, ears and rear half; white blaze, muzzle, collar, chest, front legs and hind toes.
 // The blaze is a wedge up the middle of the face: six patches on the head, wide above the muzzle, narrower
 // between the eyes, ending on the forehead (seen 2026-11-23: four patches that stopped at the eyes did not show
 // above them). The last patch moves the white of the chest onto the front of the belly.
 dutch:{base:'A',
  parts:{snout:'W',jowlL:'W',jowlR:'W',chin:'W',neck:'W',chest:'W',frontLegL:'W',frontLegR:'W',frontFootL:'W',frontFootR:'W',hindFootL:'W',hindFootR:'W'},
  paint:[[24,42,0,0.35,-1,'W'],[24,34,0,0.05,-1,'W'],[24,28,0,-0.25,-1,'W'],[24,24,0,-0.5,-0.9,'W'],[24,20,0,-0.75,-0.7,'W'],[24,16,0,-0.95,-0.4,'W'],[2,70,0,-0.1,-1,'W']]},
 // White, with coloured ears, eye rings, nose and tail, and four to eight patches on the body.
 broken:{base:'W',
  parts:{earL:'A',earR:'A',snout:'A',tail:'A'},
  paint:[[24,34,0.8,-0.3,-0.55,'A'],[24,34,-0.8,-0.3,-0.55,'A']],
  choose:{from:BROKEN_PATCHES,min:4,max:8,keys:['A']}},
 // The broken coat in two colours.
 tricolour:{base:'W',
  parts:{earL:'A',earR:'B',snout:'A',tail:'B'},
  paint:[[24,34,0.8,-0.3,-0.55,'B'],[24,34,-0.8,-0.3,-0.55,'A']],
  choose:{from:BROKEN_PATCHES,min:4,max:8,keys:['A','B']}},
 // Two colours in turn: each ear against its side of the face, legs crosswise, a band on the body.
 harlequin:{base:'A',mirror:true,
  parts:{earL:'B',earR:'A',cheekR:'B',jowlR:'B',neck:'B',belly:'B',frontLegL:'B',frontFootL:'B',hindLegR:'B',hindFootR:'B',tail:'B'},
  paint:[[24,100,-1,-0.1,-0.2,'B'],[2,80,0,-0.4,0.9,'A'],[6,60,0,-0.7,-0.5,'B']]},
});

// ---------------------------------------------------------------------------------------------------------------
// The coat code. Its pattern number is the position in this list, so the list only ever grows at its end.
export const NATIVE_BUNNY_COAT_PATTERNS=Object.freeze(['solid','broken','dutch','himalayan','harlequin','tricolour']);
const WHITE=NATIVE_BUNNY_COAT_WHITE,TWO_COLOURS=['harlequin','tricolour'];
const fur=colour=>Number.isInteger(colour)&&colour>=10&&colour<128;
const family=colour=>Math.trunc((colour-10)/10);
// Bit 31 clear, bit 30 set, pattern in bits 27..29, colour A in 20..26, colour B in 13..19 (0: none), variant in 0..12.
export function nativeBunnyCoatSeed({pattern,a,b=0,variant=0}){
 const number=NATIVE_BUNNY_COAT_PATTERNS.indexOf(pattern);
 if(number<0||!fur(a)||(b!==0&&!fur(b))||(TWO_COLOURS.includes(pattern)&&b===0)||!Number.isInteger(variant)||variant<0||variant>0x1fff)throw new Error('A Bunny coat needs a pattern, fur colours and a variant.');
 return(0x40000000|(number<<27)|(a<<20)|(b<<13)|variant)>>>0;
}
// {pattern, a, b, variant} of a coat code; null for every other seed.
export function nativeBunnyCoat(seed){
 if(!Number.isInteger(seed))return null;
 seed>>>=0;
 if((seed>>>30)!==1)return null;
 const number=(seed>>>27)&7,a=(seed>>>20)&127,b=(seed>>>13)&127,pattern=NATIVE_BUNNY_COAT_PATTERNS[number];
 if(pattern===undefined||!fur(a)||(b!==0&&!fur(b))||(TWO_COLOURS.includes(pattern)&&b===0))return null;
 return{pattern,a,b,variant:seed&0x1fff};
}
export const isNativeBunnyCoatSeed=seed=>nativeBunnyCoat(seed)!==null;

// What a new bunny is, from the seed its adoption drew: {classic: 'white' | 'albino' | 'brown'} or {seed: coat code}.
export function nativeBunnyAdoptionChoice(seed){
 const random=new NativeRandom(((seed>>>0)^0x62756e6e)>>>0);
 for(let i=0;i<4;i++)random.next();
 const draw=()=>random.next()>>2,pick=list=>list[draw()%list.length],colour=name=>NATIVE_BUNNY_COAT_COLORS[name];
 const variant=draw();
 if(draw()%2===0){
  const name=pick(NATIVE_BUNNY_COAT_PURE);
  return name.startsWith('classic ')?{classic:name.slice(8)}:{seed:nativeBunnyCoatSeed({pattern:'solid',a:colour(name),variant})};
 }
 const pattern=pick(NATIVE_BUNNY_COAT_ADOPTION_PATTERNS);
 if(pattern==='harlequin'){
  const [a,b]=pick(NATIVE_BUNNY_COAT_PATTERN_COLORS.harlequin);
  return{seed:nativeBunnyCoatSeed({pattern:draw()%2===0?'harlequin':'tricolour',a:colour(a),b:colour(b),variant})};
 }
 return{seed:nativeBunnyCoatSeed({pattern,a:colour(pick(NATIVE_BUNNY_COAT_PATTERN_COLORS[pattern])),variant})};
}
// Whether a kit takes its Coat ancestor's whole coat (the other half takes its coat area by area), from the
// kit's own seed (4c7a30: selector +74).
export function nativeBunnyKitWhole(seed){
 const random=new NativeRandom(((seed>>>0)^0x6b697473)>>>0);
 for(let i=0;i<4;i++)random.next();
 return(random.next()>>2)%2===0;
}

// The body areas of a litter's mixing: the base balls and the added balls (by their number in [Add Ball], 0..26)
// that take their coat together, and the trait whose ancestor MixTraits 4899c0 drew for that part of the body
// (ears 3, head 4, feet 6, legs 7, tail 8, body 9; native-phenotype-base-offset.js categoryPart). The added ear
// balls are "head" by the original's body categories; here they go with the ears. The eyes go with the head.
const range=(first,last)=>Array.from({length:last-first+1},(_,i)=>first+i);
export const NATIVE_BUNNY_COAT_AREAS=Object.freeze([
 {name:'ears',trait:3,balls:[8,9,10,11],added:range(13,26)},
 {name:'head',trait:4,balls:[4,5,7,14,15,24,27,28,29,30,31,40],added:[10,11,12],eyelid:true},
 {name:'feet',trait:6,balls:[...range(16,23),34,35,41,42,...range(49,54)],added:[]},
 {name:'legs',trait:7,balls:[0,1,12,13,25,26,32,33,38,39,63,64],added:[]},
 {name:'tail',trait:8,balls:range(43,48),added:[]},
 {name:'body',trait:9,balls:[2,3,6,36],added:[]},
].map(area=>Object.freeze(area)));

// A coat as colours: balls (ball -> colour), paint ([ball, size, x, y, z, colour]), the eyelid colour, the
// colour of each ear's inside, and whether the eyes are ruby.
export function nativeBunnyCoatLayout(coat){
 const spec=NATIVE_BUNNY_COAT_LAYOUTS[coat?.pattern];
 if(!spec)throw new Error('A Bunny coat layout needs a known pattern.');
 const [a,b]=spec.mirror&&(coat.variant&1)?[coat.b,coat.a]:[coat.a,coat.b],colour=key=>key==='A'?a:key==='B'?b:WHITE;
 const balls=new Map();
 for(const [part,list] of Object.entries(NATIVE_BUNNY_COAT_PARTS))for(const ball of list)balls.set(ball,colour(spec.parts?.[part]??spec.base));
 const paint=(spec.paint??[]).map(([ball,size,x,y,z,key])=>[ball,size,x,y,z,colour(key)]);
 if(spec.choose){
  const {from,min,max,keys}=spec.choose,shown=[];
  for(let i=0;i<from.length&&shown.length<max;i++)if(coat.variant&(1<<(i%13)))shown.push(i);
  for(let i=0;i<from.length&&shown.length<min;i++)if(!shown.includes(i))shown.push(i);
  shown.sort((first,second)=>first-second).forEach((index,n)=>paint.push([...from[index],colour(keys[n%keys.length])]));
 }
 // An ear's inside is the lightest shade of its colour; a white ear's is pale pink.
 const inside=ear=>family(ear)===0?72:family(ear)*10+10,head=balls.get(24);
 return{balls,paint,eyelid:family(head)===0?20:head,ears:{left:balls.get(8),right:balls.get(10)},inside:{left:inside(balls.get(8)),right:inside(balls.get(10))},ruby:spec.eyes==='ruby'};
}

// The albino's eyes in the game palette: BUNNYALBINO.lnz iris colour 52 with outline 228 of its textures' palette,
// which is the game's 70 (the iris row has a texture, so its colour stays as written: native-bunny-looks.js).
const RUBY_IRIS=Object.freeze([52,70]);
const lines=bytes=>String.fromCharCode(...bytes).split('\n').map(line=>line.replace(/\r$/,''));
const header=line=>line.trimStart().startsWith('[');
const row=line=>line.trim()!==''&&!/^\s*(;|\/\/)/.test(line);
const NUMBER=/-?\d+(?:\.\d+)?/g;
const numbers=line=>(line.split(/;|\/\//)[0].match(NUMBER)??[]).map(Number);
// The line with its numeric token `index` (from 0) replaced.
function column(line,index,value){let at=0;return line.replace(NUMBER,token=>at++===index?String(value):token);}
// Replaces the rows of a section (as the parser keeps them: a blank line or the next header closes it).
function section(rows,name,make){
 const at=rows.findIndex(line=>line.trimStart().startsWith(name));
 if(at<0)throw new Error(`A Bunny coat needs BN.lnz's ${name}.`);
 let end=at+1;
 while(end<rows.length&&rows[end].trim()!==''&&!header(rows[end]))end++;
 rows.splice(at+1,end-at-1,...make(rows.slice(at+1,end)));
}
// BN.lnz (its bytes) as the coat of a coat code: its eyelid colour, its texture list (the fur three times, so
// every ball keeps its texture number: 1 the body's, 2 the ears' inside), the colour of each part's balls and of
// the added ear balls, and the coat's patches after the paw pads. Everything else is BN.lnz's.
export function nativeBunnyCoatText(bn,seed){
 const coat=nativeBunnyCoat(seed);
 if(!coat)throw new Error('A Bunny coat text needs a coat code.');
 const layout=nativeBunnyCoatLayout(coat),rows=lines(bn);
 section(rows,'[256 Eyelid Color]',()=>[String(layout.eyelid)]);
 section(rows,'[Texture List]',()=>Array(3).fill(`${NATIVE_BUNNY_COAT_FUR.path}        ${NATIVE_BUNNY_COAT_FUR.mode}`));
 let ball=0;
 section(rows,'[Ballz Info]',body=>body.map(line=>{
  if(!row(line))return line;
  const index=ball++;
  if(layout.ruby&&(index===27||index===28))return column(column(line,0,RUBY_IRIS[0]),1,RUBY_IRIS[1]);
  const colour=layout.balls.get(index);
  return colour===undefined?line:column(line,0,colour);
 }));
 if(ball!==67)throw new Error('A Bunny coat needs the 67 balls of BN.lnz.');
 let added=0;
 section(rows,'[Add Ball]',body=>body.map(line=>{
  if(!row(line))return line;
  added++;
  const values=numbers(line),side=values[0]===8||values[0]===9?'left':values[0]===10||values[0]===11?'right':null;
  if(side===null||values.length<14)return line;
  return column(line,4,values[13]===1?layout.ears[side]:layout.inside[side]);
 }));
 if(added!==27)throw new Error('A Bunny coat needs the 27 added balls of BN.lnz.');
 // colour, outline colour (none), fuzz, outline (none), colour group (none), texture 1, and the textured patches' 0.
 section(rows,'[Paint Ballz]',body=>[...body,...layout.paint.map(([on,size,x,y,z,colour])=>`${on},\t\t${size}\t\t\t${x}, ${y}, ${z}\t\t${colour}\t-1\t2\t-1\t-1\t1\t0`)]);
 const text=rows.join('\n'),out=new Uint8Array(text.length+1);
 for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i);
 return out;
}
