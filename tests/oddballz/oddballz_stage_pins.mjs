// The Oddballz stages a browser check expects (tests/oddballz/check_browser_oddballz_playpen.py, check_browser_game_chooser.py):
// node tests/oddballz/oddballz_stage_pins.mjs <bundle folder> '<runs as JSON>'. A run is {civilTime: an ISO UTC instant, startupSeed: the playpen's initial 16-bit seed, sizes: [[width, height], ...],
// background, inputs: [[after, what, x, y], ...], looks: [[size index, update], ...]}: the playpen is made at the
// first size and drawn (update 0); then, update after update, each input whose "after" is the update count reached is
// given to the pointer (input.js: what is move (x, y in stage pixels), leftDown, leftUp, rightDown, rightUp,
// leftDoubleClick or rightDoubleClick), as the page's pointer events reach it between two updates, and one update and
// one drawing follow (the page draws every update: web/oddballz/app.js); at a look, the playpen takes that look's size
// first (web/oddballz/playpen.js resize) when it differs. Prints per run and look the stage, the shelf's place, the
// creature's rectangle (when one is out) and frame, the egg out, the states, the cursor and the SHA-256 of the canvas's
// bytes (oddballzSurfaceRgba), drawn from the bundle's files by the page's own modules.
// A run with brain: true makes its playpen with the bundle's brain defaults, as the page does whenever the bundle
// carries them (web/oddballz/app.js). With them the stage makes the Shelf's retail owners (web/oddballz/world.js), and
// the Lollipop's making paints the Shelf's Lollipop picture, so a browser check compares such a run. Without it the
// stage is the one oddballz-walret-hatch-reference.mjs draws. Every run's Shelf has the menu bar's gear on its button 3,
// as the page's has (web/oddballz/shelf-gear.js, painted by mountOddballzPlaypen before the Shelf is made).
// A run with hintStrip: [rows, ...], a number for each of its sizes, hashes each look (sha256, reference) without that
// many rows at the bottom of the stage. They are the hint strip, where the page writes its text tips with the browser's
// own fonts from its first update on (web/oddballz/text-tips.js). This replay makes no text tips, so a browser check
// measures the strip in its browser and hashes the same rows of its canvas (check_browser_game_chooser.py).
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,loadOddballzBrainDefaults,ODDBALLZ_BUNDLE_ROUTE} from '../../web/oddballz/bundle.js';
import {createOddballzPlaypen,oddballzSurfaceRgba} from '../../web/oddballz/playpen.js';
import {oddballzShelfWithGear} from '../../web/oddballz/shelf-gear.js';
import {bindOddballzShelfWaves,createOddballzPlaypenWaveOutput,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {createBrowserPictureKeeper} from '../../web/shared/browser-picture-keep.js';
import {expectedWalretPixels} from './oddballz-walret-hatch-reference.mjs';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {trayOneTextPlatform} from './oddballz-stage-pin-text.mjs';

const [folder,text]=process.argv.slice(2),runs=JSON.parse(text);
// Match the Playwright context's local date getters, even on a non-UTC host.
process.env.TZ='UTC';
const keeper=createBrowserPictureKeeper({Worker:null});
const fetch=async url=>{const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);if(!/^(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(name))return{ok:false,status:404};const bytes=fs.readFileSync(path.join(folder,name));
 return{ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
const ACTIONS=new Set(['leftDown','leftUp','rightDown','rightUp','leftDoubleClick','rightDoubleClick']);
try{
 const bundle=await openOddballzBundle({fetch,unpack:packed=>keeper.unpack(packed)}),out=[];
 const waves=await loadOddballzShelfWaves(bundle);
 for(const {sizes,civilTime,startupSeed,background=null,inputs=[],looks=[[0,0]],walretReferenceAt=[],trayOneGlyph,brain=false,hintStrip=null} of runs){
  let time=Date.parse(civilTime);
  if(!Number.isFinite(time)||!civilTime.endsWith('Z'))throw Error('A stage replay needs an explicit UTC civil time');
  if(!Number.isInteger(startupSeed)||startupSeed<0||startupSeed>0xffff)throw Error('A stage replay needs its original startup seed');
  if(hintStrip!==null&&(!Array.isArray(hintStrip)||hintStrip.length!==sizes.length||hintStrip.some((rows,i)=>!Number.isInteger(rows)||rows<1||rows>=sizes[i][1])))
   throw Error('A hint strip needs, for each size, a whole number of rows less than its height');
  const scene=await loadOddballzPlaypen(bundle,{background});
  if(brain&&bundle.manifest.brain!==undefined)scene.brainDefaults=await loadOddballzBrainDefaults(bundle);
  Object.assign(scene,await loadOddballzHatching(bundle,scene,startupSeed)??{randomState:startupSeed});
  bindOddballzShelfWaves(scene,waves,()=>createOddballzPlaypenWaveOutput(null));
  if(trayOneGlyph!==undefined)scene.textPlatform=trayOneTextPlatform(trayOneGlyph);
  scene.shelf=oddballzShelfWithGear(scene.shelf);
  const [width,height]=sizes[0],playpen=createOddballzPlaypen(scene,{width,height},{readLocalTime:()=>new Date(time)}),steps=[];playpen.draw();
  const give=n=>{for(const [after,what,x,y] of inputs)if(after===n){if(what==='move')playpen.pointer.moveTo(x,y);else if(ACTIONS.has(what))playpen.pointer[what]();else throw Error(`No pointer input ${what}.`);}};
  for(const [size,updates] of looks){
   if(updates<playpen.updates)throw Error(`A look asks for update ${updates} after update ${playpen.updates}.`);
   while(playpen.updates<updates){give(playpen.updates);time+=ODDBALLZ_UPDATE_MS;playpen.update();playpen.draw();}
   const [w,h]=sizes[size];if(playpen.stage.width!==w||playpen.stage.height!==h)playpen.resize({width:w,height:h});
   // A look's hash: of the whole stage, or of the rows above its hint strip.
   const hashed=rgba=>createHash('sha256').update(hintStrip?rgba.subarray(0,(h-hintStrip[size])*w*4):rgba).digest('hex');
   let reference=null;
   if(walretReferenceAt.includes(updates)){
    const {cat,egg,crate,funnel,list}=playpen.world;
    const rgba=expectedWalretPixels(scene,cat.shown?playpen.being:null,playpen.stage,playpen.shelf,{
     walretHome:!crate.out.some(slot=>slot.tray===1&&slot.slot===6),
     looseEgg:egg.shown?{frame:egg.player.current,left:egg.rect.left,top:egg.rect.top}:null,
     funnel:funnel.shown?funnel.rect:null,eggInFront:list.indexOf(egg)>list.indexOf(cat),
    });
    reference=hashed(rgba);
   }
   const {surface,shelf}=playpen.draw(),c=playpen.creature,world=playpen.world;
   steps.push({stage:[surface.width,surface.height],shelf:[shelf.x,shelf.y],creature:c&&[c.left,c.top,c.right,c.bottom],frame:c?playpen.being.state[0]:null,updates:playpen.updates,
    egg:world.crate.out.length?world.egg.code:null,states:[world.cat.gs.state,world.cat.sm.state],cursor:playpen.cursor,sha256:hashed(oddballzSurfaceRgba(surface,scene.rgb)),...(reference?{reference}:{})});
  }
  out.push({background:scene.background,steps});
 }
 process.stdout.write(JSON.stringify(out)+'\n');
}finally{keeper.close?.();}
