import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';

// The Family Room Mice in the saved-pet fixture (opt-in `mice`: production's
// startup banner, then world initialization 4f21e0's five MouseSprites).
// The test male cat, adopted through the port's code (native-built-pet-fixture.js); no saved pet file is read.
const BUILT_CAT=BUILT_PETS.maleCat;
const box=a=>({left:a.execution.field140,top:a.execution.field144,right:a.execution.field148,bottom:a.execution.field14c});
const centre=a=>({x:(a.execution.field140+a.execution.field148)>>1,y:(a.execution.field144+a.execution.field14c)>>1});
const isMouse=a=>a?.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root;
// Mouse traits (+3d4c): 44-byte rows, value at +4.
const trait=(heap,mouse,index)=>{const b=heap.bytes(heap.readPointer(mouse,0x3d4c),index*44+4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
const state=m=>`${m.execution.field3d00.field4}/${m.execution.field3d48.field4}`;
// A point of `toy` that no other sprite in `cover` covers. Columns are 2% apart
// from the left edge: a can placed beside the Case shows only a narrow strip.
function freePoint(toy,cover){
 const inside=(p,b)=>p.x>=b.left&&p.x<b.right&&p.y>=b.top&&p.y<b.bottom,b=box(toy),others=cover.filter(a=>a!==toy).map(box);
 for(let fy=.5;fy<.95;fy+=.1)for(let fx=.02;fx<.98;fx+=.02){const p={x:Math.round(b.left+(b.right-b.left)*fx),y:Math.round(b.top+(b.bottom-b.top)*fy)};if(!others.some(o=>inside(p,o)))return p;}
 return null;
}

// Go To the Back Yard: RunTransitions (4cd940) exits the Family Room first, whose
// RealExitArea (4af3c0) resets each Mouse (+468, 4cc3a0) into the still-current
// Family Room; RealGoToArea (4aefd0) of the Back Yard then sends every Mouse of
// the world registry to a random Lair of its own (+5c, 4af9b0; Lair Host +14,
// 49cdd0). A Mouse out of its hole under the can's pour rectangle (Sprite_WCan
// RunUpdate 4a62c6..4a633f) gets trait 1 = 100 and drops what it holds. A Mouse
// still in its hole (GlobalMouseStateMachine +3d00 state 1) is skipped.
// Synthetic: the General Options "No Host Characters in Scene" box is ticked
// (Shell +3f0; the fixture installs only the test cat's breed, not the Back
// Yard host's Pig 0x3fc or Bunny 0x3fd). Otherwise only the Shell's mouse fields change.
// Observed with the built cat (2026-11-13): the Case is closed on arrival; the first Mouse is out from update
// 193 below the screen's bottom edge, flees from 210 without being watered (trait 1 39 > 72) and is home at 224;
// the second is out at 303 and on screen, not fleeing, at 321. The pour reaches it 22 updates after the press.
test('Back Yard: the Mice come along through its Lairs, and the Watering Can poured on a Mouse frightens it',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,area}=owners,manager=world.global66a810;
 const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(Boolean),mice=()=>scene().filter(isMouse);
 assert.equal(mice().length,5,'startup builds five MouseSprites');
 assert.deepEqual(mice().map(m=>m.execution.flag3d5c),[0,0,1,1,1],'two Mice, then three Cockroaches');
 assert.ok(mice().every(m=>m.execution.field3b64===area),'all start in the Family Room');
 owners.shell.flag3f0=1;const yard=await installOriginalScene(owners,'backYard',{toys:['Watering Can','Flowers','Stick']});
 yard.travel();for(let n=0;n<10&&manager.field4.fieldc!==yard.room;n++)step(`go${n}`,{x:100,y:100},false);
 assert.equal(manager.field4.fieldc,yard.room,'Go To enters the Back Yard');assert.equal(owners.actor.execution.field3b64,yard.room,'the pet comes along');
 // Each Mouse is now a child of one of the Back Yard's Lairs, in its hole (state 1).
 const lairOf=m=>{const host=m.execution.field3b64;if(!host||host===yard.room||host===area)return null;const owner=createNativeActorStorage(heap,heap.owner(host),'alpo');return isNativeLairTable(owner.execution.field0)&&owner.execution.field3430===host?owner:null;};
 const where=mice().map(m=>({id:m.execution.field3694,lair:lairOf(m)?.execution.field3b64===yard.room,state:state(m),at:centre(m)}));
 context.diagnostic(JSON.stringify({lairs:yard.room.field684,where}));
 assert.ok(yard.room.field684>0,'the Back Yard has Lairs');
 assert.ok(where.every(w=>w.lair&&w.state==='1/1'),'every Mouse is in a hole of a Back Yard Lair');
 const inYard=()=>scene().filter(a=>a.execution.field3b64===yard.room);
 const can=inYard().find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='wcan'),kase=inYard().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root);
 assert.ok(can&&kase,'the first visit places the Watering Can');
 // The open Case can cover the can: the player closes it (button 5) first.
 const cover=()=>inYard().filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')||isNativeBreedVtable(a.execution.field0)||isMouse(a)).concat([kase]);
 if(!freePoint(can,cover())&&kase.execution.field3c60!==0){const r=new Int32Array(heap.bytes(kase,0x3c74+5*16,16).slice().buffer),b={x:(r[0]+r[2])>>1,y:(r[1]+r[3])>>1};step('close',b,true);owners.shell.flag2db=1;step('closed',b,false);owners.shell.flag2db=0;}
 // The hand stays parked until three things hold in the same update: a Mouse (not a Cockroach) is out of its
 // hole and on screen; that Mouse is not fleeing already (outer state 3), so that the flight asserted below is
 // the water's doing; and part of the can is free to press (a pet can stand on the strip of the can that shows
 // beside the closed Case).
 const screen=world.getShlGlobals().field2ac,visible=m=>{const b=box(m);return b.right>screen.left+40&&b.left<screen.right-40&&b.bottom>screen.top+40&&b.top<screen.bottom-40;};
 const out=()=>mice().find(m=>m.execution.flag3d5c===0&&m.execution.field3d00.field4!==1&&m.execution.field3d48.field4!==3&&visible(m));
 const states=[];let wait=0;
 for(;wait<3000&&!(out()&&freePoint(can,cover()));wait++){step(`wait${wait}`,{x:900,y:100},false);const now=mice().filter(m=>m.execution.flag3d5c===0).map(m=>`${state(m)}@${centre(m).x},${centre(m).y}:${trait(heap,m,1)}`).join(' ');if(states.at(-1)?.[1].replace(/@-?\d+,-?\d+/g,'')!==now.replace(/@-?\d+,-?\d+/g,''))states.push([wait,now]);}
 context.diagnostic(JSON.stringify({wait,states:states.slice(-30)}));
 const mouse=out();assert.ok(mouse,'a Mouse comes out of its hole in the Back Yard');
 let point=freePoint(can,cover());assert.ok(point,'part of the Watering Can is free to press');
 step('grab',point,true);assert.equal(can.execution.field3c38,world.global66a338,'the Watering Can is picked up with a press');
 const m=mouse.execution,before={trait1:trait(heap,mouse,1),state:state(mouse)},log=[];let watered=null;
 for(let tick=0;tick<600&&!watered;tick++){
  const c=box(can),spout={x:c.left+((c.right-c.left)>>3),y:(c.bottom+((c.top+c.bottom)>>1))>>1},want=centre(mouse);
  point={x:point.x+Math.max(-20,Math.min(20,want.x-spout.x)),y:point.y+Math.max(-20,Math.min(20,want.y-spout.y))};
  const t1=trait(heap,mouse,1),s0=state(mouse);step(`pour${tick}`,point,true);
  log.push(`${tick}:${s0}>${state(mouse)}:${t1}>${trait(heap,mouse,1)}:${can.execution.flag3c68}`);
  if(can.execution.flag3c68&&trait(heap,mouse,1)===100&&t1!==100)watered={tick,state:state(mouse),at:centre(mouse)};
 }
 context.diagnostic(JSON.stringify({before,watered,log:log.filter((x,i)=>i===0||x.split(':').slice(1).join()!==log[i-1].split(':').slice(1).join()).slice(-60)}));
 assert.ok(watered,'the pour reaches the Mouse out of its hole and sets its trait 1 to 100');
 assert.equal(watered.state.split('/')[1],'3','the frightened Mouse flees (DoGSMouseFlee, outer state 3)');
 owners.shell.flag2db=1;step('release',{x:point.x+300,y:point.y},false);owners.shell.flag2db=0;
 const after=[];let home=null;for(let i=0;i<300&&home===null;i++){step(`after${i}`,{x:900,y:100},false);after.push(`${state(mouse)}@${centre(mouse).x},${centre(mouse).y}:${trait(heap,mouse,1)}`);if(state(mouse)==='1/1')home={tick:i};}
 // Its hole: within a few updates the Mouse is a child of a Back Yard Lair again.
 if(home)for(let i=0;i<20&&!home.lair;i++){home.lair=lairOf(mouse)?.execution.field3b64===yard.room;if(!home.lair){home.host=mouse.execution.field3b64===yard.room?'yard':String(mouse.execution.field3b64?.field0?.address?.toString(16));step(`hole${i}`,{x:900,y:100},false);}}
 context.diagnostic(JSON.stringify({home,after:after.filter((x,i)=>i===0||x!==after[i-1]).slice(0,60)}));
 assert.ok(home&&home.lair,'and runs back into a Back Yard hole');
},{mice:true,primaryPet:BUILT_CAT}));

// Opt-in (PETZ_MOUSE_PLAY=1; PETZ_MOUSE_PLAY_UPDATES, default 800): the built
// male cat and the Family Room Mice run ordinary updates with the hand
// parked; the run records every cat goal whose first target (+8) is a Mouse,
// and a Mouse held by the cat (+3c38). Synthetic: none.
test('Family Room: the cat investigates a Mouse out of its hole (bounded natural run)',{skip:process.env.PETZ_MOUSE_PLAY!=='1'&&'set PETZ_MOUSE_PLAY=1'},context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,actor,s,area}=owners,manager=world.global66a810;
 const mice=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(isMouse);
 const limit=Number(process.env.PETZ_MOUSE_PLAY_UPDATES??800),seen=[],outs=[];let held=null,last='';
 for(let tick=0;tick<limit;tick++){
  step(`play${tick}`,{x:900,y:100},false);
  for(const m of mice())if(m.execution.field3d00.field4!==1&&!outs.some(o=>o.id===m.execution.field3694))outs.push({tick,id:m.execution.field3694,cockroach:m.execution.flag3d5c});
  const goals=s.field3d50.field14.filter(g=>g.field4>0&&isMouse(g.field8?.fieldc)).map(g=>`${g.field4}/${g.field38}:${g.field8.fieldc.execution.field3694}`).join(' ');
  if(goals!==last){seen.push({tick,goals,cat:actor.stateMachine.field4,mice:mice().map(state).join(' ')});last=goals;}
  const h=mice().find(m=>m.execution.field3c38===actor);if(h&&!held)held={tick,id:h.execution.field3694,state:state(h)};
 }
 context.diagnostic(JSON.stringify({limit,outs,held,seen:seen.slice(0,80)}));
 assert.ok(mice().every(m=>m.execution.field3b64!==null),'every Mouse keeps a scene owner');
 assert.ok(outs.some(o=>!o.cockroach),'a Mouse comes out of its hole');
 // Observed with the built cat (800 updates): Goal 47 investigateSprite at 99 toward a Mouse (updates
 // 268..620); its source is not traced. No Mouse is caught in these 800 updates (held is null); the earlier
 // 2,000-update run with a saved cat showed no catch either.
 assert.ok(seen.some(e=>/^47\/\d+:/.test(e.goals)),'the cat takes Goal 47 (investigateSprite) toward a Mouse');
},{mice:true,primaryPet:BUILT_CAT}));
