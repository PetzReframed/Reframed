// The Oddballz creature as its scripts move it (web/oddballz/creature.js, ballz.js blendOddballzFrames): layered frames
// laid on (1030:4b02), the pose cache (1030:4e80), the sprite's rectangle from one update to the next (1030:30fa,
// 1030:322f, 1030:3aef, 1030:3942 and the end of 1070:0052) against a second writing of the decompiled statements, and,
// with the asset tree, Walret moving in the playpen: its stages pinned at the updates a browser check compares.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {blendOddballzFrames,readOddballzBallzHeader,createOddballzBallz,poseOddballzFrame,oddballzWrapAngle} from '../../web/oddballz/ballz.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzScripts} from '../../web/oddballz/script.js';
import {createOddballzRandom} from '../../web/oddballz/raster.js';
import {expectedWalretHatch} from './oddballz-walret-hatch-reference.mjs';
import {createOddballzCreature,updateOddballzCreature,oddballzPoseState,ODDBALLZ_PASS_THE_TIME,ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),tree=path.join(root,'resources/oddballz');
const s16=v=>(v<<16)>>16,sha=bytes=>createHash('sha256').update(bytes).digest('hex');

test('a layered frame: positions moved by (frame - first) but for [Dont Layer Ballz], size changes summed (1030:4b02)',()=>{
 const r=createOddballzRandom(5),n=()=>r.next(),balls=67;
 for(let round=0;round<200;round++){
  const frame=()=>({bounds:[1,2,3,4,5,6],word:n()%3,positions:Int16Array.from({length:3*balls},()=>s16(n()*3)),sizeChanges:Array.from({length:n()%4},()=>[n()%balls,s16(n()%200-100)])});
  const base=frame(),first=frame(),now=frame(),model={dontLayer:Uint8Array.from({length:350},()=>n()%5===0?1:0)};
  const got=blendOddballzFrames(base,first,now,balls,model);
  // Written again: the base frame's 14-byte header copied, each ball's three words, then a word per ball summing the
  // three frames' size changes, written back as (ball, sum) for those not 0, in ball order.
  const want=Int16Array.from(base.positions);
  for(let i=0;i<balls;i++)if(model.dontLayer[i]===0)for(let a=0;a<3;a++)want[3*i+a]=s16(want[3*i+a]+s16(now.positions[3*i+a]-first.positions[3*i+a]));
  const sums=new Int16Array(balls);for(const [b,c] of base.sizeChanges)sums[b]=s16(sums[b]+c);for(const [b,c] of first.sizeChanges)sums[b]=s16(sums[b]-c);for(const [b,c] of now.sizeChanges)sums[b]=s16(sums[b]+c);
  assert.deepEqual(Array.from(got.positions),Array.from(want));assert.deepEqual([got.bounds,got.word],[base.bounds,base.word]);
  assert.deepEqual(got.sizeChanges,[...sums].map((v,b)=>[b,v]).filter(([,v])=>v));
 }
});

test('the timing and the brain\'s stand-in are the original\'s numbers',()=>{
 // The 30 ms timer of 11b0:18a3; the end of passTheTime (10e8:1925): 941 when rand() % 101 < 10, else 940.
 assert.equal(ODDBALLZ_UPDATE_MS,30);assert.deepEqual({...ODDBALLZ_PASS_THE_TIME},{rare:941,usual:940,percent:10});
});

// ---- With the asset tree: Walret made from the tree's files, as the page makes it from the bundle. ----
const hasTree=fs.existsSync(path.join(tree,'index.json'));
const entries=folder=>JSON.parse(fs.readFileSync(path.join(tree,folder,'module.json'),'utf8')).entries;
const resource=(folder,file)=>{const entry=entries(folder).find(e=>e.file===file),bytes=new Uint8Array(entry.padded);bytes.set(fs.readFileSync(path.join(tree,folder,file)));return bytes;};
const animation=n=>fs.readFileSync(path.join(tree,fs.existsSync(path.join(tree,`common/base/animations/ODD${n}.bdt`))?'common/base':'common/retail',`animations/ODD${n}.bdt`));
function walret(stage={width:1280,height:757}){
 const model=readOddballzLnzModel(resource('eggs/WALRET/odd','lnz/WA.lnz'),readOddballzLnzModel(resource('common/base','lnz/MASTER.lnz')));
 const header=readOddballzBallzHeader(fs.readFileSync(path.join(tree,'common/base/animations/ODD.bhd')));
 // The page's random numbers: seed 1, the span tables' 65,024 first (bundle.js loadOddballzCreature).
 const random=createOddballzRandom(1);for(let i=0;i<65024;i++)random.next();
 // 1030:1dd2 (ballz.js realizeOddballzMaterials) loads every material at construction. These cases pose and move the
 // creature without drawing it, so one flat 128x64 image stands for each texture.
 const texture=new Uint8Array(128*64);
 return createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:animation,library:readOddballzScripts(fs.readFileSync(path.join(tree,'eggs/WALRET/odd/scripts/WA.json'))),
  random,stage,frame:header.animations[1].first,scene:{textures:()=>texture}});
}

test('the tree: Walret\'s glue ball and layer list, and the pose cache: four poses keyed by the first 0x3a words only',{skip:!hasTree&&'no resources/oddballz/ tree'},()=>{
 const c=walret();
 assert.equal(c.model.glueBall,6);assert.equal(c.model.dontLayer.reduce((a,b)=>a+b),0);
 const state=Int16Array.from(c.state),first=c.poseOf(state);
 assert.equal(c.poseOf(Int16Array.from(state)),first,'the same words: the same pose');
 // The layers' words (0x41..0x4a) are not in the key: a pose asked for with another layered frame is the one kept.
 const layered=Int16Array.from(state);layered[0x41]=state[0]+1;layered[0x46]=state[0]+5;
 assert.equal(c.poseOf(layered),first,'the layers are not in the key');
 // Another frame is posed and kept; after four other poses the first is gone.
 const other=w0=>{const w=Int16Array.from(state);w[0]=w0;return w;};
 const second=c.poseOf(other(state[0]+1));assert.notEqual(second,first);assert.equal(c.poseOf(other(state[0]+1)),second);
 for(let i=2;i<6;i++)c.poseOf(other(state[0]+i));
 const again=c.poseOf(Int16Array.from(state));assert.notEqual(again,first);assert.deepEqual(again.bounds,first.bounds);
 // Asked first with the layers' words (no pose of that key kept yet), the blend moves the balls; the same key asked
 // again without them gives that blended pose back.
 const fresh=walret(),plain=c.poseOf(other(state[0]+3)),key=other(state[0]+3);key[0x41]=state[0]+3;key[0x46]=state[0]+9;
 const blended=fresh.poseOf(key);assert.notDeepEqual(Array.from(blended.positions),Array.from(plain.positions));
 assert.equal(fresh.poseOf(other(state[0]+3)),blended);
});

// The rectangle written again, its poses through a cache of its own fed in the program's order: 1030:30fa (+0x50),
// 1030:322f (+0x54) with 1030:3aef (+0x5c), 1030:3942 (+0x64), the end of 1070:0052 (the stage), 1030:4e80's cache.
function referenceSprite(c){
 const cache=[null,null,null,null];let slot=0;
 const key=w=>w.subarray(0,0x3a).join(','),frame=g=>c.frames.frame(g);
 const returned=(w,p)=>{w[0x3a]=p.bounds.left;w[0x3b]=p.bounds.top;w[0x3c]=p.bounds.right;w[0x3d]=p.bounds.bottom;return p;};
 const pose=w=>{
  const k=key(w);for(const e of cache)if(e&&e.key===k)return returned(w,e.pose);
  slot=slot+1>3?0:slot+1;let f=frame(w[0]);
  for(let i=0;i<5;i++)if(w[0x41+i]>=0&&w[0x46+i]>=0&&w[0x41+i]!==w[0x46+i])f=blendOddballzFrames(f,frame(w[0x41+i]),frame(w[0x46+i]),c.ballz.balls,c.model);
  const p=poseOddballzFrame(f,c.ballz,c.model,oddballzPoseState(w));cache[slot]={key:k,pose:p};return returned(w,p);
 };
 const same=(a,b)=>key(a)===key(b);
 const r50=(rect,nw,od)=>{
  if(same(nw,od))return rect;
  const keep=od.slice(9,12);od.set(nw.subarray(9,12),9);
  const a=pose(nw).bounds,b=pose(od).bounds,left=s16(rect.left+(a.left-b.left)),top=s16(rect.top+(a.top-b.top));
  od.set(keep,9);
  return{left,top,right:s16(a.right-a.left+left),bottom:s16(a.bottom-a.top+top)};
 };
 const r5c=(w,rect,ball)=>{const p=pose(w);return[s16(p.positions[3*ball]+s16(rect.left-p.bounds.left)),s16(p.positions[3*ball+1]+s16(rect.top-p.bounds.top))];};
 const r54=(rect,nw,od,ball)=>{
  if(same(nw,od))return rect;
  const [ox,oy]=r5c(od,rect,ball),b=pose(nw).bounds,[nx,ny]=r5c(nw,b,ball),left=s16(b.left-nx+ox),top=s16(b.top-ny+oy);
  return{left,top,right:s16(left+(b.right-b.left)),bottom:s16(top+(b.bottom-b.top))};
 };
 const r64=(nw,od)=>{const a=c.frames.facing(nw[0]),b=c.frames.facing(od[0]);return a===9999||b===9999?0:s16(a-b);};
 return{pose,
  aligned(rect,c79,e3,f,glue){rect=r50(rect,c79,e3);c79[0]=f;const d=r64(c79,e3);if(6<d||d<-6)c79[9]=oddballzWrapAngle(s16(c79[9]+d));rect=r54(rect,c79,e3,glue);e3.set(c79);return rect;},
  end(rect,c79,e3,glue,stage){
   rect=glue<0||c.ballz.balls<=glue?r50(rect,c79,e3):r54(rect,c79,e3,glue);
   let {left,top,right,bottom}=rect;
   if(0>right){left-=right;right=0;}if(0>bottom){top-=bottom;bottom=0;}
   if(stage.width<left){right+=stage.width-left;left=stage.width;}if(stage.height<top){bottom+=stage.height-top;top=stage.height;}
   e3.set(c79);return{left,top,right,bottom};
  }};
}
test('the tree: Walret\'s rectangle over 1,500 updates, as the decompiled statements move it, at two stage sizes',{skip:!hasTree&&'no resources/oddballz/ tree',timeout:300000},()=>{
 for(const stage of [{width:1280,height:757},{width:390,height:781}]){
  const c=walret(stage),ref=referenceSprite(c);
  ref.pose(c.state);ref.pose(c.state);
  let rect={...c.rect},c79=Int16Array.from(c.state),e3=Int16Array.from(c.drawn),checked=0,alignedFrames=0,glued=0;
  const {alignedFrame,endOfUpdate}=c.body;
  // Each hook is checked on the states the interpreter hands it: the frame stored, the pan turned, the rectangle moved.
  c.body.alignedFrame=f=>{
   c79.set(c.state);e3.set(c.drawn);rect=ref.aligned(rect,c79,e3,f,c.model.glueBall);alignedFrame(f);
   assert.deepEqual(c.rect,rect,`aligned frame ${f}`);assert.deepEqual(Array.from(c.state),Array.from(c79));assert.deepEqual(Array.from(c.drawn),Array.from(c.state));alignedFrames++;
  };
  c.body.endOfUpdate=(glue,x)=>{
   c79.set(c.state);e3.set(c.drawn);rect=ref.end(rect,c79,e3,glue,stage);endOfUpdate(glue,x);
   assert.deepEqual(c.rect,rect,`update ${c.updates}, glue ${glue}`);assert.deepEqual(Array.from(c.drawn),Array.from(c.state));checked++;if(glue>=0)glued++;
  };
  // After each update the stage is drawn with the pose of the state reached (asked of the cache, as 1080:19f5 draws).
  for(let u=0;u<1500;u++){
   updateOddballzCreature(c);const p=ref.pose(c.state);
   assert.deepEqual([Array.from(c.pose.positions),Array.from(c.pose.radii),c.pose.bounds],[Array.from(p.positions),Array.from(p.radii),p.bounds],`the pose drawn at update ${c.updates}`);
  }
  // (Walret's idle meets glueScripts0 nowhere in these updates: +0x54 is met through the aligned frames.)
  assert.equal(checked,1500);assert.ok(alignedFrames>40,JSON.stringify({alignedFrames,glued}));
 }
});

test('the tree: Walret moves: frames change one an update, its rectangle moves, its poses differ',{skip:!hasTree&&'no resources/oddballz/ tree'},()=>{
 const c=walret(),frames=[],rects=new Set(),started=performance.now();
 for(let u=0;u<300;u++){updateOddballzCreature(c);frames.push(c.state[0]);rects.add(JSON.stringify(c.rect));}
 const ms=(performance.now()-started)/300;
 assert.ok(new Set(frames).size>150,'many frames');assert.ok(rects.size>20,'the rectangle moves');
 assert.equal(c.updates,300);
 // The first update finds nothing to play (frame 98, frame 0 of ODD1, stays; the stand-in plays 940); the second aligns
 // the first script with 8741 and shows 8742 (variant 20 of 940 first); then the frames at the updates the browser check pins.
 assert.deepEqual(frames.slice(0,6),[98,8742,8743,8744,8745,8746]);
 assert.deepEqual([17,32,47,62,92,122].map(u=>frames[u-1]),[8757,8772,476,8408,8423,2422]);
 assert.ok(ms<20,`an update takes ${ms.toFixed(2)} ms`);
});

// ---- With the asset tree and the project's Python: the bundle written by the tool, read and drawn by the page's code. ----
const python=process.env.ODDBALLZ_TEST_PYTHON||path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const firstStartBundle=process.env.ODDBALLZ_TEST_FIRST_START_BUNDLE;
const reason=!hasTree?'no resources/oddballz/ tree':!fs.existsSync(python)?'no project Python (.venv) to write the bundle':false;
test('the tree\'s bundle: the stages the browser check compares, replayed with a pointer\'s inputs (milestone 6), pinned',{skip:firstStartBundle?false:reason,timeout:300000},async()=>{
 const out=firstStartBundle||fs.mkdtempSync(path.join(os.tmpdir(),'oddballz-bundle-'));
 try{
  if(!firstStartBundle){
   const run=spawnSync(python,['-m','tools.oddballz.assets','bundle','--out',out],{cwd:root,encoding:'utf8',env:{...process.env,PYTHONPATH:root}});
   assert.equal(run.status,0,run.stdout+run.stderr);
  }
  // Walret's egg (slot 7) taken at update 1, carried 20 updates 25 left and 8 up, let go at update 22.
  const inputs=[[0,'move',1014,589],[1,'leftDown'],...Array.from({length:20},(_,i)=>[2+i,'move',1014-25*(i+1),589-8*(i+1)]),[22,'leftUp']];
  const hatch=expectedWalretHatch(2,23),outTick=hatch+13;
  const looks=[[0,0],[0,3],[0,12],[0,28],[0,hatch+5],[0,outTick],[1,outTick+1]];
  const pins=spawnSync(process.execPath,[path.join(root,'tests/oddballz/oddballz_stage_pins.mjs'),out,JSON.stringify([{civilTime:'2026-11-18T12:05:00Z',startupSeed:1,sizes:[[1280,757],[900,557]],inputs,looks,walretReferenceAt:looks.map(([,update])=>update)}])],
   {cwd:root,encoding:'utf8',env:{...process.env,NODE_OPTIONS:'--max-old-space-size=4096'},maxBuffer:1<<24});
  assert.equal(pins.status,0,pins.stdout+pins.stderr);
  const [desktop]=JSON.parse(pins.stdout);
  // Update 0 is the first start of milestones 3 and 4 (the same canvas); the egg out at update 2, the hand closing; carried;
  // let go (the hand open again); then the fifth update after exitEgg begins.
  // That rectangle is the creature growing out of the egg (10d8:0626, decompiled.c 52459 to 52511): scale controllers
  // 17 and 18 at -100 on the second and third updates (+5b4), then +560(9,-100,1500,90,0) and +560(7,...) on the
  // fourth, 15 a step: -55 here, model scale 25, 40 by 42 pixels. The earlier pin (479,388,554,472, 75 by 84) is no
  // step of that growth (27x29, 40x42, 54x60, 63x78, 97x111) and predates these controllers on the hatching creature.
  assert.deepEqual(desktop.steps.slice(0,5).map(s=>[s.updates,s.egg,s.states.join(','),s.cursor,s.creature&&s.creature.join(','),s.frame]),[
   [0,null,'28,84',1000,null,null],[3,'WA','28,84',1040,null,null],[12,'WA','28,84',1005,null,null],
   [28,'WA','28,84',1000,null,null],[hatch+5,'WA','28,83',1000,'494,409,534,451',126]]);
  for(const step of desktop.steps){
   assert.equal(step.sha256,step.reference,`full stage pixels at update ${step.updates}`);
   assert.deepEqual(step.shelf,step.stage[0]===1280?[922,440]:[562,440]);
  }
  const [outFrame,resized]=desktop.steps.slice(5);
  for(const step of [outFrame,resized]){
   assert.deepEqual([step.egg,step.states,step.cursor],['WA',[9,32],1000]);
   const [left,top,right,bottom]=step.creature;assert.ok(left<right&&top<bottom);
  }
  assert.equal(resized.frame,outFrame.frame+1);
  assert.deepEqual(resized.stage,[900,557]);
 }finally{if(!firstStartBundle)fs.rmSync(out,{recursive:true,force:true});}
});
