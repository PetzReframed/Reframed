// The creature on the stage as its script sprite moves it (milestone 5; ODDBALLZ.WAD, addresses are Ghidra
// selector:offset): its BallState (the sprite's +0xc79, 0x5cc words) as the interpreter (script.js) writes it, its
// animations read and shaped when a frame of one is first needed, the pose through the ballz's cache of four, the frames
// of the layers laid on, its rectangle on the stage kept the original's way from one update to the next, and the brain's
// stand-in that chooses what to play when nothing is left.
import {poseOddballzFrame,readOddballzBallzFrames,blendOddballzFrames,oddballzWrapAngle} from './ballz.js';
import {shapeOddballzFrames} from './shape.js';
import {createOddballzScriptSprite,loadOddballzScripts,playOddballzAction,stepOddballzScript} from './script.js';
import {createOddballzDrawState} from './draw.js';
const fail=message=>{throw Error(message);};
const s16=v=>(v<<16)>>16;
export const ODDBALLZ_STATE_WORDS=0x5cc,ODDBALLZ_UPDATE_MS=30;
// BallState words (offsets from +0xc79, in words): 0 frame; 1, 3, 5 the axes' scales and 7 the master scale (32 bits,
// low word first); 9 pan, 10 tilt, 11 roll; 0xc..0x14 the per-frame shape changes; 0x15 the ball scale (32 bits);
// 0x17..0x19 the head; 0x1c, 0x1d eye growth; 0x1e, 0x1f eyelids; 0x20 eye widening; 0x28 margin; 0x2d, 0x2e look
// offsets; 0x2f look mode; 0x30..0x39 body-area growth; 0x3a..0x3d the pose's bounds; 0x41..0x4a the layers.
const long=(w,i)=>(w[i]&0xffff)|(w[i+1]<<16),setLong=(w,i,v)=>{w[i]=s16(v);w[i+1]=s16(v>>16);};
const KEY=0x3a;
export function oddballzPoseState(w){
 for(let i=0xc;i<=0x14;i++)if(w[i])fail('The per-frame shape changes (BallState words 0xc..0x14) are not ported.');
 return{scale:long(w,7),axes:{x:long(w,1),y:long(w,3),z:long(w,5)},ballScale:long(w,0x15),pan:w[9],tilt:w[10],roll:w[11],head:[w[0x17],w[0x18],w[0x19]],
  margin:w[0x28],eyeGrowth:[w[0x1c],w[0x1d]],areaGrowth:Array.from(w.subarray(0x30,0x3a))};
}
export const oddballzDrawWords=w=>({margin:w[0x28],eyeWiden:w[0x20],eyelids:[w[0x1e],w[0x1f]],lookMode:w[0x2f],look:[w[0x2d],w[0x2e]]});
const sameKey=(a,b)=>{for(let i=0;i<KEY;i++)if(a[i]!==b[i])return false;return true;};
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
// The creature: model, ballz (createOddballzBallz), header (the BHD), animations(n) (the bytes of animation n's BDT),
// library (readOddballzScripts), random (the Borland stream, after the span tables), stage {width, height}, frame
// (where it stands before its first script: a global frame number), scene (what draw.js draws it with). Made as the
// program makes a creature's sprite (1068:0524, 1068:10d0: 150 random values; 10c0:0fcf: the BallState zero but for the
// master scale and the ball scale) and loads its scripts (1068:2d9a); placed as milestone 4 placed it (centred on the
// stage's middle); the state it is drawn in is its current one (e3 = c79). sprite: a script sprite made before (the
// program makes it once, at start-up; a creature hatched later only loads its library into it).
export function createOddballzCreature({model,ballz,header,animations,library,random,stage,frame,scene,sprite:given=null}){
 const state=new Int16Array(ODDBALLZ_STATE_WORDS),drawn=new Int16Array(ODDBALLZ_STATE_WORDS),frames=createFrames(header,animations,ballz,model);
 setLong(state,7,model.scale);setLong(state,0x15,model.ballScale);
 const sprite=given??createOddballzScriptSprite(random),cache=Array.from({length:4},()=>({key:null,pose:null}));let slot=0;
 const creature={model,ballz,header,frames,library,random,sprite,state,drawn,scene,stage:{...stage},rect:null,pose:null,drawState:createOddballzDrawState(),updates:0,trace:null};
 // 1030:4e80's cache: four poses, keyed by the first 0x3a words of the BallState only (memcmp 0x74 bytes: the layers'
 // words are not in the key), filled in turn (this+0x121a).
 creature.poseOf=words=>{
  for(const entry of cache)if(entry.key&&sameKey(entry.key,words))return entry.pose;
  slot=(slot+1)&3;
  let base=frames.frame(words[0]);
  for(let i=0;i<5;i++){const first=words[0x41+i],now=words[0x46+i];if(first>=0&&now>=0&&first!==now)base=blendOddballzFrames(base,frames.frame(first),frames.frame(now),ballz.balls,model);}
  const pose=poseOddballzFrame(base,ballz,model,oddballzPoseState(words));
  cache[slot]={key:Int16Array.from(words.subarray(0,KEY)),pose};
  return pose;
 };
 state[0]=frame;
 const body=oddballzCreatureBody(creature);
 loadOddballzScripts(sprite,library,body);
 drawn.set(state);
 const {left,top,right,bottom}=creature.poseOf(state).bounds,x=Math.trunc(stage.width/2)-Math.trunc((right-left)/2),y=Math.trunc(stage.height/2)-Math.trunc((bottom-top)/2);
 creature.rect={left:x,top:y,right:x+right-left,bottom:y+bottom-top};
 creature.pose=creature.poseOf(state);creature.body=body;
 return creature;
}
// The ballz's rectangle rules (1030:30fa, 1030:322f, 1030:3aef, 1030:3942) and the end of 1070:0052, for the script
// engine: body.state is the BallState it writes.
function oddballzCreatureBody(c){
 const {model,ballz,frames}=c;
 // +0x5c: where ball is on the stage for a sprite at rect posed as words.
 const ballAt=(words,rect,ball)=>{const pose=c.poseOf(words);return{x:s16(pose.positions[3*ball]+s16(rect.left-pose.bounds.left)),y:s16(pose.positions[3*ball+1]+s16(rect.top-pose.bounds.top))};};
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
 const facingChange=(nw,od)=>{const a=frames.facing(nw[0]),b=frames.facing(od[0]);return a===9999||b===9999?0:s16(a-b);};
 return{state:c.state,ballCount:ballz.balls,defaultGlue:model.glueBall,get stage(){return c.stage;},
  frameFlags:frame=>frames.frame(frame).word,
  // 1070:0052 at 23a7: a frame read while alignScripts0 is pending.
  alignedFrame(frame){
   byBounds(c.rect,c.state,c.drawn);c.state[0]=frame;
   const d=facingChange(c.state,c.drawn);if(d>6||d<-6)c.state[9]=oddballzWrapAngle(s16(c.state[9]+d));
   byBall(c.rect,c.state,c.drawn,model.glueBall);c.drawn.set(c.state);
  },
  // The end of 1070:0052: the rectangle by the glued ball or by the bounds; the XTrans and YTrans fudgers' offsets (0
  // while idle, not ported); not let wholly off the stage (left, top, right, bottom in turn); the state drawn becomes
  // this one.
  endOfUpdate(glue){
   if(glue<0||ballz.balls<=glue)byBounds(c.rect,c.state,c.drawn);else byBall(c.rect,c.state,c.drawn,glue);
   const r=c.rect,{width,height}=c.stage,shift=(dx,dy)=>{r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;};
   if(0>r.right)shift(-r.right,0);if(0>r.bottom)shift(0,-r.bottom);if(width<r.left)shift(width-r.left,0);if(height<r.top)shift(0,height-r.top);
   c.drawn.set(c.state);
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
