// Play must not depend on whether the sound output is sounding. 1018:1580 (sound-admission.js) returns at once when
// the shell's +214 is zero (in the page: the audio context not running, shelf-sound.js bindShell) and otherwise only
// writes the sound owners' own words, the sample cache and the output; no caller in the port reads its answer, the
// owners' deadlines or the count of samples playing. This replays one pointer trace (Walret's egg taken out, carried,
// let go, hatched, then 400 more updates) on four outputs and requires the same states, rectangle, frame, cursor and
// random-number state after every update: a silent one (a muted or never-clicked tab), a running one without mixing
// services (the Wave branch), a running mixer whose samples never end, and one whose samples end before each update.
// Needs a bundle whose shelf sounds are present: ODDBALLZ_TEST_SOUND_BUNDLE, or build/resources/oddballz/bundle.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const bundleDir=process.env.ODDBALLZ_TEST_SOUND_BUNDLE||path.join(root,'build/resources/oddballz/bundle');
const reason=!fs.existsSync(path.join(bundleDir,'manifest.json'))?'no Oddballz bundle (python -m tools.oddballz.assets bundle --include-food)':false;

function outputs(){
 const mixer=()=>{
  const playing=new Map();let started=0;
  const end=()=>{for(const [handle,done] of [...playing]){playing.delete(handle);done();}};
  return{running:true,playWave:()=>1,samplesPlaying:()=>playing.size,stopAllSamples:end,end,get started(){return started;},
   startSample(sample,done){let handle=0;while(playing.has(handle))handle++;playing.set(handle,done);started++;return handle;}};
 };
 let waves=0;
 return{
  silent:{running:false,playWave:()=>1,samplesPlaying:()=>0,startSample:()=>-1,stopAllSamples(){},get started(){return 0;}},
  wave:{running:true,playWave(bytes){if(bytes)waves++;return 1;},get started(){return waves;}},
  mixerHeld:mixer(),
  mixerQuick:Object.assign(mixer(),{beforeUpdate(){this.end();}}),
 };
}

test('a hatch plays the same on a silent output, a Wave output and a mixer, whenever its samples end',{skip:reason,timeout:600000},async t=>{
 const {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,ODDBALLZ_BUNDLE_ROUTE}=await import('../../web/oddballz/bundle.js');
 const {createOddballzPlaypen}=await import('../../web/oddballz/playpen.js'),{oddballzCrateRects}=await import('../../web/oddballz/egg.js');
 const {loadOddballzShelfWaves,createOddballzShelfSound}=await import('../../web/oddballz/shelf-sound.js');
 const {createBrowserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js'),keeper=createBrowserPictureKeeper({Worker:null});
 const fetch=async url=>{const bytes=fs.readFileSync(path.join(bundleDir,url.slice(ODDBALLZ_BUNDLE_ROUTE.length)));return{ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 // The Cat's sliders read performance.now() (world.js): one clock, 30 ms an update, for every run.
 let now=0;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
 try{
  const bundle=await openOddballzBundle({fetch,unpack:packed=>keeper.unpack(packed)}),waves=await loadOddballzShelfWaves(bundle);
  if(!waves){t.skip('this bundle has no shelf sounds');return;}
  async function run(output){
   now=1000;
   const scene=await loadOddballzPlaypen(bundle);Object.assign(scene,await loadOddballzHatching(bundle,scene));
   scene.createShelfSound=random=>createOddballzShelfSound(waves,output,random,()=>now>>>0);
   const playpen=createOddballzPlaypen(scene,{width:1280,height:757},{readLocalTime:()=>new Date(Date.UTC(2026,10,18,12,5))});
   const w=playpen.world,p=playpen.pointer,rows=[];
   const step=()=>{
    output.beforeUpdate?.();now+=30;playpen.update();
    const r=w.cat.being?.rect;
    rows.push([w.updates,w.cat.gs.state,w.cat.sm.state,w.cat.shown,r?[r.left,r.top,r.right,r.bottom].join(','):'',w.cat.being?.state[0]??-1,playpen.cursor,w.random.state].join(' '));
   };
   const slot=oddballzCrateRects(w.crate,w.place).slots[6],x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
   p.moveTo(x,y);step();step();p.leftDown();step();
   assert.equal(w.egg.code,'WA');
   for(let i=1;i<=20;i++){p.moveTo(x-25*i,y-8*i);step();}
   p.leftUp();step();
   let hatched=false;
   for(let i=0;i<6000&&!hatched;i++){step();hatched=w.cat.gs.state!==0x1c;}
   assert.ok(hatched,'Walret hatched');
   for(let i=0;i<400;i++)step();
   return rows;
  }
  const made=outputs(),silent=await run(made.silent);
  for(const name of ['wave','mixerHeld','mixerQuick']){
   const rows=await run(made[name]),at=rows.findIndex((row,i)=>row!==silent[i]);
   assert.ok(made[name].started>0,`${name}: the running output was given sounds`);
   assert.equal(rows.length,silent.length,`${name}: the same number of updates`);
   assert.equal(at,-1,at<0?'':`${name} first differs from the silent output at row ${at} (update, global, local, shown, rectangle, frame, cursor, random): ${rows[at]} against ${silent[at]}`);
  }
 }finally{delete performance.now;keeper.close?.();}
});
