import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativePettingContact} from '../web/native-petting-contact.js';
import {createNativeTraitMapping} from '../web/native-trait-mapping.js';
import {createNativePetRelativePoint} from '../web/native-pet-relative-point.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';

// A point over the topmost projected ball among `balls` (native picker 457d00), or null.
function pointOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits.length?hits[hits.length>>1]:null;
}
const centre=a=>({x:(a.execution.field140+a.execution.field148)>>1,y:(a.execution.field144+a.execution.field14c)>>1});
const f64=(heap,a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(o,true);};

test('Snow Scene: a dropped cat lands on its feet and bumps the toys beside it (Pet +954 BumpNearbyToys)',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,step,s,shell,rect,settle}=owners;
 {const b=heap.bytes(shell,0x2ac,16),d=new DataView(b.buffer,b.byteOffset,16);d.setInt32(8,1024,true);d.setInt32(12,768,true);}
 shell.flag3f0=1;const scene=await installOriginalScene(owners,'snowScene',{toys:['Coal Bag','Sled','Carrot Seeds']});
 scene.travel();for(let n=0;n<10&&world.global66a810.field4.fieldc!==scene.room;n++)step(`go${n}`,{x:100,y:100},false);
 assert.equal(world.global66a810.field4.fieldc,scene.room,'Go To enters the Snow Scene');
 const m=world.global66a810,actors=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===scene.room);
 for(let i=0;i<30;i++)step(`land${i}`,{x:900,y:100},false);
 const kase=actors().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root);
 const r=new Int32Array(heap.bytes(kase,0x3c74+5*16,16).slice().buffer),button={x:(r[0]+r[2])>>1,y:(r[1]+r[3])>>1};
 step('close',button,true);shell.flag2db=1;step('closed',button,false);shell.flag2db=0;
 const before5=createNativeTraitMapping(actor,world).value(5,actor);
 {const rows=heap.readPointer(s.field4b64.field5bb84,4),row=new DataView(heap.bytes(rows,5*32,32).buffer,heap.bytes(rows,5*32,32).byteOffset,32);row.setInt32(4,0,true);row.setInt32(0x14,0,true);}
 const trait5=[before5,createNativeTraitMapping(actor,world).value(5,actor)];
 const toys=()=>actors().filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')).map(a=>({c:a.execution.field0.module.container,at:centre(a),grab:a.execution.flag3667,speed:f64(heap,a,0x3bd0),angle:f64(heap,a,0x3bd8),holder:a.execution.field3c38===actor?'pet':a.execution.field3c38?'other':null}));
 context.diagnostic(JSON.stringify({trait5,toys:toys(),pet:centre(actor)}));
 const scruff=createNativePettingContact(actor,world).getModelBall(2),cursor=world.global66a338;
 const seeds=actors().find(a=>a.execution.field0?.module?.container==='Toyz/Carrot Seeds.toy');
 const rel=x=>{const q=createNativePetRelativePoint(world).relativePoint(actor,{},x);return {x:q.field0,y:q.field4};};
 // The player carries the Carrot Seeds to `spot` and lets go (left button, as AlpoSprite::RunClicks reads it).
 function moveSeeds(label,spot){
  let at=centre(seeds);step(`grab${label}`,at,true);assert.equal(seeds.execution.field3c38,cursor,'a press picks the Carrot Seeds up');
  for(let t=0;t<80;t++){const c=centre(seeds);at={x:at.x+Math.max(-12,Math.min(12,spot.x-c.x)),y:at.y+Math.max(-12,Math.min(12,spot.y-c.y))};step(`carry${label}${t}`,at,true);}
  for(let t=0;t<5;t++)step(`hold${label}${t}`,at,true);
  shell.flag2db=1;step(`drop${label}`,at,false);shell.flag2db=0;
  for(let t=0;t<20;t++)step(`rest${label}${t}`,{x:900,y:100},false);
 }
 const seedState=()=>({at:rel(seeds),speed:f64(heap,seeds,0x3bd0),angle:f64(heap,seeds,0x3bd8)});
 const events=[];let error=null,bumped=null;
 for(let round=0;round<5&&!error&&!bumped;round++){
  let point=null;
  for(let tick=0;tick<40&&!point;tick++){settle(300);const p=pointOver(world,actor,rect,[scruff]);if(p===null){step(`wait${round}_${tick}`,rect(),{});continue;}step(`grab${round}_${tick}`,p,{right:true});if(actor.stateMachine.field4===9)point=p;else step(`up${round}_${tick}`,p,{});}
  assert.ok(point,'the pet is picked up by the scruff');
  const want={x:532,y:380};
  for(let t=0;t<80;t++){point={x:point.x+Math.max(-12,Math.min(12,want.x-point.x)),y:point.y+Math.max(-12,Math.min(12,want.y-point.y))};step(`carry${round}_${t}`,point,{right:true});}
  const trace=[`drop at ${point.x},${point.y} rp=${JSON.stringify(rel(actor))} seeds=${JSON.stringify(rel(seeds))}`];let landing=null;
  try{
   trace.push(...step(`drop${round}`,point,{}));
   for(let t=0;t<200&&[9,10].includes(actor.stateMachine.field4);t++){const before=seedState();trace.push(`${actor.stateMachine.field4}/${s.field4b30}/${s.field3068}`,...step(`fall${round}_${t}`,point,{}));
    if(actor.stateMachine.field4===10&&(s.field3068&64)){const after=seedState();landing=rel(actor);events.push({round,t,pet:landing,before,after});if(after.speed!==before.speed||after.angle!==before.angle)bumped={pet:landing,before,after};}}
  }catch(e){error=e.message;}
  context.diagnostic(JSON.stringify({round,trace:trace.filter((x,i)=>x!==trace[i-1])}));
  if(!error&&!bumped&&landing){for(let t=0;t<40&&actor.stateMachine.field4!==9;t++)step(`after${round}_${t}`,{x:900,y:100},false);moveSeeds(`seeds${round}`,{x:landing.x+50,y:landing.y-20});}
 }
 context.diagnostic(JSON.stringify({bumped}));
 context.diagnostic(JSON.stringify({events,error,toys:toys(),pet:centre(actor)}));
 assert.equal(error,null);
}));
