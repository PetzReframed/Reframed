import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativePetSocialAwareness} from '../web/native-pet-social-awareness.js';
import {createNativeBannerSpriteConstruction} from '../web/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../web/native-alpo-id-allocation.js';
import {createNativeGoalTargetTypes} from '../web/native-goal-target-types.js';
import {createNativePetSaveWriting} from '../web/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../web/native-pet-save-output.js';
import {createNativePettingContact} from '../web/native-petting-contact.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {nativePetEventRow} from '../web/native-pet-event-insertion.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';

// Production's automatic-stack name lists; each provider takes its size as the last argument.
const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const PETTING=[0x34,0x35,0x36,0x37];
// Cat contact classes from WhichRegionBeingPet's table (4d5bfc): model balls
// whose region starts a reaction instead of StatePetting, with the reaction
// cue PetRegionSwitch (4d5da0) pushes: region 3 -> UAction 190 (cat 584),
// region 4 -> UAction 193 (cat 308), region 5 -> GetBadPetReaction: cat 108 or UAction 1 (cat 210).
const CAT_REACTIONS={3:{balls:[16,17,18,19,20,21,22,23,34,35,63,64],actions:[584]},4:{balls:[0,1,41,42,49,50,51,52,53,54],actions:[308]},5:{balls:[43,44,45,46,47,48],actions:[108,210]}};

// Observation setup: the saved test male cat enters the Family Room through
// the writable Case command and finishes its Door entrance. Afterwards only the
// shell's mouse fields change (cursor x/y, previous x/y and the left button).
// Production world updates run HandlePetting (51eb60), the native contact
// picker (4d5930/457d00), petting states 0x34..0x37, fur fuzz and cursor
// feedback and CleanUpAfterPetting (4d6040). No petting function is called here.
function observePetting(context,body,pet={}){return runSavedPetWorldOriginal(true,context,{tickCount:10,...pet,afterLiveTicks:async owners=>{
 const {world,heap,actor,shell}=owners;
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 // Production's Oberon initialization constructs the global banner (66a240, 4b3d10/4b3f10);
 // the minimal startup fixture leaves it null. Positive petting reinforcement copies its +3650 rows.
 if(world.global66a240===null||world.global66a240===undefined){
  world.getNativeBannerSpriteInitializationStackBytes??=(_a,n)=>new Uint8Array(n).fill(0xa5);
  const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
  world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
 }
 // Platform time advances 100 ms per world update, so the later save records a new timestamp.
 const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
 Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);
 const s=actor.execution,update=createNativeWorldUpdate(shell,world),manager=world.global663238;
 const actions=[],push=world.pushStoredAction;world.pushStoredAction=function(a,action,...rest){if(a===actor)actions.push(action);return push.call(this,a,action,...rest);};
 assert.equal(world.global66a088.fieldc,null,'default hand cursor holds nothing');
 const rect=()=>{const r=createNativePetSocialAwareness(world).invoke(actor,s.field0,0x328,{},actor);return {left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};};
 const fuzz=()=>Array.from(s.field3080.fieldc.field184.field1da70);
 const log=[],peerEvents=[];let last='';
 // Other pets whose event queues (+4b48) hold StatePetting's Event 0x2b from the petted cat.
 // Inspected before each other pet's own update (phase 8) consumes its queue.
 const dispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
  if(phase===8&&a!==actor&&isNativeBreedVtable(a.execution?.field0)){const q=a.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if(row.field4===0x2b&&row.field18.fieldc===actor)peerEvents.push(a);}}
  return yield* dispatch.call(this,a,receiver,phase,...rest);};
 const step=(label,point,press)=>{
  shell.field300=shell.field2f8;shell.field304=shell.field2fc;shell.flag2da=press?1:0;shell.field2f8=point.x;shell.field2fc=point.y;
  const count=actions.length;elapsed+=100;
  try{update.update();}catch(error){context.diagnostic(log.join(' | '));error.message=`${label}: ${error.message}`;throw error;}
  const key=JSON.stringify({state:actor.stateMachine.field4,modes:actor.pettingModes.slice(0,3),purr:s.field3e9c,cursor:manager.field128,goals:s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field40.field4}`)});
  if(key!==last||actions.length>count){log.push(`${label}${press?'*':''} ${key} ${actions.slice(count)}`);last=key;}
  return actions.slice(count);
 };
 // Door entrance (state 16 with a disabled GoalManager) ends before any input.
 const settle=limit=>{let n=0;while(!(s.field3d50.flag20&&!PETTING.includes(actor.stateMachine.field4)&&actor.stateMachine.field4!==16)&&n<limit)step(`settle${n++}`,rect(),false);return n;};
 assert.ok(settle(200)<200,'cat finishes its entrance');
 try{await body({...owners,context,s,manager,actions,rect,fuzz,step,settle,log,start,now,peerEvents});}
 finally{context.diagnostic(log.join(' | '));world.pushStoredAction=push;world.dispatchWorldSpriteUpdateTask=dispatch;}
}});}

const dv=b=>new DataView(b.buffer,b.byteOffset,b.length);
// RelationshipManager (5310f0) at PetzInfo+5bb7c: "identity id/category" -> value.
function relationsOf(heap,info){const raw=info.field5bb7c,m=dv(heap.bytes(raw,0,0x48)),out={},owner=new Map();
 const indexes=row=>{const n=dv(row).getInt32(8,true),p=n?heap.readPointer(row,4):null;return Array.from({length:n},(_,i)=>dv(heap.bytes(p,i*4,4)).getInt32(0,true));};
 const vn=m.getInt32(0x28,true),values=vn?dv(heap.bytes(heap.readPointer(raw,0x24),0,vn*4)):null;
 for(let i=0;i<m.getInt32(0x10,true);i++){const row=heap.bytes(heap.readPointer(raw,0xc),i*36,36);for(const k of indexes(row))owner.set(k,dv(row).getInt16(32,true));}
 for(let i=0;i<m.getInt32(0x1c,true);i++){const row=heap.bytes(heap.readPointer(raw,0x18),i*20,20);for(const k of indexes(row))out[`${owner.get(k)}/${dv(row).getInt16(16,true)}`]=values.getInt32(k*4,true);}
 return out;}
function relationshipBytesOf(world,info){const out=createNativePetSaveOutput();createNativePetSaveWriting(world).writeRelationships(info.field5bb7c,out);return out.copyBytes();}

// Stroke and release observation; cues are the species' region 1/2 stroke cues
// (UActions 175..178) and its no-contact cue (UAction 1).
const strokeObservation=({strokeCues,releaseCue,species})=>async({context,world,heap,actor,descriptor,original,info,s,manager,actions,rect,fuzz,step,start,now,peerEvents})=>{
 const cursor=world.global66a338,cursorId=createNativeGoalTargetTypes(world).invoke(cursor,cursor.execution.field0,0x188);
 assert.equal(cursorId,100,'Sprite_Cursor (5b64c8) identifier');
 const relations=()=>relationsOf(heap,info),relationshipBytes=()=>relationshipBytesOf(world,info);
 const before=relations(),beforeBytes=relationshipBytes(),interactionBefore=info.field30;
 assert.ok(!PETTING.includes(actor.stateMachine.field4));
 // Sideways 12-pixel strokes across the middle of the pet's projected rectangle.
 let enteredAt=-1,fuzzed=false;const contacts=new Set(),frames=new Set(),strokes=Number(process.env.PETZ_PETTING_STROKES??60);
 for(let tick=0;tick<strokes;tick++){
  const r=rect();step(`stroke${tick}`,{x:((r.left+r.right)>>1)+(tick%2?6:-6),y:(r.top+r.bottom)>>1},true);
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
 for(let tick=0;tick<60;tick++){
  const r=rect();step(`brush${tick}`,{x:((r.left+r.right)>>1)+(tick%2?6:-6),y:(r.top+r.bottom)>>1},true);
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
 assert.ok(after[`${brushId}/20000`]>before[`${brushId}/20000`],'brushing strengthens the brush association');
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
