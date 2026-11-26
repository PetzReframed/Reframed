import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativeTraitMapping} from '../../web/petz/native-trait-mapping.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';

// A point over the topmost projected ball among `balls` (native picker 457d00), or null.
function pointOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits.length?hits[hits.length>>1]:null;
}
const centre=a=>({x:(a.execution.field140+a.execution.field148)>>1,y:(a.execution.field144+a.execution.field14c)>>1});
const box=a=>({left:a.execution.field140,top:a.execution.field144,right:a.execution.field148,bottom:a.execution.field14c});
const inside=(p,b)=>p.x>=b.left&&p.x<b.right&&p.y>=b.top&&p.y<b.bottom;
const f64=(heap,a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(o,true);};

// Reproduces a game stop (worker runtime, Snow Scene): a dropped pet stopped the game at
// StateDropped's Pet +954 (BumpNearbyToys 5808c0), which had no route. StateDropped calls it on the
// landing's cue 6 when +414(self, 5) is 0 and no pillow is under the pet. A pet with trait 5 at 0
// dropped low and slowly, away from the screen bottom, always takes the feet landing 0x7e (cat 530,
// which plays cat 622 with cue 6). Each listed sprite closer than 100, hosted by an Area and
// grabbable gets SetAngle(away from the pet), SetSpeed(5.0) and its own SetUsed(pet).
// Synthetic: the cat's trait 5 is set to 0 (the reported pet had it at 0), and the Shell screen
// rectangle is 1024x768, as production sizes it from the desktop. At the fixture's 640x480 an adult
// pet (+3e08 = 70) cannot be within half its height of the floor and also more than 4 x +3e08 above
// the screen bottom, which the feet landing needs. Everything else is real mouse input and ordinary
// world updates: the player lays the scene's toys along the landing row (left button), then carries
// the cat by the scruff (right button) and lets go without moving the mouse.
// Since the grounded-release correction (petz/pets/bugs/original/grounded-release-selects-an-airborne-landing.md, State10 landing selection) a release with the
// pet's centre at or below the room's floor line is on the ground and takes no feet landing, so the
// player holds the cat with its centre a little above that line (Area +bc) before letting go.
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
 {const rows=heap.readPointer(s.field4b64.field5bb84,4),b=heap.bytes(rows,5*32,32),d=new DataView(b.buffer,b.byteOffset,32);d.setInt32(4,0,true);d.setInt32(0x14,0,true);}
 assert.equal(createNativeTraitMapping(actor,world).value(5,actor),0,'trait 5 reads 0 through +414');
 const scruff=createNativePettingContact(actor,world).getModelBall(2),cursor=world.global66a338,away={x:900,y:100};
 const rel=x=>{const q=createNativePetRelativePoint(world).relativePoint(actor,{},x);return {x:q.field0,y:q.field4};};
 const toys=['Coal Bag','Sled','Carrot Seeds'].map(name=>actors().find(a=>a.execution.field0?.module?.container===`Toyz/${name}.toy`));
 assert.ok(toys.every(Boolean),'the first fill places the three toys');
 const still=()=>{for(let t=0;t<80&&toys.some(a=>f64(heap,a,0x3bd0)!==0);t++)step(`still${t}`,away,false);};
 // A press goes to the sprite in front: the room's sprites take clicks from the end of its list (Host::RunClicks
 // 4c0b50), and the first clickable one (+3667) that nothing holds (+21c, a toy's +3c38) and whose rectangle holds the
 // point claims it (AlpoSprite::RunClicks 4a7070).
 const front=p=>{const list=heap.pointerWords(scene.room.field110).slice(0,scene.room.field114);for(let k=list.length-1;k>=0;k--){const a=list[k],s=a?.execution;if(s&&s.flag3667&&!s.field3c38&&inside(p,box(a)))return a;}return null;};
 // A point of the toy at which a press takes it, clear of the cat unless `clear` is false; null when there is none.
 const free=(toy,clear=true)=>{const b=box(toy),pet=box(actor);for(let fy=.5;fy<.95;fy+=.1)for(let fx=.1;fx<.95;fx+=.05){const p={x:Math.round(b.left+(b.right-b.left)*fx),y:Math.round(b.top+(b.bottom-b.top)*fy)};if(!(clear&&inside(p,pet))&&front(p)===toy)return p;}return null;};
 // The player carries a toy to `spot` from such a point and lets go.
 function place(toy,label,spot){
  let at=free(toy);for(let t=0;t<100&&!at;t++){step(`clear${label}${t}`,away,false);at=free(toy);}
  assert.ok(at,'a press can reach the toy');
  step(`grab${label}`,at,true);assert.equal(toy.execution.field3c38,cursor,'a press picks the toy up');
  for(let t=0;t<80;t++){const c=centre(toy);at={x:at.x+Math.max(-12,Math.min(12,spot.x-c.x)),y:at.y+Math.max(-12,Math.min(12,spot.y-c.y))};step(`carry${label}${t}`,at,true);}
  for(let t=0;t<5;t++)step(`hold${label}${t}`,at,true);
  shell.flag2db=1;step(`drop${label}`,at,false);shell.flag2db=0;
 }
 // Toys laid before can lie over one another: the first toy a press can reach is laid first, which uncovers the one
 // it lay over. Each toy keeps its own spot on the row.
 const lay=(label,x,y)=>{const left=[0,1,2];while(left.length){still();const k=Math.max(0,left.findIndex(i=>free(toys[i],false)!==null)),i=left.splice(k,1)[0];place(toys[i],`${label}${i}`,{x:x+(i-1)*90,y});}still();};
 const state=()=>toys.map(a=>({at:rel(a),speed:f64(heap,a,0x3bd0),angle:f64(heap,a,0x3bd8)}));
 const drop={x:420,y:360};lay('lay',560,735);
 let bump=null;
 for(let round=0;round<4&&!bump;round++){
  let point=null;
  for(let tick=0;tick<40&&!point;tick++){settle(300);const p=pointOver(world,actor,rect,[scruff]);if(p===null){step(`wait${round}_${tick}`,rect(),{});continue;}step(`grab${round}_${tick}`,p,{right:true});if(actor.stateMachine.field4===9)point=p;else step(`up${round}_${tick}`,p,{});}
  assert.ok(point,'a right press on the scruff enters held State 9');
  for(let t=0;t<80;t++){point={x:point.x+Math.max(-12,Math.min(12,drop.x-point.x)),y:point.y+Math.max(-12,Math.min(12,drop.y-point.y))};step(`carry${round}_${t}`,point,{right:true});}
  for(let t=0;t<60;t++){const r=rect(),centre={field0:(r.left+r.right)>>1,field4:(r.top+r.bottom)>>1},above=createNativePetRestoredAdmission(world).floor(scene.room,scene.room.field0,centre)-centre.field4,half=(r.bottom-r.top)>>1;
   if(above>half>>2&&above<half-(half>>2))break;point={x:point.x,y:point.y+(above<=half>>2?-6:6)};step(`level${round}_${t}`,point,{right:true});}
  for(let t=0;t<3;t++)step(`hold${round}_${t}`,point,{right:true});
  // Before the fix this landing stopped with "Native bounce docking requires invokeUnknownNativeBounceDockVirtual."
  step(`drop${round}`,point,{});const cues=[];
  for(let t=0;t<200&&[9,10].includes(actor.stateMachine.field4);t++){
   const before=state();step(`fall${round}_${t}`,point,{});
   if(actor.stateMachine.field4===10&&(s.field3068&64)){
    const after=state(),pet=rel(actor),moved=toys.map((_,i)=>before[i].speed===0&&after[i].speed>0);cues.push({t,pet,before,after});
    if(moved.some(Boolean))bump={round,t,pet,before,after,moved};
   }
  }
  context.diagnostic(JSON.stringify({round,cues}));
  assert.equal(cues.length,1,'each feet landing raises cue 6 once in StateDropped');
  if(!bump){for(let t=0;t<40;t++)step(`after${round}_${t}`,away,false);lay(`relay${round}`,cues[0].pet.x,cues[0].pet.y-40);}
 }
 context.diagnostic(JSON.stringify({bump}));
 assert.ok(bump,'a cue-6 landing beside a resting toy sets it moving');
 // Every toy set moving was resting beside the cat (+314 below 100). The toy's own physics runs in
 // the same world update, so SetAngle/SetSpeed's exact values are checked in native-pet-bump-nearby-toys.test.mjs.
 for(const [i,moved] of bump.moved.entries())if(moved){const t=bump.before[i].at,d=Math.hypot(t.x-bump.pet.x,t.y-bump.pet.y);assert.ok(d<110,`a bumped toy was beside the cat (${d})`);}
 for(const [i,b] of bump.before.entries())if(b.speed===0&&Math.hypot(b.at.x-bump.pet.x,b.at.y-bump.pet.y)>=150)assert.equal(bump.after[i].speed,0,'a resting toy farther away stays put');
}));
