import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction as observePetting,PETTING,relationsOf,relationshipBytesOf} from './native-player-interaction-fixture.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeReinforcementGoalDescriptor} from '../../web/petz/native-personality-reinforcement.js';

// Cat contact classes from WhichRegionBeingPet's table (4d5bfc): model balls
// whose region starts a reaction instead of StatePetting, with the reaction
// cue PetRegionSwitch (4d5da0) pushes: region 3 -> UAction 190 (cat 584),
// region 4 -> UAction 193 (cat 308), region 5 -> GetBadPetReaction: cat 108 or UAction 1 (cat 210).
const CAT_REACTIONS={3:{balls:[16,17,18,19,20,21,22,23,34,35,63,64],actions:[584]},4:{balls:[0,1,41,42,49,50,51,52,53,54],actions:[308]},5:{balls:[43,44,45,46,47,48],actions:[108,210]}};
// Region 1 and 2 balls of the same tables (cat 4d5bfc, dog 4d5c60), whose strokes cue UActions 175..178.
const STROKE_BALLS={cat:[8,9,10,11,14,15,24,27,28,57,58,59,60,61,62,4,5,6,7,29,30,31,36,37,38,39,40,55,56],dog:[1,2,3,4,5,6,8,14,17,25,26,27,28,29,30,32,38,41,52,55,15,18,39,42,50,51,53,54,56,63,64]};
// The player strokes where the pet shows a region 1/2 ball: the middle such point
// under the native picker, else the middle of the pet's projected rectangle.
function strokePoint(actor,world,rect,balls){const contact=createNativePettingContact(actor,world),r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y+=2)for(let x=r.left;x<r.right;x+=2)if(balls.includes(contact.pickCartesianBall(actor.execution.field3080,{x:r.left,y:r.top},{x,y})))hits.push({x,y});
 return hits.length?hits[hits.length>>1]:{x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1};}

// Stroke and release observation; cues are the species' region 1/2 stroke cues
// (UActions 175..178) and its no-contact cue (UAction 1).
const strokeObservation=({strokeCues,releaseCue,species})=>async({context,world,heap,actor,descriptor,original,info,s,manager,actions,rect,fuzz,step,start,now,peerEvents})=>{
 const cursor=world.global66a338,cursorId=createNativeGoalTargetTypes(world).invoke(cursor,cursor.execution.field0,0x188);
 assert.equal(cursorId,100,'Sprite_Cursor (5b64c8) identifier');
 const relations=()=>relationsOf(heap,info),relationshipBytes=()=>relationshipBytesOf(world,info);
 const before=relations(),beforeBytes=relationshipBytes(),interactionBefore=info.field30;
 assert.ok(!PETTING.includes(actor.stateMachine.field4));
 // Sideways 12-pixel strokes across the pet's region 1/2 balls.
 let enteredAt=-1,fuzzed=false;const contacts=new Set(),frames=new Set(),strokes=Number(process.env.PETZ_PETTING_STROKES??60);
 for(let tick=0;tick<strokes;tick++){
  const p=strokePoint(actor,world,rect,STROKE_BALLS[species]);step(`stroke${tick}`,{x:p.x+(tick%2?6:-6),y:p.y},true);
  if(PETTING.includes(actor.stateMachine.field4)){if(enteredAt<0)enteredAt=tick;contacts.add(s.field4a4c);if(fuzz().some(v=>v!==0))fuzzed=true;frames.add(manager.field11c);}
 }
 const strokeActions=actions.slice(),afterStroke=relations();
 // Reaction: StatePetting, real contact balls, fur fuzz, hand-cursor feedback and native petting cues.
 assert.ok(enteredAt>=0&&enteredAt<10,'held strokes enter StatePetting');
 assert.ok([...contacts].some(ball=>ball>=0),'contact history records a touched model ball');
 assert.ok(fuzzed,'stroke history raises per-ball fur fuzz');
 assert.ok([...frames].some(frame=>frame>=140),'petting feedback emits hand-cursor stroke frames');
 // Region 1/2 stroke cues (UActions 175..178); goals below priority 100 keep
 // running and may briefly take the pet away between strokes.
 assert.ok(strokeActions.filter(action=>strokeCues.includes(action)).length>=2,`strokes push native ${species} stroke cues`);
 assert.ok(actor.pettingModes[0]>=2);
 // The first StatePetting frame tells another suitable pet (the Family Room's
 // startup pet) through its Pet+790 PushEvent(0x2b, Empty, petted cat) (4d4adc).
 assert.ok(peerEvents.length>=1&&new Set(peerEvents).size===1,'the other Family Room pet receives Event 0x2b');
 // +7ec (520630) records the user interaction time in PetzInfo+30/+44.
 assert.notEqual(info.field30,interactionBefore);
 assert.ok(info.field30>=Math.trunc(start/1000)&&info.field30<=Math.trunc(now()/1000),'petting records the current user-interaction time');
 // Release: with no contact StatePetting cues UAction 1 and leaves,
 // through StateMayEndPetting or a running goal's own state.
 const releaseAt=actions.length,release=Number(process.env.PETZ_PETTING_RELEASE??300);let tick=0;
 while(actor.stateMachine.field4===0x34&&tick<release){const r=rect();step(`release${tick++}`,{x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1},false);}
 assert.notEqual(actor.stateMachine.field4,0x34,'released pet leaves StatePetting');
 assert.ok(actions.slice(releaseAt).includes(releaseCue),'released pet plays the no-contact cue');
 // Persistent effect: the petting reward (Pet+8a8 57a750 -> LearnByReinforcement
 // 57b300 -> ReinforceAssociation 530560) strengthens the cursor (id 100) association.
 const key=`${cursorId}/20000`;
 context.diagnostic(JSON.stringify({enteredAt,contacts:[...contacts],frames:[...frames],before,afterStroke}));
 assert.ok(afterStroke[key]>before[key],'petting strengthens the cat\'s association with the hand cursor');
 assert.notDeepEqual(relationshipBytes(),beforeBytes,'saved relationship section changes');
 // The changed relationships survive native synchronization, framing and a fresh reload.
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
};

test('original writable Pouncer is petted by real held-cursor strokes, reacts natively and keeps the learned cursor association',context=>observePetting(context,strokeObservation({strokeCues:[268,267,207,206],releaseCue:210,species:'cat'})));

// The saved test male dog: dog stroke cues are 31/36 (region 1) and 54 (region 2), no-contact 305.
const DOG={primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`};
test('original writable Chip is petted by real held-cursor strokes, reacts natively and keeps the learned cursor association',context=>observePetting(context,strokeObservation({strokeCues:[31,36,54],releaseCue:305,species:'dog'}),DOG));

test('original writable Pouncer reacts to touches by contact region, including the tail, and cleans up',context=>observePetting(context,async({world,actor,s,manager,actions,rect,fuzz,step,settle})=>{
 const contact=createNativePettingContact(actor,world);
 // A point whose topmost projected ball (native picker) is one of the wanted balls; null when hidden.
 const target=balls=>{const r=rect(),hits=[];for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}return hits.length?hits[hits.length>>1]:null;};
 const observed={};
 for(const [region,{balls,actions:expected}] of Object.entries(CAT_REACTIONS)){
  assert.ok(settle(300)<300,'cat is free before the touch');
  let reaction=null;
  for(let tick=0;tick<20&&reaction===null;tick++){
   const point=target(balls);if(point===null){step(`wait${region}.${tick}`,rect(),false);continue;}
   const pushed=step(`touch${region}.${tick}`,point,true);
   if(actor.stateMachine.field4===0x37)reaction={ball:point.ball,pushed,mode:actor.pettingModes[0]};
  }
  if(reaction===null){observed[region]='not reached';continue;}
  // PetRegionSwitch records mode 1, pushes the location's reaction and enters StateUpsetPetting.
  assert.equal(reaction.mode,1);
  assert.ok(reaction.pushed.some(action=>expected.includes(action)),`region ${region} reaction cue`);
  let n=0;while(PETTING.includes(actor.stateMachine.field4)&&n<120)step(`after${region}.${n++}`,rect(),false);
  assert.ok(!PETTING.includes(actor.stateMachine.field4),'reaction completes through CleanUpAfterPetting');
  assert.ok(fuzz().every(v=>v===0),'cleanup clears fur fuzz');
  assert.equal(manager.field128,0,'cleanup returns the hand cursor to state 0');
  observed[region]={...reaction,cleanupTicks:n};
 }
 context.diagnostic(JSON.stringify(observed));
 assert.ok(Object.values(observed).filter(value=>value!=='not reached').length>=2,'at least two contact-location reactions are observed');
 assert.notEqual(observed[5],'not reached','tail touch is observed');
}));

// Brushing is petting with a held type-6 sprite. The player takes the Family
// Room's Blue Dog Brush (Sprite_Brus_D1) with a real click and strokes the cat
// with it held; only the Shell's mouse fields change.
test('original writable Pouncer is brushed with the Family Room brush through real held-cursor input and keeps the learned brush association',context=>observePetting(context,async({world,heap,actor,descriptor,original,area,info,s,manager,actions,rect,fuzz,step})=>{
 const toys=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)),brush=toys.find(a=>nativeFamilyRoomToyKind(a.execution.field0)==='brush'),b=brush.execution;
 const brushId=createNativeGoalTargetTypes(world).invoke(brush,b.field0,0x188),queue=()=>b.field3c24.field114;
 const centre=()=>({x:(b.field140+b.field148)>>1,y:(b.field144+b.field14c)>>1});
 step('hover',centre(),false);
 assert.ok(queue().field90<=queue().field98,'the resting brush has no pending filmstrip frames');
 step('grab',centre(),true);
 // The press over the brush makes the cursor (66a338) its holder (+3c38) and global 66a088+c.
 assert.equal(world.global66a088.fieldc,brush);assert.equal(b.field3c38,world.global66a338);
 const before=relationsOf(heap,info),beforeBytes=relationshipBytesOf(world,info);
 let enteredAt=-1,maxMode=0,fuzzed=false,usedA=0,position=queue().field98;const frames=new Set();
 // A cue follows the previous one's animation, and a stroke can land off the balls while the cat moves: the
 // player brushes at least 60 updates, and on (at most 200) until two stroke cues have come.
 const strokeCues=()=>actions.filter(action=>[268,267,207,206].includes(action)).length;
 for(let tick=0;tick<60||tick<200&&strokeCues()<2;tick++){
  const p=strokePoint(actor,world,rect,STROKE_BALLS.cat);step(`brush${tick}`,{x:p.x+(tick%2?6:-6),y:p.y},true);
  assert.equal(world.global66a088.fieldc,brush,'the brush stays held');
  frames.add(manager.field11c);
  // Brush RunUpdate (4952d0) pushes UsedA when its queue is exhausted and its rectangle overlaps a pet.
  if(queue().field98<position)usedA++;position=queue().field98;
  if(PETTING.includes(actor.stateMachine.field4)){if(enteredAt<0)enteredAt=tick;maxMode=Math.max(maxMode,actor.pettingModes[0]);if(fuzz().some(v=>v!==0))fuzzed=true;}
 }
 const after=relationsOf(heap,info);
 context.diagnostic(JSON.stringify({brushId,enteredAt,maxMode,usedA,frames:[...frames],before,after}));
 // HandlePetting accepts a held type-6 sprite: the contact is real and StatePetting starts.
 assert.ok(enteredAt>=0&&enteredAt<10,'brush strokes enter StatePetting');
 assert.ok(actions.filter(action=>[268,267,207,206].includes(action)).length>=2,'brush strokes push the cat stroke cues');
 assert.ok(fuzzed,'brush strokes raise per-ball fur fuzz');
 // isUserHoldingBrush (4d6100's held-object predicate) pins StatePetting to mode 2
 // and suppresses the hand-cursor stroke feedback.
 assert.equal(maxMode,2,'a held brush keeps petting at mode 2');
 assert.ok(![...frames].some(frame=>frame>=120),'no hand-cursor stroke frames while the brush is held');
 assert.ok(usedA>=2,'the brush replays UsedA over the pet');
 // Reward (+8a8 -> 57b300 -> 530560): the held brush is the token's first target, so
 // brushing strengthens the brush association, and the cursor association as for petting.
 // A pet that has never been brushed has no brush association row yet (0).
 assert.ok(after[`${brushId}/20000`]>(before[`${brushId}/20000`]??0),'brushing strengthens the brush association');
 assert.ok(after['100/20000']>before['100/20000'],'brushing strengthens the cursor association');
 assert.equal(after['-1/20000'],before['-1/20000'],'the Empty target is not rewarded while the brush is held');
 // Releasing the button drops the brush.
 const r=rect();step('drop',{x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1},false);
 assert.equal(world.global66a088.fieldc,null);assert.equal(b.field3c38,null);
 assert.notDeepEqual(relationshipBytesOf(world,info),beforeBytes,'saved relationship section changes');
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
}));

// Release with the cursor left over the pet: StatePetting's stop test (4d5f40)
// succeeds, a 20% roll per completed cue enters StateMayEndPetting (0x35), and
// that state lowers mode 2 with a trunc(threshold/2)% roll per completed cue
// (4d5491..4d54d7) until it runs CleanUpAfterPetting (4d6040). Goals below
// priority 100 keep running and may take the cat away first; that attempt is
// then repeated with a new short stroke once the cat is free.
test('original writable Pouncer released after a short stroke decays through StateMayEndPetting to cleanup',context=>observePetting(context,async({actor,manager,actions,rect,fuzz,step,settle})=>{
 const centre=()=>{const r=rect();return {x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1};};
 const limit=Number(process.env.PETZ_PETTING_DECAY_UPDATES??2000),attempts=[];let total=0,decayed=null;
 while(decayed===null&&total<limit){
  total+=settle(300);
  for(let tick=0;tick<8;tick++){const c=centre();step(`a${attempts.length}stroke${tick}`,{x:c.x+(tick%2?6:-6),y:c.y},true);total++;}
  const states=[],start=actions.length;let tick=0;
  while(PETTING.includes(actor.stateMachine.field4)&&tick<600){step(`a${attempts.length}release${tick++}`,centre(),false);total++;states.push(actor.stateMachine.field4);}
  const attempt={ticks:tick,mayEnd:states.indexOf(0x35),last:states.at(-2),final:actor.stateMachine.field4,mode:actor.pettingModes[0]};attempts.push(attempt);
  if(attempt.last===0x35&&attempt.mode<=1&&!PETTING.includes(attempt.final))decayed={...attempt,cues:actions.slice(start)};
 }
 context.diagnostic(JSON.stringify({total,attempts}));
 assert.ok(decayed,'a released stroke decays to cleanup within the update budget');
 // StateMayEndPetting repeated UAction 1 (cat 210) while the mode decayed from 2 to 1.
 assert.ok(decayed.mayEnd>=0&&decayed.cues.filter(action=>action===210).length>=2);
 // CleanUpAfterPetting returns the hand cursor to state 0 and clears the fur fuzz.
 assert.equal(manager.field128,0);
 assert.ok(fuzz().every(v=>v===0));
}));

// Spraying: the player takes the Water Spray Bottle (Sprite_Spra_W1) out of the
// Case with a real press, carries it beside the cat with the button held and
// releases it. Sprite_Spra RunClicksDropped (4a3a80) restarts the bottle's
// Sprite_Mist UsedA beside it; on the mist's frame 2 its update (4a31f0) pushes
// Event 14 (bottle, cursor) on the overlapped cat. The bottle's adjective 18 is
// 100, so the cat's dispatch runs Pet+7b4 (501de0): DetachSprites, the +8ac
// punishment (57aa70) and goal 92 (sprayed) at priority 100, whose Plan 88
// enters State 64.
test('original writable Pouncer is sprayed with the Water Spray Bottle through real Case and cursor input and keeps the weakened associations',context=>observePetting(context,async({world,heap,actor,descriptor,original,info,s,provider,libraries,source,shell,rect,step})=>{
 const family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),factory=createNativeFamilyRoomToyFactory(world,heap);
 const platform=createNativeFamilyRoomToyModulePlatform({provider:family,factory,resourceRoot:Buffer.from(shell.field38.subarray(0,shell.field38.indexOf(0))).toString('latin1')+'\\Resource'});
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>platform.owns(module)?platform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
 world.castNativeHostToyDownload=factory.castDownload;
 const registry=createNativeDownloadRegistry(world,heap),path='\\Resource\\Toyz\\Water Spray Bottle.toy';
 for(const module of family.modules.filter(m=>m.container==='Toyz/Water Spray Bottle.toy'))if(!registry.findPath(2,path,0))factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
 const manager=world.global66a810,scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
 const kase=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root).execution,cursor=world.global66a338;
 const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
 const rows=()=>Array.from({length:kase.field3dcc},(_,i)=>text(nativeLoadInfoRows(kase.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const cell=index=>{const b=heap.bytes(kase.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};};
 assert.equal(kase.field3c60,1,'the Case inventory is open');
 const index=rows().indexOf(path)-Math.imul(kase.field3dfc,kase.field3de4);assert.ok(index>=0&&index<kase.field3e10,'the Water Spray Bottle row is visible');
 // Mist events (14 hit, 13 miss) on the cat's own queue, read before its phase-8 update
 // consumes them, with the goal the cat is running at that moment.
 const sprays=[],dispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  if(phase===8&&a===actor){const q=s.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if(row.field4===14||row.field4===13){const goal=s.field3d50.field14[0],target=goal.field8.fieldc;sprays.push({id:row.field4,first:row.field8.fieldc,second:row.field18.fieldc,goal:goal.field4,target:target===null||target===0||target===actor||target===world.global66acf8?-1:createNativeGoalTargetTypes(world).invoke(target,target.execution.field0,0x188)});}}}
  return yield* dispatch.call(this,a,receiver,phase,...rest);};
 try{
  const present=new Set(scene());step('press',cell(index),true);
  const bottle=scene().find(a=>!present.has(a)&&a?.execution?.field0?.module?.container==='Toyz/Water Spray Bottle.toy'),b=bottle?.execution;
  assert.ok(bottle,'pressing the row adds a Water Spray Bottle to the Family Room');
  assert.equal(nativeFamilyRoomToyKind(b.field0),'spra');assert.equal(b.field3c38,cursor,'the bottle is on the cursor');
  // InitToyHostStuff (4a3a30) built the mist through the module factory and linked both ways.
  const mist=b.field3c68,m=mist.execution;assert.equal(nativeFamilyRoomToyKind(m.field0),'mist');assert.equal(m.field3c68,bottle);
  assert.equal(b.field3b0c,100,'the bottle publishes adjective 18 = 100');
  assert.deepEqual([m.field3c70,m.field3c74],[-53,-23],'mist offsets from the module +2e4');
  const bottleId=createNativeGoalTargetTypes(world).invoke(bottle,b.field0,0x188),before=relationsOf(heap,info),beforeBytes=relationshipBytesOf(world,info);
  // Carry the bottle to the cat's right, clear of the open Case (a release over it would store the bottle),
  // so that the mist, which spreads about 260 pixels to the bottle's left, covers the cat; hold still, then release.
  const centre=()=>({x:(b.field140+b.field148)>>1,y:(b.field144+b.field14c)>>1});
  let point=cell(index);
  for(let tick=0;tick<40;tick++){const r=rect(),want={x:Math.max(r.right+40,kase.field148+45),y:(r.top+r.bottom)>>1},c=centre();point={x:point.x+Math.max(-40,Math.min(40,want.x-c.x)),y:point.y+Math.max(-40,Math.min(40,want.y-c.y))};step(`carry${tick}`,point,true);assert.equal(b.field3c38,cursor,'the bottle stays held');}
  for(let tick=0;tick<4;tick++)step(`hold${tick}`,point,true);
  shell.flag2db=1;step('release',point,false);shell.flag2db=0;
  assert.equal(b.field3c38,null,'releasing the button drops the bottle');assert.ok(scene().includes(mist),'the drop moves the mist into the Family Room');
  const film=()=>m.field3c24.field112;
  let hitAt=-1,state64=-1,goal92=-1,frames=new Set();
  for(let tick=0;tick<120&&(state64<0||hitAt<0);tick++){
   step(`after${tick}`,{x:point.x+200,y:point.y},false);frames.add(film());
   if(hitAt<0&&sprays.some(e=>e.id===14))hitAt=tick;
   if(goal92<0&&s.field3d50.field14.some(g=>g.field4===92&&g.field38>=100))goal92=tick;
   if(state64<0&&actor.stateMachine.field4===64)state64=tick;
  }
  const after=relationsOf(heap,info);
  const hit=sprays.find(e=>e.id===14&&e.first===bottle&&e.second===cursor);
  context.diagnostic(JSON.stringify({bottleId,hitAt,goal92,state64,frames:[...frames],events:sprays.map(e=>[e.id,e.goal,e.target]),before,after}));
  assert.ok(hit,'the mist pushes Event 14 (bottle, cursor) on the cat');
  assert.ok(goal92>=0,'Pet+7b4 adds goal 92 at priority 100');
  assert.ok(state64>=0,'the sprayed goal enters State 64');
  // Persistent punishment (+8ac -> +8b0 LearnByReinforcement, negative): the
  // (bottle, cursor) token weakens both associations in the saved table.
  assert.ok((after[`${bottleId}/20000`]??0)<(before[`${bottleId}/20000`]??0),'spraying weakens the association with the bottle');
  assert.ok((after['100/20000']??0)<(before['100/20000']??0),'spraying weakens the association with the cursor');
  // The goal the cat was running when hit is weakened under its descriptor's category (+28);
  // ReinforceAssociation files the cat itself and Empty as -1.
  const goalKey=`${hit.target}/${nativeReinforcementGoalDescriptor(world,hit.goal).field28}`;
  assert.ok(hit.goal>=0&&(after[goalKey]??0)<(before[goalKey]??0),'spraying weakens the association of the interrupted goal');
  assert.notDeepEqual(relationshipBytesOf(world,info),beforeBytes,'saved relationship section changes');
  assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
 }finally{world.dispatchWorldSpriteUpdateTask=dispatch;}
}));
