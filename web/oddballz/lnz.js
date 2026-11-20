// An Oddballz LNZ text as the original program reads it (ODDBALLZ.WAD, XPLAT\XLINEZ.CPP, segment 1058; addresses are
// Ghidra selector:offset). The program reads the resource at its padded length, so the text is followed by NUL bytes.
// 1058:087c cuts it into lines at '\n' (a '\r' stays at the end of its line; the last byte stands for '\n' while it is
// cut) and notes every line that starts with '['; 1058:0977 finds a section as the first such line that begins with
// the section's name (case counts); 1058:0a5a hands out the lines after it one at a time, whatever they hold. Each
// section's reader decides what ends it. Values are read with the C library's sscanf (oddballzScan).
import {ODDBALLZ_RAMPS} from './raster.js';
const NEWLINE=10;
export function readOddballzLnz(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length)throw Error('An LNZ text has no bytes.');
 const lines=[],sections=[],end=bytes.length;let at=0;
 while(at<end){
  if(bytes[at]===0x5b)sections.push(lines.length);
  let stop=at;while(stop<end-1&&bytes[stop]!==NEWLINE)stop++;
  // The line is a C string: it ends at its '\n' or at the first NUL before it (the padding); the last byte, which
  // stood for '\n', is put back, so a text that does not end in '\n' or NUL runs on into it.
  let text='';for(let i=at;i<=stop;i++){const c=i===stop&&(bytes[i]===NEWLINE||i===end-1&&bytes[i]===0)?0:bytes[i];if(c===0)break;text+=String.fromCharCode(c);}
  lines.push(text);at=stop+1;
 }
 return{lines,section(name){for(const line of sections)if(lines[line].startsWith(name))return line+1;return -1;}};
}
// sscanf(line, format) for formats of %d and %s (Borland's C library): %d skips white space and reads an optional
// sign and digits into a 16-bit int, %s skips white space and reads a run of other characters; the first conversion
// that fails ends the scan. Answers the values read (strings for %s) and their count; -1 when the line ends before
// the first conversion.
const SPACE=c=>c===32||c>=9&&c<=13;
export function oddballzScan(line,format){
 const values=[];let at=0;
 for(let token=format.indexOf('%');token!==-1;token=format.indexOf('%',token+1)){
  const kind=format[token+1];if(kind!=='d'&&kind!=='s')continue;
  while(at<line.length&&SPACE(line.charCodeAt(at)))at++;
  if(at>=line.length)return{values,count:values.length?values.length:-1};
  if(kind==='s'){const start=at;while(at<line.length&&!SPACE(line.charCodeAt(at)))at++;values.push(line.slice(start,at));continue;}
  const start=at,negative=line[at]==='-';
  if(negative||line[at]==='+')at++;
  const digits=at;let value=0;
  while(at<line.length){
   const digit=line.charCodeAt(at)-48;if(digit<0||digit>9)break;
   value=value*10+digit;at++;
  }
  if(at===digits)break;
  // Stock columns are short. For longer tokens retain parseInt's rounding before the WORD conversion.
  let signed=negative?-value:value;
  if(at-digits>15)signed=Number.parseInt(line.slice(start,at),10);
  values.push(signed<<16>>16);
 }
 return{values,count:values.length};
}
const numbers=scan=>scan.values.filter(value=>typeof value==='number');
//1058:1901 uses literal commas, not the separators consumed by %s elsewhere.
//A space before a comma therefore ends sscanf after the preceding integer.
function factorNumbers(line){
 const values=[];let at=0;
 for(let i=0;i<5;i++){
  while(at<line.length&&SPACE(line.charCodeAt(at)))at++;
  const match=/^[+-]?\d+/.exec(line.slice(at));if(!match)break;
  values.push((Number.parseInt(match[0],10)<<16)>>16);at+=match[0].length;
  if(line[at]!==',')break;at++;
 }
 return values;
}
// What the pose needs from a creature's LNZ, read as the parser 1058:1513 reads it into its model. The default file
// ([Default Linez File], the base library's MASTER) is read first into the same model and the creature's own file
// after it, so a section the creature has replaces the default's. Fields (model offsets of the program):
//  sizeDiffs -0x682c  [Ballz Info] column 6, by row; a ';' line takes a row too, an empty line ends the section
//  scale, ballScale -0x3596, -0x3594  [Default Scales], its first two lines
//  scaleBounds ball +0x2435/+0x2437 [MinBallScale]/[MaxBallScale], model +0x2439/+0x243b
//    [MinMasterScale]/[MaxMasterScale]: one first-line %d each, native defaults0.
//  headLimits rotation +0x2477/+0x2479 and tilt +0x247b/+0x247d: first-line %d%s%d pairs,
//    [Head Rotation Limits]/[Head Tilt Limits], native defaults[-80,80]/[-75,75].
//  omitted +0x410d / +0x43c9  [Omissions], one ball a line, ';' lines skipped, a line without a number ends it
//  limbs +0x5179 + 700 n  [Right Arm Balls] ... [Left Foot Balls], [Head Balls] (n = 0..8; 1058:4843, as omissions)
//  keyBalls +0x2553..+0x2567  [Key Balls], eleven lines: head, chest, neck, jaw, tongue 1, tongue 2, chin, nose,
//    nostril 1 (+0x2565), nostril 2 (+0x2563), butt
//  eyes +0x254b, +0x254d, irises +0x254f, +0x2551  [Eyes], two lines of "%d%s%d"
//  added -0x5796 + 0x1c n  [Add Ball] rows: base, x, y, z, colour, outline colour, speckle colour, fuzz, extra fuzz,
//    outline, size, body area, group, texture ("%d%s" thirteen or fourteen times; the same colour fix-ups as Ballz Info)
//  shape  what the animations are shaped by when they load (shape.js), each line "%d": legs -0x62b4/-0x62b2 [Leg
//    Extension] front, hind; body -0x62b0 [Body Extension]; face -0x62ae [Face Extension]; head -0x62ac/-0x62aa [Head
//    Enlargement] percent, balance; ears -0x62a8 [Ear Extension]; feet -0x62a6/-0x62a4 [Feet Enlargement] percent,
//    balance; rows of "%d%s%d" (ball, amount): moveUp -0x62a0 [Move Up], moveForward -0x609e [Move Foward],
//    moveSideways -0x5e9c [Move Sideways]; rows of "%d%s%d%s%d" (anchor, ball, percent): project -0x5c9a [Project
//    Ball]. A row section: ';' lines skipped, a line whose first number is missing or -1 ends it, at most 128 rows; a
//    value a line does not give keeps what that place held.
//  linesBefore +0x240d [Draw Linez Before Ballz] (1), circleMode +0x240f [Circle Render Mode] (0), lineMode +0x2411
//    [Line Render Mode] (0), zShadeSlope +0x2413 [Z Shade Slope] (0): one line "%d" each (defaults of 1058:01ea).
//  extraSounds +0x241b [Extra Sounds] (0): first-line %d, inherited on missing/failed scan (1058:2051).
//  What the drawing needs from [Ballz Info]'s columns, by row (a column a row does not give keeps its value; defaults
//    of 1058:01ea in brackets): colours +0x3615 (0xf8), outlines +0x4bfd (0xf4), speckles +0x4685 (-1), fuzz -0x6570
//    (1), outlineTypes +0x4941 (0), sizeDiffs, areas +0x4eb9 (0), textures +0x1269 (-1); then each row's colour,
//    outline and speckle 0 becomes 0xf4, 0xff 0xf5, 8 0xf8 and 9 7. extraFuzz -0x6ae8 (0) is not read for the
//    creature's own balls. drawOmitted +0x43c9: [Omissions] and the end ball of each [Whiskers] row.
//  textureList +0x1527 + 0x42 n: [Texture List], at most 50 lines of "%s%d": the file and its flag (+0x1525: 1, a
//    single-colour texture); a line whose name stays empty ends it.
//  linez +0x7c7c + 0x12 n, from n = 1: [Linez] rows of nine "%d": start ball, end ball, fuzz, colour (-1: a ball's),
//    left and right colours (0xf4), start and end thickness (percent of the ball's radius; preset [Default Linez
//    Thickness] of the same file, else 90), one more (1); a missing or -1 start ends it; colours fixed up as above. lineLists +0x2de1: four bytes
//    a ball, each line's number put in the first empty byte of its end ball's, then its start ball's (past four it runs
//    into the next ball's bytes, as in the program). whiskers +0x25ad: [Whiskers] rows "%d%s%d%s%d" (start, end, colour).
//  pupilColour +0x256b [Pupil Color] (0xf4); eyelidColour +0x2547 [256 Eyelid Color] (4).
//  glueBall +0x5177 [Default Glue Ball] (0): one line "%d" (1058:2c42); the ball the scripts keep in place from one
//    script to the next (script.js, creature.js).
//  dontLayer +0x3359 [Dont Layer Ballz]: balls a layered animation does not move (1030:4b02); read as [Omissions].
export const ODDBALLZ_LIMB_SECTIONS=Object.freeze(['[Right Arm Balls]','[Left Arm Balls]','[Right Leg Balls]','[Left Leg Balls]','[Right Hand Balls]','[Left Hand Balls]','[Right Foot Balls]','[Left Foot Balls]','[Head Balls]']);
export const ODDBALLZ_KEY_BALLS=Object.freeze(['head','chest','neck','jaw','tongue1','tongue2','chin','nose','nostril1','nostril2','butt']);
export const ODDBALLZ_SCHEDULE_FIELDS=Object.freeze(['feedingTimes','fastingTimes','awakeTimes','sleepingTimes']);
// The model as the parser's object starts (1058:01ea): scales 100 and 130, key balls -1, the rest empty.
export function emptyOddballzLnzModel(){
 return{valid:0,sizeDiffs:new Int16Array(350),scale:100,ballScale:130,scaleBounds:{ball:[0,0],model:[0,0]},headLimits:{rotation:[-80,80],tilt:[-75,75]},omitted:new Uint8Array(350),limbs:Array.from({length:10},()=>new Uint8Array(350)),
  keyBalls:Object.fromEntries(ODDBALLZ_KEY_BALLS.map(name=>[name,-1])),eyes:[0,0],irises:[0,0],added:[],groupCount:0,linesBefore:1,circleMode:0,lineMode:0,zShadeSlope:0,extraSounds:0,
  //1058:01ea +7894 rows and +230d: these are native model defaults, not food state.
  defaultFactors:Array.from({length:100},()=>Int16Array.of(50,15,10,1,1)),sounds:'sounds',littleOne:'',breedName:'',oddLoveBreedName:'',locomoteTypes:[0,0],
  colours:new Int16Array(350).fill(0xf8),coloursBackup:new Int16Array(350).fill(0xf8),outlines:new Int16Array(350).fill(0xf4),speckles:new Int16Array(350).fill(-1),fuzz:new Int16Array(350).fill(1),
  outlineTypes:new Int16Array(350),areas:new Int16Array(350),textures:new Int16Array(350).fill(-1),extraFuzz:new Int16Array(350),drawOmitted:new Uint8Array(350),
  textureList:Array.from({length:50},()=>({name:'',flag:1})),linez:[null],lineLists:new Uint8Array(350*4+4),whiskers:[],pupilColour:0xf4,eyelidColour:4,
  //01ea initializes all30 ramp words, but2549 is first written by1513.
  speckleMap:Int16Array.from({length:30},(_,i)=>i),eyelidColourBackup:undefined,
  swatType:0,learningRate:0,numTricks:0,grubLove:0,favoriteToy:0,favoriteFlavor:0,poisonFlavor:0,alignToFoodOffset:[0,0],clumsiness:0,jumpToCeiling:0,feedingTimes:new Int16Array(6),fastingTimes:new Int16Array(6),awakeTimes:new Int16Array(6),sleepingTimes:new Int16Array(6),
  vocalType:0,singType:0,farminatorSwitches:new Int16Array(5),
  glueBall:0,dontLayer:new Uint8Array(350),
  shape:{legs:[0,0],body:0,face:0,head:[100,0],ears:100,feet:[100,0],moveUp:[],moveForward:[],moveSideways:[],project:[]}};
}
export function readOddballzLnzModel(bytes,model){
 return applyOddballzLnzModel(readOddballzLnz(bytes),model);
}
// A decoded text can supply multiple owners. Only the destination model is modified.
export function applyOddballzLnzModel(lnz,model=emptyOddballzLnzModel()){
 const lines=function*(name){let at=lnz.section(name);if(at<0)return;while(at<lnz.lines.length)yield lnz.lines[at++];yield '';};
 const fixColour=v=>v===0?0xf4:v===0xff?0xf5:v===8?0xf8:v===9?7:v;
 // 1058:1513 overlays these signed words on the inherited Get Info state.
 const portraitAt=lnz.section('[Get Info]');
 if(portraitAt>=0){
  const values=Array.from({length:11},(_,i)=>oddballzScan(lnz.lines[portraitAt+i]??'','%d').values[0]??0);
  const [first,count,center,scale,ballScale,pan,rotation,tilt,cock,eyelid,eyelidTilt]=values;
  model.getInfo={first,count,center,scale,ballScale,pan,rotation,tilt,cock,eyelid,eyelidTilt};
 }
 // 1058:1fcb, 2095, 20d9, 2203, 22cf and 2313 scan one signed WORD directly into the inherited model.
 for(const [name,key] of [['[Vocal Type]','vocalType'],['[Swat Type]','swatType'],['[Sing Type]','singType'],['[Learning Rate]','learningRate'],['[Num Tricks]','numTricks'],['[Grub Love]','grubLove'],['[Favorite Toy]','favoriteToy'],['[Favorite Flavor]','favoriteFlavor'],['[Poison Flavor]','poisonFlavor'],['[Clumsiness]','clumsiness'],['[JumpToCeiling]','jumpToCeiling']]){
  const at=lnz.section(name);
  if(at>=0){
   const [value]=oddballzScan(lnz.lines[at]??'','%d').values;
   if(value!==undefined)model[key]=value;
  }
 }
 // 1058:24ab..2703 scans one line per section straight into six model WORDs.
 const scheduleNames=['[Feeding Times]','[Fasting Times]','[Awake Times]','[Sleeping Times]'];
 for(const [i,name] of scheduleNames.entries()){
  const at=lnz.section(name);
  if(at>=0)model[ODDBALLZ_SCHEDULE_FIELDS[i]].set(numbers(oddballzScan(lnz.lines[at]??'','%d%s%d%s%d%s%d%s%d%s%d')));
 }
 // 1058:2703 writes the five words starting at +246d directly, so a partial
 // line replaces only the selectors that were successfully scanned.
 const switches=lnz.section('[Farminator Switches]');
 if(switches>=0)model.farminatorSwitches.set(numbers(oddballzScan(lnz.lines[switches]??'','%d%s%d%s%d%s%d%s%d')));
 //1058:18aa..1985: first-number -1 ends factors. Four fields scan directly
 //into inherited WORDs, but field3 always copies the shared stack local.
 if(lnz.section('[Default Factors]')>=0){let row=0,fourth;
  for(const line of lines('[Default Factors]')){
   if(row>=100)break;const first=numbers(oddballzScan(line,'%d'))[0];if(first===undefined||first===-1)break;
   const v=factorNumbers(line),into=model.defaultFactors[row++];
   for(const i of [0,1,2,4])if(v[i]!==undefined)into[i]=v[i];
   if(v[3]!==undefined)fourth=v[3];
   if(fourth===undefined)throw Error('[Default Factors] first row has no fourth field; native stack input is unsupported.');
   into[3]=fourth;
  }
 }
 //Legacy GRUB/EYE fields precede [Ballz Info], regardless of text order.
 //4916 stops at the first failed scan or literal -9999; comments take no
 //special path. Colour conversion precedes the signed bounds check.
 for(const [name,key,min,max,colour]of [
  ['[Outline Type]','outlineTypes',-5,10,0],['[Outline Color]','outlines',0,256,1],['[Fuzz]','fuzz',0,8,0],
  ['[Ball Size Diffs]','sizeDiffs',-256,256,0],['[Speckle Color]','speckles',-1,256,1],
  ['[Body Area]','areas',-1,256,0],['[Ball Texture]','textures',-1,50,0],['[256 Ball Color]','colours',null,null,1]]){
  if(lnz.section(name)<0)continue;let row=0;
  for(const line of lines(name)){
   if(row>=350)break;let v=numbers(oddballzScan(line,'%d'))[0];if(v===undefined||v===-9999)break;
   if(colour)v=fixColour(v);if(min!==null)v=Math.min(max,Math.max(min,v));model[key][row++]=v;
  }
  //1a52..1a88 halves all inherited values even for an empty present section.
  if(key==='sizeDiffs')for(let i=0;i<350;i++)model.sizeDiffs[i]=Math.trunc(model.sizeDiffs[i]/2);
 }
 //1513 copies the entire live256-colour array even when its section is absent.
 model.coloursBackup.set(model.colours);
 //1058:211d..2200: two independent line reads per pair. Failed scans
 //retain their own inherited WORD; neither failure skips the other line.
 for(const [name,key] of [['[Align To Food Offset]','alignToFoodOffset'],['[Locomote Types]','locomoteTypes']]){
  if(lnz.section(name)<0)continue;
  const input=lines(name);
  for(let i=0;i<2;i++){
   const [value]=numbers(oddballzScan(input.next().value??'','%d'));if(value!==undefined)model[key][i]=value;
  }
 }
 if(lnz.section('[Default Scales]')>=0){const [first,second]=lines('[Default Scales]');const a=numbers(oddballzScan(first,'%d')),b=numbers(oddballzScan(second??'','%d'));if(a.length)model.scale=a[0];if(b.length)model.ballScale=b[0];}
 //1058:239b..24ab reads directly into each existing WORD: absent sections or a
 //failed first-line scan retain the inherited value. Bounds are not sorted/clamped.
 for(const [name,kind,index] of [['[MinBallScale]','ball',0],['[MaxBallScale]','ball',1],['[MinMasterScale]','model',0],['[MaxMasterScale]','model',1]]){
  if(lnz.section(name)<0)continue;const [bound]=numbers(oddballzScan(lines(name).next().value??'','%d'));
  if(bound!==undefined)model.scaleBounds[kind][index]=bound;
 }
 //1058:2787..282f reads each converted bound directly into its inherited WORD.
 //The separator is %s: e.g. "-12,13" consumes the second number as separator text.
 for(const [name,kind] of [['[Head Rotation Limits]','rotation'],['[Head Tilt Limits]','tilt']]){
  if(lnz.section(name)<0)continue;
  const values=numbers(oddballzScan(lines(name).next().value??'','%d%s%d'));
  values.forEach((value,index)=>{model.headLimits[kind][index]=value;});
 }
 //1058:2873..293c scans one token into each of +247f, +24e3 and +2209.
 for(const [section,field] of [['[Breed Name]','breedName'],['[OddLove Breed Name]','oddLoveBreedName'],['[Little one]','littleOne']]){
  const at=lnz.section(section);if(at<0)continue;
  const [name]=oddballzScan(lnz.lines[at]??'','%s').values;
  if(name!==undefined)model[field]=name;
 }
 const list=(name,into)=>{if(lnz.section(name)<0)return;into.fill(0);for(const line of lines(name)){if(line[0]===';')continue;const [ball]=numbers(oddballzScan(line,'%d'));if(ball===undefined||ball===-1)break;if(ball>=0&&ball<350)into[ball]=1;}};
 list('[Omissions]',model.omitted);if(lnz.section('[Omissions]')>=0)model.drawOmitted.set(model.omitted);ODDBALLZ_LIMB_SECTIONS.forEach((name,n)=>list(name,model.limbs[n]));
 list('[Dont Layer Ballz]',model.dontLayer);
 if(lnz.section('[Key Balls]')>=0){let n=0;for(const line of lines('[Key Balls]')){if(n>=ODDBALLZ_KEY_BALLS.length)break;const [ball]=numbers(oddballzScan(line,'%d'));if(ball!==undefined)model.keyBalls[ODDBALLZ_KEY_BALLS[n]]=ball;n++;}}
 if(lnz.section('[Eyes]')>=0){const [one,two]=lines('[Eyes]');const a=numbers(oddballzScan(one,'%d%s%d')),b=numbers(oddballzScan(two??'','%d%s%d'));a.forEach((ball,n)=>{model.eyes[n]=ball;});b.forEach((ball,n)=>{model.irises[n]=ball;});}
 if(lnz.section('[Add Ball]')>=0){
  model.added=[];model.groupCount=0;
  for(const line of lines('[Add Ball]')){
   if(line[0]===';')continue;
   const values=numbers(oddballzScan(line,'%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d'));
   if(!values.length||values[0]===-1||model.added.length>=256)break;
   const [base,x,y,z,colour,outline,speckle,fuzz,extraFuzz,outlineType,size,area,group,texture=-1]=values;
   model.added.push({base,x,y,z,colour:fixColour(colour),outline:fixColour(outline),speckle:fixColour(speckle),fuzz,extraFuzz,outlineType,size,area,group:group??0,texture});
   model.groupCount=Math.max(model.groupCount,(group??0)&0xffff);
  }
  //1058:3418..3977: max group plus one, even when a present section has no rows.
  model.groupCount=(model.groupCount+1)&0xffff;
 }
 const shape=model.shape,value=(line,old)=>numbers(oddballzScan(line??'','%d'))[0]??old;
 const two=(name,into)=>{if(lnz.section(name)<0)return;const [a,b]=lines(name);into[0]=value(a,into[0]);into[1]=value(b,into[1]);};
 const one=(name,key)=>{if(lnz.section(name)>=0)shape[key]=value(lines(name).next().value,shape[key]);};
 two('[Leg Extension]',shape.legs);one('[Body Extension]','body');one('[Face Extension]','face');two('[Head Enlargement]',shape.head);two('[Feet Enlargement]',shape.feet);one('[Ear Extension]','ears');
 const rows=(name,key,fields)=>{
  if(lnz.section(name)<0)return;const old=shape[key],out=[];
  for(const line of lines(name)){
   if(line[0]===';')continue;
   const v=numbers(oddballzScan(line,fields.length===2?'%d%s%d':'%d%s%d%s%d'));if(!v.length||v[0]===-1)break;
   out.push(Object.fromEntries(fields.map((field,k)=>[field,v[k]??old[out.length]?.[field]??0])));if(out.length>=128)break;
  }
  shape[key]=out;
 };
 rows('[Move Up]','moveUp',['ball','amount']);rows('[Move Foward]','moveForward',['ball','amount']);rows('[Move Sideways]','moveSideways',['ball','amount']);rows('[Project Ball]','project',['anchor','ball','percent']);
 for(const [name,key] of [['[Draw Linez Before Ballz]','linesBefore'],['[Circle Render Mode]','circleMode'],['[Line Render Mode]','lineMode'],['[Z Shade Slope]','zShadeSlope'],['[Extra Sounds]','extraSounds']])if(lnz.section(name)>=0)model[key]=value(lines(name).next().value,model[key]);
 //1058 [Sounds] reads %s on the first line, retaining the old path on failure.
 if(lnz.section('[Sounds]')>=0){const [name]=oddballzScan(lines('[Sounds]').next().value??'','%s').values;if(name!==undefined)model.sounds=name;}
 // The name is scanned into the inherited row, the flag into the same stack
 // word on every iteration. A blank child line can retain a parent's name.
 if(lnz.section('[Texture List]')>=0){let n=0,previousFlag;for(const line of lines('[Texture List]')){
  if(n>=50)break;const scan=oddballzScan(line,'%s%d'),[name,flag]=scan.values;
  const row=model.textureList[n];if(name!==undefined)row.name=name;
  if(flag!==undefined)previousFlag=flag;
  if(previousFlag!==undefined)row.flag=previousFlag;
  if(!row.name)break;
  if(previousFlag===undefined)throw Error(`[Texture List] line ${n} needs the original opening flag word.`);
  n++;
 }}
 // 1058:2a16: normal 256-colour drawing chooses this section, not [16 Eyelid Color].
 if(lnz.section('[256 Eyelid Color]')>=0)model.eyelidColour=fixColour(value(lines('[256 Eyelid Color]').next().value,model.eyelidColour));
 model.eyelidColourBackup=model.eyelidColour;
 // [Pupil Color] +0x256b follows the unconditional2547→2549 copy.
 if(lnz.section('[Pupil Color]')>=0)model.pupilColour=fixColour(value(lines('[Pupil Color]').next().value,model.pupilColour));
 if(lnz.section('[Default Glue Ball]')>=0)model.glueBall=value(lines('[Default Glue Ball]').next().value,model.glueBall);
 // [Default Linez Thickness] is read into the parser's own local for this file (set to 90 first, 1058:3b1f); [Linez]
 // presets each row with it.
 let thickness=90;if(lnz.section('[Default Linez Thickness]')>=0)thickness=value(lines('[Default Linez Thickness]').next().value,thickness);
 if(lnz.section('[Linez]')>=0){let n=1;for(const line of lines('[Linez]')){
  if(line[0]===';')continue;
  const v=numbers(oddballzScan(line,'%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d'));if(!v.length||v[0]===-1)break;
  const [start,end,fuzz=0,colour=-1,left=0xf4,right=0xf4,startThickness=thickness,endThickness=thickness,extra=1]=v;
  if(v.length<3)throw Error(`[Linez] row ${n} gives no fuzz.`);
  model.linez[n]={start,end,fuzz,colour:fixColour(colour),left:fixColour(left),right:fixColour(right),startThickness,endThickness,extra};
  for(const ball of [end,start]){let k=0;while(model.lineLists[4*ball+k]!==0)k++;model.lineLists[4*ball+k]=n;}
  n++;
 }model.linez.length=n;}
 //4247/450b: Ballz Info is late, after Linez; its whole-array backup copy is
 //unconditional too. Keep these writes after earlier parser failure points.
 const columns=['colours','outlines','speckles','fuzz','outlineTypes','sizeDiffs','areas','textures'];
 if(lnz.section('[Ballz Info]')>=0){let row=0;for(const line of lines('[Ballz Info]')){
  if(line===''||row>=350)break;
  if(line[0]!==';'){const values=numbers(oddballzScan(line,'%d%s%d%s%d%s%d%s%d%s%d%s%d%s%d'));values.forEach((v,k)=>{model[columns[k]][row]=v;});for(const k of ['colours','outlines','speckles'])model[k][row]=fixColour(model[k][row]);}
  row++;
 }}
 model.coloursBackup.set(model.colours);
 if(lnz.section('[Whiskers]')>=0){model.whiskers=[];for(const line of lines('[Whiskers]')){
  if(line[0]===';')continue;const v=numbers(oddballzScan(line,'%d%s%d%s%d'));if(v.length<2||v[1]===-1)break;
  model.whiskers.push({start:v[0],end:v[1],colour:fixColour(v[2]??0)});model.drawOmitted[v[1]]=1;
 }}
 //1058:0000 starts +10c2 at0;1513 marks it1 only after the successful parse.
 //A failed read into an already valid model does not clear the old flag.
 remapOddballzSpeckles(model);model.valid=1;return model;
}
//1058:473f, the existing256-colour runtime: strict lower/inclusive upper
//ramp bound, all350 slots, and WORD stores. Ramp16 is valid in the30-word map.
export function remapOddballzSpeckles(model){
 const {first,length,count}=ODDBALLZ_RAMPS;
 for(let i=0;i<350;i++){
  const colour=model.colours[i];
  if(model.speckles[i]<0||colour<=first||colour>first+length*count)continue;
  const delta=colour-first,at=Math.trunc(delta/length);
  model.speckles[i]=model.speckleMap[at]*length+first+delta%length;
 }
}
