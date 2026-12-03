// node tests/oddballz/benchmark-authored-updates.mjs [--moving] [creature counts, e.g. 1 5 10]
// node tests/oddballz/benchmark-authored-updates.mjs --profile --moving 50
// Two serial runs per count. Times update and draw separately after pointer hatching and a warm-up.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadOddballzHatching,loadOddballzPlaypen} from '../../web/oddballz/bundle.js';
import {oddballzCrateRects} from '../../web/oddballz/egg.js';
import {oddballzCreatureBallPoint} from '../../web/oddballz/creature.js';
import {ODDBALLZ_STATE,oddballzCreaturePickupReaches} from '../../web/oddballz/states.js';
import {fileURLToPath} from 'node:url';
import {createOddballzPlaypen,createOddballzSurface,oddballzPackedPalette,updateOddballzShownPicture} from '../../web/oddballz/playpen.js';
import {authoredPlaypenBundle,enableAuthoredFloorHatch,openAuthoredBundle} from './oddballz-authored-playpen-bundle.mjs';

const sample=process.argv[2]==='--sample',args=process.argv.slice(sample?3:2);
const moving=args.includes('--moving'),profile=args.includes('--profile'),census=args.includes('--census-events');
const targetCensus=args.includes('--census-targets');
const numbers=args.filter(arg=>!['--moving','--profile','--census-events','--census-targets'].includes(arg));
const counts=numbers.length?numbers.map(Number):[1,5,10];
assert.ok(counts.every(n=>Number.isInteger(n)&&n>=1&&n<=100),'the authored workload accepts 1 through 100 creatures');
const authored=authoredPlaypenBundle({shelfWidth:256,trayArrows:sample||profile||counts.some(n=>n>12),movingAlder:moving});
const bundle=await openAuthoredBundle(authored),fixtureHash=createHash('sha256').update(JSON.stringify(authored.manifest)).digest('hex');
const updates=64;
let elapsed=0;
performance.now=()=>elapsed;
// The first publication covers the stage. Later putImageData calls replace only their dirty box.
// Hash the fixed-width row digests in display order, reusing every row outside the submitted box.
function visibleFrames(surface,scene){
 const {pixels,width,height}=surface,palette=oddballzPackedPalette(scene.shown??scene.rgb);
 const shown=pixels.slice(),staging=Uint32Array.from(shown,i=>palette[i]),visible=staging.slice();
 const bytes=Buffer.from(visible.buffer),rows=Buffer.alloc(height*32);
 function hashRow(y){
  createHash('sha256').update(bytes.subarray(y*width*4,(y+1)*width*4)).digest().copy(rows,y*32);
 }
 for(let y=0;y<height;y++)hashRow(y);
 const digest=()=>createHash('sha256').update(rows).digest('hex');
 let last=digest();
 return ()=>{
  const box=updateOddballzShownPicture(pixels,shown,staging,palette,width,height);
  if(box){
   const [left,top,right,bottom]=box;
   for(let y=top;y<bottom;y++){
    const from=y*width+left;
    visible.set(staging.subarray(from,y*width+right),from);hashRow(y);
   }
   last=digest();
  }
  return last;
 };
}
function timing(samples){
 samples.sort((a,b)=>a-b);
 return {median:(samples[31]+samples[32])/2,p95:samples[60]};
}
async function replay(count){
 elapsed=0;
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 const first=scene.eggs[0];
 scene.eggs=[first,...Array.from({length:count-1},(_,i)=>({...first,tray:1+Math.floor((i+1)/12),slot:1+(i+1)%12,key:'AA-copy-'+(i+2)}))];
 const stage={width:1280,height:400},game=createOddballzPlaypen(scene,stage,{
  creatures:count,retainTrace:false,readLocalTime:()=>new Date(2026,10,2,12),
 });
 const {world,pointer}=game,surface=createOddballzSurface(stage.width,stage.height);
 // Explicitly give both measured worlds the same tray capacity. Older releases clamp the creation option to 80.
 const runtimeCapacity=world.crate.most;
 world.crate.most=count;
 function tick(){elapsed+=30;game.update();game.draw(surface);}
 for(let i=0;i<count;i++){
  const row=scene.eggs[i];
  if(row.tray!==world.crate.tray){
   const next=world.shelf.staticButtons.entries[11].rect;
   pointer.moveTo(next.left+2,next.top+2);tick();pointer.leftDown();tick();pointer.leftUp();tick();
   assert.equal(world.crate.tray,row.tray);
  }
  const slot=oddballzCrateRects(world.crate,world.place).slots[row.slot-1];
  pointer.moveTo(slot.left+2,slot.top+2);tick();pointer.leftDown();tick();
  const unit=world.allUnits.find(u=>u.egg.held);
  assert.ok(unit,'could not lift egg '+(i+1));
  // At desktop capacity, put the next fifty between the first fifty's drop points on the same size stage.
  const cell=i%50,secondGrid=i>=50;
  const dropX=75+(cell%8)*115+(secondGrid?56:0);
  const dropY=!sample&&!profile&&count<=12?95+Math.floor(i/8)*130:45+Math.floor(cell/8)*44+(secondGrid?22:0);
  pointer.moveTo(dropX,dropY);tick();tick();pointer.leftUp();tick();
  for(let n=0;n<100&&!unit.cat.active;n++)tick();
  assert.deepEqual([unit.shell.eggTray,unit.shell.eggSlot,unit.cat.out,unit.cat.active],[row.tray,row.slot-1,1,1]);
 }
 pointer.moveTo(0,0);
 for(let i=0;i<8;i++)tick();
 const start=game.updates,bodies=world.allUnits.map(u=>u.cat.being),initial=bodies.map(b=>b.sprite.updates);
 const visible=visibleFrames(surface,scene),pictures=[],drawTimes=[];
 const digest=createHash('sha256'),times=[],ticks=[];
 // The first ear's vertical distance from the central ball measures pose changes independently of dragging.
 const ear=b=>b.pose.positions[4]-b.pose.positions[1];
 const earStart=moving?bodies.map(ear):[],animated=new Set();
 let hand,picked,heldX,travel=0;
 const calls={eventSelections:0,emptyQueues:0,pending:0,swingChecks:0,activeSwings:0};
 const targets={active:0,equalAtRest:0,nearAtRest:0,nearWithIntegralSpeed:0,nonzeroSpeed:0};
 if(targetCensus)for(const {sprite} of bodies)for(const bank of sprite.fudgers){
  const update=bank.update;
  bank.update=function(input){
   if(this.mode===1&&!this.once&&!this.aimDisabled){
    input|=0;targets.active++;
    if(this.velocity!==0)targets.nonzeroSpeed++;
    if(this.velocity===0&&input===this.target)targets.equalAtRest++;
    else if(Number.isInteger(this.target)&&Number.isInteger(this.velocity)&&Math.abs(this.velocity)<=this.acceleration&&
     Math.abs(this.target-(input+this.velocity))<=this.acceleration){
     if(this.velocity===0)targets.nearAtRest++;else targets.nearWithIntegralSpeed++;
    }
   }
   return update.call(this,input);
  };
 }
 if(census)for(const unit of world.allUnits){
  // The first split unit inherits the room's event receiver. Other units own theirs.
  const owner=Object.hasOwn(unit,'processCatEvents')?unit:world,processEvents=owner.processCatEvents;
  if(processEvents)owner.processCatEvents=function(){
   calls.eventSelections++;
   if(unit.cat.events.every(word=>word===-1))calls.emptyQueues++;
   if(unit.brain.pendingCount!==0)calls.pending++;
   return processEvents.call(this);
  };
  const {body,sprite}=unit.cat.being,swing=body.prepareSwing;
  body.prepareSwing=function(){
   calls.swingChecks++;if(sprite.fudgers&&sprite.swing)calls.activeSwings++;
   return swing.call(this);
  };
 }
 const stopProfile=profile?await (await import('./profile-authored-ticks.mjs')).startProfile():null;
 for(let i=0;i<updates;i++){
  if(moving){
   if(i===3){
    assert.equal(world.held,0,'the hand must be free before pickup');
    // Pickup squares can overlap. Press at the grip of a reachable creature in front, using this tick's pose.
    const front=[...world.list].reverse();
    for(const owner of front){
     const unit=world.units.find(u=>u.cat===owner);
     if(!unit||!owner.active||owner.sm.state===0x65)continue;
     const p=oddballzCreatureBallPoint(owner.being,36);
     if(p.x<0||p.x+32>=stage.width||p.y<0||p.y+8>=stage.height||!oddballzCreaturePickupReaches(unit,p.x,p.y))continue;
     hand=p;break;
    }
    assert.ok(hand,`no reachable creature grip among ${count} creatures; canPickUp=${world.canPickUpCreature()}`);
    pointer.moveTo(hand.x,hand.y);pointer.rightDown();
   }
   if(i>=4&&i<20)pointer.moveTo(hand.x+2*(i-3),hand.y+8);
   if(i===22)pointer.rightUp();
  }
  elapsed+=30;
  const t=process.hrtime.bigint();game.update();times.push(Number(process.hrtime.bigint()-t)/1e6);
  assert.equal(world.units.length,count);
  const tickHash=createHash('sha256');
  tickHash.update(JSON.stringify([world.random.state,world.held,world.crate.out]));
  for(const {cat} of world.units){
   assert.ok(cat.shown&&cat.out&&!cat.inEgg,'creature left the measured workload');
   const {state,rect,sprite}=cat.being;
   tickHash.update(JSON.stringify([cat.gs.state,cat.sm.state,sprite.updates,rect.left,rect.top,rect.right,rect.bottom]));
   tickHash.update(Buffer.from(state.buffer,state.byteOffset,state.byteLength));
  }
  const key=tickHash.digest('hex');ticks.push(key);digest.update(key);
  if(moving){
   for(const [j,body] of bodies.entries())if(ear(body)!==earStart[j])animated.add(j);
   if(i===3){
    const held=world.units.filter(u=>u.cat.held===1);
    assert.equal(held.length,1,`right press at ${hand.x},${hand.y} must lift exactly one creature; world.held=${world.held}`);
    picked=held[0].cat;
    assert.equal(picked.sm.state,ODDBALLZ_STATE.dangling);
    heldX=oddballzCreatureBallPoint(picked.being,36).x;
   }
   if(i>=4&&i<20){assert.equal(picked.held,1);travel=Math.max(travel,oddballzCreatureBallPoint(picked.being,36).x-heldX);}
   if(i===23)assert.equal(picked.held,0,'the pointer must release the creature');
  }
  const drawStart=process.hrtime.bigint();game.draw(surface);drawTimes.push(Number(process.hrtime.bigint()-drawStart)/1e6);
  pictures.push(visible());
 }
 const cpu=stopProfile?await stopProfile():undefined;
 const scripts=bodies.map((b,i)=>b.sprite.updates-initial[i]);
 assert.equal(game.updates-start,updates);
 assert.ok(scripts.every(n=>n>0),'every active creature must execute its script');
 if(moving){
  assert.ok(travel>=16,'the held creature must move across the stage');
  assert.ok(animated.size>=Math.min(count,2),'creature poses must animate independently of the hand');
  assert.ok(new Set(pictures).size>=3,'moving creatures must change the displayed stage');
 }
 return {fixtureHash,runtimeCapacity,gameFile:fileURLToPath(import.meta.resolve('../../web/oddballz/playpen.js')),
  operations:{updates,creatureTicks:count*updates,scriptSteps:scripts,...(moving?{animatedCreatures:animated.size,heldTravelX:travel}:{})},trajectory:digest.digest('hex'),ticks,
  pictures,timingMs:timing(times),drawMs:timing(drawTimes),cpu,calls:census?calls:undefined,targets:targetCensus?targets:undefined};
}
for(const count of counts){
 const a=await replay(count);
 if(profile||census||targetCensus){
  console.log(JSON.stringify({count,scenario:moving?'moving':'stationary',trajectory:a.trajectory,operations:a.operations,
   distinctVisibleFrames:new Set(a.pictures).size,cpu:a.cpu,calls:a.calls,targets:a.targets},null,2));continue;
 }
 if(sample){console.log(JSON.stringify(a));continue;}
 const b=await replay(count);
 assert.deepEqual(a.operations,b.operations);assert.equal(a.trajectory,b.trajectory,'trajectory differs at count '+count);
 assert.deepEqual(a.pictures,b.pictures);
 console.log(JSON.stringify({count,operations:a.operations,trajectory:a.trajectory,runs:[a.timingMs,b.timingMs],draws:[a.drawMs,b.drawMs]}));
}
