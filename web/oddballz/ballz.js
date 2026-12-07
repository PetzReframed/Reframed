// Oddballz ballz animations and the pose of one frame, as the original program computes it (ODDBALLZ.WAD,
// XPLAT\XBALLZ.CPP, segment 1030; addresses are Ghidra selector:offset). A creature is balls: a frame of a BDT gives
// each ball a position (x, y, z); the pose scales and turns them and gives each ball its radius on the stage.
// Animation-load and per-frame shape changes are in shape.js; layered animations (+0x98): blendOddballzFrames.
import {shapeOddballzPose} from './shape.js';
import {ODDBALLZ_RAMPS,x87Int,x87Double,x87Div,x87Store,x87Mul,x87Chop} from './raster.js';
import {remapOddballzSpeckles} from './lnz.js';
export const ODDBALLZ_BALLZ_VERSION=11,ODDBALLZ_MAX_BALLS=350;
const fail=message=>{throw Error(message);};
// BHD (as server/oddballz/ballz.py reads it): 3,830 bytes of header, then one 32-bit offset per frame into its animation's
// BDT. Words: 0 frame table (3830), 2 frame header size (14), 4 version (11), 6 ball count, 8 frame count, 10 bounds,
// 28 ball sizes (350 slots), 1428 animation count, 1430 the frame each animation ends at (1,200 slots).
export function readOddballzBallzHeader(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<3830)fail('The BHD is shorter than its header.');
 const word=at=>view.getUint16(at,true),[table,frameHeader,version,balls,frames]=[0,2,4,6,8].map(word);
 if(version!==ODDBALLZ_BALLZ_VERSION||table!==3830||frameHeader!==14)fail(`Not a version 11 BHD (version ${version}).`);
 const animations=word(1428);
 if(balls<1||balls>ODDBALLZ_MAX_BALLS||animations<1||animations>1200||table+4*frames>bytes.length)fail('The BHD is damaged.');
 const ends=Array.from({length:animations},(_,i)=>word(1430+2*i)),offsets=Uint32Array.from({length:frames},(_,i)=>view.getUint32(table+4*i,true));
 let first=0;const ranges=ends.map(end=>{if(end<first||end>frames)fail('The BHD\'s animations are not in order.');const range={first,count:end-first};first=end;return range;});
 if(first!==frames)fail('The BHD\'s animations do not cover its frames.');
 // The sizes as the program copies them into the ballz (1030:2604: this+0x3a + 2i, words used signed).
 return{balls,frames,sizes:Int16Array.from({length:balls},(_,i)=>view.getInt16(28+2*i,true)),animations:ranges,offsets};
}
// One animation's frames from its BDT: its length (32 bits), version 11, a NUL-ended text, then frames one after
// another: six signed words of bounds, one word, x, y, z per ball, a count of size changes and that many
// (ball, change) pairs. Each frame is where the BHD's offset says.
export function readOddballzBallzFrames(bytes,header,animation){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),range=header.animations[animation]??fail(`The BHD has no animation ${animation}.`),{balls}=header;
 if(bytes.length<7||view.getUint32(0,true)!==bytes.length||view.getUint16(4,true)!==ODDBALLZ_BALLZ_VERSION)fail('Not a whole version 11 BDT.');
 let at=bytes.indexOf(0,6)+1;if(!at)fail('The BDT\'s text is not closed.');
 return Array.from({length:range.count},(_,n)=>{
  if(header.offsets[range.first+n]!==at)fail('The BDT\'s frames do not follow one another.');
  const rows=at+14+6*balls;if(rows+2>bytes.length)fail('A BDT frame runs past the end.');
  const changes=view.getInt16(rows,true);if(changes<0||changes>balls||rows+2+4*changes>bytes.length)fail('A BDT frame has an invalid size-change count.');
  const bounds=Array.from({length:6},(_,i)=>view.getInt16(at+2*i,true)),word=view.getInt16(at+12,true);
  // Shaping mutates these words, so every frame owns its positions. BDT
  // headers can end on an odd byte; DataView reads either alignment.
  const positions=new Int16Array(3*balls);
  for(let i=0;i<positions.length;i++)positions[i]=view.getInt16(at+14+2*i,true);
  const frame={bounds,word,positions,
   sizeChanges:Array.from({length:changes},(_,i)=>[view.getInt16(rows+2+4*i,true),view.getInt16(rows+4+4*i,true)])};
  if(frame.sizeChanges.some(([ball])=>ball<0||ball>=balls))fail('A BDT size change names no ball.');
  at=rows+2+4*changes;return frame;
 }).concat(at===bytes.length?[]:fail('The BDT has bytes after its last frame.'));
}
// The turning tables (XPLAT\XSTRUCT.CPP? 1090:1942, at start-up): for k = 0..256 the angle a = (k - 128) * PI / 256
// * 2, stored as a double, with the program's own PI (3.14159265358979, a 15-digit constant at DS:2336), and
// cos(a) * 256 and sin(a) * 256 cut toward zero (__ftol, 1000:147f, chops). An angle is a whole number from -128 to
// 128, 256 to a turn; ODDBALLZ_COS[angle + 128] is the table the program reaches through DS:81ca, ODDBALLZ_SIN through
// DS:81ce. That a double's cos and sin here give the x87's cut is checked entry by entry in the tests.
export const ODDBALLZ_PI=3.14159265358979,ODDBALLZ_TWO_PI=6.28318530717959;
const angleOf=k=>(k-128)*ODDBALLZ_PI/256*2;
export const ODDBALLZ_COS=Int32Array.from({length:257},(_,k)=>Math.trunc(Math.cos(angleOf(k))*256)|0);
export const ODDBALLZ_SIN=Int32Array.from({length:257},(_,k)=>Math.trunc(Math.sin(angleOf(k))*256)|0);
const C=angle=>ODDBALLZ_COS[angle+128],S=angle=>ODDBALLZ_SIN[angle+128];
const checkAngle=(angle,what)=>{if(!Number.isInteger(angle)||angle<-128||angle>128)fail(`The ${what} angle ${angle} is outside -128..128.`);return angle;};
// 1090:1c60: the angle of (dx, dz) in 256ths of a turn: trunc(256 * atan2(dx, dz) / 2PI) (2PI the 15-digit constant at
// DS:2346), 0 when both are 0. 1090:1d20 brings an angle into -128..128.
export const oddballzAngleOf=(dx,dz)=>dx===0&&dz===0?0:Math.trunc(256*Math.atan2(dx,dz)/ODDBALLZ_TWO_PI)|0;
export function oddballzWrapAngle(angle){while(angle<-128)angle+=256;while(angle>128)angle-=256;return angle;}
const s16=v=>(v<<16)>>16,s32=v=>v|0,mul=(a,b)=>s32(Math.imul(a,b));
// The creature's ballz once loaded (1030:2604 copies the BHD's sizes; 1030:2154 sets up the added balls; then
// 1030:2ac7(group 0, 100%, forced)): the group of every added ball that is not in group 0 is set to 0 (hidden; groups
// no added ball uses stay -1, group 0 is 100); an added ball of group 0 has its own size and offset, the others none;
// each added ball goes into the list of its body area (so one of area 8 turns with the head); each takes its group's
// value as its own; the count of added balls the pose and the drawing go through is one more than the last whose
// value is above 0, and never less than 1. The ballz's own tilt is -7 (constructor 1030:01d6, this+0x14ee). fresh: the
// LNZ was just given to the ballz (1030:296c sets this+0x21ed), so the first animation shaped also scales the sizes
// (shape.js).
export function createOddballzBallz(header,model){
 const ballz={sizes:new Int16Array(ODDBALLZ_MAX_BALLS),groups:new Int16Array(256),groupMask:Uint32Array.of(model.groupCount>0?1:0,0),tilt:-7,
  materialTextures:Array(ODDBALLZ_MAX_BALLS).fill(null),textureFlags:new Int16Array(ODDBALLZ_MAX_BALLS).fill(1),textureOverride:null,
  paintFlags:new Int16Array(ODDBALLZ_MAX_BALLS),field0df8:0,field0dfa:0,field14ea:1,field14ec:1,materialsReady:false};
 initializeBallzModel(ballz,header,model);return ballz;
}
function initializeBallzModel(ballz,header,model){
 const balls=header.balls,rows=model.added,{sizes,groups}=ballz,offsets=new Int16Array(3*Math.max(1,rows.length));
 groups.fill(-1);
 sizes.set(header.sizes);groups[0]=100;
 const limbs=model.limbs.map(list=>Uint8Array.from(list));
 rows.forEach((row,j)=>{
  if(balls+j>=ODDBALLZ_MAX_BALLS)fail('The LNZ adds too many balls.');
  // 1030:2154 publishes every row's drawing material, including hidden groups.
  model.colours[balls+j]=row.colour;model.outlines[balls+j]=row.outline;model.speckles[balls+j]=row.speckle;
  model.fuzz[balls+j]=row.fuzz;model.extraFuzz[balls+j]=row.extraFuzz;model.outlineTypes[balls+j]=row.outlineType;model.textures[balls+j]=row.texture;
  if(row.area>=0&&row.area<limbs.length)limbs[row.area][balls+j]=1;
  model.coloursBackup[balls+j]=model.colours[balls+j];
  if(row.group===0){offsets.set([row.x,row.y,row.z],3*j);sizes[balls+j]=row.size;}else if(row.group>0&&row.group<256){groups[row.group]=0;sizes[balls+j]=0;}else fail(`Added ball ${j} has the group ${row.group}.`);
 });
 const shown=new Int16Array(Math.max(1,rows.length));rows.forEach((row,j)=>{shown[j]=groups[row.group];});
 let last=0;shown.forEach((value,j)=>{if(value>0&&last<j)last=j;});
 Object.assign(ballz,{balls,offsets,limbs,shown,added:last+1,fresh:true,groupRevision:(ballz.groupRevision??0)+1});
}
//296c/2154 retain the Ballz owner and shading history. Model-derived sizes,
//materials and groups are rebuilt, then forced group0 compares the new mask
//with the retained mask before deciding whether the next draw needs sorting.
export function reloadOddballzBallz(ballz,header,model,drawState){
 ballz.field0df8=0;
 initializeBallzModel(ballz,header,model);
 for(let i=0;i<ODDBALLZ_MAX_BALLS;i++)drawState.order[i]=i;
 setOddballzAddedGroup(ballz,model,drawState,0,100,true);
}
//1030:1dd2: retire each old texture, capture its flag, then install/load a
//new owner. Include hidden added rows, retaining slots beyond the new count.
//The bundle already decoded the shared128x64 image: wrappers borrow those
//immutable bytes, as native10a0:10ca shares filename-cache image storage.
//A resolver Error is an adapter failure: clean the current wrapper and
//propagate it. This does not emulate/swallow the original XTexture* catch.
export function realizeOddballzMaterials(ballz,model,scene){
 ballz.materialsReady=true;ballz.textureOverride=null;
 const slots=ballz.materialTextures;
 for(let i=0;i<ballz.balls+model.added.length;i++){
  const old=slots[i];if(old!==null){old.pixels=null;slots[i]=null;}
  let n=model.textures[i];
  if(n>=0)ballz.textureFlags[i]=(model.textureList[n]??fail(`No texture-list entry ${n}.`)).flag;
  n=model.textures[i];if(n<0)continue;
  const owner={name:model.textureList[n].name,pixels:null};slots[i]=owner;
  try{
   if(typeof scene?.textures!=='function')fail(`Texture ${n} requires decoded image inputs.`);
   const pixels=scene.textures(n);
   if(!(pixels instanceof Uint8Array)||pixels.length!==128*64)fail(`Texture ${n} requires decoded128x64 pixels.`);
   owner.pixels=pixels;
  }catch(error){owner.pixels=null;slots[i]=null;throw error;}
 }
 //Only after the entire material loop, and only for the base balls.
 for(let i=0;i<ballz.balls;i++){
  if(model.areas[i]<-1)model.areas[i]=0;
  if(model.areas[i]>255)model.areas[i]=255;
 }
}
//1030:7756 (+88): restore painted base/group0 colours and eyelid, remap
//speckles, then rebuild materials. Geometry, groups and pose caches survive.
export function resetOddballzPaint(ballz,model,scene){
 ballz.field0df8=0;ballz.paintFlags.fill(0);
 model.colours.set(model.coloursBackup.subarray(0,ballz.balls));
 for(let j=0;j<model.added.length;j++)if(model.added[j].group===0)model.colours[ballz.balls+j]=model.coloursBackup[ballz.balls+j];
 // The hidden startup Cat already owns Ballz, before the first LNZ parse
 // writes +2549. A menu reset copies that still-unwritten value too.
 if(model.valid!==0&&!Number.isInteger(model.eyelidColourBackup))fail('Paint reset requires the parsed eyelid colour backup.');
 model.eyelidColour=model.eyelidColourBackup;
 remapOddballzSpeckles(model);realizeOddballzMaterials(ballz,model,scene);
}

// 1030:63d7 and 6772 use identical row membership for the unnumbered
// colour rows. The following texture rows explicitly carry their ball ID.
export function* paintableBalls(ballz,model){
 for(let i=0;i<ballz.balls;i++)yield i;
 for(let j=0;j<model.added.length;j++)if(model.added[j].group===0)yield ballz.balls+j;
}

// Ballz +78, 1030:6ee7. Paint preserves the ball's existing shade. A
// texture previously installed with flag zero gives way to the LNZ texture.
export function paintOddballzBall(being,i,selector,w){
 const {model,ballz}=being,{eyes,irises,keyBalls}=model;
 if(eyes.includes(i)||irises.includes(i)||i===keyBalls.nose||i===keyBalls.nostril1||i===keyBalls.nostril2)return;
 const {count,first,length,textureLast}=ODDBALLZ_RAMPS;
 ballz.field0df8=0;ballz.paintFlags[i]=1;
 if(selector>=count){
  ballz.materialTextures[i]=null;
  const pattern=w?.scene?.paintPatterns?.[selector-count];
  if(!pattern?.name||!(pattern.pixels instanceof Uint8Array)||pattern.pixels.length!==8192)
   fail('Patterned body paint requires the original shell texture table.');
  ballz.materialTextures[i]={name:pattern.name,pixels:pattern.pixels};
  ballz.textureFlags[i]=w.shell.shift?-32768:0;
  return;
 }
 if(ballz.textureFlags[i]===0&&ballz.materialTextures[i]){
  ballz.materialTextures[i]=null;ballz.textureFlags[i]=1;
  const n=model.textures[i];
  if(n>=0){
   const pixels=being.scene.textures(n);
   if(!(pixels instanceof Uint8Array)||pixels.length!==8192)fail('Body paint requires the original LNZ texture pixels.');
   ballz.materialTextures[i]={name:model.textureList[n].name,pixels};
  }
 }
 const old=model.colours[i],shade=old>=first&&old<=textureLast?(old-first)%length:2;
 const colour=s16(first+length*selector+shade);
 model.colours[i]=colour;
 if(i===keyBalls.head)model.eyelidColour=colour;
}

// Ballz +7c, 1030:7536. The paint area includes all base balls and the
// permanent added balls. Group visibility and draw ordering do not filter it.
export function paintOddballzBodyArea(being,ball,selector,w){
 const {model,ballz}=being,area=model.areas[ball];
 if(area===-1)return;
 for(const i of paintableBalls(ballz,model))if(model.areas[i]===area)paintOddballzBall(being,i,selector,w);
 remapOddballzSpeckles(model);
}

// Ballz +8 in retail. A null result leaves the existing model's .sav
// untouched. Its filename comes from the current LNZ, before the switch.
export function saveOddballzPaint(ballz,model){
 ballz.field0dfa=1;
 const text=snapshotOddballzPaint(ballz,model);
 if(text!==null)ballz.field0df8=1;
 return text;
}
// A continuing browser session may checkpoint these rows without performing
// the native save/restore state transition on the live Ballz owner.
export function snapshotOddballzPaint(ballz,model){
 if(ballz.field0df8)return null;
 const rows=[String(model.eyelidColour),''],materials=[];
 for(const i of paintableBalls(ballz,model)){
  rows.push(model.colours[i]+' '+ballz.paintFlags[i]);
  const material=ballz.materialTextures[i];
  if(material)materials.push(i+' '+material.name+' '+ballz.textureFlags[i]);
 }
 return [...rows,'',...materials,'',''].join('\r\n');
}

// Ballz +0c. The playpen supplies its own saved text. Model colours
// and paint flags are explicit even on balls without a texture.
// Port addition. The saved coat is named after the model's LNZ path alone (FUTURE10.SAV), and several eggs carry
// their own model of one name (102, Jester, Norvil, Skorch and Snowbo each have a FUTURE10): the rows one egg's
// form saved name its balls and its textures (\art\textures\dalmat4.bmp), which another egg's form of that name
// does not have. The original opens such a texture by name (1030:6772, then 10a0:15b1 and 1048:23b4) and raises
// its error when no module of the selected egg holds it. Here a coat that is not this model's is left unread: the
// model keeps the coat of its LNZ.
export function oddballzPaintFits(ballz,text,model,scene){
 const words=text.trim().split(/\s+/),whole=word=>/^-?\d+$/.test(word);
 let p=1;
 for(const _ of paintableBalls(ballz,model)){if(!whole(words[p]??'')||!whole(words[p+1]??''))return false;p+=2;}
 if(!whole(words[0])||(words.length-p)%3!==0)return false;
 for(;p<words.length;p+=3){
  const i=Number(words[p]),path=words[p+1].toLowerCase();
  if(!whole(words[p])||i<0||i>=ballz.balls+model.added.length||!whole(words[p+2]))return false;
  if(!scene?.paintPatterns?.some(entry=>entry.name.toLowerCase()===path)&&
     !model.textureList.some(entry=>entry.name?.toLowerCase()===path))return false;
 }
 return true;
}
export function restoreOddballzPaint(ballz,text,model,scene){
 ballz.field0dfa=0;
 if(text==null||!oddballzPaintFits(ballz,text,model,scene))return;
 const words=text.trim().split(/\s+/);let p=0;
 model.eyelidColour=s16(Number(words[p++]));
 for(const i of paintableBalls(ballz,model)){
  if(p+2>words.length)fail('The Oddballz paint file has incomplete colour rows.');
  model.colours[i]=s16(Number(words[p++]));ballz.paintFlags[i]=s16(Number(words[p++]));
 }
 while(p<words.length){
  const i=Number(words[p++]),name=words[p++],flag=Number(words[p++]);
  if(!Number.isInteger(i)||i<0||i>=ODDBALLZ_MAX_BALLS||!name||!Number.isInteger(flag))fail('Invalid Oddballz paint texture row.');
  ballz.textureFlags[i]=s16(flag);
  const old=ballz.materialTextures[i];if(old)old.pixels=null;
  ballz.materialTextures[i]=null;
  const path=name.toLowerCase(),pattern=scene?.paintPatterns?.find(entry=>entry.name.toLowerCase()===path);
  let pixels=pattern?.pixels;
  if(!pattern){
   const index=model.textureList.findIndex(entry=>entry.name.toLowerCase()===path);
   if(index<0)fail('The Oddballz paint texture is unavailable: '+name);
   pixels=scene.textures(index);
  }
  if(!(pixels instanceof Uint8Array)||pixels.length!==8192)fail('The Oddballz paint texture requires decoded 128x64 pixels: '+name);
  ballz.materialTextures[i]={name,pixels};
 }
 remapOddballzSpeckles(model);ballz.field0df8=1;
}
// 1030:2ac7 (virtual +28): percentage is stored as a signed visibility WORD, but the scaling factor zero-extends
// it before /100.0 and stores a double; each signed source field is then multiplied in extended precision and cut.
// Only a changed positive-group mask requests a full sort, repairing the existing order's active prefix first.
// The port also versions group geometry: the original BallState-only pose cache can retain a hidden or smaller marker.
export function setOddballzAddedGroup(ballz,model,drawState,group,percentage,force=false){
 group=s16(group);percentage=s16(percentage);
 if(group<0||group>=256)fail(`Added-ball group ${group} is outside the native group table.`);
 if(ballz.groups[group]===-1||ballz.groups[group]===percentage&&!force)return;
 ballz.groups[group]=percentage;
 const factor=x87Double(x87Store(x87Div(x87Int(percentage&0xffff),x87Int(100)))),scale=value=>s16(x87Chop(x87Mul(x87Int(s16(value)),factor)));
 let last=0;
 for(let j=0;j<model.added.length;j++){
  const row=model.added[j];
  if(row.group===group){ballz.sizes[ballz.balls+j]=scale(row.size);ballz.offsets[3*j]=scale(row.x);ballz.offsets[3*j+1]=scale(row.y);ballz.offsets[3*j+2]=scale(row.z);}
  ballz.shown[j]=ballz.groups[row.group];if(ballz.shown[j]>0&&last<j)last=j;
 }
 ballz.added=last+1;
 let low=0,high=0;
 for(let i=0;i<model.groupCount;i++)if(ballz.groups[i]>0){if(i<32)low|=1<<i;else high|=1<<(i-32);}
 low>>>=0;high>>>=0;
 if(ballz.groupMask[0]!==low||ballz.groupMask[1]!==high){
  const total=ballz.balls+ballz.added,end=ballz.balls+model.added.length,order=drawState.order;drawState.full=true;
  for(let i=0;i<total;i++)if(order[i]>=total)for(let j=total;j<end;j++)if(order[j]<total){const old=order[i];order[i]=order[j];order[j]=old;break;}
 }
 ballz.groupMask[0]=low;ballz.groupMask[1]=high;
 ballz.groupRevision=(ballz.groupRevision??0)+1;
}
// A layered animation on a frame, 1030:4b02 (the ballz's +0x98, called by the pose for each layer of the BallState
// whose first frame and frame are both set and differ): the base frame's header, and each ball's position plus (frame -
// first) unless [Dont Layer Ballz] names it; the size changes summed per ball (the base's, less the first frame's, plus
// the frame's), those that are not 0 in ball order. base, first, frame: frames of readOddballzBallzFrames (shaped).
export function blendOddballzFrames(base,first,frame,balls,model){
 const positions=Int16Array.from(base.positions.subarray(0,3*balls));
 for(let i=0;i<balls;i++)if(!model.dontLayer[i])for(let a=0;a<3;a++)positions[3*i+a]=s16(positions[3*i+a]+s16(frame.positions[3*i+a]-first.positions[3*i+a]));
 const sums=new Int16Array(balls),add=(changes,sign)=>{for(const [ball,change] of changes)sums[ball]=s16(sums[ball]+sign*change);};
 add(base.sizeChanges,1);add(first.sizeChanges,-1);add(frame.sizeChanges,1);
 const sizeChanges=[];sums.forEach((sum,ball)=>{if(sum)sizeChanges.push([ball,sum]);});
 return{bounds:base.bounds,word:base.word,positions,sizeChanges};
}
// The pose of one frame, 1030:4e80 (with 1030:61a8), from:
//  frame  a frame of readOddballzBallzFrames;
//  ballz  createOddballzBallz: balls (the BHD's), sizes (this+0x3a), offsets of the added balls (model -0x3b96),
//         limbs (the body areas' lists, +0x5179), shown (this+0xffe: posed from 0, drawn and bounded above 0),
//         groups (this+0xdfe), added (this+0x11fe), tilt (this+0x14ee);
//  model  the LNZ's (lnz.js readOddballzLnzModel): sizeDiffs, omitted, limbs, keyBalls, eyes, added;
//  state  the creature's BallState (its sprite +0xc79, zero but for the scales the creature sets, 10c0:0fcf):
//         scale (master, long word 7), axes {x, y, z} (long words 1, 3, 5), ballScale (long word 0x15), pan (9),
//         tilt (10), roll (11), shape (nine words 0xc..0x14), head [w17, w18, w19], margin (0x28),
//         eyeGrowth [w0x1c, w0x1d], areaGrowth (10 words at 0x30).
// Answers positions (x, y, z for every ball, 16-bit), radii, the bounds (left, top, right, bottom) and the depth range.
export function poseOddballzFrame(frame,ballz,model,state){
 const total=ballz.balls+ballz.added,{balls}=ballz;
 if(ballz.added<1||total>ODDBALLZ_MAX_BALLS)fail('The ballz has an invalid number of added balls.');
 const p=new Int16Array(3*total),radii=new Int16Array(total),shown=i=>i<balls||ballz.shown[i-balls]>0;
 p.set(frame.positions.subarray(0,3*balls));
 shapeOddballzPose(p,radii,ballz,model,state.shape);
 // Added balls: where their base ball is, plus their offset; a base that is an added ball of a group that is not
 // shown is passed over for its own base (the added-ball loop of 1030:4e80). One below 1 goes far away (0x5000).
 for(let j=0;j<ballz.added;j++){
  const at=3*(balls+j);
  if(ballz.shown[j]<1){p[at]=p[at+1]=p[at+2]=0x5000;continue;}
  const row=model.added[j]??fail(`The LNZ has no added ball ${j}.`);let base=row.base;
  for(let next=base;;){
   if(next<balls||ballz.groups[model.added[next-balls].group]!==0){base=next;break;}
   next=model.added[next-balls].base;
   if(next<0||next>=balls+model.added.length){base=row.base;break;}
  }
  if(base<0||base>=total)fail(`Added ball ${j} hangs on ball ${base}.`);
  p[at]=s16(ballz.offsets[3*j]+p[3*base]);p[at+1]=s16(ballz.offsets[3*j+1]+p[3*base+1]);p[at+2]=s16(ballz.offsets[3*j+2]+p[3*base+2]);
 }
 // The head turns about the neck (key ball at +0x2557) by three angles; the balls of [Head Balls] that are shown.
 const neck=model.keyBalls.neck,[a17,a18,a19]=(state.head??[0,0,0]).map(angle=>checkAngle(angle,'head'));
 if(neck>=0){
  // An inactive neck within the native 350-slot pose has zero coordinates.
  const inactive=neck>=total&&neck<ODDBALLZ_MAX_BALLS&&Number.isInteger(neck);
  const nx=inactive?0:p[3*neck],ny=inactive?0:p[3*neck+1],nz=inactive?0:p[3*neck+2];
  for(let i=0;i<total;i++){
   if(!ballz.limbs[8][i]||!shown(i))continue;
   const x=p[3*i]-nx,y=p[3*i+1]-ny,z=p[3*i+2]-nz;
   const a=(mul(C(a19),y)-mul(S(a19),x))>>8,b=(mul(S(a19),y)+mul(C(a19),x))>>8,c=(mul(C(a18),z)-mul(S(a18),a))>>8;
   p[3*i]=s16(((mul(S(a17),c)+mul(C(a17),b))>>8)+nx);p[3*i+1]=s16(((mul(S(a18),z)+mul(C(a18),a))>>8)+ny);p[3*i+2]=s16(((mul(C(a17),c)-mul(S(a17),b))>>8)+nz);
  }
 }
 // The scales: master plus each axis's own, in 256ths; the four turns, in this order: pan (z with x), roll (y with x),
 // tilt (z with y), then the ballz's own tilt. That last one is -7 from the constructor and leans with the line from
 // the neck to the butt (key ball +0x2567) of the frame as it was read: tilt - |64 - a| / 10 for a > 0, else
 // tilt - |a + 64| / 10, with a = pan + that line's angle brought into -128..128.
 const axes=state.axes??{x:0,y:0,z:0},sx=s32(state.scale+axes.x),sy=s32(state.scale+axes.y),sz=s32(state.scale+axes.z);
 const pan=checkAngle(state.pan??0,'pan'),tilt=checkAngle(state.tilt??0,'tilt'),roll=checkAngle(state.roll??0,'roll');
 let lean=ballz.tilt;
 if(lean!==0){
  let a=pan;const butt=model.keyBalls.butt;
  if(butt!==neck){
   // 1030:5a57..5ab2 addresses raw WORDs at frame+14+6*ball.
   // For the food models' butt -1, X and Z lie in the 14-byte header.
   const coordinate=(ball,axis)=>{
    const i=3*ball+axis;
    if(i>=0)return frame.positions[i];
    const headerWord=7+i;
    if(headerWord<0)fail('The key ball addresses bytes before its frame.');
    return headerWord===6?frame.word:frame.bounds[headerWord];
   };
   const dx=s16(coordinate(butt,0)-coordinate(neck,0)),dz=s16(coordinate(butt,2)-coordinate(neck,2));
   if(dx||dz)a=s32(a+oddballzAngleOf(dx,dz));
  }
  a=oddballzWrapAngle(s16(a));
  lean=s16(lean-Math.trunc(Math.abs(a>0?64-a:a+64)/10));
  checkAngle(lean,'lean');
 }
 for(let i=0;i<total;i++){
  let x,y,z=0,radius=0;
  if(i<balls||ballz.shown[i-balls]>=0){
   x=mul(p[3*i],sx)>>8;y=mul(p[3*i+1],sy)>>8;z=mul(p[3*i+2],sz)>>8;
   let t=(mul(C(pan),z)-mul(S(pan),x))>>8;x=(mul(S(pan),z)+mul(C(pan),x))>>8;z=t;
   if(roll){t=(mul(C(roll),y)-mul(S(roll),x))>>8;x=(mul(S(roll),y)+mul(C(roll),x))>>8;y=t;}
   if(tilt){t=(mul(C(tilt),z)-mul(S(tilt),y))>>8;y=(mul(S(tilt),z)+mul(C(tilt),y))>>8;z=t;}
   if(lean){t=(mul(C(lean),z)-mul(S(lean),y))>>8;y=(mul(S(lean),z)+mul(C(lean),y))>>8;z=t;}
   radius=mul(state.ballScale,s16(model.sizeDiffs[i]+ballz.sizes[i]))>>9;
  }else{x=y=0x5000;z=i>0?p[3*i-1]:0;}
  // (A ball that is not shown keeps the depth of the ball before it: the program does not set it.)
  radii[i]=s16(radii[i]+radius);p[3*i]=s16(x);p[3*i+1]=s16(y);p[3*i+2]=s16(z);
 }
 // The frame's size changes: (size diff + size + change), times the ball scale's low word, kept to 16 bits, >> 9.
 for(const [ball,change] of frame.sizeChanges)radii[ball]=s16(Math.imul(s16(model.sizeDiffs[ball]+ballz.sizes[ball]+change),s16(state.ballScale)))>>9;
 // 1030:61a8: the eyes (+0x254b, +0x254d) grow by the state's words 0x1d and 0x1c, the balls of each of ten body areas
 // by its word from 0x30; no radius of the creature's own balls stays below 0.
 const [eyeLeft,eyeRight]=state.eyeGrowth??[0,0];
 if(model.eyes[0]>=0)radii[model.eyes[0]]=s16(radii[model.eyes[0]]+eyeRight);
 if(model.eyes[1]>=0)radii[model.eyes[1]]=s16(radii[model.eyes[1]]+eyeLeft);
 (state.areaGrowth??[]).forEach((growth,area)=>{if(growth)for(let i=0;i<balls;i++)if(ballz.limbs[area][i])radii[i]=s16(radii[i]+growth);});
 for(let i=0;i<balls;i++)if(radii[i]<0)radii[i]=0;
 // The bounds: every shown ball that is not omitted, its position plus and minus its radius (from 9999 and -9999,
 // DS:0dac), widened by margin + 5.
 let left=9999,top=9999,near=9999,right=-9999,bottom=-9999,far=-9999;
 for(let i=0;i<total;i++){
  if(!(i<balls||ballz.shown[i-balls]>0)||model.omitted[i])continue;
  const r=radii[i],x=p[3*i],y=p[3*i+1],z=p[3*i+2];
  left=Math.min(left,x-r);right=Math.max(right,x+r);top=Math.min(top,y-r);bottom=Math.max(bottom,y+r);near=Math.min(near,z-r);far=Math.max(far,z+r);
 }
 const margin=(state.margin??0)+5;
 return{count:total,positions:p,radii,bounds:{left:s16(left-margin),top:s16(top-margin),right:s16(right+margin),bottom:s16(bottom+margin)},zMin:s16(near),zRange:s16(far-near)};
}
