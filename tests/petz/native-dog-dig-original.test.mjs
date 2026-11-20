import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {isNativeHoleTable} from '../../web/petz/native-sprite-hole.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativePetCasePosition} from '../../web/petz/native-pet-case-position.js';
import {createNativePetContainerSelection} from '../../web/petz/native-pet-container-selection.js';

// A dog digs a hole in the Beach sand: Plan 21 (dig, 5bead8) without a buried
// target picks a point in Area permission 0 and asks the Area's +100
// (DownloadArea::MakeHoleHere 4b0740). The new Sprite_Hole's Host init
// (49ba90 -> 4c1150) casts its own Host at +3430 back to the hole (RTTI
// AlpoSprite), which the shared routing must answer for the EXE Host 5b000c;
// the move into the Area then runs the hole's inherited ToySprite +200 (4ebe10).
// Synthetic: the player first closes the Case (its button 5), and only the
// first goal (GoalDigUpSprite 5be290 at 100) is inserted into the dog's
// manager; ordinary world updates do the rest. With nothing in the hole, Plan 21
// goes from its dig (phases 4..14, to depth 100) through phase 16 straight to the
// refill (phases 28..34, action 275), so the hole is full (+1a8, depth 80 or more)
// only until the refill has taken it below 80. The player drops a toy on the hole
// in that time, as soon as the dog has passed phase 16 (or it would take the toy
// out again in the same goal); the full hole buries it (+1a4 2, Host +14 49bdd0),
// and the dog's refill then covers it.
// The Beach sand (100,450..900,650) lies mostly below a 640x480 view, so the
// player's window is 1024x768 before the dog digs (Shell +2ac..+2b8, the client
// rectangle WM_SIZE's 479140 writes), with a renderer as large (displaySize): the
// Banner no longer lies over the toys and the hole is in view. A second GoalDigUpSprite, given the hole as its second
// target as its filter gives it, then digs the toy back up: Plan 21 digs
// (action 274), picks the toy out through MyGet1AlpoByAdj(0, hole, -1) (+380
// 4b61e0) and PickUpSprite4 (+6d0 4f4c10, action 277), and refills the hole
// (action 275) to 0. In the 640x480 view the walk target is clamped to the
// view's bottom edge (State 4 525193..525289) while IsLocomotionTargetReached
// (5285b0) still asks the dog to face the hole within 32; with Plan 21's
// mode-4 aim rate 100 (526010) a dog that starts beside that edge point
// circles it.
const DOG={primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`};
const ansiName=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const BEACH_TOYS=['Beach Ball','Fish Bone','Stick','Hermit Crab','Green Shell','Purple Shell','Red Shell','White Shell','Green Flying Disk','Red Boomerang','Driftwood','Plate of Leftovers','Catz Plush','Dogz Plush'];
function closeCase(owners,kase){
 const {heap,step,shell}=owners,r=new Int32Array(heap.bytes(kase,0x3c74+5*16,16).slice().buffer),button={x:(r[0]+r[2])>>1,y:(r[1]+r[3])>>1};
 step('close',button,true);shell.flag2db=1;step('closed',button,false);shell.flag2db=0;assert.equal(kase.execution.field3c60,0,'the Case is closed');
}
test('Beach: a dog given the dig goal digs a Sprite_Hole in the sand through ordinary updates',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,step}=owners,s=actor.execution;
 const scene=await installOriginalScene(owners,'beach',{toys:BEACH_TOYS});world.getNativeLnzSectionTickCount=()=>owners.now()>>>0;
 const m=world.global66a810,contents=()=>heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===scene.room);
 const go=(name,until)=>{createNativeOberonInitialization(world).request(m,ansiName(name));for(let n=0;n<10&&!until();n++)step(`go${name}${n}`,{x:100,y:100},false);};
 go('Beach',()=>m.field4.fieldc===scene.room);assert.equal(m.field4.fieldc,scene.room,'Go To enters the Beach');assert.equal(s.field3b64,scene.room,'the dog comes along');
 // The open Case covers part of the dig rectangle; a hole dug there is on the shelf
 // (Pet +354 4b59e0) and BounceDock (4fbb20) then only stands (action 1).
 closeCase(owners,contents().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root));
 // The window is enlarged before the dog digs: a dig point below a 640x480 view would be clamped to its bottom
 // edge, which a dog beside that point circles (see above).
 Object.assign(owners.shell.field2ac,{left:0,top:0,right:1024,bottom:768});step('enlarge',{x:900,y:100},false);
 assert.ok(createNativeAreaPermissions(world).invoke(scene.room,scene.room.field0,0xb0,0).field4>0,'the Beach has dig rectangles (permission 0)');
 const registry=getNativeGoalRegistry(world),dig=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0?.address===0x5be290);assert.ok(dig!==undefined,'GoalDigUpSprite is registered');
 // second: the goal's second target, which GoalDigUpSprite's filter (53bad0) sets to the hole GetHoleToDigUp finds.
 const giveDigGoal=(second=null)=>{const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0);
  createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=dig;goal.field38=100;goal.field28=0;goal.field2c=0;goal.field30=-1;links.assign(goal.field8,world.global66acf8);if(second)links.assign(goal.field18,second);
  createNativeGoalInsertion(actor,world).addGoal(s.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
  assert.equal(s.field3d50.field14[0].field4,dig,'the dig goal is the top goal');};
 giveDigGoal();
 let hole=null,deepest=-1,last='';const journal=[],actions=new Set();
 for(let i=0;i<Number(process.env.DIG_UPDATES??900);i++){
  step(`dig${i}`,{x:100,y:100},false);
  hole??=contents().find(a=>isNativeHoleTable(a.execution.field0))??null;
  const g=s.field3d50.field14[0],row={goal:g.field4,phase:g.field40.field38,state:s.field3d04,action:s.field4b30,depth:hole?hole.execution.field3ae4:null},key=JSON.stringify(row);
  if(key!==last){journal.push({i,...row});last=key;}
  if(hole){deepest=Math.max(deepest,hole.execution.field3ae4|0);actions.add(s.field4b30);}
  if(hole&&(g.field4!==dig||(row.depth===100&&row.phase>=20)))break;
 }
 context.diagnostic(JSON.stringify(journal));
 assert.ok(hole,'the dog makes a hole in the Beach');assert.equal(hole.execution.field3430.field0.address,0x5b000c,'with the Sprite_Hole Host table');
 assert.equal(createNativePetCasePosition(world).test(actor,hole,1),false,'the hole is not on the closed Case');
 assert.ok(deepest>0,`and digs it deeper (deepest ${deepest}, actions ${[...actions]})`);
 // The player drops a toy on the full hole: its +1a4 (49bcf0) answers 2 for a droppable sprite and
 // Host +14 (49bdd0) centres the toy and clips it to the hole before Host::AddChild. The drop is
 // accepted for the toy's centre or else the cursor inside the hole's rectangle; the cursor is
 // brought there, since a hole at the view's bottom edge keeps a carried toy's centre above it.
 const box=a=>({left:a.execution.field140,top:a.execution.field144,right:a.execution.field148,bottom:a.execution.field14c}),centre=a=>{const b=box(a);return{x:(b.left+b.right)>>1,y:(b.top+b.bottom)>>1};};
 const inside=(p,b)=>p.x>=b.left&&p.x<b.right&&p.y>=b.top&&p.y<b.bottom,cursor=world.global66a338,{shell}=owners;
 // A point of the toy that no other sprite in the scene covers (the press takes the topmost).
 const freePoint=(a,cover)=>{const b=box(a),others=cover.filter(o=>o!==a).map(box);for(let fy=.5;fy<.95;fy+=.1)for(let fx=.1;fx<.95;fx+=.05){const q={x:Math.round(b.left+(b.right-b.left)*fx),y:Math.round(b.top+(b.bottom-b.top)*fy)};if(!others.some(o=>inside(q,o)))return q;}return null;};
 const cover=contents().filter(a=>a!==hole),toy=cover.find(a=>a.execution.field0?.module?.container?.startsWith('Toyz/')&&(a.execution.flag365e&255)&&(a.execution.field3ae4|0)!==100&&a.execution.field3b64===scene.room&&freePoint(a,cover));assert.ok(toy,'a droppable toy the dog can take in its mouth lies free on the Beach'); //CharacterSprite +38c (4b6b10) refuses a sprite whose adjective 8 is 100 (the Beach Ball): the dog takes it out of the hole (+4b2c) and the goal ends without a pick-up or a refill
 let point=freePoint(toy,cover);step('grab',point,true);assert.equal(toy.execution.field3c38,cursor,'a press picks the toy up');
 const want=centre(hole);for(let i=0;i<30&&(Math.abs(point.x-want.x)>1||Math.abs(point.y-want.y)>1);i++){point={x:point.x+Math.max(-40,Math.min(40,want.x-point.x)),y:point.y+Math.max(-40,Math.min(40,want.y-point.y))};step(`carry${i}`,point,true);}
 for(let i=0;i<3;i++)step(`hold${i}`,point,true);
 assert.ok(inside(point,box(hole))&&(hole.execution.field3ae4|0)>=80,`the cursor is on the hole while it is still full (depth ${hole.execution.field3ae4}, hole ${JSON.stringify(box(hole))}, cursor ${JSON.stringify(point)})`);
 shell.flag2db=1;step('drop',point,false);shell.flag2db=0;for(let i=0;i<10;i++)step(`dropped${i}`,{x:900,y:100},false);
 context.diagnostic(JSON.stringify({toy:toy.execution.field0.module.container,at:centre(toy),hole:box(hole),depth:hole.execution.field3ae4,parent:toy.execution.field3b64===hole.execution.field3430?'hole':toy.execution.field3b64===scene.room?'beach':'other'}));
 assert.equal(toy.execution.field3b64,hole.execution.field3430,'the dropped toy is buried in the hole');
 // The dog finishes its own goal first: it refills the hole over the toy.
 for(let i=0;i<400&&s.field3d50.field14[0]?.field4===dig;i++)step(`refill${i}`,{x:900,y:100},false);
 assert.equal(hole.execution.field3ae4|0,0,'the dog refills the hole it dug');assert.equal(toy.execution.field3b64,hole.execution.field3430,'with the toy still buried in it');
 assert.equal(createNativePetContainerSelection(world).select(actor),hole,'GetHoleToDigUp (+3f4 4b8110) finds the hole holding the toy');
 // Refilled, the hole is no longer one GetHoleToBuryInto (+3f0 4b7f00) picks by its depth, so the goal carries it as the filter would.
 giveDigGoal(hole);
 const redig=[];let picked=null,refilled=false;last='';
 // From the far side of the Beach the walk alone has taken over 400 updates; digging to 100, the pick and the refill follow.
 for(let i=0;i<Number(process.env.DIG_UPDATES??900)+900;i++){
  step(`redig${i}`,{x:900,y:100},false);
  const g=s.field3d50.field14[0],row={goal:g.field4,phase:g.field40.field38,state:s.field3d04,action:s.field4b30,depth:hole.execution.field3ae4,inHole:toy.execution.field3b64===hole.execution.field3430,held:toy.execution.field3c38===actor},key=JSON.stringify(row);
  if(key!==last){redig.push({i,...row});last=key;}
  if(picked===null&&!row.inHole)picked={...row,dug:redig.some(r=>r.action===274)};
  if(picked&&row.depth===0)refilled=true;
  if(picked&&g.field4!==dig)break;
 }
 context.diagnostic(JSON.stringify(redig));
 assert.ok(picked,'the dog digs the buried toy up');
 assert.ok(picked.dug&&picked.action===277&&redig.some(r=>!r.inHole&&r.held),`by digging (274) and picking it out of the hole (277) into its mouth: ${JSON.stringify(picked)}`);
 assert.ok(refilled,'then fills the empty hole back to depth 0 (275)');
 go('Family Room',()=>m.field4.fieldc!==scene.room);assert.notEqual(m.field4.fieldc,scene.room,'the dog leaves the Beach');
 for(let i=0;i<40;i++)step(`home${i}`,{x:100,y:100},false);
 go('Beach',()=>m.field4.fieldc===scene.room);assert.equal(m.field4.fieldc,scene.room,'and comes back');
 for(let i=0;i<40;i++)step(`back${i}`,{x:100,y:100},false);
},{...DOG,displaySize:[1024,768]}));
