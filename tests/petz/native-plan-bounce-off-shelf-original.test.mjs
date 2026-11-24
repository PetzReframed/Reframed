import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePetAreaExit} from '../../web/petz/native-pet-area-exit.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';

// Found by the garden browser check (worker runtime): the game stopped with "Native runtime memory
// requires owned allocation" when a cat bounced off the Case's shelf. GoalInsanity (Goal 46, 5415b0)
// picks Plan 8 bounceOffShelf (5543d0) for a dog, and for a cat on a 20% roll, in any Area with a
// Case. In phase 60 the pet knocks the Case (+298) and the Case plays one of its sounds 5..11
// through +2a4 (AlpoSprite::PlaySoundIndex 4a8c90), whose first argument is the 20-byte DxSHandle
// in the plan's own frame (5546c5 lea edx,[esp+0xc8]). The port passed a JS stand-in there, which the
// Case's sound body cannot address.
// A cat the test adopts itself enters the Family Room. Synthetic: Goal 46 is added as
// HandleCatnipped's reaction 6 (51f0d0) and EmotionFear (535900) add it, GoalToken 51a460(46, 99,
// Empty, Empty, -1, -1, -1) through GoalManager +10 (51b7c0); when the goal's own roll picks another
// plan, the goals are dropped through GoalManager +34(-1, 0) (51bfe0) and it is added again.
// Everything else is ordinary world updates with the mouse resting in a corner.
const f64=(heap,a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(o,true);};
test('a cat in Goal 46 bounces off the Case shelf: the Case is knocked, plays its sound and the game goes on',context=>observePlayerInteraction(context,async({world,heap,actor,step,s})=>{
 const kase=world.global66ab54,m=s.field3d50,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),corner={x:4,y:4};
 assert.ok(kase&&kase.execution.field3b64===world.global66a820,'the Family Room holds the Case');
 // The Case's sound lookups (XSoundPlay 48c040 GetSoundName) and the buffer Play (+30) each one leads to.
 const sounds=[];let pending=null;
 const getSoundName=world.getSoundName,invokeBuffer=world.invokeNativeSoundBuffer;
 world.getSoundName=(a,id)=>{if(a===kase){pending={id,played:false};sounds.push(pending);}else pending=null;return getSoundName(a,id);};
 world.invokeNativeSoundBuffer=(receiver,table,slot,...args)=>{if(slot===0x30&&pending){pending.played=true;pending=null;}return invokeBuffer(receiver,table,slot,...args);};
 function addGoal46(){
  const raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  links.assign(second,world.global66acf8);links.assign(first,world.global66acf8);
  createNativeGoalTokens(actor,world).constructParameterizedGoal(token,46,99,first,second,-1,-1,-1);
  runNativeSynchronousTask(createNativeGoalInsertion(actor,world).addGoalTask(m,token));notifications.destroyGoal(token);heap.releaseStackStorage(raw);
 }
 const insanity=()=>m.field14.find(g=>g.field4===46),frames=()=>heap.stackDiagnostics(),resting=frames();
 try{
  const rounds=[];let bounce=null;
  for(let round=0;round<60&&!bounce;round++){
   const before=frames();addGoal46();assert.deepEqual(frames(),before);assert.ok(insanity(),'GoalManager AddGoal keeps Goal 46');
   for(let t=0;t<400&&!bounce;t++){
    const speed=f64(heap,kase,0x3bd0),stack=frames();
    // Before the fix this update stopped with "Native runtime memory requires owned allocation."
    step(`bounce${round}_${t}`,corner,false);
    const goal=insanity();
    if(sounds.length){bounce={round,t,speed,after:f64(heap,kase,0x3bd0),phase:goal?.field40?.field38};assert.deepEqual(frames(),stack,'the plan frame bytes are released');break;}
    if(!goal){rounds.push({round,t,plan:null});break;}
    if(goal.field34!==0&&goal.field44!==8){rounds.push({round,t,plan:goal.field44});createNativePetAreaExit(world).invoke(actor,m,m.field0,0x34,-1,0);break;}
   }
  }
  context.diagnostic(JSON.stringify({rounds,bounce,sounds}));
  assert.ok(bounce,'Plan 8 reaches phase 60 at the Case');
  assert.equal(sounds.length,1,'one Case sound per bounce');
  assert.ok(sounds[0].id>=5&&sounds[0].id<=11,'Case sound (rand>>2)%7+5');assert.equal(sounds[0].played,true,'the Case sound buffer is started');
  assert.equal(bounce.speed,0,'the Case rests before the bounce');assert.ok(bounce.after>0,'Case +298 sets the Case moving');
  assert.notEqual(bounce.phase,60,'phase 60 finishes into its action');
  // The pet goes on: more bounces follow on the 80% roll of phase 62, each with its own Case sound.
  for(let t=0;t<200;t++)step(`after${t}`,corner,false);
  context.diagnostic(JSON.stringify({later:sounds.map(x=>[x.id,x.played])}));
  assert.ok(sounds.every(x=>x.id>=5&&x.id<=11&&x.played));assert.deepEqual(frames(),resting);
 }finally{world.getSoundName=getSoundName;world.invokeNativeSoundBuffer=invokeBuffer;}
// The older male Shorthair (age 40) of the test pets.
},{primaryPet:BUILT_PETS.olderMaleCat}));
