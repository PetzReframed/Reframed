// The creature on the stage as its script sprite moves it (milestone 5; ODDBALLZ.WAD, addresses are Ghidra
// selector:offset): its BallState (the sprite's +0xc79, 0x5cc words) as the interpreter (script.js) writes it, its
// animations read and shaped when a frame of one is first needed, the pose through the ballz's cache of four, the frames
// of the layers laid on, its rectangle on the stage kept the original's way from one update to the next, and the brain's
// stand-in that chooses what to play when nothing is left.
import {createOddballzBallz,poseOddballzFrame,readOddballzBallzFrames,blendOddballzFrames,oddballzWrapAngle,oddballzAngleOf,ODDBALLZ_COS,ODDBALLZ_SIN,setOddballzAddedGroup,reloadOddballzBallz,realizeOddballzMaterials} from './ballz.js';
import {shapeOddballzFrames} from './shape.js';
import {createOddballzScriptSprite,resetOddballzScriptSprite,loadOddballzScripts,playOddballzAction,stepOddballzScript,isOddballzScriptPredicting,applyOddballzSpatialAlignment} from './script.js';
import {createOddballzDrawState,drawOddballzBallzFrame} from './draw.js';
import {createOddballzBallzCaptureSurface,oddballzColourKey} from './art.js';
import {createOddballzRandom} from './raster.js';
import {createOddballzScriptFudgers} from './fudger.js';
import {setOddballzSpriteRect} from './egg.js';
import {createOddballzSoundOwner} from './sound-queue.js';
import {setOddballzPhysicalHolder} from './physical-owner.js';
const fail=message=>{throw Error(message);};
const s16=v=>(v<<16)>>16;
export const ODDBALLZ_STATE_WORDS=0x5cc,ODDBALLZ_UPDATE_MS=30;
// BallState words (offsets from +0xc79, in words): 0 frame; 1, 3, 5 the axes' scales and 7 the master scale (32 bits,
// low word first); 9 pan, 10 tilt, 11 roll; 0xc..0x14 the per-frame shape changes; 0x15 the ball scale (32 bits);
// 0x17..0x19 the head; 0x1c, 0x1d eye growth; 0x1e, 0x1f eyelids; 0x20 eye widening; 0x28 margin; 0x2d, 0x2e look
// offsets; 0x2f look mode; 0x30..0x39 body-area growth; 0x3a..0x3d the pose's bounds; 0x41..0x4a the layers.
const long=(w,i)=>(w[i]&0xffff)|(w[i+1]<<16),setLong=(w,i,v)=>{w[i]=s16(v);w[i+1]=s16(v>>16);};
export function setOddballzWorkingScales(state,model){
 setLong(state,7,model.scale);setLong(state,0x15,model.ballScale);
}
const KEY=0x3a;
export function oddballzPoseState(w){
 return{scale:long(w,7),axes:{x:long(w,1),y:long(w,3),z:long(w,5)},ballScale:long(w,0x15),pan:w[9],tilt:w[10],roll:w[11],head:[w[0x17],w[0x18],w[0x19]],
  shape:w.slice(0xc,0x15),margin:w[0x28],eyeGrowth:[w[0x1c],w[0x1d]],areaGrowth:Array.from(w.subarray(0x30,0x3a))};
}
export const oddballzDrawWords=w=>({margin:w[0x28],eyeWiden:w[0x20],eyelids:[w[0x1e],w[0x1f]],eyelidTilts:[w[0x1a],w[0x1b]],lookMode:w[0x2f],look:[w[0x2d],w[0x2e]]});
//Standalone body fixtures keep the legacy1080 publication boundary. Actual
//1130 owners (including Cat) dispatch0541 through their installed body.
function publishLegacyCreatureRect(c,rect){
 const r=c.rect??(c.rect={}),p=c.middle??(c.middle={}),saved=c.publishedRect??(c.publishedRect={});
 r.left=s16(rect.left);r.top=s16(rect.top);r.right=s16(rect.right);r.bottom=s16(rect.bottom);
 p.x=s16(Math.trunc(s16(r.left+r.right)/2));p.y=s16(Math.trunc(s16(r.top+r.bottom)/2));
 saved.left=r.left;saved.top=r.top;saved.right=r.right;saved.bottom=r.bottom;
}
export function publishOddballzCreatureRect(c,rect=c.rect){
 if(c.body?.publishRectangle)return c.body.publishRectangle(rect);
 return publishLegacyCreatureRect(c,rect);
}
// Ballz +0x5c/+0x60 (1030:3aef/3b9f): a ball's point on the stage. The pose
// belongs to the current BallState, translated by the sprite rectangle minus
// the pose bounds; both the subtraction and addition retain signed WORDs.
function creatureBallPoint(c,pose,ball,rect=c.rect){
 return{x:s16(pose.positions[3*ball]+s16(rect.left-pose.bounds.left)),y:s16(pose.positions[3*ball+1]+s16(rect.top-pose.bounds.top))};
}
export function oddballzCreatureBallPoint(c,ball,rect){
 if(!Number.isInteger(ball)||ball<0||ball>=c.ballz.balls+c.ballz.added)fail(`The creature has no ball ${ball}.`);
 return creatureBallPoint(c,c.poseOf(c.state),ball,rect);
}
// Ballz +0x74 (1030:7887): scan the retained drawing order from front to back,
// skipping added balls and both omission arrays. These are strict rectangles,
// with independently padded radii, not circle-distance tests. Do not re-sort:
// the native query uses the order retained from drawing even with a new pose.
export function oddballzCreatureHitBall(c,point,paddingX=0,paddingY=0,rect){
 //7887 copies the point DWORD before posing. Callers may pass their native
 //rectangle snapshot; absent one, retain the live per-ball rectangle reads.
 const x=s16(point.x),y=s16(point.y),pose=c.poseOf(c.state),{balls,added}=c.ballz,{order}=c.drawState;
 const padX=Math.trunc(s16(paddingX)/2),padY=Math.trunc(s16(paddingY)/2);
 const {positions,radii,bounds}=pose,{drawOmitted,omitted}=c.model;
 const boundsLeft=bounds.left,boundsTop=bounds.top;
 for(let i=balls+added-1;i>=0;i--){
  const ball=order[i];if(ball>=balls||drawOmitted[ball]||omitted[ball])continue;
  const r=rect??c.rect,at=3*ball,radius=radii[ball];
  const px=s16(positions[at]+s16(r.left-boundsLeft)),py=s16(positions[at+1]+s16(r.top-boundsTop));
  const rx=s16(radius+padX),ry=s16(radius+padY);
  if(x>s16(px-rx)&&x<s16(px+rx)&&y>s16(py-ry)&&y<s16(py+ry))return ball;
 }
 return -1;
}
// Cat +0x45c (1160:19c8): left held, zero padding, then filter the first hit.
// A frontmost excluded ball blocks one behind it; this does not start petting.
export function oddballzCreaturePetBall(c,shell){
 if(shell.left[0]===0)return -1;
 const rect={...c.rect}; // +2c snapshots the sprite rectangle before Ballz +74 poses.
 const ball=oddballzCreatureHitBall(c,{x:shell.x[0],y:shell.y[0]},0,0,rect);
 return ball>=0&&ball<0x43&&ball!==0x41&&ball!==0x42?ball:-1;
}
// Cat +460, 1160:1a51 maps the ball returned by +45c to its petting region.
const petRegions=[
 6,6,8,9,4,4,8,3,3,3,3,3,8,8,3,3, // balls 0..15
 5,5,5,5,5,5,5,5,3,9,9,3,3,3,4,4, // 16..31
 8,8,5,5,4,3,8,8,3,6,6,7,7,7,7,7, // 32..47
 7,6,6,6,6,6,6,3,3,3,3,3,3,3,3,5, // 48..63
 5,
];
export function oddballzCreaturePetRegion(c,shell){
 return petRegions[oddballzCreaturePetBall(c,shell)]??0;
}
// Pickup check 10e0:5b93: a square centered on ball 0x24. Its size is 200
// times the current/default master-scale ratio, stored as a float before the
// multiply and truncated to a signed WORD. Read that ratio before posing.
export function oddballzCreaturePickupRect(c){
 if(c.model.scale===0)fail('The pickup rectangle with zero default scale is not ported.');
 const size=s16(Math.trunc(200*Math.fround(long(c.state,7)/c.model.scale))),half=Math.trunc(size/2);
 const p=oddballzCreatureBallPoint(c,0x24),left=s16(p.x-half),top=s16(p.y-half);
 return{left,top,right:s16(left+size),bottom:s16(top+size)};
}
// Ballz +0x90 (1030:2e0f), queried at the start of dangling 10e0:5e5d:
// nominal ball diameter, not the current posed radius. Keep the WORD size
// sum, DWORD multiply and low WORD after the shift; the ball scale is a DWORD.
export function oddballzCreaturePickupDiameter(c,ball=0x24){
 if(c.ballz.balls+c.ballz.added<=ball)fail(`The creature has no ball ${ball}.`);
 return s16(Math.imul(s16(c.model.sizeDiffs[ball]+c.ballz.sizes[ball]),long(c.state,0x15))>>8);
}
// 10e0:6712: after the interpreter, position ball36 below the cursor by half
// the diameter captured before that step. Preserve signed WORD shifts of all
// four rectangle edges, without clamping the held creature to the stage.
export function alignOddballzCreaturePickup(c,point,capturedDiameter,ball=0x24){
 const p=oddballzCreatureBallPoint(c,ball),dx=s16(point.x-p.x),dy=s16(point.y-p.y+Math.trunc(s16(capturedDiameter)/2)),r=c.rect;
 r.left=s16(r.left+dx);r.right=s16(r.right+dx);r.top=s16(r.top+dy);r.bottom=s16(r.bottom+dy);
 publishOddballzCreatureRect(c);
}
const sameKey=(a,b)=>{for(let i=0;i<KEY;i++)if(a[i]!==b[i])return false;return true;};
// 1030:4e80 writes these caller words on both cache paths. They are outside
// its 0x74-byte key. Cache hits do not repeat the miss path's Z-bound writes.
const writePoseBounds=(words,pose)=>{const b=pose.bounds;words[0x3a]=b.left;words[0x3c]=b.right;words[0x3b]=b.top;words[0x3d]=b.bottom;return pose;};
const fudgeAt=(banks,i)=>banks?.[i]??fail(`The creature requires fudger ${i}.`);
const fudgeWord=(banks,state,i,word)=>{state[word]=s16(fudgeAt(banks,i).update(state[word]));};
// 1070:2d8a..3431, common body type1/type2 and Cat-only type2. The caller
// owns the supplied controller bank and its constructor/lifecycle. Native
// long inputs narrow through AX before the signed long scale/axis stores.
export function applyOddballzCreatureFudgers(c){
 const banks=c.sprite.fudgers,w=c.state;
 fudgeWord(banks,w,0,9);fudgeWord(banks,w,1,11);fudgeWord(banks,w,2,10);
 setLong(w,0x15,s16(fudgeAt(banks,17).update((long(w,0x15)-c.model.ballScale)|0)+c.model.ballScale));
 setLong(w,7,s16(fudgeAt(banks,18).update((long(w,7)-c.model.scale)|0)+c.model.scale));
 //1070:2ec4: mode1 retains only the common angles/scales above. The
 //2ec4..3431 block below is Cat-only; glue, spatial correction and Y/X
 //translation remain in the shared real body tail for both modes.
 if(c.bodyMode!==2)return;
 // Head angles, eyelids, then the two eye-target coordinates, in native dispatch order.
 fudgeWord(banks,w,3,0x17);fudgeWord(banks,w,4,0x18);fudgeWord(banks,w,5,0x19);
 fudgeWord(banks,w,9,0x1a);fudgeWord(banks,w,8,0x1b);
 fudgeWord(banks,w,7,0x1f);fudgeWord(banks,w,6,0x1e);
 fudgeWord(banks,w,10,0x2d);fudgeWord(banks,w,11,0x2e);
 for(let i=0;i<3;i++)setLong(w,1+2*i,s16(fudgeAt(banks,14+i).update(long(w,1+2*i))));
 for(let i=0;i<9;i++)fudgeWord(banks,w,30+i,0xc+i);
 const morph=fudgeAt(banks,75);morph.update(morph.value);
 fudgeWord(banks,w,19,0x1d);fudgeWord(banks,w,20,0x1c);
 for(let i=40;i<75;i++){
  const current=c.ballz.groups[i-39],f=fudgeAt(banks,i);
  if(current!==-1&&current!==f.target)setOddballzAddedGroup(c.ballz,c.model,c.drawState,i-39,s16(f.update(current)));
 }
 // Bank30 is intentionally applied a second time, to area9 after shape0.
 for(let i=0;i<10;i++)fudgeWord(banks,w,21+i,0x30+i);
}
// The animations: frame n of all of them (the BHD's numbering) is read from its BDT and shaped (1030:427a, 1028:0000)
// the first time any frame of its animation is needed; its facings go into the ballz's table (+0xdf2, 9998 until then).
function createFrames(header,animations,ballz,model){
 const loaded=new Array(header.animations.length).fill(null),facings=new Int16Array(header.frames).fill(9998);
 const animationOf=frame=>{
  if(!Number.isInteger(frame)||frame<0||frame>=header.frames)fail(`There is no frame ${frame}.`);
  let lo=0,hi=header.animations.length-1;
  while(lo<hi){const mid=(lo+hi+1)>>1;if(header.animations[mid].first<=frame)lo=mid;else hi=mid-1;}
  while(header.animations[lo].count===0||frame>=header.animations[lo].first+header.animations[lo].count)lo++;
  return lo;
 };
 const load=n=>{
  if(!loaded[n]){
   const frames=readOddballzBallzFrames(animations(n),header,n),{facings:f}=shapeOddballzFrames(frames,ballz,model);
   if(f)facings.set(f,header.animations[n].first);loaded[n]=frames;
  }
  return loaded[n];
 };
 return{frame:frame=>{const n=animationOf(frame);return load(n)[frame-header.animations[n].first];},facing:frame=>{if(facings[frame]===9998)load(animationOf(frame));return facings[frame];},loaded};
}
// 11b8:2ebb uses the selected adult model and a separate BallState for its frame bank.
export function openOddballzPortraitPoses(scene,code,source=scene.creatures?.get(code)){
 const adult=source?.parents?.primary??source?.model,settings=adult?.getInfo;
 if(!settings||settings.count===0)return null;
 const {header,animations}=source.header?source:scene;
 if(settings.first<0||settings.count<0||settings.count>30||settings.first+settings.count>header.frames)
  fail('Egg Info portrait frames exceed the original frame bank.');
 // Ballz initialization fills added-ball materials in the model, and shape
 // changes the loaded clip and ball sizes. None belong to the living Cat.
 const model=structuredClone(adult),ballz=createOddballzBallz(header,model),frames=createFrames(header,animations,ballz,model);
 const words=new Int16Array(ODDBALLZ_STATE_WORDS);
 setLong(words,7,Math.trunc(model.scale*settings.scale/100));
 setLong(words,0x15,Math.trunc(model.ballScale*settings.ballScale/100));
 words[9]=settings.pan;
 words.set([settings.rotation,settings.tilt,settings.cock],0x17);
 words[0x1a]=words[0x1b]=settings.eyelidTilt;
 words[0x1e]=words[0x1f]=settings.eyelid;
 const state=oddballzPoseState(words);
 function pose(index){
  if(!Number.isInteger(index)||index<0||index>=settings.count)fail('No such Egg Info portrait frame.');
  return poseOddballzFrame(frames.frame(settings.first+index),ballz,model,state);
 }
 const draw=oddballzDrawWords(words);
 // Native generates the cache once in ascending order. Each capture owns
 // its pixels; only this sequence carries sorting, lid and whisker history.
 function* indexedFrames({width,height,buttonFace,colours,randomState,whiskerPhase=0,eyelidAngle=0,lightsOn=true}){
  if(!Number.isInteger(width)||width<1||width>32767||!Number.isInteger(height)||height<1||height>32767)
   fail('Invalid Egg Info control dimensions.');
  if(!Number.isInteger(buttonFace)||buttonFace<0||buttonFace>0xffffff||!Number.isInteger(randomState))
   fail('Egg Info capture requires a Win32 COLORREF and a random state.');
  const background=colours.lookup[oddballzColourKey(buttonFace,buttonFace>>>8,buttonFace>>>16)];
  const drawing={tables:scene.drawing.tables,index:colours.index,textures:source.textures};
  realizeOddballzMaterials(ballz,model,drawing);
  const drawState=createOddballzDrawState(createOddballzRandom(randomState));
  drawState.whiskerPhase=whiskerPhase;drawState.eyelidMemory={angle:eyelidAngle};
  for(let i=0;i<settings.count;i++){
   const frame=pose(i),r=frame.bounds;
   const point={x:s16(r.left+Math.trunc(width/2)-Math.trunc(s16(r.left+r.right)/2)),
    y:s16(r.top+Math.trunc(height/2)-Math.trunc(s16(r.top+r.bottom)/2))};
   const surface=createOddballzBallzCaptureSurface(width,height,background);
   drawOddballzBallzFrame(surface,drawing,{pose:frame,model,ballz,drawState,point,state:draw},lightsOn);
   yield surface;
  }
 }
 return {first:settings.first,count:settings.count,center:settings.center,state,draw,pose,indexedFrames};
}
// The creature: model, ballz (createOddballzBallz), header (the BHD), animations(n) (the bytes of animation n's BDT),
// library (readOddballzScripts), random (the Borland stream, after the span tables), stage {width, height}, frame
// (where it stands before its first script: a global frame number), scene (what draw.js draws it with). Made as the
// program makes a creature's sprite (1068:0524, 1068:10d0: 150 random values; 10c0:0fcf: the BallState zero but for the
// master scale and the ball scale) and loads its scripts (1068:2d9a); placed as milestone 4 placed it (centred on the
// stage's middle); the state it is drawn in is its current one (e3 = c79). sprite: a script sprite made before (the
// program makes it once, at start-up; a creature hatched later only loads its library into it).
function createCreatureCore({model,ballz,header,animations,library,random,stage,scene,sprite:given=null,bodyMode=2,physicalOwner=null,deferScriptOwner=false}){
 if(bodyMode!==1&&bodyMode!==2&&!(bodyMode===0&&deferScriptOwner))fail(`Script body mode ${bodyMode} is not ported.`);
 const state=new Int16Array(ODDBALLZ_STATE_WORDS),drawn=new Int16Array(ODDBALLZ_STATE_WORDS),frames=createFrames(header,animations,ballz,model);
 setOddballzWorkingScales(state,model);
 const sprite=given??(deferScriptOwner?null:createOddballzScriptSprite(random)),cache=Array.from({length:4},()=>({key:null,pose:null}));let slot=0;
 const creature=physicalOwner??{};
 Object.assign(creature,{model,ballz,header,frames,library,random,sprite,state,drawn,scene,bodyMode,stage:{...stage},pose:null,drawState:createOddballzDrawState(random),updates:0,trace:null});
 if(physicalOwner===null)creature.rect=null;
 // 1030:4e80's cache: four poses, keyed by the first 0x3a words of the BallState only (memcmp 0x74 bytes: the layers'
 // words are not in the key), filled in turn (this+0x121a). The port also checks group geometry so an appearing
 // question/exclamation marker cannot reuse the hidden group's positions or an undersized active prefix.
 creature.poseOf=words=>{
  const {frames,ballz,model}=creature;
  for(const entry of cache)if(entry.key&&entry.groupRevision===ballz.groupRevision&&sameKey(entry.key,words))return writePoseBounds(words,entry.pose);
  slot=(slot+1)&3;
  let base=frames.frame(words[0]);
  for(let i=0;i<5;i++){const first=words[0x41+i],now=words[0x46+i];if(first>=0&&now>=0&&first!==now)base=blendOddballzFrames(base,frames.frame(first),frames.frame(now),ballz.balls,model);}
  const pose=poseOddballzFrame(base,ballz,model,oddballzPoseState(words));
  const entry=cache[slot],key=words.subarray(0,KEY);
  // Only the pose is published. The four native comparison keys stay private
  // and can be overwritten when their slots are evicted.
  if(entry.key?.length===KEY&&key.length===KEY&&Object.getPrototypeOf(key)===Int16Array.prototype&&
     key[Symbol.iterator]===Int16Array.prototype.values)entry.key.set(key);
  else entry.key=Int16Array.from(key);
  entry.pose=pose;entry.groupRevision=ballz.groupRevision;
  return writePoseBounds(words,pose);
 };
 //380d ->296c/0d0f replaces model-dependent geometry before the later library
 //reset. It does not recreate the Sprite, inline BallStates or controllers.
 //The caller supplies the reconstructed model and resolved resource inputs;
 //native model-combination RNG and optional texture overrides are separate.
 creature.reloadModel=({model,header,animations,scene})=>{
  creature.model=model;creature.header=header;
  creature.frames=createFrames(header,animations,ballz,model);
  reloadOddballzBallz(ballz,header,model,creature.drawState);
  for(const entry of cache){entry.key=null;entry.pose=null;}
  creature.pose=null;
  //296c invalidates animation/pose caches before rebuilding texture owners.
  realizeOddballzMaterials(ballz,model,scene);creature.scene=scene;
  setOddballzWorkingScales(state,model);
 };
 //07f3 realizes materials after Ballz geometry setup, before script/body work.
 realizeOddballzMaterials(ballz,model,scene);
 return creature;
}
//Mode1 selects only the recovered common interpreter body projection. It
 //does not construct food owners, their profile/sound owners or state machines.
export function createOddballzCreature({model,ballz,header,animations,library,random,stage,frame,scene,sprite:given=null,bodyMode=2}){
 const creature=createCreatureCore({model,ballz,header,animations,library,random,stage,scene,sprite:given,bodyMode}),{state,drawn,sprite}=creature;
 state[0]=frame;
 const body=oddballzCreatureBody(creature);
 loadOddballzScripts(sprite,library,body);
 drawn.set(state);
 const {left,top,right,bottom}=creature.poseOf(state).bounds,x=Math.trunc(stage.width/2)-Math.trunc((right-left)/2),y=Math.trunc(stage.height/2)-Math.trunc((bottom-top)/2);
 publishOddballzCreatureRect(creature,{left:x,top:y,right:x+right-left,bottom:y+bottom-top});
 creature.pose=creature.poseOf(state);creature.body=body;
 return creature;
}
// Initial 10c0:0fcf body before the later 1408 library load: zero drawn
// BallState and rectangles, working default scales, then the real generic
// reset. No animation is read or pose published here. The stored sprite point
// is not established until its rectangle setter runs; its native initial
// value has not been recovered. The caller owns Cat setup and entry effects.
export function createUnloadedOddballzCreature({model,ballz,header,animations,random,stage,scene,sprite,physicalOwner=null}){
 if(!sprite||sprite.library!==null)fail('The unloaded body requires a fresh script sprite owner.');
 if(physicalOwner!==null){
  const rectangle=r=>r&&['left','top','right','bottom'].every(key=>Number.isInteger(r[key]));
  if(typeof physicalOwner!=='object'||!rectangle(physicalOwner.rect)||!rectangle(physicalOwner.clampRect)||
     !physicalOwner.middle||!Number.isInteger(physicalOwner.middle.x)||!Number.isInteger(physicalOwner.middle.y))fail('Cat requires complete physical rectangle and point owners.');
 }
 const creature=createCreatureCore({model,ballz,header,animations,library:null,random,stage,scene,sprite,physicalOwner});
 if(physicalOwner===null)creature.rect={left:0,top:0,right:0,bottom:0};
 creature.publishedRect={...creature.rect};
 creature.scriptBounds={left:0,top:0,right:0,bottom:0};
 const body=oddballzCreatureBody(creature,physicalOwner!==null);
 resetOddballzScriptSprite(sprite,body);creature.body=body;
 return creature;
}
//Generic1068:10d0 mode1: two main stacks/two layers, then13e5 zeros
//drawn+e3 (0xb96 bytes) and copies it to working+c79 before4283 reset.
//Unlike Cat0fcf, this does not seed model scales or pose/centre a frame.
//Ballz+2f6 is also set0 natively; its behavior is not yet recovered here.
//This is an internal body prerequisite, not food construction/rendering:
//the caller still owns library loading, physics, sound and state machines.
export function createUnloadedOddballzMode1Body({model,ballz,header,animations,random,stage,scene,sprite:given=null,physicalOwner=null}){
 //1068 setup operates on its inherited1130 owner. Validate supplied storage
 //before table RNG/reset; never invent replacement physical geometry.
 if(physicalOwner!==null){
  const rectangle=r=>r&&['left','top','right','bottom'].every(key=>Number.isInteger(r[key]));
  if(typeof physicalOwner!=='object'||!rectangle(physicalOwner.rect)||!rectangle(physicalOwner.clampRect)||
     !physicalOwner.middle||!Number.isInteger(physicalOwner.middle.x)||!Number.isInteger(physicalOwner.middle.y))fail('Mode1 requires complete physical rectangle and point owners.');
 }
 if(given&&(given.library!==null||given.levels?.length!==2||given.layers?.length!==2||given.fudgers?.length!==76))fail('Mode1 requires a fresh two-level/two-layer script owner with76 controllers.');
 const sprite=given??createOddballzScriptSprite(random,{levels:2,layers:2});
 if(!given)sprite.fudgers=createOddballzScriptFudgers();
 const creature=createCreatureCore({model,ballz,header,animations,library:null,random,stage,scene,sprite,bodyMode:1,physicalOwner});
 creature.state.fill(0);
 if(physicalOwner===null)creature.rect={left:0,top:0,right:0,bottom:0};
 //The prior committed rectangle is separate from working alignment changes;
 //10d0 does not reset the inherited rectangle or its stored point.
 creature.publishedRect={...creature.rect};
 creature.scriptBounds={left:0,top:0,right:0,bottom:0};
 const body=oddballzCreatureBody(creature,physicalOwner!==null);
 resetOddballzScriptSprite(sprite,body);creature.body=body;
 return creature;
}
//1068:10d0 construction order for an actual inherited physical owner:
//Ballz+4 realizes materials,13d3 creates only an absent sound owner,13e5/1416
//zero/copy BallStates, then the150-entry script table and controller reset.
//Food0719 loads its library and initializes the sound table later in0d47.
//The existing isolated/supplied-script APIs above retain their prior order.
export function createOddballzMode1Owner(options){
 return createPhysicalScriptOwner(options,1);
}
export function createOddballzMode0Owner(options){
 return createPhysicalScriptOwner(options,0);
}
function createPhysicalScriptOwner(options,bodyMode){
 const {model,ballz,header,animations,random,stage,scene,physicalOwner}=options;
 const rectangle=r=>r&&['left','top','right','bottom'].every(key=>Number.isInteger(r[key]));
 if(!physicalOwner||typeof physicalOwner!=='object'||!rectangle(physicalOwner.rect)||!rectangle(physicalOwner.clampRect)||
    !physicalOwner.middle||!Number.isInteger(physicalOwner.middle.x)||!Number.isInteger(physicalOwner.middle.y))fail(`Mode${bodyMode} construction requires complete physical rectangle and point owners.`);
 const creature=createCreatureCore({model,ballz,header,animations,library:null,random,stage,scene,bodyMode,physicalOwner,deferScriptOwner:true});
 if(bodyMode===0){
  // 1068:1247,12aa,12c2. The caller supplies its allocation size and the
  // real holder context; Lollipop passes a null initial holder.
  ballz.field2f6=0;creature.field266b=options.ownerSize;
  setOddballzPhysicalHolder(creature,null,options.holderContext);
 }
 //Read replacement context only at the actual absent-owner branch. Shared
 //cache/local queue histories of an existing owner are not reinitialized.
 if(creature.sound==null){
  const {shared,readTicks,play,onOverflow,stopBackend,platform}=options.soundContext??{};
  creature.sound=createOddballzSoundOwner(shared,{readTicks,play,onOverflow,stopBackend,platform,random});
 }
 creature.drawn.fill(0);creature.state.set(creature.drawn);
 creature.publishedRect={...creature.rect};
 creature.scriptBounds={left:0,top:0,right:0,bottom:0};
 // 1068:11f7 and1217 select the stack geometry before the common reset.
 const sprite=createOddballzScriptSprite(random,bodyMode===0?{levels:1,layers:0,stackWords:1000}:{levels:2,layers:2});
 creature.sprite=sprite;sprite.fudgers=createOddballzScriptFudgers();
 const body=oddballzCreatureBody(creature,true);
 resetOddballzScriptSprite(sprite,body);creature.body=body;
 return creature;
}
// The ballz's rectangle rules (1030:30fa, 1030:322f, 1030:3aef, 1030:3942) and the end of 1070:0052, for the script
// engine: body.state is the BallState it writes.
//Only the Sprite-owned rectangle/point words belong to prediction rollback.
//Keep their JS identities; Ballz/model/cache/frames/draw state remain external.
const predictionRect=owner=>owner?{owner,values:[owner.left,owner.top,owner.right,owner.bottom]}:null;
function restorePredictionRect(c,name,saved){
 if(!saved){delete c[name];return;}
 c[name]=saved.owner;[saved.owner.left,saved.owner.top,saved.owner.right,saved.owner.bottom]=saved.values;
}
function oddballzCreatureBody(c,physical=false){
 //1070 dispatches Sprite+4. Both1130 and Cat10c0:53d5 select0541, including
 //optional rectangle retirement/offstage. Update the port's comparison
 //snapshot only after the actual setter succeeds, including direct callers.
 const publishRect=(rect=c.rect)=>{
  if(!physical){publishLegacyCreatureRect(c,rect);return;}
  setOddballzSpriteRect(c,rect,c.stage);
  const r=c.rect,saved=c.publishedRect;saved.left=r.left;saved.top=r.top;saved.right=r.right;saved.bottom=r.bottom;
 };
 // Keep the same body origin when added groups change the drawn pose's bounds. Refresh working bounds too:
 // ordinary alignment skips equal BallState keys, including a stationary creature whose marker is growing.
 const rebaseGroupBounds=before=>{
  const after=c.poseOf(c.drawn).bounds,r=c.rect;
  r.left=s16(r.left+after.left-before.left);r.top=s16(r.top+after.top-before.top);
  r.right=s16(r.left+after.right-after.left);r.bottom=s16(r.top+after.bottom-after.top);
  c.poseOf(c.state);return after;
 };
 // +0x5c: where ball is on the stage for a sprite at rect posed as words.
 const ballAt=(words,rect,ball)=>{const pose=c.poseOf(words);return{x:s16(pose.positions[3*ball]+s16(rect.left-pose.bounds.left)),y:s16(pose.positions[3*ball+1]+s16(rect.top-pose.bounds.top))};};
 // ScriptSprite +a8/+b4 snapshot +2c before Ballz +5c poses the working state.
 // +5c indexes raw cache words even for negative model keys.
 const targetKeyPoint=ball=>{
  const rect={...c.publishedRect},pose=c.poseOf(c.state);
  if(!Number.isInteger(ball)||ball<0||ball>=pose.count)fail(`Script target ball ${ball} addresses unrepresented pose storage.`);
  return creatureBallPoint(c,pose,ball,rect);
 };
 // +0x50: the rectangle moves as the pose's bounds' left and top move from od to nw (od posed with nw's turns, words
 // 9..11); it takes nw's size. Nothing when the first 0x3a words are alike.
 const byBounds=(rect,nw,od)=>{
  if(sameKey(nw,od))return;
  const keep=[od[9],od[10],od[11]];od[9]=nw[9];od[10]=nw[10];od[11]=nw[11];
  const a=c.poseOf(nw).bounds,b=c.poseOf(od).bounds;
  rect.left=s16(rect.left+s16(a.left-b.left));rect.top=s16(rect.top+s16(a.top-b.top));
  rect.right=s16(a.right-a.left+rect.left);rect.bottom=s16(a.bottom-a.top+rect.top);
  od[9]=keep[0];od[10]=keep[1];od[11]=keep[2];
 };
 // +0x54: the rectangle moves so that ball stays where it was on the stage.
 const byBall=(rect,nw,od,ball)=>{
  if(sameKey(nw,od))return;
  const old=ballAt(od,{...rect},ball),b=c.poseOf(nw).bounds,now=ballAt(nw,b,ball);
  rect.left=s16(b.left-now.x+old.x);rect.top=s16(b.top-now.y+old.y);rect.right=s16(rect.left+b.right-b.left);rect.bottom=s16(rect.top+b.bottom-b.top);
 };
 // +0x64: the change of facing from od's frame to nw's (1028:0280's angles; 9999: none -> 0).
 const facingChange=(nw,od)=>{const a=c.frames.facing(nw[0]),b=c.frames.facing(od[0]);return a===9999||b===9999?0:s16(a-b);};
 // 1070:276b/3c25: cached Sprite local bounds are published with the drawn
 // state, not recomputed from a later query or from the translated screen rect.
 const publish=()=>{c.drawn.set(c.state);const b=c.scriptBounds??(c.scriptBounds={});
  b.left=c.state[0x3a];b.right=c.state[0x3c];b.top=c.state[0x3b];b.bottom=c.state[0x3d];};
 return{state:c.state,publishRectangle:publishRect,get ballCount(){return c.ballz.balls;},get defaultGlue(){return c.model.glueBall;},get stage(){return c.stage;},
  // 1068:715f (+a8) aims the pan Fudger from the configured nose.
  aimAtTarget(point){
   const nose=targetKeyPoint(c.model.keyBalls.nose),dx=s16(nose.x-point.x),dy=s16(nose.y-point.y);
   if(dx!==0||dy!==0)fudgeAt(c.sprite.fudgers,0).setTarget(oddballzWrapAngle(oddballzAngleOf(dy,dx)+64));
  },
  // 1068:4dd1 (+b4) projects the head, then +b0 (4c87) offsets that point
  // using the working tilt and pan. Each multiply retains the low DWORD.
  targetRectangle(width,height,divisor,point=targetKeyPoint(c.model.keyBalls.head)){
   const tilt=oddballzWrapAngle(c.state[10])+128,pan=oddballzWrapAngle(c.state[9])+128;
   width=s16(width);height=s16(height);divisor=s16(divisor);
   if(divisor===0)fail('Script target rectangle requires a nonzero divisor.');
   const diagonal=Math.trunc(Math.sqrt(width*width+height*height)),distance=Math.trunc(diagonal/divisor);
   const dx=Math.trunc(Math.imul(Math.imul(ODDBALLZ_COS[tilt],distance),ODDBALLZ_SIN[pan])/65536);
   const dy=Math.trunc(Math.imul(ODDBALLZ_SIN[tilt],distance)/256);
   const x=s16(point.x-dx),y=s16(point.y-dy),halfWidth=Math.trunc(width/2),halfHeight=Math.trunc(height/2);
   return{left:s16(x-halfWidth),right:s16(x+halfWidth),top:s16(y-halfHeight),bottom:s16(y+halfHeight)};
  },
  //Ballz+58 (1030:3c19): pose then copy bounds before querying the chest
  //point (negative key selects ball0). Normalize extents, then translate by
  //target minus that point, retaining every WORD store; do not centre bounds.
  //Only the supplied BallState bounds and separate caller output are written.
  rectangleAtPoint(words,point,out){
   c.poseOf(words);
   out.left=words[0x3a];out.right=words[0x3c];out.top=words[0x3b];out.bottom=words[0x3d];
   const chest=c.model.keyBalls.chest,ball=chest<0?0:chest;
   //Keep the port's strict point-query boundary for native invalid memory.
   if(!Number.isInteger(ball)||ball>=c.ballz.balls+c.ballz.added)fail(`The creature has no ball ${ball}.`);
   const anchor=ballAt(words,out,ball);
   out.right=s16(out.right-out.left);out.left=0;out.bottom=s16(out.bottom-out.top);out.top=0;
   const y=s16(point.y-anchor.y),x=s16(point.x-anchor.x);
   out.left=s16(out.left+x);out.top=s16(out.top+y);out.right=s16(out.right+x);out.bottom=s16(out.bottom+y);
   return out;
  },
  frameFlags:frame=>c.frames.frame(frame).word,
  //1068:3b24/3b9d copies inline Sprite state. External geometry caches and
  //diagnostic counters keep the work actually performed by prediction.
  capturePrediction(){return{bodyMode:c.bodyMode,groupRevision:c.ballz.groupRevision,state:c.state.slice(),drawn:c.drawn.slice(),rect:predictionRect(c.rect),published:predictionRect(c.publishedRect),bounds:predictionRect(c.scriptBounds),
   middle:c.middle?{owner:c.middle,x:c.middle.x,y:c.middle.y}:null,offStage:[Object.hasOwn(c,'offStage'),c.offStage],clamp:physical?predictionRect(c.clampRect):null};},
  restorePrediction(saved){
   c.bodyMode=saved.bodyMode;c.state.set(saved.state);c.drawn.set(saved.drawn);restorePredictionRect(c,'rect',saved.rect);restorePredictionRect(c,'publishedRect',saved.published);restorePredictionRect(c,'scriptBounds',saved.bounds);
   if(physical)restorePredictionRect(c,'clampRect',saved.clamp);
   if(saved.middle){c.middle=saved.middle.owner;c.middle.x=saved.middle.x;c.middle.y=saved.middle.y;}else delete c.middle;
   if(saved.offStage[0])c.offStage=saved.offStage[1];else delete c.offStage;
   // Prediction keeps external group geometry. Its changed bounds must match the restored rectangle before
   // the same tick is drawn, even if the retained group already reached its controller target.
   if(saved.groupRevision!==c.ballz.groupRevision){
    const w=saved.drawn,bounds=rebaseGroupBounds({left:w[0x3a],top:w[0x3b]});
    Object.assign(c.scriptBounds??(c.scriptBounds={}),bounds);publishRect();
   }
  },
  //813d snapshots +2c before Ballz+5c. -11 is the signed-WORD rect centre;
  //other negative selectors leave native scratch values unwritten.
  predictionPoint(ball){
   const rect={...c.publishedRect};ball=s16(ball);
   if(ball===-11)return{x:s16(Math.trunc(s16(rect.left+rect.right)/2)),y:s16(Math.trunc(s16(rect.top+rect.bottom)/2))};
   if(ball<0||ball>=c.ballz.balls+c.ballz.added)fail(`Prediction anchor ${ball} is not ported.`);
   return ballAt(c.state,rect,ball);
  },
  // 1068:72f8..7352: +2c snapshots the published Sprite rectangle before
  // Ballz +5c poses the current state and projects the configured neck.
  lookPoint(){
   const rect={...c.publishedRect},neck=c.model.keyBalls.neck;if(!Number.isInteger(neck)||neck<0||neck>=c.ballz.balls+c.ballz.added)fail(`The creature has no ball ${neck}.`);
   return ballAt(c.state,rect,neck);
  },
  // 1070:2960..29cb precedes layer execution. Copy both point words before
  // invoking either controller, as the native point-return buffer does.
  prepareSwing(){
   if(c.sprite.fudgers&&c.sprite.swing){
    const p=c.sprite.swing.middle??fail('Swing requires the native stored sprite point.'),x=s16(-p.x),y=s16(p.y);
    fudgeAt(c.sprite.fudgers,1).setSwing(x);fudgeAt(c.sprite.fudgers,2).setSwing(y);
   }
  },
  // 1070:0052 at 23a7: a frame read while alignScripts0 is pending.
  alignedFrame(frame,lookUser=false){
   byBounds(c.rect,c.state,c.drawn);c.state[0]=frame;
   const d=facingChange(c.state,c.drawn);if(d>6||d<-6){
    c.state[9]=oddballzWrapAngle(s16(c.state[9]+d));
    if(lookUser&&c.sprite.fudgers)fudgeAt(c.sprite.fudgers,3).setTarget(s16(-c.state[9]));
   }
   byBall(c.rect,c.state,c.drawn,c.model.glueBall);publish();
  },
  // The end of 1070:0052: supplied controllers, glue/bounds, Y then X
  // translation, stage edges, then drawn state and cached dimensions.
  endOfUpdate(glue){
   const changingGroups=c.bodyMode===2&&c.sprite.fudgers?.some((f,i)=>i>=40&&i<75&&c.ballz.groups[i-39]!==-1&&c.ballz.groups[i-39]!==f.target);
   const oldGroupBounds=changingGroups?c.poseOf(c.drawn).bounds:null,groupRevision=c.ballz.groupRevision;
   if(c.sprite.fudgers)applyOddballzCreatureFudgers(c);
   if(oldGroupBounds&&groupRevision!==c.ballz.groupRevision)rebaseGroupBounds(oldGroupBounds);
   if(glue<0||c.ballz.balls<=glue)byBounds(c.rect,c.state,c.drawn);else byBall(c.rect,c.state,c.drawn,glue);
   const r=c.rect,{width,height}=c.stage,shift=(dx,dy)=>{r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;};
   applyOddballzSpatialAlignment(c.sprite,r);
   if(c.sprite.fudgers){const y=s16(fudgeAt(c.sprite.fudgers,13).update(0)),x=s16(fudgeAt(c.sprite.fudgers,12).update(0));
    r.left=s16(r.left+x);r.right=s16(r.right+x);r.top=s16(r.top+y);r.bottom=s16(r.bottom+y);}
   if(!isOddballzScriptPredicting()){if(0>r.right)shift(-r.right,0);if(0>r.bottom)shift(0,-r.bottom);if(width<r.left)shift(width-r.left,0);if(height<r.top)shift(0,height-r.top);}
   const saved=c.publishedRect;
   // 1070:3645..3685: unchanged bounds still call +4 if the pose key changed.
   if(saved.left!==r.left||saved.top!==r.top||saved.right!==r.right||saved.bottom!==r.bottom||!sameKey(c.state,c.drawn))publishRect();
   publish();
  }};
}
// The brain's stand-in (port; the creature's states are milestone 7): the end of the state passTheTime (10e8:1925,
// state 0x15): when nothing is left to play, action 941 if rand() % 101 < 10, else 940 (23 ways of passing the time).
export const ODDBALLZ_PASS_THE_TIME=Object.freeze({rare:941,usual:940,percent:10});
// One update (one WM_TIMER message, 11b0:36f1 -> 11a0:407e): the interpreter once (1070:0052), the stand-in, and the
// pose the stage is drawn with (the stage draws every sprite after the updates, 1080:19f5).
export function updateOddballzCreature(c){
 c.sprite.trace=c.trace;
 const answer=stepOddballzScript(c.sprite,c.body);
 if(answer&1){const p=ODDBALLZ_PASS_THE_TIME;playOddballzAction(c.sprite,c.random.next()%101<p.percent?p.rare:p.usual,-1,c.body);}
 c.pose=c.poseOf(c.state);c.updates++;
 return answer;
}
// What draw.js draws the creature with.
export const oddballzCreatureDrawing=c=>({pose:c.pose,ballz:c.ballz,model:c.model,drawState:c.drawState,point:{x:c.rect.left,y:c.rect.top},state:oddballzDrawWords(c.state)});
