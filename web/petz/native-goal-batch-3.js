import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';

// Goal execute bodies recovered together (batch 3). Each is called with the
// goal owner and token; status is read before +139 is written. The dispatcher
// supplies its owner/manager virtual routing and world call helper.
// Token: +34 status, +3c phase, +8/+14 goal target, +18/+24 second target,
// +40 plan record (+44 id, +48/+54 and +58/+64 references, +68..+70 values).
export function createNativeGoalBatch3(world,{call,cast,ownerVirtual,managerVirtual}){
 const low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const links=()=>createNativeReferenceLink(world),draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const assign=(ref,target)=>links().assign(ref,nil(target)?null:target);
 function context(input,token){const actor=cast(input),v=(slot,...args)=>ownerVirtual(actor,actor.execution.field0,slot,...args);return{actor,v,status:token.field34};}
 // Status3 retry shared by most bodies: the manager's current goal restarts.
 const retry=actor=>{managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);};
 // Shared pickup choice (39c, then 330 and Shell+30): snag83 or pickUp64.
 const pickup=(v,target)=>low(v(0x39c))&&low(v(0x330,target))&&call('getShell').field30!==0?83:64;
 // Phases0..2 from +358 and +330c (0 swat, 1 pick up, 2 already held).
 function acquirePhase(actor,v,token){if(low(v(0x358,token.field14)))return 0;return actor.execution.field330c!==token.field14?1:2;}

 // 51a460 + manager+10: a parameterized goal (first, second, -1,-1,-1)
 // inserted into the pet's own manager; temporaries retire afterwards.
 function insertGoal(actor,id,priority,firstTarget,secondTarget){
  const heap=nativeRuntimeMemoryFor(actor),notifications=createNativePetGoalNotification(world),argsRaw=heap.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);
  let frame=null,goal=null,argsLive=true;
  try{
   const second=constructNativeSpriteReference(av.record(16,16)),first=constructNativeSpriteReference(av.record(0,16));
   links().assign(second,nil(secondTarget)?null:secondTarget);links().assign(first,nil(firstTarget)?null:firstTarget);
   frame=heap.registerStackStorage(new Uint8Array(0x190));goal=notifications.projectGoal(createNativeHeapRecordViews(heap,frame),0x4c);
   createNativeGoalTokens(actor,world).constructParameterizedGoal(goal,id,priority,first,second,-1,-1,-1);
   heap.releaseStackStorage(argsRaw);argsLive=false;
   managerVirtual(actor,0x10,goal);
  }finally{if(argsLive)heap.releaseStackStorage(argsRaw);if(goal)notifications.destroyGoal(goal);if(frame)heap.releaseStackStorage(frame);}
 }
 //GoalLureMouse542b10..542c58: phases0..3; phase3 publishes49 with+68=1.
 function lureMouse(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   if(low(v(0x35c,token.field14))){token.field34=5;return;}
   if(token.field3c>=1)token.field3c=low(v(0x358,token.field14))?1:actor.execution.field330c!==token.field14?2:3;
   switch(token.field3c){
    case 0:token.field44=49;token.field68=0;return;
    case 1:token.field44=96;return;
    case 2:token.field44=pickup(v,token.field14);token.field68=0;token.field6c=0;return;
    case 3:token.field44=49;token.field68=1;return;
   }
   return;
  }
  if(status===3){if(token.field3c>=3){token.field34=5;return;}if(token.field3c===0)token.field3c=1;token.field34=0;return managerVirtual(actor,0x14);}
  if(status===4)token.field34=5;
 }
 //GoalTossSpriteWithPet54f880..54f9c1: an unset +28 goes straight to Plan98.
 function tossSpriteWithPet(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   token.flag138=1;
   if(token.field28!==0){if(low(v(0x35c,token.field14))){token.field34=5;return;}token.field3c=acquirePhase(actor,v,token);}else token.field3c=2;
   if(token.field3c===0)token.field44=96;
   else if(token.field3c===1){token.field44=pickup(v,token.field14);token.field68=0;token.field6c=0;}
   else if(token.field3c===2){token.field44=98;token.field68=token.field28;}
   return;
  }
  if(status===3){if(token.field3c>=2){token.field34=5;return;}return retry(actor);}
  if(status===4)token.field34=5;
 }
 //GoalBringSpriteToSprite537af0..537c1d: held targets go to Plan6.
 function bringSpriteToSprite(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   if(low(v(0x35c,token.field14))){token.field34=5;return;}
   token.field3c=acquirePhase(actor,v,token);
   if(token.field3c===0)token.field44=96;
   else if(token.field3c===1){token.field44=pickup(v,token.field14);token.field68=0;token.field6c=0;}
   else if(token.field3c===2)token.field44=6;
   return;
  }
  if(status===3){if(token.field3c>=2){token.field34=5;return;}return retry(actor);}
  if(status===4)token.field34=5;
 }
 //GoalTugOnSprite5505d0..55072c: +33c holder decides; a cursor-held target retries.
 function tugOnSprite(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   const holder=v(0x33c,token.field14);
   if(low(v(0x35c,token.field14))){token.field34=5;return;}
   if(low(v(0x358,token.field14)))token.field3c=0;
   else if(nil(holder)){token.field3c=1;token.field28=1;}
   else if(holder===actor){token.field3c=2;token.field28=1;}
   else{token.field28=0;token.field3c=2;}
   if(token.field3c===0)token.field44=96;
   else if(token.field3c===1){token.field44=64;token.field68=1;token.field6c=0;}
   else if(token.field3c===2){token.flag138=1;token.field44=106;}
   return;
  }
  if(status===3){if(token.field3c>=2){token.field34=5;return;}return retry(actor);}
  if(status!==4)return;
  const holder=v(0x33c,token.field14),cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
  if(holder===cursor)return retry(actor);
  token.field34=5;
 }
 //GoalReactToSound547c70..547dd9: clears +139; phase>=2 at status0 falls
 //into the status3 body, and status4 marks the manager's current goal5.
 function reactToSound(input,token){
  const {actor,v,status}=context(input,token);token.flag139=0;
  const pause=()=>v(0x3a0,rand2(5,10),666);
  const status3=()=>{
   if(token.field2c!==0&&token.field3c<1&&token.field14!==call('getNativeCurrentPet')){token.field3c=(token.field3c+1)|0;return retry(actor);}
   token.field34=5;
  };
  if(status===0){
   if(token.field3c===0){pause();const chance=v(0x410,10,10,50);if((draw()%100)<chance&&token.field14!==call('getNativeCurrentPet'))token.field3c=(token.field3c+1)|0;}
   if(token.field3c===0){pause();token.field44=71;token.field68=token.field2c!==0?401:token.field28;return;}
   if(token.field3c===1){v(0x6c0,token.field14);token.field44=token.field28;token.field68=token.field2c;token.field6c=token.field30;return;}
   return status3();
  }
  if(status===3)return status3();
  if(status===4)managerVirtual(actor,0xc).field34=5;
 }
 //GoalGroomCapturedSprite53fbb0..53fda9: second target into the plan's +58.
 function groomCapturedSprite(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  const second=()=>assign(token.field40.field18,token.field24);
  if(status===0){
   token.flag138=1;
   if(token.field3c===0){v(0x3a0,-1,666);token.field44=10;second();token.field68=0;token.field6c=1;token.field70=1;}
   else if(token.field3c===1){v(0x6c0,token.field24);token.field44=35;second();token.field68=405;token.field6c=1;token.field70=0;}
   else if(token.field3c===2){token.field44=10;second();token.field68=1;token.field6c=0;token.field70=0;}
   return;
  }
  if(status===3){if(token.field3c>=2){v(0x3a0,-1,666);token.field34=5;return;}token.field3c=(token.field3c+1)|0;return retry(actor);}
  if(status===4){v(0x3a0,-1,666);token.field34=5;}
 }
 //GoalPutToBed547970..547c13: +28==0 or a bed already at +73c goes to Plan70.
 function putToBed(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   token.flag138=1;
   if(low(v(0x35c,token.field14))){token.field34=5;return;}
   if(token.field28===0)token.field3c=2;
   else if(low(v(0x358,token.field14)))token.field3c=0;
   else{const second=token.field24;token.field3c=v(0x73c)===second?2:1;}
   if(token.field3c===0){v(0x3a0,-1,666);token.field44=96;assign(token.field40.field8,token.field14);}
   else if(token.field3c===1){v(0x3a0,-1,666);token.field44=10;assign(token.field40.field18,token.field24);token.field68=0;token.field6c=1;token.field70=0;}
   else if(token.field3c===2){token.field44=70;assign(token.field40.field18,token.field24);assign(token.field40.field8,token.field14);token.field68=token.field28;token.field6c=token.field2c;token.field70=token.field30;}
   return;
  }
  if(status===3){if(token.field3c>=2){v(0x3b8);token.field34=5;return;}return retry(actor);}
  if(status===4){v(0x3a0,-1,666);v(0x3b8);token.field34=5;}
 }
 //GoalPushWithNose5471d0..5473f8: Plan69 pushes the second target unless Empty.
 function pushWithNose(input,token){
  const {v,status}=context(input,token);token.flag139=1;
  if(status===0){
   if(low(v(0x35c,token.field14))){token.field34=5;return;}
   token.field44=69;
   const second=token.field24;let pushed=token.field14;
   if(!nil(second)&&second!==call('getNativeCurrentPet'))pushed=second;
   assign(token.field40.field8,pushed);assign(token.field40.field18,token.field24);token.field98=0;return;
  }
  if(status===3){v(0x3b8);token.field34=5;return;}
  if(status===4)token.field34=5;
 }
 //GoalHoardSprites540530..54077c: phase0 takes +940 as the target in both
 //references; phase4 keeps choosing Plan36 until a10% finish roll.
 function hoardSprites(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   const target=token.field14;if(target!==call('getNativeCurrentPet')&&low(v(0x35c,target))){token.field34=5;return;}
   if(token.field3c===0){const hoard=v(0x940);assign(token.field40.field8,hoard);assign(token.field8,hoard);if(nil(token.field14)){token.field34=5;return;}}
   if(token.field3c!==4)token.field3c=low(v(0x358,token.field14))?1:actor.execution.field330c!==token.field14?2:3;
   switch(token.field3c){
    case 1:token.field44=96;return;
    case 2:token.field44=low(v(0x330,token.field14))&&call('getShell').field30!==0?83:64;token.field68=0;token.field6c=0;return;
    case 3:token.field44=39;return;
    case 4:token.field44=36;return;
   }
   return;
  }
  if(status===3){
   if(token.field3c>=4&&(draw()%100)>=90){token.field34=5;return;}
   if(token.field3c===3)token.field3c=v(0x18c,1)===0&&(draw()%100)<25?4:0;
   return retry(actor);
  }
  if(status===4)token.field34=5;
 }
 //GoalHostPassThrough5407e0..5409dd: phase3 places the pet past a viewport
 //edge (+984) and walks the utility target there with Plan34.
 function hostPassThrough(input,token){
  const {actor,v,status}=context(input,token),s=actor.execution;token.flag139=1;
  if(status===0){
   switch(token.field3c){
    case 0:token.field44=32;return;
    case 1:token.field44=22;assign(token.field40.field8,token.field14);token.field68=1;return;
    case 2:token.field44=53;assign(token.field40.field8,token.field24);token.field68=398;token.field6c=1;token.field70=0;return;
    case 3:{
     const heap=nativeRuntimeMemoryFor(actor),position=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x4b70,8);
     v(0x984,input,position);const helper=s.field4aec;createNativeAlpoDrawPoint(helper,world).setDrawPoint({},position.field0,position.field4);
     assign(token.field40.field8,s.field4aec);s.flag4b8a=1;token.field44=34;token.field68=s.field3e04;return;
    }
   }
   return;
  }
  if(status===3){
   if(token.field3c>=3){token.field34=5;return;}
   if(token.field3c===0&&(draw()%100)<50)token.field3c=3;else token.field3c=(token.field3c+1)|0;
   token.field34=0;return managerVirtual(actor,0x14);
  }
  if(status===4)token.field34=5;
 }
 //GoalBurySprite538440..5385cd: a target whose Host is an Alpo answering
 //+18c(2)==16 is already buried; Plan21 digs with an empty +58.
 function burySprite(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   const held=low(v(0x358,token.field14)),target=token.field14,host=target?.execution?.field3b64;
   const alpo=host==null||host===0?null:createNativeAlpoDrawPoint(target,world).castParent(host);
   const buried=!nil(alpo)&&createNativePetSocialObjects(world).actorVirtual(alpo,alpo.execution.field0,0x18c,2)===16;
   if(held&&!buried)token.field3c=0;
   else if(actor.execution.field330c!==token.field14&&!buried)token.field3c=1;
   else token.field3c=2;
   if(token.field3c===0)token.field44=96;
   else if(token.field3c===1){token.field44=pickup(v,token.field14);token.field68=0;token.field6c=0;}
   else if(token.field3c===2){token.field44=21;assign(token.field40.field18,null);token.field68=1;}
   return;
  }
  if(status===3){if(token.field3c>=2){token.field34=5;return;}return retry(actor);}
  if(status===4)token.field34=5;
 }
 //GoalRunawayFromSprite549970..549ba6: a non-Empty second target becomes the
 //goal target; cats may climb (Plan44), shelf pets may jump down (Plan38).
 function runawayFromSprite(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   if(token.field14===actor){token.field34=5;return;}
   const second=token.field24;
   if(second!==call('getNativeCurrentPet')){assign(token.field40.field8,second);const fled=token.field40.field14;if(fled!==token.field14)assign(token.field8,fled);}
   if(v(0x18c,1)===0){const scene=world.global66a820;if(low(createNativeAreaPermissions(world).invoke(scene,scene.field0,0xec))&&actor.execution.field3d04!==50&&(draw()%100)<25){token.field44=44;return;}}
   token.field68=token.field28;
   if(low(v(0x350))){
    const temporary=createNativePetStartupWorldReferences(world).caseReference();let jump;
    try{jump=!low(v(0x370,temporary.fieldc))&&(draw()%100)<25;}
    finally{const next=temporary.field4;if(next!==temporary){next.field8=temporary.field8;temporary.field8.field4=temporary.field4;}}
    if(jump){token.field44=38;return;}
   }
   token.field44=76;return;
  }
  if(status===3){token.field34=5;return;}
  if(status!==4)return;
  if(low(v(0x358,token.field14))){token.field34=5;return;}
  token.field134=(token.field134+1)|0;
  if(token.field134>3){token.field34=5;return;}
  return retry(actor);
 }
 //GoalEat53c5f0..53c8c4: more than three restarts eat in place (Plan53,
 //action499); food not yet liked waits for30 seconds of +491c age.
 function eat(input,token){
  const {actor,v,status}=context(input,token),s=actor.execution;token.flag139=1;
  const own260=()=>low(ownerVirtual(token.field14,token.field14.execution.field0,0x260));
  if(status===0){
   token.field134=(token.field134+1)|0;
   if(token.field134>3){token.flag138=1;token.field44=53;token.field68=499;token.field6c=1;token.field70=0;return;}
   const target=token.field14;if(nil(target)||target===call('getNativeCurrentPet')){token.field34=5;return;}
   if(low(v(0x35c,target))&&!own260()){token.field34=5;return;}
   if(low(v(0x358,token.field14))&&!own260())token.field3c=0;
   else if(!low(v(0x4dc,token.field14)))token.field3c=4;
   else if(low(v(0x900,token.field14)))token.field3c=3;
   else token.field3c=s.field330c===token.field14?2:1;
   switch(token.field3c){
    case 0:token.field44=96;return;
    case 1:
     v(0x84,1,5);
     if(low(v(0x39c))&&low(v(0x330,token.field14))&&call('getShell').field30!==0){token.field68=0;token.field44=83;token.field6c=1;return;}
     token.field68=0;token.field6c=1;token.field44=v(0x18c,1)!==0?64:92;return;
    case 2:token.field44=23;return;
    case 3:token.field44=24;return;
    case 4:{token.flag138=1;const age=(call('nextUnixTime',null)-s.field491c)|0;token.field44=age<30?96:86;return;}
   }
   return;
  }
  if(status===3){
   if(token.field44===64||token.field3c>=2){token.field34=5;return;}
   if(token.field134>3&&(draw()%100)<50){token.field34=5;return;}
   token.field134=0;return retry(actor);
  }
  if(status!==4)return;
  if(low(v(0x330,token.field14))&&!nil(managerVirtual(actor,8,0x66,token.field14,0,0))){token.field34=5;return;}
  return retry(actor);
 }
 //GoalStealToy54e060..54e23e: status4 finishes; a target outside the Case
 //is then chewed through a new Goal15 (goal target, Empty, -1,-1,-1) inserted
 //into the pet's own manager at the token's priority.
 function stealToy(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){token.field44=93;return;}
  if(status===3){token.field34=5;return;}
  if(status!==4)return;
  token.field34=5;
  if(low(v(0x330,token.field14)))return;
  insertGoal(actor,15,token.field38,token.field14,call('getNativeCurrentPet'));
 }
 //GoalClothed53b290..53b541: Metascript (Plan53) action380 (the pet likes the
 //garment), or 381/382 (it does not) by +414 value7; goal and plan targets
 //both become Empty.
 function clothed(input,token){
  const {actor,v,status}=context(input,token);token.flag139=1;
  if(status===0){
   if(low(v(0x47c))){token.field34=5;return;}
   token.flag138=1;token.field44=53;
   const value9=v(0x414,actor,9),value6=v(0x414,actor,6);
   let action=null;
   if(low(v(0x7f0,token.field14))&&!low(v(0x7f4,token.field14))&&value9<=75&&(value6>=10||(draw()%100)>=25))action=380;
   token.field68=action??(v(0x414,actor,7)<50?381:382);token.field6c=0;token.field70=0;
   const empty=call('getNativeCurrentPet');if(empty!==token.field14)assign(token.field8,empty);
   assign(token.field40.field8,call('getNativeCurrentPet'));return;
  }
  if(status>2&&status<=4)token.field34=5;
 }
 //GoalInsanity5415b0..5419ea: clears +139; status0 rolls Plan26/8/68/41 and
 //resets +28..+30 to -1; finishing (status3 at phase>=1, status4) marks the
 //current goal5 and inserts Goal68 (Empty, Empty) before restarting.
 function insanity(input,token){
  const {actor,v,status}=context(input,token);token.flag139=0;
  const finish=()=>{managerVirtual(actor,0xc).field34=5;const empty=call('getNativeCurrentPet');insertGoal(actor,68,token.field38,call('getNativeCurrentPet'),empty);return managerVirtual(actor,0x14);};
  const status3=()=>{if(token.field3c>=1)return finish();token.field3c=(token.field3c+1)|0;return retry(actor);};
  if(status===0){
   token.flag138=1;
   if(token.field3c===0){
    if((draw()%100)<5&&!low(v(0x930)))token.field44=26;
    else if(call('getShell').field274!==0&&(v(0x18c,1)!==0||(draw()%100)<20))token.field44=8;
    else if((draw()%100)<35)token.field44=68;
    else{token.field44=41;token.field68=token.field28;token.field6c=token.field2c;token.field70=0;}
   }else if(token.field3c===1){token.field44=41;token.field68=token.field28;token.field6c=token.field2c;token.field70=1;}
   else return status3();
   token.field28=-1;token.field2c=-1;token.field30=-1;return;
  }
  if(status===3)return status3();
  if(status===4)return finish();
 }
 // trainTricks 54fa20..54fd47 (table5be9d4). Status3 needs Pet+334 for the pair,
 // then steps +3c: 0->1; 1 spends a PetzInfo+8 refresher on a 90% roll (->5) or
 // follows +70 (1->2, 2->3, 3->4); 2/3->1; 4/5->0; and restarts the manager goal.
 // Status0 phases 0..5 (table54fd48): Plan103 trickPreWait, the trick plan +30,
 // swat96, pickUp64, the trick plan with +70=3 and banner13, Metascript53 with
 // banner11. Banners copy 576 bytes from the 4b3c80 (66a240) +3650 records to 647d28.
 function copyTrickBanner(index){
  const banner=world.global66a240,storage=banner.execution.field3650,heap=nativeRuntimeMemoryFor(storage);
  if(world.global647d28===undefined)throw Error('Native trainTricks goal requires global647d28 banner storage.');
  const source=heap.bytes(storage,Math.imul(index,576),576),destination=heap.bytes(world.global647d28,0,576);
  for(let i=0;i<144;i++)destination.set(source.subarray(i*4,i*4+4),i*4);
 }
 function trainTricks(input,token){
  const {actor,v,status}=context(input,token),s=actor.execution;token.flag139=1;
  if(status===4){token.field34=5;return;}
  if(status===3){
   if(!low(v(0x334,token.field14,token.field24))){token.field34=5;return;}
   const phase=token.field3c;
   if(phase===0||phase===2||phase===3)token.field3c=1;
   else if(phase===4||phase===5)token.field3c=0;
   else if(phase===1){
    const info=s.field4b64;let spent=false;
    if(info.field8>0&&draw()%100<90){info.field8=(info.field8-1)|0;token.field3c=5;spent=true;}
    if(!spent){const result=token.field70;if(result===1)token.field3c=2;else if(result===2)token.field3c=3;else if(result===3)token.field3c=4;}
   }
   retry(actor);return;
  }
  if(status!==0)return;
  token.flag138=1;
  switch(token.field3c){
   case 0:if(token.field134===0){s.field3e24=0;s.field3e28=-1;s.field3e2c=-1;}token.field44=103;token.field68=token.field134;token.field134=(token.field134+1)|0;return;
   case 1:token.field44=token.field30;token.field68=token.field28;token.field6c=token.field2c;token.field70=0;if(!nil(s.field4b10.fieldc))assign(s.field4b10,null);return;
   case 2:token.field44=96;assign(token.field40.field8,s.field4b1c);return;
   case 3:token.field44=64;assign(token.field40.field8,s.field4b1c);token.field68=0;token.field6c=0;return;
   case 4:token.field68=token.field28;token.field6c=token.field2c;token.field44=token.field30;token.field70=3;assign(token.field40.field8,s.field4b1c);copyTrickBanner(13);return;
   case 5:token.field44=53;token.field68=0x1ff;token.field6c=0;token.field70=0;s.field3e2c=-1;token.field134=0;copyTrickBanner(11);return;
  }
 }
 return{lureMouse,tossSpriteWithPet,bringSpriteToSprite,tugOnSprite,reactToSound,groomCapturedSprite,putToBed,pushWithNose,hoardSprites,hostPassThrough,burySprite,runawayFromSprite,eat,stealToy,clothed,insanity,trainTricks};
}
