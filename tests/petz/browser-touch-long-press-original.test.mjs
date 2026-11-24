import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction,PETTING} from './native-player-interaction-fixture.js';
import {registerToys} from './native-scene-travel-fixture.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {createNativePetRelativePoint} from '../../web/petz/native-pet-relative-point.js';
import {createBrowserCursorFrameHost} from '../../web/petz/native-cursor-frame.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';
import {createBrowserTouchLongPress} from '../../web/petz/browser-touch-long-press.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
// The tests' own pets, adopted through the port's code (native-built-pet-fixture.js); no saved pet file is read. A
// tug needs a dog (HandleUserTugging 51e910 asks the pet's +18c(1), its species): the test male dog; the rest uses a
// cat, the female Shorthair, whose sounds the fixture's audio carries for long runs.
const CAT=BUILT_PETS.femaleShorthair,DOG=BUILT_PETS.maleDog;
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
// Points over the topmost projected ball among `balls` (native picker 457d00).
function pointsOver(world,actor,rect,balls){
 const contact=createNativePettingContact(actor,world),s=actor.execution,r=rect(),hits=[];
 for(let y=r.top;y<r.bottom;y++)for(let x=r.left;x<r.right;x++){const ball=contact.pickCartesianBall(s.field3080,{x:r.left,y:r.top},{x,y});if(balls.includes(ball))hits.push({x,y,ball});}
 return hits;
}
// The game's side of the phone's long press (browser-touch-long-press.js), in the production shared world. Only the
// Shell's mouse fields change, as the input step (402f30) sets them from the touch adapter's messages: the left button
// held still for ten updates (half a second), then, when the answer is yes, the adapter's switch (the right button
// pressed with the left still down, then the left released). Production values: Shell +28 is set by the Shell startup
// (4795c0) and by activation; the fixture leaves it clear, which also keeps cursor frames off, so the cursor host is
// installed with stand-ins for the decoded original images. A tug's TuggeeDraw moves the pointer (45f250), so the
// input platform's cursor services are installed as well.
async function prepare(owners){
 const {world,heap,step,settle,actor,shell}=owners,manager=world.global66a810,cursor=world.global66a338,lifts=createBrowserTouchLongPress(world);
 // Stand-ins for every cursor group the hand can show (petting shows frames up to 263).
 const resources=new Map();for(let frame=0;frame<400;frame++)resources.set(frame+1000,Object.freeze({frame,groupId:frame+1000,hotspotX:4,hotspotY:2,image:{complete:true,naturalWidth:32,naturalHeight:32},url:`blob:${frame}`}));
 const client={style:{cursor:''}};Object.assign(world,createBrowserCursorFrameHost({clientElement:()=>client,resources,getMainWindow:()=>world.getShlGlobals()}));
 shell.flag28=1;
 const doc=new EventTarget();doc.defaultView=new EventTarget();const input=createBrowserApplicationInputPlatform({container:{ownerDocument:doc,clientWidth:1024,clientHeight:768,getBoundingClientRect:()=>({left:0,top:0,width:1024,height:768})}});
 Object.assign(world,{getCursorPos:input.hostServices.getCursorPos,clipCursor:input.hostServices.clipCursor,setCursorPos:input.hostServices.setCursorPos});
 const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(Boolean);
 await registerToys(owners,['Tennis Ball']);settle(300);
 const state=()=>actor.stateMachine.field4;
 // Ten updates of the left button held still at a point (half a second at 20 updates a second), then the answer.
 const hold=(label,point)=>{const states=[];for(let i=0;i<10;i++){step(`${label}${i}`,point,{left:true});states.push(state());}return{answer:lifts(),states};};
 const letGo=(label,point)=>{for(let i=0;i<3;i++)step(`${label}${i}`,point,{});};
 // The Tennis Ball, taken out of the Case with a real press: the hand holds it, the left button still down.
 function takeBall(){
  const kase=scene().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root),c=kase.execution;
  const rows=Array.from({length:c.field3dcc},(_,i)=>text(nativeLoadInfoRows(c.field3dc8)[i].backing.subarray(0x202,0x202+260)));
  const index=rows.findIndex(name=>name.toLowerCase().endsWith('tennis ball.toy'))-Math.imul(c.field3dfc,c.field3de4);assert.ok(index>=0&&index<c.field3e10,'the Tennis Ball is a visible Case row: '+JSON.stringify(rows));
  const cell=(()=>{const b=heap.bytes(c.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};})();
  step('hover',cell,{});step('take',cell,{left:true});const ball=world.global66a088.fieldc;assert.equal(nativeAdoptionBallKind(ball?.execution?.field0),'star','the press takes the Tennis Ball out of the Case');
  return{ball,cell};
 }
 return{lifts,input,scene,state,hold,letGo,takeBall,cursor};
}

test('Family Room: a still left press becomes the right button only on a pet a right press lifts, never with a toy in the hand',context=>observePlayerInteraction(context,async owners=>{
 const {world,step,settle,actor,rect}=owners,{lifts,input,scene,state,hold,letGo,takeBall,cursor}=await prepare(owners);
 // The pet the hand carries (held State 9 with the cursor as its holder), if any: the room has more pets than the cat,
 // and the one a right press lifts is the one that claims the pointer, which may stand in front of the cat.
 const carried=()=>scene().find(a=>isNativeBreedVtable(a.execution?.field0)&&a.execution.field3c38===cursor&&a.stateMachine.field4===9)??null;
 const landed=(label,point,pet)=>{for(let i=0;i<200&&[9,10].includes(pet.stateMachine.field4);i++)step(`${label}${i}`,point,{});};
 // 1. The scruff: yes, and the adapter's switch lifts the pet, which follows the finger and drops on release.
 const scruff=createNativePettingContact(actor,world).getModelBall(2);let lifted=null;
 for(let attempt=0;attempt<20&&!lifted;attempt++){
  settle(300);const points=pointsOver(world,actor,rect,[scruff]);if(!points.length){step(`wait${attempt}`,rect(),{});continue;}
  const point=points[points.length>>1],held=hold(`scruff${attempt}-`,point);
  if(!held.answer){letGo(`scruff${attempt}-up`,point);continue;}
  // The same answer for a point on the Case (in the current Area) is no: its buttons act on the left release.
  const shell=world.getShlGlobals(),kase=world.global66ab54.execution,at=[shell.field2f8,shell.field2fc];assert.equal(kase.field3b64,world.global66a820,'the Case is in the current Area');
  shell.field2f8=(kase.field140+kase.field148)>>1;shell.field2fc=(kase.field144+kase.field14c)>>1;assert.equal(lifts(),false,'never on the Case');[shell.field2f8,shell.field2fc]=at;assert.equal(lifts(),true);
  step('switch',point,{left:true,right:true});const pet=carried();assert.ok(pet,'the right press of the switch lifts a pet (held State 9, the hand its holder)');
  step('left up',point,{right:true});assert.equal(pet.stateMachine.field4,9,'the left release leaves it held');lifted={point,pet,states:held.states};
 }
 assert.ok(lifted,'a still press on the scruff is answered yes within 20 tries');
 context.diagnostic(`left held on the scruff, the cat's states per update: ${lifted.states.join(',')} (petting ${lifted.states.some(n=>PETTING.includes(n))}); lifted the ${lifted.pet===actor?'cat':'pet in front of it'}`);
 const box=pet=>[0x140,0x144,0x148,0x14c].map(o=>pet.execution['field'+o.toString(16)]),before=box(lifted.pet);let point=lifted.point;
 for(let i=1;i<=6;i++){point={x:point.x+10,y:point.y-4};step(`carry${i}`,point,{right:true});assert.equal(lifted.pet.stateMachine.field4,9);}
 assert.notDeepEqual(box(lifted.pet),before,'the held pet follows the finger');
 step('drop',point,{});assert.equal(lifted.pet.stateMachine.field4,10,'lifting the finger drops it (State 10)');assert.equal(lifts(),false,'no button is down');
 landed('land',point,lifted.pet);
 // 2. The answer is what a right press at the same point really does, over the cat's whole body.
 const checked=[];
 for(let attempt=0;attempt<40&&checked.length<6;attempt++){
  settle(300);const all=pointsOver(world,actor,rect,[...Array(80).keys()]);if(!all.length){step(`body-wait${attempt}`,rect(),{});continue;}
  const p=all[Math.trunc((checked.length*2+1)*all.length/13)],held=hold(`body${attempt}-`,p);
  step(`body${attempt}-right`,p,{left:true,right:true});const pet=carried();
  checked.push({ball:p.ball,answer:held.answer,lifted:pet===null?null:pet===actor?'cat':'other pet'});assert.equal(held.answer,pet!==null,`the answer for ball ${p.ball} is what the right press does`);
  step(`body${attempt}-up`,p,{right:true});step(`body${attempt}-off`,p,{});if(pet)landed(`body${attempt}-land`,p,pet);
 }
 context.diagnostic(`answers against right presses: ${JSON.stringify(checked)}`);
 assert.ok(checked.length>=4,'answers checked: '+JSON.stringify(checked));
 // 3. The floor away from the cat: no pet claims the pointer, so no.
 settle(300);const r=rect(),floor={x:r.right+150<1000?r.right+150:r.left-150,y:(r.top+r.bottom)>>1};assert.equal(hold('floor',floor).answer,false,'the empty floor');letGo('floor-up',floor);
 // 4. A toy in the hand, held still over the cat's scruff: no (the left press picked the toy up).
 const {ball,cell}=takeBall(),over=pointsOver(world,actor,rect,[scruff]),target=over.length?over[over.length>>1]:{x:(rect().left+rect().right)>>1,y:(rect().top+rect().bottom)>>1};
 for(let i=1;i<=8;i++)step(`carry-ball${i}`,{x:cell.x+Math.trunc((target.x-cell.x)*i/8),y:cell.y+Math.trunc((target.y-cell.y)*i/8)},{left:true});
 const offered=hold('offer',target);assert.equal(world.global66a088.fieldc,ball,'the ball is still in the hand');assert.equal(offered.answer,false,'a toy held still in front of the cat');
 // The pointer claim is kept for the latest update only.
 const shell=world.getShlGlobals(),claimTick=shell.field368;shell.field368=(claimTick+1)|0;assert.equal(lifts(),false,'a claim from an earlier update is not used');shell.field368=claimTick;
 input.dispose();
},{primaryPet:CAT,familyMode:2,displaySize:[1024,768]}));

test('Family Room: no switch during a tug-of-war with the hand',context=>observePlayerInteraction(context,async owners=>{
 const {world,step,s,actor,rect}=owners,{lifts,input,state,letGo,takeBall,cursor}=await prepare(owners);
 // The dog holds the ball in its mouth and the left press on the ball starts State 59 against the hand.
 // Synthetic: the dog's pickup of the ball is called directly (+394 with its mouth ball, as State 4 pickup does).
 const {ball,cell}=takeBall(),r=rect(),floor={x:Math.min(900,r.right+40),y:Math.min(700,(r.top+r.bottom)>>1)};
 for(let i=1;i<=8;i++)step(`carry${i}`,{x:cell.x+Math.trunc((floor.x-cell.x)*i/8),y:cell.y+Math.trunc((floor.y-cell.y)*i/8)},{left:true});
 step('drop',floor,{});assert.equal(world.global66a088.fieldc,null,'the ball is set down');
 const mouth=()=>createNativePetPickupAttachment(world).invoke(actor,s.field0,0x394,ball,s.field3cb0,0,-1,0,1,0),at=()=>{const p=createNativePetRelativePoint(world).relativePoint(actor,{},ball);return{x:p.field0,y:p.field4};};
 mouth();assert.equal(s.field32fc,ball,'the dog holds the ball (+32fc)');step('held',floor,{});
 const answers=[];
 for(let attempt=0;attempt<6&&state()!==59;attempt++){
  if(s.field32fc!==ball){step(`free${attempt}`,{x:900,y:100},{});mouth();}
  step(`over${attempt}`,at(),{});step(`press${attempt}`,at(),{left:true});
  if(state()!==59&&world.global66a088.fieldc===ball)letGo(`let go${attempt}`,at());
 }
 assert.equal(state(),59,'the press on the ball in the dog\'s mouth starts a tug-of-war against the hand');assert.equal(s.field4b1c,cursor);
 for(let i=0;i<10&&state()===59;i++){step(`tug${i}`,at(),{left:true});if(state()===59)answers.push(lifts());}
 context.diagnostic(`answers during the tug: ${answers}`);assert.ok(answers.length>0&&answers.every(a=>a===false),'no switch during a tug');
 letGo('tug-up',at());input.dispose();
},{primaryPet:DOG,familyMode:2,displaySize:[1024,768]}));
