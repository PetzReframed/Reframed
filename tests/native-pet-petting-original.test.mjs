import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativePettingContact} from '../web/native-petting-contact.js';
import {createNativePetSocialAwareness} from '../web/native-pet-social-awareness.js';

test('explore petting',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor,shell})=>{
 for(const name of ["PetReinforcement","PersonalityReinforcement","PetGoalNotification","PetCursorReaction","EmotionalGoal","GoalManagerRequest"])world["getNative"+name+"StackBytes"]??=n=>new Uint8Array(n).fill(0xa5);
 const s=actor.execution,contact=createNativePettingContact(actor,world),update=createNativeWorldUpdate(shell,world);
 const rect=()=>{const r=createNativePetSocialAwareness(world).invoke(actor,s.field0,0x328,{},actor);return [r.field0,r.field4,r.field8,r.field0c??r.fieldc];};
 const log=[];
 const goals=()=>s.field3d50.field14.filter(g=>g.field4>0).map(g=>g.field4+'/'+g.field40.field4);
 for(let tick=0;tick<60;tick++){
  const [l,t,rr,b]=rect();const cx=(l+rr)>>1,cy=t+Math.round((b-t)*0.5);
  shell.field300=shell.field2f8;shell.field304=shell.field2fc;
  const press=tick<40;shell.flag2da=press?1:0;
  shell.field2f8=cx+(tick%2?6:-6);shell.field2fc=cy;
  try{update.update();}catch(e){context.diagnostic(JSON.stringify(log));e.message=`petting tick ${tick}: ${e.message}`;throw e;}
  let ball;try{ball=contact.whichBallBeingPet();}catch(e){ball=String(e.message);}
  log.push({tick,rect:rect(),cur:[shell.field2f8,shell.field2fc],st:actor.stateMachine.field4,ball,modes:actor.pettingModes?.slice(0,4),goals:goals(),f4a7c:s.flag4a7c,holder:s.field3c38===null?0:1});
 }
 context.diagnostic(JSON.stringify(log));
}}));
