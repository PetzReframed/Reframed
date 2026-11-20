import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
// The test's own cat, adopted through the port's code (native-built-pet-fixture.js); no saved pet file is read.
const BUILT_CAT={name:'Pouncer',species:'cat',breed:'B+W Shorthair',sex:'male',age:33};

// Owner report RF-A98A51D5 (Family Room, worker runtime, update 1103): a Mouse
// picked up and thrown reaches AlpoSprite::DoDefaultPhysics 4a9ac0 through
// MouseSprite::DoPhysics 4cb610 (+2bc, state 7 and +438 in the air), which asks
// MouseSprite's own table (EXE 5b7124) for +1d4 GetDropped 420740 (and that
// asks +21c GetGrabbing 420960), +228 GetGrabRect 420970 and, on landing,
// +2a8 519180 (RET 8). Synthetic: none; only the Shell's mouse fields change.
// The player first closes the open Case (its button 5): it covers the floor
// where a flung Mouse lands, and a Mouse under it cannot be pressed before it
// runs back into its hole (+3d04 1), where Mouse input 4cb680 ignores presses.
const box=a=>({left:a.execution.field140,top:a.execution.field144,right:a.execution.field148,bottom:a.execution.field14c});
const centre=a=>({x:(a.execution.field140+a.execution.field148)>>1,y:(a.execution.field144+a.execution.field14c)>>1});
const isMouse=a=>a?.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root;
const state=m=>`${m.execution.field3d00.field4}/${m.execution.field3d48.field4}`;

test('Family Room: a Mouse picked up and thrown falls and lands (RF-A98A51D5)',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,shell}=owners,manager=world.global66a810;
 const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(Boolean),mice=()=>scene().filter(isMouse);
 assert.equal(mice().length,5,'startup builds five MouseSprites');
 const kase=scene().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root);assert.ok(kase,'the Family Room has the Case');
 if(kase.execution.field3c60!==0){const r=new Int32Array(heap.bytes(kase,0x3c74+5*16,16).slice().buffer),b={x:(r[0]+r[2])>>1,y:(r[1]+r[3])>>1};step('close',b,true);shell.flag2db=1;step('closed',b,false);shell.flag2db=0;}
 assert.equal(kase.execution.field3c60,0,'the Case is closed');
 const screen=world.getShlGlobals().field2ac,visible=m=>{const b=box(m);return b.right>screen.left+60&&b.left<screen.right-60&&b.bottom>screen.top+60&&b.top<screen.bottom-60;};
 // A press on a point of the Mouse that no other sprite covers.
 const free=m=>{const inside=(p,b)=>p.x>=b.left&&p.x<b.right&&p.y>=b.top&&p.y<b.bottom,b=box(m),others=scene().filter(a=>a!==m&&a.execution.field3b64===m.execution.field3b64).map(box);
  for(let fy=.3;fy<.9;fy+=.1)for(let fx=.2;fx<.9;fx+=.1){const p={x:Math.round(b.left+(b.right-b.left)*fx),y:Math.round(b.top+(b.bottom-b.top)*fy)};if(inside(p,b)&&!others.some(o=>inside(p,o)))return p;}return null;};
 const out=()=>mice().find(m=>m.execution.flag3d5c===0&&m.execution.field3d00.field4!==1&&visible(m)&&free(m));
 let wait=0;for(;wait<4000&&!out();wait++)step(`wait${wait}`,{x:900,y:100},false);
 const mouse=out();assert.ok(mouse,'a Mouse comes out of its hole in the Family Room');
 const m=mouse.execution;
 context.diagnostic(JSON.stringify({wait,at:centre(mouse),state:state(mouse)}));
 // Press, carry up, fling (the cursor's last motion is the throw) and let go.
 const fling=(label,dx,dy,lifts=4)=>{
  for(let i=0;i<40&&!(free(mouse)&&visible(mouse));i++)step(`${label}reach${i}`,{x:900,y:100},false);
  let point=free(mouse);assert.ok(point,`${label}: part of the Mouse is free to press`);
  step(`${label}grab`,point,true);
  for(let i=0;i<3&&m.field3c38!==world.global66a338;i++)step(`${label}grab${i}`,point,true);
  assert.equal(m.field3c38,world.global66a338,`${label}: the press picks the Mouse up`);
  for(let i=0;i<lifts;i++){point={x:point.x,y:Math.max(screen.top+40,point.y-40)};step(`${label}lift${i}`,point,true);}
  point={x:point.x+dx,y:point.y+dy};step(`${label}fling`,point,true);
  shell.flag2db=1;step(`${label}throw`,{x:point.x+dx,y:point.y+dy},false);shell.flag2db=0;
  assert.equal(m.field3c38,null,`${label}: the release lets the Mouse go`);
  const log=[];let airborne=0,last='';
  for(let i=0;i<200&&!(airborne&&m.field3d04!==7);i++){
   step(`${label}fall${i}`,{x:900,y:100},false);
   if(m.field3d04===7)airborne++;
   const now=`${m.field3d04}:${m.field3c10}:${m.flag3b9d}:${state(mouse)}`;if(now!==last){log.push(`${i}:${now}@${centre(mouse).x},${centre(mouse).y}`);last=now;}
  }
  context.diagnostic(JSON.stringify({label,airborne,log}));
  assert.ok(airborne>0,`${label}: the thrown Mouse runs its falling state 7`);
  assert.notEqual(m.field3d04,7,`${label}: and lands`);
  assert.ok(m.field3b64!==null,`${label}: and keeps its scene owner`);
 };
 fling('side',60,0);
 fling('again',60,0);
},{mice:true,primaryPet:BUILT_CAT}));
