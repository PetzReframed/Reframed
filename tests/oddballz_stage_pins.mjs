// The Oddballz stages a browser check expects (tests/check_browser_oddballz_playpen.py, check_browser_game_chooser.py):
// node tests/oddballz_stage_pins.mjs <bundle folder> '<runs as JSON>'. A run is {sizes: [[width, height], ...],
// background, inputs: [[after, what, x, y], ...], looks: [[size index, update], ...]}: the playpen is made at the
// first size and drawn (update 0); then, update after update, each input whose "after" is the update count reached is
// given to the pointer (input.js: what is move (x, y in stage pixels), leftDown, leftUp, rightDown, rightUp,
// leftDoubleClick or rightDoubleClick), as the page's pointer events reach it between two updates, and one update and
// one drawing follow (the page draws every update: web/oddballz/app.js); at a look, the playpen takes that look's size
// first (web/oddballz/playpen.js resize) when it differs. Prints per run and look the stage, the shelf's place, the
// creature's rectangle (when one is out) and frame, the egg out, the states, the cursor and the SHA-256 of the canvas's
// bytes (oddballzSurfaceRgba), drawn from the bundle's files by the page's own modules.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,ODDBALLZ_BUNDLE_ROUTE} from '../web/oddballz/bundle.js';
import {createOddballzPlaypen,oddballzSurfaceRgba} from '../web/oddballz/playpen.js';
import {createBrowserPictureKeeper} from '../web/browser-picture-keep.js';

const [folder,text]=process.argv.slice(2),runs=JSON.parse(text);
const keeper=createBrowserPictureKeeper({Worker:null});
const fetch=async url=>{const name=url.slice(ODDBALLZ_BUNDLE_ROUTE.length);if(!/^(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(name))return{ok:false,status:404};const bytes=fs.readFileSync(path.join(folder,name));
 return{ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
const ACTIONS=new Set(['leftDown','leftUp','rightDown','rightUp','leftDoubleClick','rightDoubleClick']);
try{
 const bundle=await openOddballzBundle({fetch,unpack:packed=>keeper.unpack(packed)}),out=[];
 for(const {sizes,background=null,inputs=[],looks=[[0,0]]} of runs){
  const scene=await loadOddballzPlaypen(bundle,{background});Object.assign(scene,await loadOddballzHatching(bundle,scene)??{});
  const [width,height]=sizes[0],playpen=createOddballzPlaypen(scene,{width,height}),steps=[];playpen.draw();
  const give=n=>{for(const [after,what,x,y] of inputs)if(after===n){if(what==='move')playpen.pointer.moveTo(x,y);else if(ACTIONS.has(what))playpen.pointer[what]();else throw Error(`No pointer input ${what}.`);}};
  for(const [size,updates] of looks){
   if(updates<playpen.updates)throw Error(`A look asks for update ${updates} after update ${playpen.updates}.`);
   while(playpen.updates<updates){give(playpen.updates);playpen.update();playpen.draw();}
   const [w,h]=sizes[size];if(playpen.stage.width!==w||playpen.stage.height!==h)playpen.resize({width:w,height:h});
   const {surface,shelf}=playpen.draw(),c=playpen.creature,world=playpen.world;
   steps.push({stage:[surface.width,surface.height],shelf:[shelf.x,shelf.y],creature:c&&[c.left,c.top,c.right,c.bottom],frame:c?playpen.being.state[0]:null,updates:playpen.updates,
    egg:world.crate.out.length?world.egg.code:null,states:[world.cat.gs.state,world.cat.sm.state],cursor:playpen.cursor,sha256:createHash('sha256').update(oddballzSurfaceRgba(surface,scene.rgb)).digest('hex')});
  }
  out.push({background:scene.background,steps});
 }
 process.stdout.write(JSON.stringify(out)+'\n');
}finally{keeper.close?.();}
